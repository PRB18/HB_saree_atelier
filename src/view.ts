import * as T from 'three'
import {loadModel} from './model-loader'
import {placeForm} from './drape'
import {type Brief} from './domain'
import {handloom} from './handloom'
import {studio,footprint} from './studio'
import {closeups,renderCloseups,type Closeup} from './closeups'
import {cameraGuide,keepInView,zoomFocus,zoomReturn,fromScale,toScale,zoomStep,orbitDelta} from './camera'
const clamp=T.MathUtils.clamp
declare const __DRACO__:Record<string,string>
async function fromBlender(id:string){
 const packed=document.getElementById(id)!.textContent!.trim()
 const raw=atob(packed),bytes=new Uint8Array(raw.length)
 for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i)
 const ab=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 return (await loadModel(ab,{files:__DRACO__})).scene
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const fittingPitch=.112,orbitWidth=.815
export async function viewer(el:HTMLElement,failed:()=>void,notify:(z:number,spin:boolean)=>void,initial:Brief){
 const canvas=el.parentElement!.querySelector<HTMLCanvasElement>('#scene')!
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true})
 renderer.outputColorSpace=T.SRGBColorSpace
 renderer.toneMapping=T.NeutralToneMapping
 renderer.toneMappingExposure=1
 renderer.setClearColor(0x000000,0)
 const [air,dress]=await Promise.all([fromBlender('silk'),fromBlender('fitting')])
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,2,-2,.1,40)
 const stage=new T.Group();scene.add(stage);stage.add(air,dress)
 const lighting=studio(scene,renderer)
 const radius=placeForm(dress)
 const formGuide=cameraGuide(dress),airGuide=cameraGuide(air)
 const textile=handloom(air,dress,renderer.capabilities.getMaxAnisotropy())
 const floor=footprint(textile.fittedSheet)
 dress.add(floor)
 // Compile while the loading state is still visible. Let the browser
 // process events while the driver links the fitting's shader programs.
 lighting.setFitted(true)
 textile.update(initial.design,true)
 await renderer.compileAsync(dress,camera,scene)
 let fit=false,disposing=false,active=true,zoom=1,theta=0,tilt=0,spin=false,frame=0,last=0,dirty=true
 let detail=false,panX=0,panY=0
 const detailButton=document.querySelector<HTMLButtonElement>('[data-act=detail]')!
 const hint=document.querySelector<HTMLElement>('#dragHint')!
 const presets=document.querySelector<HTMLSelectElement>('#preset')!
 const gallery=document.querySelector<HTMLElement>('#closeups')!
 const buttons=Array.from(gallery.querySelectorAll('button'))
 let firstView=true,designKey='',proofKey='',proofsNeeded=false,proofTimer=0
 function scheduleProofs(){
  clearTimeout(proofTimer)
  proofTimer=window.setTimeout(()=>{proofsNeeded=true;invalidate()},100)
 }
 const gesture=document.querySelector<HTMLElement>('#gesture')!
 const scaleControl=document.querySelector<HTMLInputElement>('#scale')!
 let targetZoom=1,orbitX=0,orbitY=0,turnDrag=true
 let anchorX=0,anchorY=0
 function enlarged(){return Math.round(targetZoom*100)>100}
 function panning(){return enlarged()&&!turnDrag}
 function controls(){
   if(!enlarged())turnDrag=true
   gesture.hidden=!enlarged()
   for(const button of gesture.querySelectorAll('button')){
    const selected=String(turnDrag===(button.dataset.act==='rotate'))
    if(button.getAttribute('aria-pressed')!==selected)button.setAttribute('aria-pressed',selected)
   }
   const move=panning(),label=move?'Drag to pan':'Drag to rotate'
   if(hint.textContent!==label)hint.textContent=label
   canvas.style.cursor=move?'move':''
   scaleControl.value=String(toScale(targetZoom))
   notify(reduced.matches?zoom:visible.z,spin)
 }
 let glide:{at:number,x:number,y:number,z:number,angle:number,pitch:number}|undefined
 // The live pose can be between two presets. Take control from the
 // visible frame, including its angle, instead of jumping to the endpoint.
 let visible={x:0,y:0,z:1,angle:0,pitch:0}
 function takeOver(){
  if(glide){
   glide=undefined
   ;({x:panX,y:panY,z:zoom,angle:theta,pitch:tilt}=visible)
  }
  targetZoom=zoom
  orbitX=orbitY=anchorX=anchorY=0
 }
 function markDetail(view:string){
  detail=view!=='full'
  presets.value=view
  detailButton.setAttribute('aria-pressed',String(detail))
  buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.closeup===view)))
  detailButton.querySelector('span')!.textContent=detail?'Full view':'Detail'
 }
 function focusDetail(value:boolean,view=value?'detail':'full',animate=false){
   takeOver()
   glide=animate&&!reduced.matches?{at:performance.now(),x:panX,y:panY,z:zoom,angle:theta,pitch:tilt}:undefined
   turnDrag=true;panX=0;panY=0
   markDetail(view)
   if(animate)spin=false
   if(detail){
    spin=false;theta=0;tilt=0
    if(fit){
      const target=closeups[view as Closeup]??closeups.detail
      theta=target.yaw;zoom=target.zoom;panX=target.x;panY=target.y
    }else if(view==='pallu'){
      zoom=clamp(3.72/ratio,1.3,4.1)
      panX=-2.15;panY=-.04
    }else if(view==='corner'&&!fit){
      // Keep the knot line and both adjoining rails inside the crop.
      zoom=clamp(15.3/ratio,6.3,11.2)
      panX=-2.335;panY=.405
    }else if(view==='border'){
      zoom=7.6;panX=.09;panY=-.42
    }else{
      zoom=10.4;panX=.39;panY=-.072
    }
   }else{zoom=1;if(view==='full'){theta=tilt=0}}
   targetZoom=zoom
   if(glide){
     glide.angle=Math.atan2(Math.sin(glide.angle-theta),Math.cos(glide.angle-theta))
     glide.pitch-=tilt;glide.x-=panX;glide.y-=panY
   }
   controls()
 }
 let autoWind=!reduced.matches
 if(autoWind)textile.hanging.lift()
 let ratio=1,width=1,height=1
 const shadow=el.querySelector<HTMLElement>('.shadow')!
 const studioBox=el.parentElement!
 function verticalOffset(){return height<550&&fit ? .007 : 0}
 function project(progress=performance.now()){
   const compact=height<550
   const remain=glide&&!reduced.matches?1-T.MathUtils.smoothstep(progress-glide.at,0,520):0
   if(!remain)glide=undefined
   const mag=glide?zoom*Math.pow(glide.z/zoom,remain):zoom
   // Smoothly fill the frame as the long axis turns end-on. Include
   // the depth of the folds and the free swing in the projected extents.
   const yaw=theta+(glide?.angle??0)*remain,pitch=tilt+(glide?.pitch??0)*remain
   const x=Math.abs(Math.cos(yaw)),z=Math.abs(Math.sin(yaw))
   const across=Math.hypot(6.04*x,2.35*z)+1.02*z*x
   const depth=Math.hypot(6.04*z,1.97*x)+1.02*z*x
   const vertical=1.91*Math.abs(Math.cos(pitch))+depth*Math.abs(Math.sin(pitch))
   const open=Math.max(compact?2.48:2.22,across/ratio,vertical)
   // The posed figure (including the tilted train) projects at ~1.007
   // times its height. Retain lateral clearance through a full orbit.
   // At steep tilts, the train can project below the feet. Bound
   // its complete orbit so turning in place never changes the scale.
   const angle=pitch+(fit?fittingPitch:0)
   const tilted=fit ? 1.03*(Math.cos(angle)+orbitWidth*Math.abs(Math.sin(angle))) : 0
   const span=(fit?Math.max(radius*1.119,radius*orbitWidth/ratio,radius*tilted):open)/mag
   const offset=verticalOffset()
   // Interpolate the camera centre in projected space. The chosen patch
   // stays on screen throughout the approach, even on a deep close-up.
   const positionWeight=glide&&Math.abs(glide.z-zoom)>.001?
     (1/mag-1/zoom)/(1/glide.z-1/zoom):remain
   let cx=panX+(glide?.x??0)*positionWeight,cy=panY+(glide?.y??0)*positionWeight
   if(mag>1){
    const safe=keepInView(fit?formGuide:airGuide,yaw,angle,cx,cy,span*ratio,span)
    cx=safe.x;cy=safe.y
    if(!glide){panX=cx;panY=cy}
   }
   if(visible.z!==mag)notify(mag,spin)
   visible={x:cx,y:cy,z:mag,angle:yaw,pitch}
   camera.position.x=cx
   camera.position.y=cy-offset*span
   camera.top=span/2;camera.bottom=-span/2;camera.right=span*ratio/2;camera.left=-camera.right;camera.updateProjectionMatrix()
   if(mag<=1.17){
    shadow.style.left=50-100*cx/(span*ratio)+'%'
    shadow.style.top=(fit?50+offset*100+50*radius/span*Math.cos(angle):50+108/span)+100*cy/span+'%'
    shadow.style.transform=(fit?'translate(-50%,-50%)':'translateX(-50%)')+' scale('+mag+')'
   }
   shadow.style.opacity=mag>1.17?'0':fit?'.97':'.38'
   studioBox.classList.toggle('zoomed',mag>1.005)
   dirty=true
 }
 function resize(){
  const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return
  width=w;height=h;ratio=w/h
  if(fit){
   // Place the hem a little below the centre of the light pool. Account for
   // toolbar insets and width-limited portrait views independently.
   const height=Math.min(h/1.119,w/orbitWidth)
   const hem=el.offsetTop+(h+height)/2
   studioBox.style.setProperty('--plate',100*hem/(.914*studioBox.clientHeight)+'%')
   shadow.style.width=height*.61+'px'
  }else shadow.style.width=''
  // Fit to the unobstructed inner frame, then extend the same projection
  // under the toolbars. No buffer resize or change of scale during a pinch.
  const sw=studioBox.clientWidth,sh=studioBox.clientHeight
  camera.setViewOffset(w,h,-el.offsetLeft,-el.offsetTop,sw,sh)
  renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.35),sw<700?2:1.75,Math.sqrt(1650000/(sw*sh))))
  renderer.setSize(sw,sh,false);project();invalidate()
 }
 function draw(){
  // A dolly or pan only moves the camera. Reuse the key's depth map
  // until the form turns, or a detail camera changes the stage pose.
  const pitch=visible.pitch+(fit?fittingPitch:0)
  const turned=stage.rotation.x!==pitch||stage.rotation.y!==visible.angle
  stage.rotation.set(pitch,visible.angle,0)
  if(fit&&proofsNeeded){
   floor.visible=false
   renderer.shadowMap.autoUpdate=true
   renderCloseups(renderer,scene,stage,fittingPitch,buttons)
   proofsNeeded=false
  }
  renderer.shadowMap.needsUpdate=fit&&(turned||renderer.shadowMap.autoUpdate||renderer.shadowMap.needsUpdate)
  renderer.shadowMap.autoUpdate=false
  floor.visible=fit&&stage.rotation.x>.01
  renderer.render(scene,camera);dirty=false
 }
 function scheduleFrame(){
  if(!frame&&!disposing&&active&&!document.hidden)frame=requestAnimationFrame(loop)
 }
 function loop(now:number){
  frame=0
  if(disposing||!active||document.hidden)return
  // Limit unattended turns to 60 Hz and quiet cloth motion to 30 Hz.
  // User gestures and camera transitions always get the next frame.
  const interacting=dirty||glide||orbitX||orbitY||targetZoom!==zoom||pointers.size
  if(last&&!interacting&&now-last<(spin?16:32)){scheduleFrame();return}
  const dt=last?clamp((now-last)/1000,0,.05):1/60;last=now
  const zooming=targetZoom!==zoom
  if(zooming)applyZoom(Math.abs(targetZoom-zoom)<.002||reduced.matches?targetZoom:
    Math.exp(T.MathUtils.damp(Math.log(zoom),Math.log(targetZoom),27,dt)))
  const oldX=theta,oldY=tilt
  if(orbitX||orbitY){
    // Integrate deltas, keeping the requested angle independent of frame rate.
    const follow=reduced.matches||Math.abs(orbitX)+Math.abs(orbitY)<.0005?1:1-Math.exp(-28*dt)
    theta+=orbitX*follow;tilt+=orbitY*follow;if(fit)tilt=clamp(tilt,-.54,.58)
    orbitX*=1-follow;orbitY*=1-follow;dirty=true
  }
  if(spin){theta+=dt*(fit?.245:.36);dirty=true}
  const dx=theta-oldX,dy=tilt-oldY
  // Centre laterally as a close-up turns. Preserve the inspection height.
  if(dx&&zoom>1)panX*=Math.exp(-Math.abs(dx)*1.5)
  if(glide||zooming||dirty||dy||dx)project(now)
  if(autoWind){
   if(fit)textile.motion.advance(dt,dx,dy,true)
   else{
    textile.hanging.advance(dt,dx,dy)
    textile.hanging.breathe(dt)
   }
   dirty=true
  }
  if(dirty)draw()
  if(glide||orbitX||orbitY||targetZoom!==zoom||spin||autoWind)scheduleFrame()
  else last=0
 }
 function invalidate(){dirty=true;scheduleFrame()}
 function update(b:Brief,mannequin:boolean){
   const changed=fit!==mannequin
   const key=JSON.stringify(b.design)
   if(!changed&&designKey===key)return
   designKey=key
   textile.update(b.design,mannequin)
   if(changed||firstView)lighting.setFitted(mannequin)
   if(changed){
    renderer.shadowMap.needsUpdate=mannequin
    fit=mannequin;theta=0;tilt=0;spin=false
    presets.querySelector<HTMLOptionElement>('[value=corner]')!.hidden=fit
    textile.motion.rest();textile.hanging.rest();focusDetail(false)
   }
   firstView=false
   gallery.hidden=!fit
   if(fit&&key!==proofKey){proofKey=key;scheduleProofs()}
   studioBox.classList.toggle('fitted',fit)
   dress.visible=fit;air.visible=!fit
   shadow.classList.toggle('small',fit)
   if(changed)resize();else invalidate()
 }
 function action(kind:string){
   if(glide&&!['pause','detail','reset'].includes(kind))takeOver()
   const beforeYaw=theta,beforeTilt=tilt
   if(kind==='detail')focusDetail(!detail,detail?'full':'detail',true)
   if(kind==='plus'||kind==='minus'||kind==='fit'){
    spin=false;orbitX=orbitY=anchorX=anchorY=0
    if(kind==='fit'&&zoom<=1)panX=panY=0
    requestZoom(kind==='fit'?1:zoomStep(targetZoom,kind==='plus'))
   }
   if(kind==='pan'||kind==='rotate'){
    turnDrag=kind==='rotate';spin=false;orbitX=orbitY=0
   }
   if(kind==='spin'){
    spin=!spin
    if(spin)turnDrag=true
   }
   if(kind==='reset'){takeOver();spin=false;theta=tilt=0;if(!fit)textile.hanging.rest();focusDetail(false)}
   if(panning()&&['left','right','up','down'].includes(kind)){
     pan((kind==='left'?1:kind==='right'?-1:0)*64,(kind==='up'?1:kind==='down'?-1:0)*64)
   }else if(kind==='left'||kind==='right'){spin=false;theta+=(kind==='right'?1:-1)*Math.PI/8;if(enlarged())panX*=Math.exp(-Math.PI/8*1.5)}
   else if(kind==='up'||kind==='down'){spin=false;tilt+=(kind==='up'?1:-1)*Math.PI/8;if(fit)tilt=clamp(tilt,-.54,.58)}
   if(!fit&&autoWind&&!panning()&&['left','right','up','down'].includes(kind))
    textile.hanging.advance(0,theta-beforeYaw,tilt-beforeTilt)
   if(kind==='pause'){
    autoWind=!autoWind
    if(!autoWind)textile.motion.rest()
    else if(!fit)textile.hanging.lift()
   }
   controls();invalidate()
   return autoWind
 }
 function pan(x:number,y:number){
   const scale=(camera.top-camera.bottom)/height
   const limit=zoom<=1?Math.min(fit?radius*.09:.65,(camera.top-camera.bottom)*.085):fit?radius/2:.65
   panX-=x*scale
   panY=clamp(panY+y*scale,-limit,limit)
   dirty=true
 }
 const abort=new AbortController();const opts={signal:abort.signal}
 scaleControl.addEventListener('keydown',e=>{
   const key=e.key
   if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(key))return
   e.preventDefault()
   if(key==='End'){
    scaleControl.value=scaleControl.max
    scaleControl.dispatchEvent(new Event('input'))
   }else action(key==='Home'?'fit':key==='ArrowUp'||key==='ArrowRight'?'plus':'minus')
 },opts)
 scaleControl.addEventListener('input',()=>{
   if(glide)takeOver()
   spin=false;orbitX=orbitY=anchorX=anchorY=0
   const value=scaleControl.valueAsNumber
   requestZoom(Math.abs(value)<.15?1:fromScale(value),true)
   controls();invalidate()
 },opts)
 for(const button of buttons)button.addEventListener('click',()=>{
  const name=button.dataset.closeup!
  const enter=presets.value!==name
  focusDetail(enter,enter?name:'full',true);invalidate()
 },opts)
 // Stop the turn even when the first touch is a swatch or a studio control.
 function interrupt(e:Event){
  if(e.target!==canvas)lastTap=undefined
  if(!spin||(e.target instanceof Element&&e.target.closest('[data-act=spin]')))return
  if(e instanceof KeyboardEvent&&e.target===canvas&&e.key===' ')return
  spin=false;controls()
 }
 document.addEventListener('pointerdown',interrupt,opts)
 document.addEventListener('keydown',interrupt,opts)
 presets.addEventListener('change',()=>{focusDetail(presets.value!=='full',presets.value,true);invalidate()},opts)
 function applyZoom(next:number){
  const base=(camera.top-camera.bottom)*visible.z/height
  const weight=zoomReturn(zoom,next)
  const focus=zoomFocus(panX*weight,panY*weight,base/Math.max(1,zoom),base/next,
    next>zoom?anchorX:0,next>zoom?anchorY:0)
  panX=next<=1?0:focus.x;panY=next<=1?0:focus.y
  zoom=next;dirty=true
 }
 // On empty velvet, pick the nearest edge once, before the move. A
 // constraint applied only after a large zoom makes the subject lurch.
 function subjectAt(x:number,y:number){
  const span=camera.top-camera.bottom
  return keepInView(fit?formGuide:airGuide,visible.angle,visible.pitch+(fit?fittingPitch:0),
    visible.x+x*span/height,visible.y-y*span/height,span*ratio,span,.009)
 }
 function requestZoom(next:number,instant=false){
  targetZoom=clamp(next,.6,12)
  // Keep sub-percent trackpad and pinch deltas until the end of the
  // gesture. Rounding each small event creates a dead zone around 1x.
  if(Math.abs(targetZoom-1)<1e-7)targetZoom=1
  if(detail&&!enlarged())markDetail('full')
  if(instant||reduced.matches)applyZoom(targetZoom)
 }
 function zoomAt(factor:number,x:number,y:number){
  if(glide)takeOver()
  spin=false
  const rect=el.getBoundingClientRect()
  anchorX=x-rect.left-rect.width/2
  anchorY=y-rect.top-rect.height*(.5-verticalOffset())
  if(factor>1){
   const focus=subjectAt(anchorX,anchorY),pixels=height/(camera.top-camera.bottom)
   anchorX=(focus.x-visible.x)*pixels
   anchorY=(visible.y-focus.y)*pixels
  }
  requestZoom(targetZoom*factor)
  controls();invalidate()
 }
 function wheel(e:WheelEvent){
  if(!e.deltaY&&!e.deltaX)return
  e.preventDefault()
  const unit=e.deltaMode===WheelEvent.DOM_DELTA_LINE?16:e.deltaMode===WheelEvent.DOM_DELTA_PAGE?height:1
  // Resolve the dominant trackpad axis before converting wheel units.
  // A horizontal swipe never changes magnification.
  if(!e.ctrlKey&&Math.abs(e.deltaX)>Math.abs(e.deltaY)){
   if(glide)takeOver()
   spin=false
   if(panning())pan(-e.deltaX*unit,0)
   else orbitX-=orbitDelta(e.deltaX*unit,width,zoom)
   controls();invalidate();return
  }
  const amount=e.deltaY*unit*(e.ctrlKey ? .01 : .0018)
  const factor=Math.exp(-clamp(amount,-.6,.6))
  if(e.currentTarget===canvas)zoomAt(factor,e.clientX,e.clientY)
  else{
   if(glide)takeOver()
   spin=false;orbitX=orbitY=anchorX=anchorY=0
   requestZoom(targetZoom*factor);controls();invalidate()
  }
 }
 canvas.addEventListener('wheel',wheel,{...opts,passive:false})
 scaleControl.parentElement!.addEventListener('wheel',wheel,{...opts,passive:false})
 const pointers=new Map<number,PointerEvent>()
 function pair(){
  const [a,b]=pointers.values()
  return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,
    distance:Math.max(8,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
 }
 let pinchStart:ReturnType<typeof pair>&{z:number,cx:number,cy:number,scale:number}
 let press:PointerEvent|undefined,lastTap:PointerEvent|undefined
 let pinched=false,axis:'x'|'y'|'free'|undefined,offAxis=0
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||pointers.size>=2)return
  takeOver()
  axis=undefined;offAxis=0
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)
  pinched=pointers.size===2
  press=pinched?undefined:e
  if(pinched){
   lastTap=undefined
   const start=pair(),rect=el.getBoundingClientRect()
   pinchStart={...start,z:zoom,cx:panX,cy:panY,scale:(camera.top-camera.bottom)/height}
   anchorX=start.x-rect.left-width/2
   anchorY=start.y-rect.top-height*(.5-verticalOffset())
  }
  spin=false;controls()
 },opts)
 canvas.addEventListener('pointermove',e=>{
  const previous=pointers.get(e.pointerId)
  if(!previous)return
  pointers.set(e.pointerId,e)
  if(press&&Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY)>6)press=undefined
  let dx=e.clientX-previous.clientX,dy=e.clientY-previous.clientY
  if(pointers.size===2){
   // Derive both translation and scale from a single snapshot. Finger
   // events arrive separately, and accumulating their ratios drifts when
   // two fingers translate together, especially at the zoom limits.
   const start=pinchStart,now=pair()
   zoom=targetZoom=clamp(start.z*now.distance/start.distance,.6,12)
   const weight=zoomReturn(start.z,zoom)
   const focus=zoomFocus(start.cx*weight,start.cy*weight,start.scale,start.scale*start.z/zoom,
    zoom>start.z?anchorX:0,zoom>start.z?anchorY:0,now.x-start.x,now.y-start.y)
   panX=zoom<=1?0:focus.x;panY=zoom<=1?0:focus.y
   if(detail&&!enlarged())markDetail('full')
   controls();invalidate()
   return
  }
  // Lifting the second finger shouldn't turn the last pinch movement
  // into an orbit. Start a new turn with a fresh one-finger gesture.
  if(pinched)return
  if(panning()||(enlarged()&&e.altKey))pan(dx,dy)
  else{
   // A nearly horizontal swipe shouldn't slowly push the train off the
   // floor. Let diagonal drags and explicit Shift tilts use both axes.
   if(!e.shiftKey){
    if(!axis){
     const threshold=e.pointerType==='touch'?5:3
     if(Math.hypot(dx,dy)<threshold){pointers.set(e.pointerId,previous);return}
     axis=Math.abs(dx)>2*Math.abs(dy)?'x':Math.abs(dy)>2*Math.abs(dx)?'y':'free'
    }
    // Release the initial lock when the user deliberately changes
    // direction mid-drag. Small deviations continue to be ignored.
    if(axis!=='free'){
     const lateral=axis==='x'?dy:dx,along=axis==='x'?dx:dy
     offAxis=Math.abs(lateral)>Math.abs(along)?offAxis+lateral:0
     if(Math.abs(offAxis)>10){axis=axis==='x'?'y':'x';offAxis=0}
    }
    if(axis==='x')dy=0
    if(axis==='y')dx=0
   }
   orbitX+=orbitDelta(dx,width,zoom)
   if(e.shiftKey)orbitY+=dy*(fit ? .005 : 5.4/height)
   else if(dy)pan(0,dy)
  }
  invalidate()
 },opts)
 function release(e:PointerEvent){
  if(!pointers.delete(e.pointerId))return
  if(!pointers.size)pinched=false
  if(e.type==='pointerup'&&press&&e.timeStamp-press.timeStamp<340){
   if(lastTap&&lastTap.pointerType===e.pointerType&&e.timeStamp-lastTap.timeStamp<330&&
      Math.hypot(e.clientX-lastTap.clientX,e.clientY-lastTap.clientY)<24){
    lastTap=undefined
    if(enlarged())action('fit')
    else{
     const rect=el.getBoundingClientRect()
     const focus=subjectAt(e.clientX-rect.left-width/2,e.clientY-rect.top-height*(.5-verticalOffset()))
     glide=reduced.matches?undefined:{at:performance.now(),z:zoom,x:panX-focus.x,y:panY-focus.y,angle:0,pitch:0}
     panX=focus.x;panY=focus.y;targetZoom=zoom=3
     turnDrag=true;controls();invalidate()
    }
   }else lastTap=e
  }else lastTap=undefined
  press=undefined
 }
 canvas.addEventListener('pointerup',release,opts)
 canvas.addEventListener('pointercancel',release,opts)
 canvas.addEventListener('lostpointercapture',release,opts)
 function cancelGesture(){pointers.clear();pinched=false;press=lastTap=undefined;axis=undefined;orbitX=orbitY=0;last=0}
 window.addEventListener('blur',cancelGesture,opts)
 canvas.addEventListener('keydown',e=>{const a=({ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down','+':'plus','=':'plus','-':'minus',Home:'reset',' ':'spin'} as Record<string,string>)[e.key];if(a){e.preventDefault();action(a)}},opts)
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;failed()},opts)
 const io=new IntersectionObserver(([entry])=>{active=entry.isIntersecting;last=0;invalidate()});io.observe(el)
 const ro=new ResizeObserver(resize);ro.observe(el);ro.observe(studioBox)
 document.addEventListener('visibilitychange',()=>{cancelGesture();invalidate()},opts)
 reduced.addEventListener('change',()=>{autoWind=!reduced.matches;textile.motion.rest();textile.hanging.rest();spin=false;controls();invalidate()},opts)
 camera.position.set(0,0,7);camera.lookAt(0,0,0);resize()
 controls()
 function dispose(){
  disposing=true;abort.abort();cancelAnimationFrame(frame);io.disconnect();ro.disconnect()
  stage.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
  clearTimeout(proofTimer)
  floor.material.map?.dispose();floor.material.dispose();textile.dispose();lighting.dispose()
  renderer.dispose()
 }
 function finishForm(bronze:boolean){
  textile.finishForm(bronze);scheduleProofs();invalidate()
 }
 return {update,action,finishForm,dispose,stats:()=>renderer.info.render,shot:()=>{
   takeOver()
   const prev=[theta,tilt,zoom]
   try{
    theta=0;tilt=0;zoom=1
    camera.clearViewOffset();renderer.setPixelRatio(1);renderer.setSize(720,1120,false)
    camera.top=radius*.56;camera.bottom=-camera.top
    camera.right=camera.top*720/1120;camera.left=-camera.right
    camera.position.x=.12;camera.position.y=0;camera.updateProjectionMatrix()
    const pose=visible
    visible={x:0,y:0,z:1,angle:0,pitch:0}
    try{draw()}finally{visible=pose}
    return canvas.toDataURL()
   }finally{
    ;[theta,tilt,zoom]=prev;resize();draw()
   }
 }}
}
