import * as T from 'three'
import {floatingSheet,frameSheet} from './cascade'
import hangingPose from '../assets/flight.npy'
import {loadModel} from './model-loader'
import {placeForm} from './drape'
import {type Brief} from './domain'
import {handloom} from './handloom'
import {studio,footprint,silkCast} from './studio'
import {closeups,renderCloseups,type Closeup} from './closeups'
import {cameraGuide,frameCentre,constrainPan,zoomFocus,zoomReturn,fromScale,toScale,zoomStep,orbitDelta} from './camera'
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
export async function viewer(el:HTMLElement,failed:()=>void,notify:(z:number,spin:boolean)=>void,initial:Brief,editAt:(x:number,y:number)=>void){
 const canvas=el.parentElement!.querySelector<HTMLCanvasElement>('#scene')!
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true})
 renderer.outputColorSpace=T.SRGBColorSpace
 renderer.toneMapping=T.NeutralToneMapping
 renderer.toneMappingExposure=1
 renderer.setClearColor(0x000000,0)
 const sheet=floatingSheet(hangingPose),air=sheet.group,dress=await fromBlender('fitting')
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,2,-2,.1,40)
 const stage=new T.Group();scene.add(stage);stage.add(air,dress)
 const lighting=studio(scene,renderer)
 const radius=placeForm(dress)
 const formGuide=cameraGuide(dress),airGuide=sheet.guide
 const textile=handloom(sheet,dress,renderer.capabilities.getMaxAnisotropy(),()=>{scheduleProofs();invalidate()})
 const cast=document.querySelector<HTMLCanvasElement>('#silkCast')!
 const projectShadow=silkCast(cast)
 const departing=document.querySelector<HTMLCanvasElement>('#departing')!
 let opening=0,vertical=false,rail=.106
 function endReveal(){
  if(!opening)return
  opening=0;canvas.style.opacity='';departing.hidden=true
  departing.width=departing.height=1
  sheet.render()
 }
 function unfold(){
  if(reduced.matches||!autoWind)return
  departing.width=canvas.width;departing.height=canvas.height
  departing.getContext('2d')!.drawImage(canvas,0,0)
  departing.hidden=false;departing.style.opacity='1'
  // The first draw can upload several maps. Start the reveal clock after it.
  canvas.style.opacity='0';opening=-1
  sheet.lift()
 }
 let isolated=false,zone=-1
 let floor=footprint(textile.fittedSheet)
 dress.add(floor)
 // Compile while the loading state is still visible. Let the browser
 // process events while the driver links the fitting's shader programs.
 lighting.setFitted(true)
 textile.update(initial.design,true)
 await renderer.compileAsync(dress,camera,scene)
 let fit=false,disposing=false,active=true,zoom=1,theta=0,tilt=0,spin=false,frame=0,last=0,dirty=true
 let detail=false,panX=0,panY=0
 const hint=document.querySelector<HTMLElement>('#dragHint')!
 const presets=document.querySelector<HTMLSelectElement>('#preset')!
 // The compact picker and the shortcut row share one set of camera presets.
 const floatingViews=document.querySelector<HTMLElement>('#floatViews')!
 const shortcuts=Array.from(presets.options,option=>{
  const button=document.createElement('button')
  button.dataset.view=option.value
  button.textContent=option.text
  button.setAttribute('aria-controls','scene')
  return button
 })
 floatingViews.replaceChildren(...shortcuts)
 const gallery=document.querySelector<HTMLElement>('#closeups')!
 const buttons=Array.from(gallery.querySelectorAll('button'))
 const macro=document.querySelector<HTMLButtonElement>('#macro')!
 let firstView=true,designKey='',proofKey='',proofsNeeded=false,proofTimer=0
 function scheduleProofs(){
  clearTimeout(proofTimer)
  proofTimer=window.setTimeout(()=>{proofsNeeded=true;invalidate()},100)
 }
 const gesture=document.querySelector<HTMLElement>('#gesture')!
 const scaleControl=document.querySelector<HTMLInputElement>('#scale')!
 let targetZoom=1,orbitX=0,orbitY=0,turnDrag=true
 const liftButton=document.querySelector<HTMLButtonElement>('[data-act=lift]')!
 const panButton=document.querySelector<HTMLButtonElement>('[data-act=pan]')!
 let lifting=false,liftStart:PointerEvent|undefined
 let pivot:T.Vector2|undefined,artCentre:T.Vector2|undefined
 const angleMatrix=new T.Euler()
 let anchorX=0,anchorY=0
 function enlarged(){return Math.round(targetZoom*100)>100}
 function panning(){return enlarged()&&!turnDrag}
 function controls(){
   if(!enlarged())turnDrag=true
   liftButton.hidden=fit
   panButton.hidden=!enlarged()
   gesture.hidden=fit&&!enlarged()
   scaleControl.max=String(fit?10:toScale(48))
   const mode=lifting?'lift':turnDrag?'rotate':'pan'
   for(const button of [gesture.querySelector('button')!,panButton,liftButton]){
    const selected=String(button.dataset.act===mode)
    if(button.getAttribute('aria-pressed')!==selected)button.setAttribute('aria-pressed',selected)
   }
   const move=panning(),label=lifting?'Drag the fabric to lift':move?'Drag to pan':'Drag to rotate'
   if(hint.textContent!==label)hint.textContent=label
   canvas.style.cursor=lifting?'pointer':move?'move':''
   scaleControl.value=String(toScale(targetZoom))
   notify(reduced.matches?zoom:visible.z,spin)
 }
 let glide:{at:number,x:number,y:number,z:number,angle:number,pitch:number}|undefined
 // The live pose can be between two presets. Take control from the
 // visible frame, including its angle, instead of jumping to the endpoint.
 let visible={x:0,y:0,z:1,angle:0,pitch:0}
 function takeOver(){
  endReveal()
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
  shortcuts.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.view===view)))
  buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.closeup===view)))
 }
 function focusDetail(value:boolean,view=value?'detail':'full',animate=false){
   takeOver()
   glide=animate&&!reduced.matches?{at:performance.now(),x:panX,y:panY,z:zoom,angle:theta,pitch:tilt}:undefined
   const previous=presets.value
   const chosen=view==='thread'&&previous!=='full'?pivot:undefined
   pivot=undefined;lifting=false;releaseFold();turnDrag=true;panX=0;panY=0
   markDetail(view)
   if(animate)spin=false
   if(detail){
    spin=false;theta=0;tilt=0
    if(fit){
      const target=closeups[view as Closeup]??closeups.detail
      theta=target.yaw;zoom=target.zoom;centreOn(target.x,target.y)
    }else frameDetail(view,chosen)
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
 // The portrait is composed independently of magnification. Keep this
 // origin separate from user pan, camera presets and interrupted glides.
 function portraitSpan(){
  const allowance=.698+.091*T.MathUtils.smoothstep(.72-ratio,0,.20)
  return radius*Math.max(1.105,allowance/ratio)
 }
 function origin(yaw:number,pitch=tilt){
  return fit?frameCentre(yaw,portraitSpan(),ratio,height):frameSheet(airGuide,yaw,pitch,ratio)
 }
 function frameDetail(view:string,chosen?:T.Vector2){
  // Centre on material coordinates, not hard-coded points in the air.
  const map:Record<string,number[]>={
   pallu:[.398,.575,1.57],corner:[.116,.115,.54],border:[1.94,1.15-rail*.5,.45],
   detail:[2.335,.693,.54],thread:[.39,.564,.098]
  }
  const [u,v,span]=map[view]??map.detail
  pivot=chosen?.clone()??(zone>=0&&zone<5&&artCentre&&['detail','thread'].includes(view)?artCentre.clone():new T.Vector2(u/5.5,v/1.15))
  const point=sheet.sample(pivot.x,pivot.y,true)
  centreOn(point.x,point.y)
  const size=frameSheet(airGuide,0,0,ratio).span
  zoom=clamp(size*Math.min(1,ratio)/span,1.04,48)
 }
 function capturePivot(){
  if(fit||zoom<1.65||pivot||glide||lifting)return
  const r=el.getBoundingClientRect()
  pivot=liftPoint(r.x+r.width*.5,r.y+r.height*.5)
 }
 function centreOn(x:number,y:number){
  const o=origin(theta)
  panX=x-o.x;panY=y-o.y
 }
 function project(progress=performance.now()){
   const remain=glide&&!reduced.matches?1-T.MathUtils.smoothstep(progress-glide.at,0,520):0
   if(!remain)glide=undefined
   const mag=glide?zoom*Math.pow(glide.z/zoom,remain):zoom
   const yaw=theta+(glide?.angle??0)*remain,pitch=tilt+(glide?.pitch??0)*remain
   const airFrame=fit?undefined:frameSheet(airGuide,yaw,pitch,ratio)
   // The posed figure (including the tilted train) projects at ~1.007
   // times its height. Retain lateral clearance through a full orbit.
   // At steep tilts, the train can project below the feet. Bound
   // its complete orbit so turning in place never changes the scale.
   const angle=pitch+(fit?fittingPitch:0)
   const tilted=fit ? 1.03*(Math.cos(angle)+orbitWidth*Math.abs(Math.sin(angle))) : 0
   // At inspection scale keep the size of one thread constant as the
   // silhouette narrows. At fit scale show both ends from every angle.
   const scale=fit?Math.max(portraitSpan(),radius*tilted):mag<=1?airFrame!.span:
    T.MathUtils.lerp(airFrame!.span,frameSheet(airGuide,0,0,ratio).span,T.MathUtils.smoothstep(mag,1,2.5))
   const span=scale/mag
   const o=airFrame??origin(yaw)
   // Interpolate the camera centre in projected space. The chosen patch
   // stays on screen throughout the approach, even on a deep close-up.
   const positionWeight=glide&&Math.abs(glide.z-zoom)>.001?
     (1/mag-1/zoom)/(1/glide.z-1/zoom):remain
   let cx=panX+(glide?.x??0)*positionWeight,cy=panY+(glide?.y??0)*positionWeight
   // At high zoom, orbit around a material point rather than the room.
   // Reproject the same patch after each wind step and camera turn.
   if(!fit&&pivot&&!glide&&mag>1&&!lifting){
    const point=sheet.sample(pivot.x,pivot.y).applyEuler(angleMatrix.set(pitch,yaw,0))
    panX=cx=point.x-o.x;panY=cy=point.y-o.y
   }else if(mag>1){
    const safe=constrainPan(fit?formGuide:airGuide,yaw,angle,o,cx,cy,span*ratio,span)
    cx=safe.x;cy=safe.y
    if(!glide){panX=cx;panY=cy}
   }
   if(visible.z!==mag)notify(mag,spin)
   visible={x:cx,y:cy,z:mag,angle:yaw,pitch}
   camera.position.x=o.x+cx
   camera.position.y=o.y+cy
   camera.top=span/2;camera.bottom=-span/2;camera.right=span*ratio/2;camera.left=-camera.right;camera.updateProjectionMatrix()
   if(fit&&mag<=1.17){
    shadow.style.left=50-100*camera.position.x/(span*ratio)+'%'
    shadow.style.top=(50+50*radius/span*Math.cos(angle))+100*camera.position.y/span+'%'
    shadow.style.transform='translate(-50%,-50%) scale('+mag+')'
   }
   shadow.style.opacity=mag>1.17?'0':'.97'
   studioBox.classList.toggle('zoomed',mag>1.005)
   dirty=true
 }
 function resize(){
  const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return
  const prev=origin(theta)
  width=w;height=h;ratio=w/h
  if(fit&&zoom>1&&!glide&&Number.isFinite(prev.y))panY+=prev.y-origin(theta).y
  // The same smooth fall fits lengthwise in an expanded portrait preview.
  const tall=studioBox.classList.contains('expanded')&&ratio<.78
  if(!fit&&vertical!==tall){
   vertical=tall;sheet.layout(tall);sheet.render()
   if(detail&&theta===0&&!glide&&pivot){frameDetail(presets.value,pivot);targetZoom=zoom;controls()}
  }
  if(fit){
   // Place the hem a little below the centre of the light pool. Account for
   // toolbar insets and width-limited portrait views independently.
   const height=h*radius/portraitSpan()
   const hem=el.offsetTop+(h+height)/2
   studioBox.style.setProperty('--plate',100*hem/(.914*studioBox.clientHeight)+'%')
   shadow.style.width=height*.61+'px'
  }else shadow.style.width=''
  // Fit to the unobstructed inner frame, then extend the same projection
  // under the toolbars. No buffer resize or change of scale during a pinch.
  const sw=canvas.clientWidth,sh=canvas.clientHeight
  if(!sw||!sh)return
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
   renderCloseups(renderer,scene,stage,fittingPitch,[...buttons,macro])
   proofsNeeded=false
  }
  renderer.shadowMap.needsUpdate=turned||renderer.shadowMap.autoUpdate||renderer.shadowMap.needsUpdate||(!fit&&(autoWind||!!opening||sheet.spring.active||dirty))
  renderer.shadowMap.autoUpdate=false
  floor.visible=fit&&!isolated&&stage.rotation.x>.01
  renderer.render(scene,camera)
  if(fit)cast.hidden=true
  else projectShadow(sheet.mesh,camera,textile.windowLight,visible.z,studioBox.dataset.backdrop==='room',performance.now(),autoWind)
  dirty=false
 }
 function scheduleFrame(){
  if(!frame&&!disposing&&active&&!document.hidden)frame=requestAnimationFrame(loop)
 }
 function loop(now:number){
  frame=0
  if(disposing||!active||document.hidden)return
  // Limit unattended turns to 60 Hz and quiet cloth motion to 30 Hz.
  // User gestures and camera transitions always get the next frame.
  const interacting=dirty||glide||opening||sheet.spring.active||orbitX||orbitY||targetZoom!==zoom||pointers.size
  if(last&&!interacting&&now-last<(spin?16:32)){scheduleFrame();return}
  const dt=last?clamp((now-last)/1000,0,.05):1/60;last=now
  const zooming=targetZoom!==zoom
  if(zooming)applyZoom(Math.abs(targetZoom-zoom)<.002||reduced.matches?targetZoom:
    Math.exp(T.MathUtils.damp(Math.log(zoom),Math.log(targetZoom),27,dt)))
  if(orbitX||orbitY||spin)capturePivot()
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
  if(dx&&zoom>1&&!pivot)panX*=Math.exp(-Math.abs(dx)*1.5)
  if(pinchChanged){pinchChanged=false;controls()}
  if(autoWind&&fit){textile.motion.advance(dt,dx,dy,true);dirty=true}
  if(!fit&&(autoWind||opening||sheet.spring.active||dirty)){
   const open=opening<0?0:opening?T.MathUtils.smoothstep(now-opening,0,1170):1
   if(opening){
    departing.style.opacity=String(1-T.MathUtils.smoothstep(open,0,.45))
    canvas.style.opacity=String(T.MathUtils.smoothstep(open,0,.23))
    if(open===1)endReveal()
   }
   sheet.advance(dt,dx,dy,autoWind,open);dirty=true
  }
  if(glide||zooming||dirty||dy||dx)project(now)
  if(dirty)draw()
  if(opening<0)opening=performance.now()
  if(glide||orbitX||orbitY||targetZoom!==zoom||spin||autoWind||opening||sheet.spring.active)scheduleFrame()
  else last=0
 }
 function invalidate(){dirty=true;scheduleFrame()}
 function update(b:Brief,mannequin:boolean){
   const changed=fit!==mannequin
   const key=JSON.stringify(b.design)
   if(!changed&&designKey===key)return
   designKey=key
   rail=(b.design.width??[47,106,166][b.design.border])*.001
   if(!mannequin&&zone>=0)setArtCentre(zone)
   if(textile.update(b.design,mannequin)){
    dress.remove(floor);floor.material.map?.dispose();floor.material.dispose();floor.geometry.dispose()
    floor=footprint(textile.fittedSheet);dress.add(floor);renderer.shadowMap.needsUpdate=true
   }
   if(changed&&zone>=0)inspect(-1)
   if(changed||firstView)lighting.setFitted(mannequin)
   if(changed){
    renderer.shadowMap.needsUpdate=mannequin
    fit=mannequin;theta=0;tilt=0;spin=false
    textile.motion.rest();textile.hanging.rest();focusDetail(false)
   }
   firstView=false
   gallery.hidden=!fit
   if(fit&&key!==proofKey){proofKey=key;scheduleProofs()}
   studioBox.classList.toggle('fitted',fit)
   dress.visible=fit;air.visible=!fit
   shadow.classList.toggle('small',fit)
   if(changed){
    resize()
    if(!fit)unfold()
   }else invalidate()
 }
 function action(kind:string){
   if(opening)endReveal()
   if(glide&&!['pause','detail','reset'].includes(kind))takeOver()
   const beforeYaw=theta,beforeTilt=tilt
   if(kind==='plus'||kind==='minus'||kind==='fit'){
    spin=false;orbitX=orbitY=anchorX=anchorY=0
    if(kind==='fit'&&zoom<=1)panX=panY=0
    requestZoom(kind==='fit'?1:zoomStep(targetZoom,kind==='plus',fit?12:48))
   }
   if(kind==='pan'||kind==='rotate'||kind==='lift'){
    releaseFold();lifting=!fit&&kind==='lift'&&!lifting
    turnDrag=kind!=='pan';spin=false;orbitX=orbitY=0
   }
   if(kind==='spin'){
    spin=!spin
    if(spin){releaseFold();lifting=false;turnDrag=true}
   }
   if(kind==='reset'){takeOver();spin=false;theta=tilt=0;if(!fit)textile.hanging.rest();focusDetail(false)}
   if(lifting&&['left','right','up','down'].includes(kind)){
    keyboardFold(kind);return autoWind
   }
   if(!panning()&&['left','right','up','down'].includes(kind))capturePivot()
   if(panning()&&['left','right','up','down'].includes(kind)){
     pan((kind==='left'?1:kind==='right'?-1:0)*64,(kind==='up'?1:kind==='down'?-1:0)*64)
   }else if(kind==='left'||kind==='right'){spin=false;theta+=(kind==='right'?1:-1)*Math.PI/8;if(enlarged()&&!pivot)panX*=Math.exp(-Math.PI/8*1.5)}
   else if(kind==='up'||kind==='down'){spin=false;tilt+=(kind==='up'?1:-1)*Math.PI/8;if(fit)tilt=clamp(tilt,-.54,.58)}
   if(!fit&&autoWind&&!panning()&&['left','right','up','down'].includes(kind))
    sheet.advance(0,theta-beforeYaw,tilt-beforeTilt,true)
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
   if(zoom<=1)return
   pivot=undefined
   const limit=fit?radius/2:3.1,oy=origin(theta).y
   panX-=x*scale
   panY=clamp(panY+y*scale,-limit-oy,limit-oy)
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
   if(glide||opening)takeOver()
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
  clearTimeout(tapTimer)
  if(e.target!==canvas||e.type==='keydown')lastTap=undefined
  if(!spin||(e.target instanceof Element&&e.target.closest('[data-act=spin]')))return
  if(e instanceof KeyboardEvent&&e.target===canvas&&e.key===' ')return
  spin=false;controls()
 }
 document.addEventListener('pointerdown',interrupt,opts)
 document.addEventListener('keydown',interrupt,opts)
 for(const button of shortcuts)button.addEventListener('click',()=>{
  const name=button.dataset.view!
  focusDetail(name!=='full',name,true);invalidate()
 },opts)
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
  return constrainPan(fit?formGuide:airGuide,visible.angle,visible.pitch+(fit?fittingPitch:0),origin(visible.angle,visible.pitch),
    visible.x+x*span/height,visible.y-y*span/height,span*ratio,span,.009)
 }
 function requestZoom(next:number,instant=false){
  pivot=undefined
  targetZoom=clamp(next,.6,fit?12:48)
  // Keep sub-percent trackpad and pinch deltas until the end of the
  // gesture. Rounding each small event creates a dead zone around 1x.
  if(Math.abs(targetZoom-1)<1e-7)targetZoom=1
  if(detail&&!enlarged())markDetail('full')
  if(instant||reduced.matches)applyZoom(targetZoom)
 }
 function zoomAt(factor:number,x:number,y:number){
  if(glide||opening)takeOver()
  spin=false
  const rect=el.getBoundingClientRect()
  anchorX=x-rect.left-rect.width/2
  anchorY=y-rect.top-rect.height*.5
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
  clearTimeout(tapTimer);press=lastTap=undefined
  const unit=e.deltaMode===WheelEvent.DOM_DELTA_LINE?16:e.deltaMode===WheelEvent.DOM_DELTA_PAGE?height:1
  // Resolve the dominant trackpad axis before converting wheel units.
  // A horizontal swipe never changes magnification.
  if(!e.ctrlKey&&Math.abs(e.deltaX)>Math.abs(e.deltaY)){
   if(glide||opening)takeOver()
   spin=false
   if(panning())pan(-e.deltaX*unit,0)
   else orbitX-=orbitDelta(e.deltaX*unit,width,zoom)
   controls();invalidate();return
  }
  const amount=e.deltaY*unit*(e.ctrlKey ? .01 : .0018)
  const factor=Math.exp(-clamp(amount,-.6,.6))
  if(e.currentTarget===canvas)zoomAt(factor,e.clientX,e.clientY)
  else{
   if(glide||opening)takeOver()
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
 function releaseFold(){
  liftStart=undefined;sheet.spring.release()
  if(reduced.matches)sheet.spring.clear()
 }
 function liftPoint(x:number,y:number){
  const r=canvas.getBoundingClientRect(),ray=new T.Raycaster()
  ray.setFromCamera(new T.Vector2(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height),camera)
  return ray.intersectObject(sheet.mesh,false)[0]?.uv
 }
 function pull(dx:number,dy:number){
  const scale=(camera.top-camera.bottom)/height
  const change=new T.Vector3(dx*scale,-dy*scale,Math.min(.28,Math.hypot(dx,dy)*scale*.5))
  change.applyQuaternion(stage.quaternion.clone().invert())
  sheet.spring.drag(change.x,change.y,change.z);invalidate()
 }
 function keyboardFold(kind:string){
  const r=el.getBoundingClientRect()
  const uv=liftPoint(r.x+r.width/2,r.y+r.height/2)??new T.Vector2(.5,.5)
  sheet.spring.grab(uv.x,uv.y)
  pull(kind==='left'?-66:kind==='right'?66:0,kind==='up'?-66:kind==='down'?66:0)
 }
 canvas.addEventListener('keyup',e=>{if(lifting&&e.key.startsWith('Arrow')){releaseFold();invalidate()}},opts)
 canvas.addEventListener('blur',()=>{if(lifting){releaseFold();invalidate()}},opts)
 let pinchStart:ReturnType<typeof pair>&{z:number,cx:number,cy:number,scale:number}
 let tapTimer=0
 let press:PointerEvent|undefined,lastTap:PointerEvent|undefined
 let pinchChanged=false,pinched=false,axis:'x'|'y'|'free'|undefined,offAxis=0
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||pointers.size>=2)return
  if(e.pointerType==='touch')studioBox.classList.add('handling')
  takeOver()
  axis=undefined;offAxis=0
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)
  pinched=pointers.size===2
  press=pinched||spin||lifting?undefined:e
  if(lifting&&!pinched){
   const uv=liftPoint(e.clientX,e.clientY)
   if(uv){sheet.spring.grab(uv.x,uv.y);liftStart=e;invalidate()}
  }
  if(pinched){
   pivot=undefined;releaseFold()
   lastTap=undefined
   const start=pair(),rect=el.getBoundingClientRect()
   pinchStart={...start,z:zoom,cx:panX,cy:panY,scale:(camera.top-camera.bottom)/height}
   anchorX=start.x-rect.left-width/2
   anchorY=start.y-rect.top-height*.5
  }
  spin=false;controls()
 },opts)
 canvas.addEventListener('pointermove',e=>{
  const previous=pointers.get(e.pointerId)
  if(!previous)return
  pointers.set(e.pointerId,e)
  if(press){
   const threshold=e.pointerType==='touch'?5:3
   if(Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY)<threshold){
    pointers.set(e.pointerId,previous);return
   }
   press=undefined
  }
  let dx=e.clientX-previous.clientX,dy=e.clientY-previous.clientY
  if(pointers.size===2){
   // Derive both translation and scale from a single snapshot. Finger
   // events arrive separately, and accumulating their ratios drifts when
   // two fingers translate together, especially at the zoom limits.
   const start=pinchStart,now=pair()
   zoom=targetZoom=clamp(start.z*now.distance/start.distance,.6,fit?12:48)
   // Anchor both directions of the pinch at the same textile point.
   // Ease back to centre only near the fit threshold to avoid a jump.
   const focus=zoomFocus(start.cx,start.cy,start.scale,start.scale*start.z/zoom,
    anchorX,anchorY,now.x-start.x,now.y-start.y)
   const weight=zoom>=start.z?1:zoomReturn(Math.min(start.z,1.25),zoom)
   focus.x*=weight;focus.y*=weight
   panX=zoom<=1?0:focus.x;panY=zoom<=1?0:focus.y
   if(detail&&!enlarged())markDetail('full')
   pinchChanged=true;invalidate()
   return
  }
  // Ignore release jitter, then let the remaining finger start turning
  // without requiring a second lift or losing the pinch magnification.
  if(pinched){
   if(Math.hypot(dx,dy)<8){pointers.set(e.pointerId,previous);return}
   pinched=false;axis=undefined;offAxis=0
  }
  if(lifting){
   if(liftStart)pull(e.clientX-liftStart.clientX,e.clientY-liftStart.clientY)
   return
  }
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
  if(liftStart?.pointerId===e.pointerId){releaseFold();invalidate()}
  if(!pointers.size){pinched=false;studioBox.classList.remove('handling')}
  if(e.type==='pointerup'&&press&&e.timeStamp-press.timeStamp<340){
   if(lastTap&&lastTap.pointerType===e.pointerType&&e.timeStamp-lastTap.timeStamp<330&&
      Math.hypot(e.clientX-lastTap.clientX,e.clientY-lastTap.clientY)<24){
    lastTap=undefined
    pivot=undefined
    if(enlarged())action('fit')
    else{
     const rect=el.getBoundingClientRect()
     const focus=subjectAt(e.clientX-rect.left-width/2,e.clientY-rect.top-height*.5)
     glide=reduced.matches?undefined:{at:performance.now(),z:zoom,x:panX-focus.x,y:panY-focus.y,angle:0,pitch:0}
     panX=focus.x;panY=focus.y;targetZoom=zoom=3
     turnDrag=true;controls();invalidate()
    }
   }else{
    // A single gesture has one owner. Wait out the double-tap window
    // before opening a design or moving an existing piece of artwork.
    lastTap=e
    tapTimer=window.setTimeout(()=>editAt(e.clientX,e.clientY),345)
   }
  }else lastTap=undefined
  press=undefined
 }
 canvas.addEventListener('pointerup',release,opts)
 canvas.addEventListener('pointercancel',release,opts)
 canvas.addEventListener('lostpointercapture',release,opts)
 function cancelGesture(){releaseFold();clearTimeout(tapTimer);studioBox.classList.remove('handling');pointers.clear();pinched=false;press=lastTap=undefined;axis=undefined;orbitX=orbitY=0;last=0}
 window.addEventListener('blur',cancelGesture,opts)
 canvas.addEventListener('keydown',e=>{const a=({ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down','+':'plus','=':'plus','-':'minus',Home:'reset',' ':'spin'} as Record<string,string>)[e.key];if(a){e.preventDefault();action(a)}},opts)
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;endReveal();cast.hidden=true;failed()},opts)
 const io=new IntersectionObserver(([entry])=>{active=entry.isIntersecting;last=0;invalidate()});io.observe(el)
 const ro=new ResizeObserver(resize);ro.observe(el);ro.observe(studioBox);ro.observe(canvas)
 document.addEventListener('visibilitychange',()=>{cancelGesture();invalidate()},opts)
 reduced.addEventListener('change',()=>{endReveal();autoWind=!reduced.matches;textile.motion.rest();textile.hanging.rest();spin=false;controls();invalidate()},opts)
 camera.position.set(0,0,7);camera.lookAt(0,0,0);resize()
 controls()
 function dispose(){
  disposing=true;endReveal();cast.hidden=true;clearTimeout(tapTimer);abort.abort();cancelAnimationFrame(frame);io.disconnect();ro.disconnect()
  stage.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
  clearTimeout(proofTimer)
  floor.material.map?.dispose();floor.material.dispose();textile.dispose();lighting.dispose()
  renderer.dispose()
 }
 function finishForm(bronze:boolean,ivory=false){
  textile.finishForm(bronze,ivory);scheduleProofs();invalidate()
 }
 function setArtCentre(id:number){
   const item=JSON.parse(designKey||'{}').pieces?.[id]
   artCentre=undefined
   if(!item||id<0||id>4)return
   const x=item.x*.01,y=item.y*.01
   const chart=id<2?[2.335+3.1458*x,.693+.6566*y]:id===2?[1.94+1.8228*x,1.15-rail*(.5+.49*y)]:
    id===3?[.398+.39*x,.575+(1.15-2*rail)*.49*y]:[.045+.044*y,.575+.441*x]
   artCentre=new T.Vector2(clamp(chart[0]/5.5,0,1),clamp(chart[1]/1.15,0,1))
 }
 function inspect(id:number,highlight=true){
   takeOver();spin=false;zone=id;isolated=id>=6&&fit
   textile.art.uniforms.artFocus.value=highlight?id:-1
   dress.traverse(o=>{
    if(o.userData.role==='saree')o.visible=!isolated
    if(o.userData.role==='train')o.visible=!isolated&&JSON.parse(designKey||'{}').edge?.style!==3
   })
   renderer.shadowMap.needsUpdate=true
   studioBox.classList.toggle('blouseOnly',isolated)
   if(id===-1){focusDetail(false);scheduleProofs();invalidate();return}
   if(!fit){
    setArtCentre(id)
    focusDetail(true,id===2?'border':id===4?'corner':id>=3?'pallu':'detail')
    invalidate();return
   }
   const back=[7,13,3,4,5].includes(id)
   theta=back?Math.PI:0;tilt=-.075
   panX=isolated?(back?.04:-.04):0
   panY=isolated?.59:0
   zoom=isolated?Math.min(3.05,ratio*3.06):1.45
   if(id===8||id===9||id===11){
    panX=id===8?.164:-.24;panY=.556;zoom=4.65
   }else if(id>=3&&id<=5){panX=-.306;panY=-.532;zoom=Math.min(2.28,ratio*2.8)}
   else if(id===2){panX=-.059;panY=.10;zoom=3.28}
   else if(id<2){panX=-.052;panY=-.04;zoom=2.13}
   centreOn(panX,panY)
   turnDrag=true;targetZoom=zoom;controls();invalidate()
 }
 function light(index:number,dir:number){
  textile.windowLight.set(-4.7+dir*.1,index===4?2.2:4.8,3.8).normalize()
  lighting.light(index,dir);renderer.shadowMap.needsUpdate=true;scheduleProofs();invalidate()
 }
 function pick(x:number,y:number,point?:(u:number,v:number)=>void){
  const rect=canvas.getBoundingClientRect()
  const ray=new T.Raycaster()
  ray.setFromCamera(new T.Vector2((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2),camera)
  const hit=ray.intersectObject(fit?dress:air,true).find(h=>h.object.visible&&h.object.userData.role&&h.object.userData.role!=='plaster')
  if(!hit)return
  const role=hit.object.userData.role, p=hit.object.worldToLocal(hit.point.clone())
  if(['train','fringe'].includes(role))return 5
  if(['tassels','cord'].includes(role))return 13
  if(role==='saree'||role==='flight'){
   const uv=hit.uv!
   point?.(uv.x*5.5,uv.y*1.15)
   const d=JSON.parse(designKey)
   if(Math.min(uv.y,1-uv.y)*1.15<((d.width??[47,106,166][d.border])*.001)*(uv.x<.4?1.6:1))return 2
   return uv.x<.017?4:uv.x<.145?3:0
  }
  if(Math.abs(p.x)<.147&&p.y<1.349)return 12
  if(role==='binding')return Math.abs(p.x)>.147?11:p.y<1.35?12:10
  return Math.abs(p.x)>.147?p.x>0?8:9:p.z<0?7:6
 }
 return {update,action,light,inspect,pick,artReady:textile.art.ready,finishForm,dispose,stats:()=>renderer.info.render,shot:()=>{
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
    const thumb=document.createElement('canvas');thumb.width=360;thumb.height=560
    thumb.getContext('2d')!.drawImage(canvas,0,0,360,560)
    return thumb.toDataURL('image/webp',.92)
   }finally{
    ;[theta,tilt,zoom]=prev;resize();draw()
   }
 }}
}
