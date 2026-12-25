import {suspension} from './suspension'
import * as T from 'three'
import type {Design} from './domain'
import {patterns,yarn} from './weave'
import {grainVertex,silkPixel} from './silk'
import {inertia} from './wind'
import {kuchu} from './kuchu'

// Ordered as in domain.ts. Opacity affects free layers only, never the lining.
const fabrics=[
 {rough:.405,sheen:.37,aniso:.39,grain:.19,veil:0,wind:.79,spacing:.170},
 {rough:.37,sheen:.44,aniso:.48,grain:.16,veil:0,wind:.56,spacing:.176},
 {rough:.57,sheen:.21,aniso:.24,grain:.25,veil:.145,wind:1.16,spacing:.158},
 {rough:.49,sheen:.25,aniso:.30,grain:.20,veil:.31,wind:1.37,spacing:.191}
]
type Role='flight'|'saree'|'blouse'|'collar'|'seam'|'fringe'|'train'|'plaster'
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
export function handloom(flight:T.Group,form:T.Group,maxFilter:number){
 const grain=yarn()
 grain.anisotropy=maxFilter
 const motion=inertia(),hanging=suspension((flight.getObjectByName('Flight') as T.Mesh).geometry)
 const uniforms={
  ...motion.uniforms,...hanging.uniforms,
  jacquard:{value:null as T.Texture|null},selvedge:{value:null as T.Texture|null},
  brocade:{value:null as T.Texture|null},yarnMap:{value:grain},
  metalDye:{value:new T.Color()},loom:{value:new T.Vector4()},finish:{value:new T.Vector3()}
 }
 const materials=new Map<Role,T.MeshPhysicalMaterial>()
 function make(role:Role){
  const mat=new T.MeshPhysicalMaterial({roughness:.45,metalness:0,aoMapIntensity:.88,
   specularIntensity:.59,envMapIntensity:.81,dithering:true})
  const plaster=role==='plaster'
  if(plaster){
   mat.color.set('#343637');mat.roughness=.89;mat.specularIntensity=.125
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
    .replace('#include <normal_fragment_maps>',plaster?'':`
      // Use physical warp / weft units even though glTF stores UVs in [0,1].
      mat3 basis=getTangentFrame(-vViewPosition,normal,hbMetres);
      vec3 warp=basis[0];
      if(dot(warp,warp)<.00001)warp=cross(normal,abs(normal.y)<.98?vec3(0,1,0):vec3(1,0,0));
      warp=normalize(warp);
      vec3 weft=cross(normal,warp)* (dot(cross(normal,warp),basis[1])<0.?-1.:1.);
      normal=normalize(normal+warp*relief.x+weft*relief.y);
      tbn=mat3(warp,weft,normal);
    `)
    .replace('#include <opaque_fragment>',`
      #ifdef HB_FLIGHT
       // Broad, dye-tinted fibre scattering at grazing angles. Orthographic view.
       float rake=1.-abs(normal.z);
       float satin=pow(max(0.,1.-abs(tbn[0].z)),2.)*rake;
       vec3 panel=normalize(vec3(-1.25,1.15,2.7)-studioPoint);
       vec3 halfWay=normalize(panel+vec3(0.,0.,1.));
       vec2 deviation=vec2(dot(tbn[0],halfWay),dot(tbn[1],halfWay));
       float bloom=exp(-dot(deviation*deviation,vec2(18.,5.)));
       outgoingLight*=.86+.14*max(0.,dot(panel,normal));
       outgoingLight+=diffuseColor.rgb*(.17*rake+.27*satin+.37*bloom)*(1.-.48*reverseFace);
      #endif
      outgoingLight*=mix(.075,1.,pow(clamp(hbAO,0.,1.),1.74));
      #include <opaque_fragment>`)
  }
  return mat
 }
 function attach(mesh:T.Mesh,role:Role){
  if(!materials.has(role))materials.set(role,make(role))
  if(mesh.material instanceof T.Material)mesh.material.dispose()
  mesh.material=materials.get(role)!
  const g=mesh.geometry
  g.setAttribute('contact',g.getAttribute('uv1'))
  g.deleteAttribute('uv1')
 }
 for(const [group,air] of [[flight,true],[form,false]] as const){
  const sheet=group.getObjectByName(air?'Flight':'Saree') as T.Mesh
  const fringe=kuchu(sheet.geometry,air)
  group.add(fringe)
  group.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   const role:Role=o===fringe?(air?'fringe':'train'):o===sheet?(air?'flight':'saree'):
    o.name==='Porcelain'?'plaster':o.name==='Blouse'?'blouse':o.name==='Collar'?'collar':'seam'
   attach(o,role)
  })
 }
 let key=''
 function update(d:Design,onForm:boolean){
  const f=fabrics[d.fabric],colour=new T.Color(d.colour)
  const tint=uniforms.metalDye.value
  tint.copy(d.zari===3?colour.clone().lerp(new T.Color('#faf8ef'),.19):
   new T.Color(['#efc37a','#dde1e3','#eb9d71'][d.zari]))
  uniforms.loom.value.set([.047,.106,.166][d.border],f.spacing*(d.art?.spacing??100)/100,f.grain,f.veil)
  uniforms.finish.value.set(d.zari===3?.14:.79,d.blouse??0,d.pallu??0)
  motion.setFabric(f.wind);hanging.setFabric(f.wind)
  for(const [part,m] of materials){
   if(part==='plaster')continue
   m.color.copy(colour)
   m.roughness=f.rough;m.sheen=f.sheen;m.anisotropy=f.aniso
   m.sheenColor.copy(colour).lerp(new T.Color('#e4e2db'),.18)
   if(part==='flight'||part==='fringe'){
    m.specularIntensity=.21
    m.roughness=f.rough+.15
    m.sheen=f.sheen*1.24
    m.sheenRoughness=.78
    m.anisotropy=f.aniso*1.44
    m.sheenColor.copy(colour).lerp(new T.Color('#f8edd8'),.09)
   }
   const sheer=(part==='flight'||part==='saree')&&f.veil>0
   if(m.transparent!==sheer){m.transparent=sheer;m.needsUpdate=true}
  }
  const next=[onForm,d.fabric,d.motif,d.pallu,JSON.stringify(d.art)].join('|')
  if(next!==key){
   const masks=patterns(d)
   if(!onForm)masks.forEach(compactMask)
   ;[uniforms.jacquard,uniforms.selvedge,uniforms.brocade].forEach((slot,i)=>{
    slot.value?.dispose();slot.value=masks[i];slot.value.anisotropy=maxFilter
   })
   key=next
  }
 }
 return {update,motion,hanging,dispose(){
  for(const t of [grain,uniforms.jacquard.value,uniforms.selvedge.value,uniforms.brocade.value])t?.dispose()
  for(const m of materials.values())m.dispose()
 }}
}
