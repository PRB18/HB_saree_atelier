import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/examples/jsm/loaders/DRACOLoader.js'
import {placeForm} from './drape'
import {patterns} from './weave'
import {previewDims,type Brief} from './domain'

import {breezeField} from './wind'
import {vertex,fragment} from './silk'
const rgb=(h:string)=>new T.Color(h)
const clamp=T.MathUtils.clamp
declare const __DRACO__:Record<string,string>
async function fromBlender(id:string){
 const packed=document.getElementById(id)!.textContent!.trim()
 const bytes=Uint8Array.from(atob(packed),c=>c.charCodeAt(0))
 const ab=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const loader=new GLTFLoader()
 if(id!=='fitting')return (await loader.parseAsync(ab,'')).scene
 const manager=new T.LoadingManager().setURLModifier(url=>__DRACO__[url]??url)
 const decoder=new DRACOLoader(manager).setWorkerLimit(2)
 try{return (await loader.setDRACOLoader(decoder).parseAsync(ab,'')).scene}
 finally{decoder.dispose()}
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
 // The original fabric shader still expects the depth uniforms.
 const depth=new T.WebGLRenderTarget(1024,1024,{depthTexture:new T.DepthTexture(1024,1024)})
 const lamp=new T.OrthographicCamera(-.83,.83,1.12,-1.12,.6,5.2)
 lamp.position.set(-.58,.88,1.17).normalize().multiplyScalar(3)
 lamp.lookAt(0,0,0);lamp.updateMatrixWorld(true)
 const wind=breezeField()
 const common={windMap:{value:wind.texture},depthMap:{value:depth.depthTexture},toLamp:{value:new T.Matrix4().multiplyMatrices(lamp.projectionMatrix,lamp.matrixWorldInverse)},
 hemLength:{value:1},trainRatio:{value:1},hipRatio:{value:1},hue:{value:rgb('#13615d')},metal:{value:rgb('#f2ca76')},textile:{value:new T.Vector3(1,1,1)},width:{value:.098},
 motif:{value:null as T.Texture|null},trim:{value:null as T.Texture|null},brocade:{value:null as T.Texture|null},
 breeze:{value:1},clothLength:{value:1},span:{value:1}}

 const cloth:T.ShaderMaterial[]=[]
 const glints=new T.MeshStandardMaterial({color:0xab7433,roughness:.34,metalness:.51})

 // The fitting GLB retains its plain clay surfaces through shape approval.
 air.traverse(o=>{
  if(!(o instanceof T.Mesh))return

  o.material.dispose()
  const k=classify[o.name]??8
  if(o.name==='Base'){o.material=glints;return}
  o.geometry.setAttribute('cut',o.geometry.attributes.uv1??o.geometry.attributes.uv)
  o.geometry.setAttribute('crease',new T.BufferAttribute(new Float32Array(o.geometry.attributes.position.count),1))
  const mat=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:o.geometry.hasAttribute("color"),uniforms:{...common,part:{value:k},floating:{value:o.parent===air?1:0}},vertexShader:vertex,fragmentShader:fragment})
  o.material=mat;cloth.push(mat)
 })
 let prevKey='',fit=false,disposing=false,active=true,zoom=1,theta=0,tilt=0,spin=false,frame=0,last=0,dirty=true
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
 const radius=placeForm(dress)
 let ratio=1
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
  renderer.render(scene,camera);dirty=false
 }
 function loop(now:number){
  frame=0
  if(disposing||!active||document.hidden)return
  const dt=last?Math.min(.05,(now-last)/1000):0;last=now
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
  if(glide||orbitX||orbitY||targetZoom!==zoom||spin||(!fit&&autoWind))invalidate()
 }
 function invalidate(){dirty=true;if(!frame&&!disposing&&active&&!document.hidden)frame=requestAnimationFrame(loop)}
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
   common.breeze.value=[.87,.48,1.14,1.54][d.fabric]
   if(fit!==mannequin){fit=mannequin;theta=0;tilt=0;spin=false;focusDetail(false)}
   dress.visible=fit;air.visible=!fit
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
  wind.texture.dispose();depth.dispose()
  renderer.dispose()
 }
 return {update,action,dispose,stats:()=>renderer.info.render,shot:()=>{
   glide=undefined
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
