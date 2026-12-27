import * as T from 'three'
import {loadModel} from './model-loader'
import {placeForm} from './drape'
import {type Brief} from './domain'
import {handloom} from './handloom'
import {studio,footprint} from './studio'
const clamp=T.MathUtils.clamp
declare const __DRACO__:Record<string,string>
async function fromBlender(id:string){
 const packed=document.getElementById(id)!.textContent!.trim()
 const bytes=Uint8Array.from(atob(packed),c=>c.charCodeAt(0))
 const ab=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 return (await loadModel(ab,{files:__DRACO__})).scene
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const mobile=matchMedia('(max-width:900px), (pointer:coarse) and (orientation:landscape) and (max-height:500px)')
const fittingPitch=.065,orbitWidth=.71
export async function viewer(el:HTMLElement,failed:()=>void,notify:(z:number,spin:boolean)=>void){
 const canvas=el.querySelector('canvas')!
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true})
 renderer.outputColorSpace=T.SRGBColorSpace
 renderer.toneMapping=T.NeutralToneMapping
 renderer.toneMappingExposure=1
 renderer.setClearColor(0x000000,0)
 const [air,dress]=await Promise.all([fromBlender('silk'),fromBlender('fitting')])
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,2,-2,.1,40)
 const stage=new T.Group();scene.add(stage);stage.add(air,dress)
 const disposeStudio=studio(scene,renderer)
 const radius=placeForm(dress)
 const textile=handloom(air,dress,renderer.capabilities.getMaxAnisotropy())
 const floor=footprint(textile.fittedSheet)
 dress.add(floor)
 let fabricSpin=!reduced.matches
 let fit=false,disposing=false,active=true,zoom=1,theta=0,tilt=0,spin=fabricSpin,frame=0,last=0,dirty=true
 let detail=false,panX=0,panY=0
 const detailButton=document.querySelector<HTMLButtonElement>('[data-act=detail]')!
 const hint=document.querySelector<HTMLElement>('#dragHint')!
 const presets=document.querySelector<HTMLSelectElement>('#preset')!
 let targetZoom=1,orbitX=0,orbitY=0
 function panning(){return detail||Math.round(targetZoom*100)>100}
 function controls(){
   const move=panning(),label=move?'Drag to pan':'↔ Rotate · ↕ Move'
   if(hint.textContent!==label)hint.textContent=label
   canvas.style.cursor=move?'move':''
   notify(targetZoom,spin)
 }
 let glide:{at:number,x:number,y:number,z:number,angle:number,pitch:number}|undefined
 function focusDetail(value:boolean,view=value?'detail':'full',animate=false){
   glide=animate&&!reduced.matches?{at:performance.now(),x:panX,y:panY,z:zoom,angle:theta,pitch:tilt}:undefined
   orbitX=orbitY=0;detail=value;panX=0;panY=0
   presets.value=view
   if(detail){
    spin=false;theta=0;tilt=0
    if(view==='pallu'){
      theta=fit?Math.PI+.035:0;zoom=fit?1.51:clamp(3.72/ratio,1.3,4.1)
      panX=fit?-.162:-2.15;panY=fit?-.34:-.04
    }else if(view==='corner'&&!fit){
      // Keep the knot line and both adjoining rails inside the crop.
      zoom=clamp(15.3/ratio,6.3,11.2)
      panX=-2.335;panY=.405
    }else if(view==='border'){
      zoom=fit?6.05:7.6
      panX=fit?-.098:.09;panY=fit?-.439*radius:-.42
    }else{
      zoom=fit?8.55:10.4
      panX=fit?-.052:.39;panY=fit?.349*radius:-.072
    }
   }else{zoom=1;if(view==='full'){theta=tilt=0}}
   targetZoom=zoom
   if(glide){
     glide.angle=Math.atan2(Math.sin(glide.angle-theta),Math.cos(glide.angle-theta))
     glide.pitch-=tilt;glide.x-=panX;glide.y-=panY
   }
   detailButton.setAttribute('aria-pressed',String(detail))
   detailButton.querySelector('span')!.textContent=detail?'Full view':'Detail'
   controls()
 }
 let autoWind=!reduced.matches
 if(autoWind)textile.hanging.lift()
 let ratio=1
 const shadow=el.querySelector<HTMLElement>('.shadow')!
 function verticalOffset(){return el.clientHeight<550&&fit&&!detail ? .007 : 0}
 function project(progress=performance.now()){
   const compact=el.clientHeight<550
   const remain=glide&&!reduced.matches?1-T.MathUtils.smoothstep(progress-glide.at,0,520):0
   if(!remain)glide=undefined
   const mag=glide?zoom*Math.pow(glide.z/zoom,remain):zoom
   if(glide){stage.rotation.y=theta+glide.angle*remain;stage.rotation.x=tilt+glide.pitch*remain}
   // Smoothly fill the frame as the long axis turns end-on. Include
   // the depth of the folds and the free swing in the projected extents.
   const yaw=glide?stage.rotation.y:theta,pitch=glide?stage.rotation.x:tilt
   const x=Math.abs(Math.cos(yaw)),z=Math.abs(Math.sin(yaw))
   const across=Math.hypot(6.04*x,2.35*z)+1.02*z*x
   const depth=Math.hypot(6.04*z,1.97*x)+1.02*z*x
   const vertical=1.91*Math.abs(Math.cos(pitch))+depth*Math.abs(Math.sin(pitch))
   const open=detail&&!glide?Math.max(2.22,6.04/ratio):Math.max(compact?2.48:2.22,across/ratio,vertical)
   // The posed figure (including the tilted train) projects at ~1.007
   // times its height. Retain lateral clearance through a full orbit.
   // At steep mobile tilts, the train can project below the feet. Bound
   // its complete orbit so turning in place never changes the scale.
   const angle=pitch+fittingPitch
   const tilted=fit&&mobile.matches ? 1.03*(Math.cos(angle)+orbitWidth*Math.abs(Math.sin(angle))) : 0
   const span=(fit?Math.max(radius*1.119,radius*orbitWidth/ratio,radius*tilted):open)/mag
   const offset=verticalOffset()
   camera.position.x=panX+(glide?.x??0)*remain
   camera.position.y=panY+(glide?.y??0)*remain-offset*span
   camera.top=span/2;camera.bottom=-span/2;camera.right=span*ratio/2;camera.left=-camera.right;camera.updateProjectionMatrix()
   shadow.style.left=50-100*panX/(span*ratio)+'%'
   shadow.style.top=(fit?49.2+offset*100+50*radius/span:50+108/span)+100*panY/span+'%'
   shadow.style.transform='translateX(-50%) scale('+zoom+')'
   shadow.style.opacity=zoom>1.17?'0':fit?'.63':'.38'
   el.parentElement!.classList.toggle('zoomed',zoom>1.17)
   dirty=true
 }
 function resize(){
  const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return
  ratio=w/h;renderer.setPixelRatio(Math.min(devicePixelRatio,w<700?1.55:1.75,Math.sqrt(1650000/(w*h))));renderer.setSize(w,h,false);project();invalidate()
 }
 function draw(){
  if(!glide){stage.rotation.y=theta;stage.rotation.x=tilt}
  stage.rotation.x+=fit?fittingPitch:0
  floor.visible=fit&&stage.rotation.x>.01
  renderer.render(scene,camera);dirty=false
 }
 function loop(now:number){
  frame=0
  if(disposing||!active||document.hidden)return
  const dt=last?clamp((now-last)/1000,0,.05):0;last=now
  if(targetZoom!==zoom){
   zoom=Math.abs(targetZoom-zoom)<.003||reduced.matches?targetZoom:T.MathUtils.damp(zoom,targetZoom,21,dt)
   project()
  }
  const oldX=theta,oldY=tilt
  if(orbitX||orbitY){
    // Integrate deltas, keeping the requested angle independent of frame rate.
    const follow=reduced.matches||Math.abs(orbitX)+Math.abs(orbitY)<.0005?1:1-Math.exp(-36*dt)
    theta+=orbitX*follow;tilt+=orbitY*follow;if(fit)tilt=clamp(tilt,-.54,.58)
    orbitX*=1-follow;orbitY*=1-follow;dirty=true
  }
  if(spin){theta+=dt*.46;dirty=true}
  const dx=theta-oldX,dy=tilt-oldY
  if(autoWind){
   if(fit)textile.motion.advance(dt,dx,dy,true)
   else{
    textile.hanging.advance(dt,dx,dy)
    textile.hanging.breathe(dt)
   }
   dirty=true
  }
  if(glide||(!fit&&(dx||dy))||(fit&&mobile.matches&&dy))project(now)
  if(dirty)draw()
  if(glide||orbitX||orbitY||targetZoom!==zoom||spin||autoWind)invalidate()
  else last=0
 }
 function invalidate(){dirty=true;if(!frame&&!disposing&&active&&!document.hidden)frame=requestAnimationFrame(loop)}
 function update(b:Brief,mannequin:boolean){
   textile.update(b.design,mannequin)
   if(fit!==mannequin){
    if(!fit)fabricSpin=spin
    fit=mannequin;theta=0;tilt=0;spin=!fit&&fabricSpin
    presets.querySelector<HTMLOptionElement>('[value=corner]')!.hidden=fit
    textile.motion.rest();textile.hanging.rest();focusDetail(false)
   }
   el.parentElement!.classList.toggle('fitted',fit)
   dress.visible=fit;air.visible=!fit
   shadow.classList.toggle('small',fit);project();invalidate()
 }
 function action(kind:string){
   const beforeYaw=theta,beforeTilt=tilt
   if(kind==='detail')focusDetail(!detail,detail?'full':'detail',true)
   if(kind==='plus'||kind==='minus'){
    targetZoom=clamp(Math.round(10*targetZoom)+(kind==='plus'?2:-2),6,120)/10
    if(reduced.matches)zoom=targetZoom
    if(detail&&targetZoom<=1)focusDetail(false)
   }
   if(kind==='spin'){if(detail)focusDetail(false);spin=!spin}
   if(kind==='reset'){spin=false;theta=tilt=0;if(!fit)textile.hanging.rest();focusDetail(false)}
   if(panning()&&['left','right','up','down'].includes(kind)){
     pan((kind==='left'?1:kind==='right'?-1:0)*64,(kind==='up'?1:kind==='down'?-1:0)*64)
   }else if(kind==='left'||kind==='right'){spin=false;theta+=(kind==='right'?1:-1)*Math.PI/8}
   else if(kind==='up'||kind==='down'){spin=false;tilt+=(kind==='up'?1:-1)*Math.PI/8;if(fit)tilt=clamp(tilt,-.54,.58)}
   if(!fit&&autoWind&&!panning()&&['left','right','up','down'].includes(kind))
    textile.hanging.advance(0,theta-beforeYaw,tilt-beforeTilt)
   if(kind==='pause'){
    autoWind=!autoWind
    if(!autoWind)textile.motion.rest()
    else if(!fit)textile.hanging.lift()
   }
   project();controls();invalidate()
   return autoWind
 }
 function pan(x:number,y:number,scale=(camera.top-camera.bottom)/canvas.clientHeight){
   const half=fit?radius/2:Math.max(.52,scale*canvas.clientHeight*.32)
   // At macro zoom leave room for both the knot line and the endpiece.
   panX=clamp(panX-x*scale,fit?-.50:Math.min(-2.39,-2.67+scale*canvas.clientWidth/2),fit?.5:2.70)
   panY=clamp(panY+y*scale,-half,half)
   project()
 }
 const abort=new AbortController();const opts={signal:abort.signal}
 presets.addEventListener('change',()=>{focusDetail(presets.value!=='full',presets.value,true);project();invalidate()},opts)
 // Scale about the old cursor or pinch midpoint, then follow its movement.
 // The orthographic camera uses one world-units-per-pixel scale for both axes.
 function zoomAt(factor:number,x:number,y:number,dx=0,dy=0){
  spin=false;orbitX=orbitY=0
  if(glide){glide=undefined;project()}
  const next=clamp(zoom*factor,.6,12),change=next/zoom
  const exitDetail=detail&&next<=1
  if(exitDetail)focusDetail(false)
  zoom=targetZoom=next
  if(exitDetail)project()
  else{
   const rect=canvas.getBoundingClientRect()
   const scale=(camera.top-camera.bottom)/rect.height/change
   const ax=x-rect.left-rect.width/2,ay=y-rect.top-rect.height*(.5-verticalOffset())
   pan(dx-ax*(change-1),dy-ay*(change-1),scale)
  }
  controls();invalidate()
 }
 canvas.addEventListener('wheel',e=>{
  if(!e.deltaY)return
  e.preventDefault()
  const unit=e.deltaMode===WheelEvent.DOM_DELTA_LINE?16:e.deltaMode===WheelEvent.DOM_DELTA_PAGE?canvas.clientHeight:1
  const amount=e.deltaY*unit*(e.ctrlKey ? .01 : .0018)
  zoomAt(Math.exp(-clamp(amount,-.6,.6)),e.clientX,e.clientY)
 },{...opts,passive:false})
 const pointers=new Map<number,PointerEvent>()
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||pointers.size>=2)return
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)
  spin=false;controls()
 },opts)
 canvas.addEventListener('pointermove',e=>{
  const previous=pointers.get(e.pointerId)
  if(!previous)return
  pointers.set(e.pointerId,e)
  const dx=e.clientX-previous.clientX,dy=e.clientY-previous.clientY
  if(pointers.size===2){
   const other=[...pointers.values()].find(p=>p.pointerId!==e.pointerId)!
   const distance=(p:PointerEvent)=>Math.max(8,Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY))
   zoomAt(distance(e)/distance(previous),(previous.clientX+other.clientX)/2,(previous.clientY+other.clientY)/2,dx/2,dy/2)
   return
  }
  if(panning())pan(dx,dy)
  else{
   orbitX+=dx*5.4/canvas.clientWidth
   if(e.shiftKey)orbitY+=dy*(fit ? .005 : 5.4/canvas.clientHeight)
   else if(dy)pan(0,dy)
  }
  invalidate()
 },opts)
 function release(e:PointerEvent){pointers.delete(e.pointerId)}
 canvas.addEventListener('pointerup',release,opts)
 canvas.addEventListener('pointercancel',release,opts)
 canvas.addEventListener('lostpointercapture',release,opts)
 window.addEventListener('blur',()=>pointers.clear(),opts)
 canvas.addEventListener('keydown',e=>{const a=({ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down','+':'plus','=':'plus','-':'minus',Home:'reset',' ':'spin'} as Record<string,string>)[e.key];if(a){e.preventDefault();action(a)}},opts)
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;failed()},opts)
 const io=new IntersectionObserver(([entry])=>{active=entry.isIntersecting;last=0;invalidate()});io.observe(el)
 const ro=new ResizeObserver(resize);ro.observe(el)
 document.addEventListener('visibilitychange',()=>{last=0;invalidate()},opts)
 reduced.addEventListener('change',()=>{autoWind=!reduced.matches;textile.motion.rest();textile.hanging.rest();fabricSpin=spin=false;controls();invalidate()},opts)
 camera.position.set(0,0,7);camera.lookAt(0,0,0);resize()
 controls()
 function dispose(){
  disposing=true;abort.abort();cancelAnimationFrame(frame);io.disconnect();ro.disconnect()
  stage.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
  floor.material.map?.dispose();floor.material.dispose();textile.dispose();disposeStudio()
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
