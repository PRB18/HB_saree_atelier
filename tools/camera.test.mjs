import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Mesh,BoxGeometry} from 'three'
import {cameraGuide,keepInView,frameCentre,constrainPan,zoomFocus,zoomReturn,fromScale,toScale,zoomStep,orbitDelta} from '../src/camera.ts'

test('magnification steps and logarithmic slider agree across the zoom range',()=>{
 for(const z of [.6,.8,1,1.2,1.5,2,3,6,8,12]){
  assert(Math.abs(fromScale(toScale(z))-z)<1e-8)
  assert(zoomStep(z,true)>=z&&zoomStep(z,false)<=z)
 }
 assert.equal(zoomStep(1,true),1.2)
 assert.equal(zoomStep(1.2,false),1)
 assert.equal(zoomStep(11.6,true),12)
 assert.equal(zoomStep(12,false),10)
})

test('zooming out recovers the full frame along the same path regardless of frame rate',()=>{
 let center=.74,zoom=12
 for(const next of [9,4,2,1.5,1.15,1.1,1.003,1,.8]){
  center*=zoomReturn(zoom,next)
  assert(Math.abs(center-.74*zoomReturn(12,next))<1e-8)
  if(next>1)assert(Math.abs(center*next-.74*(next-1)*12/11)<1e-8)
  zoom=next
 }
 assert.equal(center,0)
})

test('a wheel or pinch retains the world point under its moving anchor',()=>{
 const [x,y,ax,ay,dx,dy]=[.18,-.14,84,37,-26,9]
 for(const [a,b] of [[.01,.003],[.01,.01],[.003,.005]]){
  const focus=zoomFocus(x,y,a,b,ax,ay,dx,dy)
  assert(Math.abs(focus.x+(ax+dx)*b-(x+ax*a))<1e-8)
  assert(Math.abs(focus.y-(ay+dy)*b-(y-ay*a))<1e-8)
 }
})

test('reprojecting the fitted portrait cannot build up a pan offset',()=>{
 const guide=new Float32Array([0,0,0,.05,-.1,0,.12,-.08,.02])
 for(const [ratio,height] of [[1.2,800],[.5,800],[.65,490]]){
  for(const yaw of [0,Math.PI/4,Math.PI]){
   const origin=frameCentre(yaw,2,ratio,height)
   for(const input of [{x:0,y:0},{x:.025,y:.015},{x:9,y:-4}]){
    const project=({x,y})=>constrainPan(guide,yaw,0,origin,x,y,1.6*ratio,1.6)
    const start=project(input)
    if(input.x<1)assert(Math.hypot(input.x-start.x,input.y-start.y)<1e-9)
    let pan=start
    for(let i=0;i<100;i++)pan=project(pan)
    assert(Math.hypot(pan.x-start.x,pan.y-start.y)<1e-9)
   }
  }
 }
})

test('the camera follows the rotated surface, including translated parents',()=>{
 const subject=new Group(),mesh=new Mesh(new BoxGeometry(.01,.01,.01))
 subject.add(mesh);subject.position.set(.3,.2,-.6)
 const points=cameraGuide(subject)
 for(let i=0;i<32;i++){
  const yaw=i*Math.PI/16,pitch=.51
  const expectedX=.3*Math.cos(yaw)-.6*Math.sin(yaw)
  const expectedY=.2*Math.cos(pitch)+Math.sin(pitch)*(.3*Math.sin(yaw)+.6*Math.cos(yaw))
  const safe=keepInView(points,yaw,pitch,20,-10,.1,.2)
  assert(Math.abs(safe.x-expectedX)<.04&&Math.abs(safe.y-expectedY)<.06)
  assert.deepEqual(keepInView(points,yaw,pitch,expectedX,expectedY,.1,.2),{x:expectedX,y:expectedY})
 }
})

test('orbit travel stays consistent at high zoom and across wheel event sizes',()=>{
 for(const width of [320,390,820,1600]){
  assert.equal(orbitDelta(Math.min(width,840),width,1),2*Math.PI)
  const close=orbitDelta(100,width,12)
  assert(close>orbitDelta(100,width,1)*.72)
  assert(Math.abs(close-10*orbitDelta(10,width,12))<1e-10)
  assert.equal(close,-orbitDelta(-100,width,12))
 }
})
