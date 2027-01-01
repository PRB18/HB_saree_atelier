import {tailor} from './tailor'
import {artAtlas} from './inlay'
import type {Cascade} from './cascade'
import * as T from 'three'
import {blouseDyes,type Design} from './domain'
import {patterns,yarn,silkGrain} from './weave'
import {grainVertex,silkPixel} from './silk'
import {inertia} from './wind'
import {kuchu} from './kuchu'
import {chart,defaultEdge} from './edge'
import {panelMap} from './brocade'
import {fitCloth} from './fitted-cloth'

// Ordered as in domain.ts. Opacity affects free layers only, never the lining.
const fabrics=[
 {rough:.43,sheen:.48,aniso:.52,grain:.21,veil:0,wind:.79,spacing:.142},
 {rough:.325,sheen:.30,aniso:.60,grain:.32,veil:0,wind:.56,spacing:.156},
 {rough:.64,sheen:.21,aniso:.22,grain:.38,veil:.225,wind:1.16,spacing:.146},
 {rough:.415,sheen:.54,aniso:.32,grain:.15,veil:.36,wind:1.37,spacing:.168}
]
type Role='flight'|'saree'|'blouse'|'binding'|'seam'|'paisley'|'cord'|'tassels'|'fringe'|'train'|'plaster'
// The open sheet uses half-size GPU storage for live masks. Keep the fitted
// view's original precision and the fine yarn normal map on both views.
function compactMask(t:T.DataTexture){
 const {width,height,data}=t.image
 const words=new Uint16Array(width*height)
 for(let i=0;i<words.length;i++){
  const j=4*i
  words[i]=(Math.round(data[j]/17)<<12)|(Math.round(data[j+1]/17)<<8)|
    (Math.round(data[j+2]/17)<<4)|Math.round(data[j+3]/17)
 }
 t.image={width,height,data:words}
 t.type=T.UnsignedShort4444Type
 return t
}
export function handloom(hanging:Cascade,form:T.Group,maxFilter:number,redraw:()=>void){
 const flight=hanging.group
 const art=artAtlas(redraw)
 const grain=yarn(),silk=silkGrain()
 silk.anisotropy=Math.min(maxFilter,4)
 grain.anisotropy=maxFilter
 const motion=inertia()
 const uniforms={
  ...art.uniforms,...motion.uniforms,
  windowLight:{value:new T.Vector3(-.7,.6,.7).normalize()},
  jacquard:{value:null as T.Texture|null},selvedge:{value:null as T.Texture|null},
  yarnMap:{value:grain},silkGrain:{value:silk},
  endpiece:{value:null as T.Texture|null},rowHeight:{value:0},
  knotDye:{value:new T.Color()},silkEnds:{value:0},
  borderDye:{value:new T.Color()},embroideredDye:{value:new T.Color()},
  fabricId:{value:0},metalDye:{value:new T.Color()},loom:{value:new T.Vector4()},finish:{value:new T.Vector3()}
 }
 const materials=new Map<Role,T.MeshPhysicalMaterial>()
 function make(role:Role){
  const mat=new T.MeshPhysicalMaterial({roughness:.45,metalness:0,aoMapIntensity:.88,
   specularIntensity:.59,envMapIntensity:.81,dithering:true})
  const plaster=role==='plaster'
  if(plaster){
   mat.roughness=.66;mat.specularIntensity=.42
  }else{
   mat.sheen=.32;mat.anisotropy=.31
   mat.anisotropyRotation=Math.PI/2
   mat.sheenRoughness=.61
  }
  mat.customProgramCacheKey=()=>role
  mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms)
   const defines='#define HB_'+role.toUpperCase()+'\n'
   shader.vertexShader=defines+grainVertex+shader.vertexShader
    .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
     vec3 flutter=vec3(0.);
     settle(position,objectNormal,flutter);`)
    .replace('#include <begin_vertex>', 'vec3 transformed=position+flutter;')
   shader.fragmentShader=defines+silkPixel+shader.fragmentShader
    .replace('#include <map_fragment>',plaster?'':'surface(diffuseColor);')
    .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
     ${plaster?'':'metalnessFactor=alloy;roughnessFactor=clothRoughness(roughness);'}`)
    .replace('#include <normal_fragment_maps>',plaster?`
      vec3 cut=joint(castPoint);
      normal=normalize(normal-.31*cut.z*normalize(jointAxis));
      roughnessFactor+=.13*cut.x-.041*cut.y;
    `:`
      // Use physical warp / weft units even though glTF stores UVs in [0,1].
      mat3 basis=getTangentFrame(-vViewPosition,normal,hbMetres);
      vec3 warp=basis[0];
      if(dot(warp,warp)<.00001)warp=cross(normal,abs(normal.y)<.98?vec3(0,1,0):vec3(1,0,0));
      warp=normalize(warp);
      vec3 weft=cross(normal,warp)* (dot(cross(normal,warp),basis[1])<0.?-1.:1.);
      normal=normalize(normal+warp*relief.x+weft*relief.y);
      #if defined(HB_FLIGHT) || defined(HB_SAREE)
       // Rotate the thread frame with the relief before evaluating both lobes.
       warp=normalize(warp-normal*dot(warp,normal));
       weft=normalize(weft-normal*dot(weft,normal)-warp*dot(weft,warp));
      #endif
      tbn=mat3(warp,weft,normal);
    `)
    .replace('#include <opaque_fragment>',`
      #ifdef HB_FLIGHT
       // The hanging silk faces slightly downward. A long, low reflector
       // catches the warp while the high window picks up the metallic weft.
       vec3 key=normalize(windowLight*4.8+vec3(1.18,-.44,1.16)-studioPoint);
       vec3 rim=normalize(vec3(-.76,-3.7,2.75)-studioPoint);
       vec2 k=(normalize(key+vec3(0.,0.,1.))*tbn).xy;
       vec2 r=(normalize(rim+vec3(0.,0.,1.))*tbn).xy;
       float spread=clamp(.54/roughnessFactor,.63,1.55);
       float satin=exp(-dot(k*k,vec2(6.,26.))*spread)+.96*exp(-dot(r*r,vec2(13.,7.))*spread);
       float glint=exp(-dot(k*k,vec2(54.,13.))*spread)+.87*exp(-dot(r*r,vec2(44.,11.))*spread);
       float fill=clamp(dot(normal,key),0.,1.);
       float grazing=1.-abs(normal.z);
       vec3 silk=mix(diffuseColor.rgb,sqrt(max(diffuseColor.rgb,vec3(.0035))),.45);
       float silken=fabricId==2.?.46:fabricId==3.?.72:1.;
       float metal=wire*finish.x;
       float returnGain=(1.-.56*reverseFace)*mix(1.,.51,loom.w*2.);
       outgoingLight*=mix(.51+.34*fill,.71+.2*fill,wire);
       outgoingLight+=(1.-wire)*returnGain*(silk*(.88*satin+.135*grazing)*silken+.016*pow(satin,1.8));
       outgoingLight+=metalDye*metal*(.052+.215*satin+(.69+.48*spark)*glint)*returnGain;
      #elif defined(HB_FRINGE)
       float roll=max(0.,dot(normal,normalize(vec3(-.46,.67,.93))));
       outgoingLight*=.51+.43*roll;
       outgoingLight+=knotDye*(.27+.55*wire)*pow(roll,9.);
      #endif
      #if defined(HB_FLIGHT) || defined(HB_SAREE)
       // A fine, broken reflection from the raised metal picks. The half
       // vector moves with the camera and the perturbed cloth normal.
       vec3 source=normalize(vec3(-.42,.68,.78)+vec3(0.,0.,1.));
       float fleck=pow(max(0.,dot(normal,source)),94.);
       outgoingLight*=hbOcclusion;
       // A soft key reflects along the raised picks on both models.
       float broad=pow(max(0.,dot(normal,source)),8.);
       outgoingLight+=metalDye*wire*(.105+.26*broad+spark*(.22+1.25*fleck))*(1.-.76*reverseFace);
       #ifdef HB_SAREE
        // Keep the metal legible on ivory. Darken the off-axis return,
        // preserving the bright specular flash as a fold turns to the key.
        float gilded=wire*finish.x;
        outgoingLight*=mix(1.,.52+.24*broad+.33*fleck,gilded);
        outgoingLight+=metalDye*gilded*(.038+spark*fleck*.65);
       #endif
      #endif
      #ifdef HB_PLASTER
       // Large portrait strip to the left, with a honey-coloured return
       // to the right. Broad shoulders and a narrow centre to the lobe.
       vec3 ray=reflect(vec3(0.,0.,-1.),normal);
       vec3 r=normalize(ray*vec3(1.,.39,1.));
       float strip=max(0.,dot(r,normalize(vec3(-.85,.16,.53))));
       float rim=max(0.,dot(r,normalize(vec3(.83,.13,-.54))));
       float upper=max(0.,dot(normal,normalize(vec3(-.08,.86,.53))));
       float edge=pow(1.-abs(normal.z),3.);
       vec3 card=vec3(.088,.092,.096)*(.71*pow(strip,8.)+.38*pow(strip,32.))
                +vec3(.084,.056,.033)*pow(rim,12.)
                +vec3(.023,.022,.022)*pow(upper,12.)
                +vec3(.023,.018,.014)*edge;
       // The front bounce from the photographer's scrim is broad and
       // faint, most visible on the shoulder blades and knuckles.
       float bounce=pow(max(0.,dot(ray,normalize(vec3(.43,.31,.93)))),8.);
       card+=vec3(.043,.041,.040)*bounce;
       // A narrow roll on the inclined cut catches the top of the key.
       float lip=1.75141-castPoint.y-.187*castPoint.z;
       float width=max(.0001,.47*fwidth(lip));
       float edgeLight=(1.-smoothstep(.00095-width,.00095+width,abs(lip)))*capSide;
       card+=vec3(.066,.063,.055)*edgeLight*(.34+1.68*strip*strip+.88*rim);
       float falloff=.92+.08*smoothstep(.86,1.59,castPoint.y);
       float powder=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5;
       outgoingLight=(outgoingLight*.83+card*(1.-metalness))*(1.-.75*cut.x+.052*cut.y)*falloff*(1.+.095*powder);
       float cap=1.-smoothstep(.010,.011,lip);
       outgoingLight=mix(outgoingLight,vec3(.86,.53,.21)*(.34+.77*upper+1.25*pow(strip,6.)+.52*rim+.08*powder),cap);
       #ifdef USE_AOMAP
        outgoingLight*=mix(.21,1.,ambientOcclusion);
       #endif
      #endif
      #if defined(HB_SAREE) || defined(HB_BLOUSE)
       // The long reflection follows the chart as a silk fold turns.
       // Keep the halo narrow for dark dyes and separate it from the foil.
       vec3 halfKey=normalize(vec3(-.41,.38,1.));
       vec2 axes=(halfKey*tbn).xy;
       float softbox=exp(-dot(axes*axes,vec2(9.,24.)));
       float fold=max(0.,dot(normal,normalize(vec3(-.8,.8,.64))));
       float rim=pow(1.-abs(normal.z),3.);
       float returnGain=(.22+.65*fold+.16*rim);
       float weight=1.-smoothstep(.12,.85,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));
       vec3 satin=sqrt(max(diffuseColor.rgb,vec3(.0015)));
       float lustre=.068+.118*weight;
       #ifdef HB_BLOUSE
        lustre*=finish.y<.5?.57:.23;
       #else
        lustre*=fabricId==2.?.48:1.;
       #endif
       outgoingLight*=mix(.69+.39*returnGain,1.,wire);
       outgoingLight+=satin*lustre*(softbox+.12*rim)*(1.-wire);
       #ifdef HB_SAREE
        float glancing=exp(-dot(axes*axes,vec2(32.,85.)));
        float silkWeight=fabricId==2.?.33:fabricId==3.?.57:1.;
        outgoingLight*=1.-.13*weight*(1.-wire);
        outgoingLight+=satin*weight*silkWeight*(.19*glancing+.032*rim)*(1.-wire);
        outgoingLight+=metalDye*wire*(.105+.22*glancing);
       #endif
       // Warm bounce from the floor lifts pale silk inside the pleats.
       // Use the original dye, so the gold can remain distinct on ivory.
       float ivory=smoothstep(.32,.90,dot(diffuse,vec3(.22,.7,.08)));
       outgoingLight+=diffuseColor.rgb*ivory*.115*(1.-wire);
       outgoingLight*=1.-.28*ivory*wire*finish.x;
       // Slubs span several warp and weft crossings. Fade before aliasing
       // at grazing angles, so the grain stays attached during an orbit.
       vec2 density=fwidth(hbMetres);
       float coarse=fibreNoise(hbMetres*vec2(107.,412.))*(1.-smoothstep(.002,.005,density.y));
       float fine=fibreNoise(hbMetres*vec2(354.,125.))*(1.-smoothstep(.002,.005,density.x));
       outgoingLight*=1.+(.165+.15*wire)*(coarse+fine);
       #ifdef USE_AOMAP
        outgoingLight*=mix(.26+.24*ivory,1.,ambientOcclusion);
       #endif
      #endif
      outgoingLight*=mix(.075,1.,pow(clamp(hbAO,0.,1.),1.74));
      #include <opaque_fragment>`)
    .replace('#include <tonemapping_fragment>',`
      #if defined(HB_FLIGHT) || defined(HB_FRINGE) || defined(HB_PLASTER)
       #include <tonemapping_fragment>
      #else
       // Fit a single filmic curve to the brightest channel of dyed yarn.
       // Independent RGB shoulders would turn saturated silks pastel.
       float peak=max(.0001,max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b)));
       float film=toneMapping(vec3(peak)).g;
       float toe=1.-smoothstep(.0,.12,peak);
       vec3 hue=gl_FragColor.rgb*mix(film/peak,.74,toe);
       gl_FragColor.rgb=mix(hue,toneMapping(gl_FragColor.rgb),.06+.53*wire);
      #endif`)
  }
  return mat
 }
 const fittedSheet=fitCloth(form)
 const shapeFit=tailor(form,fittedSheet)
 const maps=new Set<T.Texture>()
 function attach(mesh:T.Mesh,role:Role,fitted=false){
  const g=mesh.geometry
  if(!materials.has(role))materials.set(role,make(role))
  const mat=materials.get(role)!
  if(fitted){
   mesh.castShadow=mesh.receiveShadow=true
   const source=mesh.material as T.MeshStandardMaterial
   mat.side=source.side
   mat.aoMap=source.aoMap
   mat.aoMapIntensity=role==='plaster'?.34:role==='blouse'?.66:source.aoMapIntensity
   if(source.aoMap)maps.add(source.aoMap)
   if(source.normalMap)maps.add(source.normalMap)
   if(!g.hasAttribute('contact')){
    // UV1 is a texture lookup on Nivi, not a motion weight.
    const contact=new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2)
    for(let i=0;i<contact.count;i++)contact.setX(i,1)
    g.setAttribute('contact',contact)
   }
  }else{
   g.setAttribute('contact',g.getAttribute('uv1'))
   g.deleteAttribute('uv1')
  }
  if(mesh.material instanceof T.Material)mesh.material.dispose()
  mesh.material=mat;mesh.userData.role=role
 }
 const bundles:{sheet:T.Mesh;fringe:T.Mesh;air:boolean}[]=[]
 for(const [group,air] of [[flight,true],[form,false]] as const){
  const sheet=air?flight.getObjectByName('Flight') as T.Mesh:fittedSheet
  const fringe=kuchu(sheet.geometry,air,defaultEdge)
  bundles.push({sheet,fringe,air})
  group.add(fringe)
  group.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   const slot=o.material.name
   const role:Role=o===fringe?(air?'fringe':'train'):o===sheet?(air?'flight':'saree'):
    slot==='mannequin_body'?'plaster':slot==='blouse_tassels'?'tassels':
    slot==='blouse_embroidery'?'paisley':
    slot==='blouse_trim'?(o.parent?.name==='Dori_and_latkans'?'cord':'binding'):
    o.name==='Tailoring_seams'?'seam':'blouse'
   attach(o,role,!air&&o!==fringe)
   if(role==='flight'){
    const material=materials.get(role)!
    material.side=material.shadowSide=T.DoubleSide
    o.receiveShadow=o.castShadow=true
   }
   if(role==='fringe')hanging.bindFringe(o)
  })
 }
 // Retain only the most recent masks per mode. Switching Fabric / On
 // form needn't regenerate both high-resolution tiles on each click.
 const masksByView=new Map<boolean,{key:string,masks:T.DataTexture[]}>()
 let drawing='',knots='0|1'
 function finishForm(bronze:boolean,ivory=false){
  const form=materials.get('plaster')!
  form.color.set(ivory?'#eddbbe':bronze?'#895b39':'#2b2826')
  form.metalness=bronze?.76:0
  form.roughness=bronze?.42:.48
  form.specularIntensity=bronze?.82:.40
 }
 function update(d:Design,onForm:boolean){
  const changed=shapeFit(d)
  art.update(d,fittedSheet.geometry)
  const f=fabrics[d.fabric],colour=new T.Color(d.colour)
  const dyes=blouseDyes(d)
  uniforms.borderDye.value.set(dyes.Border)
  uniforms.embroideredDye.value.set(dyes.Embroidery)
  const tint=uniforms.metalDye.value
  tint.copy(d.zari===3?colour.clone().lerp(new T.Color('#faf8ef'),.19):
   new T.Color(['#efc782','#eef0f5','#eb9d71','','#eab867'][d.zari]))
  const e=d.edge??defaultEdge,shape=chart(d.border,d.pallu??0,e)
  uniforms.rowHeight.value=shape.height/1000
  uniforms.knotDye.value.copy(e.match===1?colour:e.match===2?new T.Color(e.contrast):tint)
  uniforms.silkEnds.value=e.match===0?0:1
  const style=[e.style,e.density,d.fabric].join('|')
  for(const {sheet,fringe,air} of bundles){
   fringe.visible=e.style!==3
   if(style!==knots&&fringe.visible){
    const next=kuchu(sheet.geometry,air,e)
    const geo=next.geometry
    geo.setAttribute('contact',geo.getAttribute('uv1'))
    geo.deleteAttribute('uv1')
    if(next.material instanceof T.Material)next.material.dispose()
    fringe.geometry.dispose()
    fringe.geometry=geo
    if(air)hanging.bindFringe(fringe)
   }
  }
  knots=style
  uniforms.loom.value.set((d.width??shape.rail)/1000,f.spacing*(d.art?.spacing??100)/100,f.grain,f.veil)
  uniforms.fabricId.value=d.fabric
  uniforms.finish.value.set(d.zari===3?.065:d.zari===4?.85:1,d.blouse??0,d.zari===4?1:0)
  motion.setFabric(f.wind);hanging.setFabric(f.wind)
  for(const [part,m] of materials){
   if(part==='plaster')continue
   m.color.copy(colour)
   m.roughness=f.rough;m.sheen=f.sheen;m.anisotropy=f.aniso
   m.sheenColor.copy(colour).lerp(new T.Color('#e4e2db'),.18)
   if(part==='tassels'||part==='cord'||part==='paisley'){
    m.color.set(part==='tassels'?dyes.Tassels:part==='cord'?dyes.Border:dyes.Embroidery)
    m.roughness=.47
    m.sheenColor.copy(m.color)
    m.sheen=.26
   }
   if(part==='blouse'||part==='binding'||part==='seam'){
    m.color.set(dyes.Blouse)
    const velvet=d.blouse===2,raw=!d.blouse
    m.roughness=velvet?.83:raw?.60:.71
    m.specularIntensity=velvet?.12:.29
    m.sheen=velvet?.77:raw?.28:.15
    m.sheenRoughness=velvet?.46:.68
    m.sheenColor.copy(m.color).lerp(new T.Color('#ede8e2'),velvet?.10:.04)
    m.anisotropy=velvet?.13:.29
   }
   if(part==='saree'){
    m.specularIntensity=[.39,.55,.24,.51][d.fabric]
    m.sheenRoughness=[.56,.47,.77,.39][d.fabric]
    m.sheenColor.copy(colour).lerp(new T.Color('#f7eddf'),[.12,.07,.26,.34][d.fabric])
   }
   if(part==='flight'||part==='fringe'){
    m.specularIntensity=[.32,.43,.23,.38][d.fabric]
    m.roughness=f.rough+.035
    m.sheen=f.sheen*1.14
    m.sheenRoughness=.56
    m.anisotropy=f.aniso*1.34
    m.sheenColor.copy(colour).lerp(new T.Color('#f8edd8'),.09)
   }
   if(part==='fringe'||part==='train'){
    m.color.copy(uniforms.knotDye.value)
    m.sheenColor.copy(m.color)
    m.roughness=e.match===0?.44:.55
   }
   const sheer=(part==='flight'||part==='saree')&&f.veil>0
   if(m.transparent!==sheer){m.transparent=sheer;m.needsUpdate=true}
  }
  const row=[d.border,d.pallu??0,e.flower,e.scale,e.columns,e.band,e.transition,e.frame,e.frameWidth].join('|')
  if(row!==drawing){
   const map=panelMap(d)
   map.anisotropy=Math.min(maxFilter,4)
   uniforms.endpiece.value?.dispose()
   uniforms.endpiece.value=map
   drawing=row
  }
  const key=[d.fabric,d.motif,d.border,JSON.stringify(d.art)].join('|')
  let cached=masksByView.get(onForm)
  if(cached?.key!==key){
   const masks=patterns(d,uniforms.loom.value.y)
   if(!onForm)masks.forEach(compactMask)
   for(const mask of masks)mask.anisotropy=maxFilter
   cached?.masks.forEach(t=>t.dispose())
   cached={key,masks}
   masksByView.set(onForm,cached)
  }
  uniforms.jacquard.value=cached.masks[0]
  uniforms.selvedge.value=cached.masks[1]
  return changed
 }
 finishForm(false)
 return {update,finishForm,art,motion,hanging,fittedSheet,windowLight:uniforms.windowLight.value,dispose(){
  for(const map of maps)map.dispose()
  for(const {masks} of masksByView.values())masks.forEach(t=>t.dispose())
  art.dispose();grain.dispose();silk.dispose();uniforms.endpiece.value?.dispose()
  for(const m of materials.values())m.dispose()
 }}
}
