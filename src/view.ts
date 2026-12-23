import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {drape} from './drape'
import {patterns} from './weave'
import {previewDims,sample,type Measures,type Brief} from './domain'

import {restPalm} from './contact'
import {pleatGrain} from './grain'
import {breezeField} from './wind'
import {vertex,fragment} from './silk'
const rgb=(h:string)=>new T.Color(h)
const clamp=T.MathUtils.clamp
const ratios=(y:number,arr:number[][])=>{
 for(let i=1;i<arr.length;i++){
  if(y<=arr[i][0]){const [l,a]=arr[i-1],[r,b]=arr[i];return a+(b-a)*T.MathUtils.smoothstep(y,l,r)}
 }
 return arr.at(-1)![1]
}
async function fromBlender(id:string){
 const packed=document.getElementById(id)!.textContent!.trim()
 const bytes=Uint8Array.from(atob(packed),c=>c.charCodeAt(0))
 const ab=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 return (await new GLTFLoader().parseAsync(ab,'')).scene
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const classify:Record<string,number>={Flight:0,Train:1,Wrap:2,Pleats:2,Sash:3,Bodice:4,SleeveL:5,SleeveR:5,Fringe:6,Tassels:6,Petticoat:7}
export async function viewer(el:HTMLElement,failed:()=>void,notify:(z:number,spin:boolean)=>void){
 const canvas=el.querySelector('canvas')!
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:true})
 renderer.setClearColor(0x000000,0)
 const [air,dress]=await Promise.all([fromBlender('silk'),fromBlender('fitting')])
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,2,-2,.1,40)
 const stage=new T.Group();scene.add(stage);stage.add(air,dress)
 const ambient=new T.HemisphereLight(0xfff8ed,0xdbccd0,1.48),sun=new T.DirectionalLight(0xfffaf1,1.96)
 sun.position.set(-2,4,4);scene.add(ambient,sun)
 // One orthographic depth pass is shared by silk, lining and mannequin.
 const depth=new T.WebGLRenderTarget(1024,1024,{depthTexture:new T.DepthTexture(1024,1024)})
 const lamp=new T.OrthographicCamera(-.83,.83,1.12,-1.12,.6,5.2)
 lamp.position.set(-.58,.88,1.17).normalize().multiplyScalar(3)
 lamp.lookAt(0,0,0);lamp.updateMatrixWorld(true)
 const depthOnly=new T.MeshDepthMaterial({side:T.DoubleSide})
 const wind=breezeField()
 const common={windMap:{value:wind.texture},depthMap:{value:depth.depthTexture},toLamp:{value:new T.Matrix4().multiplyMatrices(lamp.projectionMatrix,lamp.matrixWorldInverse)},
 hemLength:{value:1},trainRatio:{value:1},hipRatio:{value:1},hue:{value:rgb('#13615d')},metal:{value:rgb('#f2ca76')},textile:{value:new T.Vector3(1,1,1)},width:{value:.098},
 motif:{value:null as T.Texture|null},trim:{value:null as T.Texture|null},brocade:{value:null as T.Texture|null},
 breeze:{value:1},clothLength:{value:1},span:{value:1}}

 const sizes=new Map<T.Mesh,Float32Array>(),cloth:T.ShaderMaterial[]=[]
 const glints=new T.MeshStandardMaterial({color:0xab7433,roughness:.34,metalness:.51})

 stage.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  if(o.parent===dress)sizes.set(o,new Float32Array(o.geometry.attributes.position.array))

  o.material.dispose()
  const k=classify[o.name]??8
  if(o.name==='Base'){o.material=glints;return}
  o.geometry.setAttribute('cut',o.geometry.attributes.uv1??o.geometry.attributes.uv)
  o.geometry.setAttribute('crease',new T.BufferAttribute(new Float32Array(o.geometry.attributes.position.count),1))
  const mat=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:o.geometry.hasAttribute("color"),uniforms:{...common,part:{value:k},floating:{value:o.parent===air?1:0}},vertexShader:vertex,fragmentShader:fragment})
  o.material=mat;cloth.push(mat)
 })
 let prevKey='',prevSize='',fit=false,disposing=false,active=true,zoom=1,theta=0,tilt=0,spin=false,frame=0,last=0,dirty=true
 let detail=false,panX=0,panY=0
 const detailButton=document.querySelector<HTMLButtonElement>('[data-act=detail]')!
 const hint=document.querySelector<HTMLElement>('.hint')!
 const presets=document.querySelector<HTMLSelectElement>('#preset')!
 let targetZoom=1,orbitX=0,orbitY=0
 let glide:{at:number,x:number,y:number,z:number,angle:number,pitch:number}|undefined
 function focusDetail(value:boolean,view=value?'detail':'full',animate=false){
   glide=animate&&!reduced.matches?{at:performance.now(),x:panX,y:panY,z:zoom,angle:theta,pitch:tilt}:undefined
   orbitX=orbitY=0;detail=value;panX=0;panY=0
   presets.value=view
   if(detail){
    spin=false;theta=0;tilt=0
    if(view==='pallu'){
      theta=fit?Math.PI+.16:0;zoom=fit?1.64:2.27
      panX=fit?-.107:-1.20;panY=fit?.045*radius:-.18
    }else if(view==='border'){
      zoom=fit?5.25:5.4
      panX=fit?.005:.09;panY=fit?-.432*radius:-.795
    }else{
      zoom=fit?6.8:7.4
      panX=fit?.012:.39;panY=fit?-.21*radius:-.152
    }
   }else{zoom=1;if(view==='full'){theta=tilt=0}}
   targetZoom=zoom
   if(glide){
     glide.angle=Math.atan2(Math.sin(glide.angle-theta),Math.cos(glide.angle-theta))
     glide.pitch-=tilt;glide.x-=panX;glide.y-=panY
   }
   detailButton.setAttribute('aria-pressed',String(detail))
   detailButton.querySelector('span')!.textContent=detail?'Full view':'Detail'
   hint.lastChild!.textContent=detail?'Drag to pan':'Drag to rotate'
   canvas.style.cursor=detail?'move':''
   notify(targetZoom,spin)
 }
 let autoWind=!reduced.matches
 let radius=1.9,centreY=.8,ratio=1
 const shadow=el.querySelector<HTMLElement>('.shadow')!
 function project(progress=performance.now()){
   const compact=el.clientHeight<550
   const remain=glide&&!reduced.matches?1-T.MathUtils.smoothstep(progress-glide.at,0,520):0
   if(!remain)glide=undefined
   const mag=glide?zoom*Math.pow(glide.z/zoom,remain):zoom
   if(glide){stage.rotation.y=theta+glide.angle*remain;stage.rotation.x=tilt+glide.pitch*remain}
   const span=(fit?Math.max(radius*(compact?1.31:1.16),radius*.66/ratio):Math.max(2.58,4.03/ratio))/mag
   const offset=compact&&fit?.067:0
   camera.position.x=panX+(glide?.x??0)*remain
   camera.position.y=panY+(glide?.y??0)*remain-(detail?0:offset*span)
   camera.top=span/2;camera.bottom=-span/2;camera.right=span*ratio/2;camera.left=-camera.right;camera.updateProjectionMatrix()
   shadow.style.top=(fit?47.8-offset*100+50*radius/span:48+112/span)+'%'
   shadow.style.transform='translateX(-50%) scale('+zoom+')'
   shadow.style.opacity=zoom>1.17?'0':fit?'.93':'.72'
   el.parentElement!.classList.toggle('zoomed',zoom>1.17)
   dirty=true
 }
 function resize(){
  const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return
  ratio=w/h;renderer.setPixelRatio(Math.min(devicePixelRatio,1.85));renderer.setSize(w,h,false);project();invalidate()
 }
 function draw(){
  if(!glide){stage.rotation.y=theta;stage.rotation.x=tilt}
  if(fit){
    renderer.setRenderTarget(depth);scene.overrideMaterial=depthOnly
    renderer.render(scene,lamp);scene.overrideMaterial=null;renderer.setRenderTarget(null)
  }
  renderer.render(scene,camera);dirty=false
 }
 // Interpolate the body, the seam and the hanging folds together. The
 // unmodified Blender positions remain the basis for each new calculation.
 type Glide={attr:T.BufferAttribute,from:Float32Array,to:Float32Array}
 let moving:Glide[]=[],start=0,duration=0,fromRadius=0,toRadius=0
 function settle(now:number){
   if(!moving.length)return
   const t=reduced.matches?1:clamp((now-start)/duration,0,1)
   const k=t*t*(3-2*t)
   for(const {attr,from,to} of moving){
    const values=attr.array
    if(t===1)values.set(to)
    else for(let i=0;i<values.length;i++)values[i]=from[i]+k*(to[i]-from[i])
    attr.needsUpdate=true
   }
   radius=T.MathUtils.lerp(fromRadius,toRadius,k)
   dress.position.y=-radius/2
   if(t===1)moving=[]
   project()
 }
 function changeFit(m:Measures,fabric:number,animate:boolean){
   moving=[]
   if(animate&&!reduced.matches){
    fromRadius=radius
    for(const obj of sizes.keys()){
     if(obj.name==='Base')continue
     for(const name of ['position','normal','crease']){
      const attr=obj.geometry.getAttribute(name) as T.BufferAttribute
      if(attr)moving.push({attr,from:new Float32Array(attr.array),to:new Float32Array(attr.array.length)})
     }
    }
   }
   sizeDress(m,fabric)
   if(moving.length){
    for(const change of moving)change.to.set(change.attr.array)
    toRadius=radius;start=performance.now();duration=[360,410,320,380][fabric]
    settle(start)
   }
 }
 function loop(now:number){
  frame=0
  if(disposing||!active||document.hidden)return
  const dt=last?Math.min(.05,(now-last)/1000):0;last=now
  settle(now)
  if(targetZoom!==zoom){
   zoom=Math.abs(targetZoom-zoom)<.003||reduced.matches?targetZoom:T.MathUtils.damp(zoom,targetZoom,21,dt)
   project()
  }
  if(orbitX||orbitY){
    // Integrate deltas, keeping the requested angle independent of frame rate.
    const follow=reduced.matches||Math.abs(orbitX)+Math.abs(orbitY)<.0005?1:1-Math.exp(-36*dt)
    theta+=orbitX*follow;tilt=clamp(tilt+orbitY*follow,-.59,.55)
    orbitX*=1-follow;orbitY*=1-follow;dirty=true
  }
  if(spin){theta+=dt*.46;dirty=true}
  if(!fit&&autoWind){wind.advance(dt,common.breeze.value);dirty=true}
  if(glide)project(now)
  if(dirty)draw()
  if(glide||orbitX||orbitY||targetZoom!==zoom||moving.length||spin||(!fit&&autoWind))invalidate()
 }
 function invalidate(){dirty=true;if(!frame&&!disposing&&active&&!document.hidden)frame=requestAnimationFrame(loop)}
 function sizeDress(m:Measures,fabric:number){
  const adapt=drape(m,fabric)
  const tall=m.height/sample.height,upper=(m.height-m.drop)/64,hem=m.drop/100
  const bust=m.bust/90,hips=m.hip/97,waist=m.waist/71,shoulder=m.shoulder/37
  const sx=[[0,.58*hips+.42],[.41,.72*hips+.28],[.85,hips],[1.027,waist],[1.238,bust],[1.385,shoulder],[1.51,.5+.5*shoulder]]
  const sz=sx.map(([y,q])=>[y,y>1.35?q*.5+.5:q])
  const trainLength=adapt.trainLength
  const width=clamp(m.width/114,.8,1.28)
  for(const [obj,origin] of sizes){
    const key=obj.name
    if(key==='Base')continue
    const a=obj.geometry.attributes.position as T.BufferAttribute
    const uv=obj.geometry.attributes.uv
    const crease=obj.geometry.getAttribute('crease')
    const tail=key==='Tassels'||key==='Train', sleeve=key.startsWith('Sleeve')
    for(let i=0;i<a.count;i++){
     let x=origin[3*i],y=origin[3*i+1],z=origin[3*i+2]
     if(crease){
       const p=adapt.fold(key,uv.getX(i),uv.getY(i),x,y,z)
       x=p.x;y=p.y;z=p.z;crease.setX(i,p.shade)

     }
     const ry=y
     let X=ratios(y,sx),Z=ratios(y,sz)
     const arm=key.startsWith('Arm')||key.startsWith('Finger')
     const right=x<0
     let reach=.25,armDepth=1
     if(sleeve||arm){
      const side=Math.sign(x)
      // Sleeve cap, elbow and wrist share the same centre line. Vary the
      // covered distance, keeping a small amount of ease around the bicep.
      const cx=(q:number)=>.221+.108*(1.156-q)-.047*Math.max(0,q-1.16)-.086*Math.max(0,1.01-q)
      const cz=(q:number)=>-.010*T.MathUtils.smoothstep(1.16-q,0,.10)+
        T.MathUtils.smoothstep(1.07-q,0,.26)*(side<0?.162:.096)
      const cover=T.MathUtils.smoothstep(1.34-ry,0,.19)
      if(sleeve){
        y-=(m.sleeve-22)*.008*cover
        x=side*cx(y)+(x-side*cx(ry))*(1+.078*cover)
        z=z*(1+.11*cover)+cz(y)-cz(ry)
      }else if(key.startsWith('Arm')){
        const taper=.82+.18*T.MathUtils.smoothstep(1.13-y,0,.15)
        x=side*cx(y)+(x-side*cx(y))*taper
        z=cz(y)+(z-cz(y))*taper
      }
      const root=Math.max(shoulder,.73*bust+.18)
      const delta=Math.max(0,.226*shoulder-.24*root,.20*hips+.04-.25*root,.161*waist+.045-.24*root)
      const distance=T.MathUtils.smoothstep(1.32-y,0,.24)
      const girth=clamp(.66+.34*bust,.83,1.33)
      x=side*cx(y)*root+(x-side*cx(y))*girth+side*delta*distance
      X=1;Z=girth
      reach=.249*root+delta;armDepth=girth
     }
     if((key==='Form'||key==='Chignon')&&y>1.45){
      const h=T.MathUtils.smoothstep(y,1.45,1.54)
      X=T.MathUtils.lerp(X,.83+.17*shoulder,h);Z=T.MathUtils.lerp(Z,.83+.17*shoulder,h)
     }
     if(tail){
      const blend=T.MathUtils.smoothstep(1.39-y,0,.22)
      X=T.MathUtils.lerp(X,shoulder*.53+.47,blend)
      Z=T.MathUtils.lerp(Z,1,blend)
     }
     if(key==='Bodice'){
       y-=(m.blouse-32)*.009*(1-T.MathUtils.smoothstep(y,1.095,1.27))
       X=ratios(y,sx);Z=ratios(y,sz)
       const padding=T.MathUtils.smoothstep(1.075-y,0,.155)
       x*=1+.43*padding;z*=1+.36*padding
     }

     let Y=1.05*hem+(y-1.05)*(y<1.05?hem:upper)
     if(tail){
      const w=T.MathUtils.smoothstep(1.44-ry,0,.88)
      Y=1.05*hem+.4*upper+(ry-1.45)*T.MathUtils.lerp(upper,tall,T.MathUtils.smoothstep(1.39-ry,0,.24))-w*trainLength
      x+=(x-.142)*(width-1)*w;z-=w*.034*Math.max(0,hips-1)
      // Hips support the pallu. Narrow strips away from the back hang freely.
      const contact=.172*hips*Math.sqrt(Math.max(0,1-(x*X/(.218*hips))**2))
      const rest=T.MathUtils.smoothstep(1.21-ry,0,.31)
      const back=Math.max(.130*bust,.11*waist,.132*hips)
      z+=.022*rest*rest
      z-=T.MathUtils.smoothstep(1.35-ry,0,.39)*(back-.132)
      z=Math.min(z,-(contact+.015)*rest)
     }
     if(key==='Pleats')z+=.005*hips
     if(key==='Sash')z*=1+.075*(width-1)*T.MathUtils.smoothstep(1.4-ry,0,.1)
     // Counterpose around the hip and shift the ribcage back towards centre.
     const shift=.026*Math.exp(-Math.pow((y-.85)/.42,2))-.012*T.MathUtils.smoothstep(y,1,1.5)
     if(arm||sleeve)Y=1.05*hem+.3*upper+(y-1.35)*T.MathUtils.lerp(upper,tall,T.MathUtils.smoothstep(1.28-y,0,.34))
     if((key==='Form'||key==='Chignon')&&y>1.48)Y=1.05*hem+.43*upper+(y-1.48)*(.8+.2*tall)
     if(key.startsWith('Foot'))Y=y
     const slope=.058*T.MathUtils.smoothstep(y,.78,1.31)-.036*Math.exp(-Math.pow((y-.84)/.22,2))
     let px=x*X+shift,py=Y+x*slope,pz=z*Z
     if(arm||sleeve){
       // A resting arm bends about the elbow, then articulates independently
       // at the wrist. The offset keeps the palm over the measured hip.
       const flex=T.MathUtils.smoothstep(1.29-y,0,.24)
       const swing=T.MathUtils.smoothstep(1.105-y,0,.11)
       if(right){
         const wrist=T.MathUtils.smoothstep(.89-y,0,.10)
         const depth=.186*hips+.014
         const d=1.052-y
         const t=clamp(d/.212,0,1)
         const along=Math.max(0,.84-y)
         const palm=Math.min(.16,along)
         const offset=(z-.162*T.MathUtils.smoothstep(1.07-y,0,.26)-.01*Math.min(1,along/.09))*armDepth
         const lateral=x+reach
         // Orient hand cross-sections normal to the curved forearm.
         const turn=.54+.76*wrist
         const u=lateral*Math.cos(turn)+offset*.34*Math.sin(turn)
         const v=-lateral*Math.sin(turn)+offset*.34*Math.cos(turn)
         const xx=-reach-.035+(.118+.11*(hips-1))*t*t+.041*t*(1-t)+palm*.91+u
         const yy=1.05*hem+.30*upper-.298*tall-.114*t*tall-.36*palm*tall+offset*.94
         const zz=depth*(1.09*t-.09*t*t)+v+.033*Math.sin(palm*12)
         px=T.MathUtils.lerp(px-.035*flex,xx+shift,swing)
         py=T.MathUtils.lerp(py,yy,swing)
         pz=T.MathUtils.lerp(pz,zz,swing)
       }else{
         px+=.011*flex-.014*T.MathUtils.smoothstep(1.024-y,0,.33)
         pz+=.014*flex+.018*swing
       }
     }
     a.setXYZ(i,px,py,pz)
    }
    if(key==='Pleats')pleatGrain(obj.geometry,.50+m.hip/194)
    if(crease)crease.needsUpdate=true
    a.needsUpdate=true;obj.geometry.computeVertexNormals();obj.geometry.computeBoundingSphere()
  }
  restPalm(sizes)
  radius=1.05*hem+.43*upper+.245*(.8+.2*tall);centreY=radius/2;dress.position.y=-centreY
 }
 function update(b:Brief,mannequin:boolean){
   const d=b.design
   common.hue.value.copy(rgb(d.colour))
   common.metal.value.copy(d.zari===3?rgb(d.colour).lerp(rgb('#ffffff'),.36):rgb(['#f4cc7b','#e6e6e5','#e79863'][d.zari]))
   common.width.value=[.047,.112,.176][d.border]
   common.textile.value.fromArray([[1.02,.82,1],[1.28,1.05,.93],[.58,1.28,1.07],[.78,1.6,.95]][d.fabric])
   common.textile.value.z*=100/(d.art?.spacing??100)
   const key=d.fabric+':'+d.motif+JSON.stringify(d.art)
   if(key!==prevKey){
    for(const t of [common.motif,common.trim,common.brocade])t.value?.dispose()
    ;[common.motif.value,common.trim.value,common.brocade.value]=patterns(d)
    for(const m of cloth){if(m.transparent!==(d.fabric>=2&&m.uniforms.part.value<4)){m.transparent=d.fabric>=2&&m.uniforms.part.value<4;m.needsUpdate=true}}
    prevKey=key
   }
   const sm=previewDims(b)
   common.clothLength.value=sm.length/550;common.span.value=sm.width/114
   common.hemLength.value=sm.drop/100
   common.trainRatio.value=1+drape(sm,d.fabric).trainLength
   common.hipRatio.value=.50+sm.hip/194
   common.breeze.value=[.87,.48,1.14,1.54][d.fabric]
   const stay=fit&&mannequin
   if(fit!==mannequin){settle(Infinity);fit=mannequin;theta=0;tilt=0;spin=false;focusDetail(false)}
   dress.visible=fit;air.visible=!fit
   const rigKey=d.fabric+JSON.stringify(sm)
   if(fit&&rigKey!==prevSize){changeFit(sm,d.fabric,stay);prevSize=rigKey}
   shadow.classList.toggle('small',fit);project();invalidate()
 }
 function action(kind:string){
   if(kind==='detail')focusDetail(!detail,detail?'full':'detail',true)
   if(kind==='plus'||kind==='minus'){
    targetZoom=clamp(Math.round(10*targetZoom)+(kind==='plus'?2:-2),6,120)/10
    if(reduced.matches)zoom=targetZoom
    if(detail&&targetZoom<=1)focusDetail(false)
   }
   if(kind==='spin'){if(detail)focusDetail(false);spin=!spin}
   if(kind==='reset'){spin=false;theta=tilt=0;focusDetail(false)}
   if(detail&&['left','right','up','down'].includes(kind)){
     pan((kind==='left'?1:kind==='right'?-1:0)*64,(kind==='up'?1:kind==='down'?-1:0)*64)
   }else if(kind==='left'||kind==='right'){spin=false;theta+=(kind==='right'?1:-1)*Math.PI/8}
   if(kind==='pause')autoWind=!autoWind
   project();notify(targetZoom,spin);invalidate()
   return autoWind
 }
 function pan(x:number,y:number){
   const scale=(camera.top-camera.bottom)/canvas.clientHeight
   const half=fit?radius/2:1.02
   panX=clamp(panX-x*scale,fit?-.38:-1.55,fit?.38:1.55)
   panY=clamp(panY+y*scale,-half,half)
   project()
 }
 const abort=new AbortController();const opts={signal:abort.signal}
 presets.addEventListener('change',()=>{focusDetail(presets.value!=='full',presets.value,true);project();invalidate()},opts)
 let drag:{x:number;y:number;id:number}|undefined
 canvas.addEventListener('pointerdown',e=>{if(drag)return;canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId};spin=false;notify(zoom,false)},opts)
 canvas.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return
  if(detail)pan(e.clientX-drag.x,e.clientY-drag.y)
  else {orbitX+=(e.clientX-drag.x)*5.4/canvas.clientWidth;orbitY+=(e.clientY-drag.y)*.005}
  drag.x=e.clientX;drag.y=e.clientY;invalidate()
 },opts)
 canvas.addEventListener('lostpointercapture',()=>{drag=undefined},opts)
 canvas.addEventListener('keydown',e=>{const a=({ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down','+':'plus','=':'plus','-':'minus',Home:'reset',' ':'spin'} as Record<string,string>)[e.key];if(a){e.preventDefault();action(a)}},opts)
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;failed()},opts)
 const io=new IntersectionObserver(([entry])=>{active=entry.isIntersecting;last=0;invalidate()});io.observe(el)
 const ro=new ResizeObserver(resize);ro.observe(el)
 document.addEventListener('visibilitychange',()=>{last=0;invalidate()},opts)
 reduced.addEventListener('change',()=>{autoWind=!reduced.matches;spin=false;notify(zoom,false);invalidate()},opts)
 camera.position.set(0,0,7);camera.lookAt(0,0,0);resize()
 function dispose(){
  disposing=true;abort.abort();cancelAnimationFrame(frame);io.disconnect();ro.disconnect()
  stage.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}})
  for(const t of [common.motif,common.trim,common.brocade])t.value?.dispose()
  wind.texture.dispose();depth.dispose();depthOnly.dispose()
  renderer.dispose()
 }
 return {update,action,dispose,stats:()=>renderer.info.render,shot:()=>{
   glide=undefined;settle(Infinity)
   const prev=[theta,tilt,zoom]
   try{
    theta=0;tilt=0;zoom=1
    renderer.setPixelRatio(1);renderer.setSize(720,1120,false)
    camera.top=radius*.54;camera.bottom=-camera.top
    camera.right=camera.top*720/1120;camera.left=-camera.right
    camera.position.x=0;camera.position.y=0;camera.updateProjectionMatrix()
    draw()
    return canvas.toDataURL()
   }finally{
    ;[theta,tilt,zoom]=prev;resize();draw()
   }
 }}
}
