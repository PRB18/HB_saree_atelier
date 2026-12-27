import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Mesh,BoxGeometry} from 'three'
import {cameraGuide,keepInView,zoomFocus} from '../src/camera.ts'

test('a wheel or pinch retains the world point under its moving anchor',()=>{
 const [x,y,ax,ay,dx,dy]=[.18,-.14,84,37,-26,9]
 for(const [a,b] of [[.01,.003],[.01,.01],[.003,.005]]){
  const focus=zoomFocus(x,y,a,b,ax,ay,dx,dy)
  assert(Math.abs(focus.x+(ax+dx)*b-(x+ax*a))<1e-8)
  assert(Math.abs(focus.y-(ay+dy)*b-(y-ay*a))<1e-8)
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
