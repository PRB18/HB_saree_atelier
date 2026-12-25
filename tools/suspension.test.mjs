import test from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry,Float32BufferAttribute} from 'three'
import {suspension} from '../src/suspension.ts'

function sample(){
 const g=new BufferGeometry()
 g.setAttribute('position',new Float32BufferAttribute([-2,.5,0,2,.5,0,-2,-.6,0,2,-.6,0],3))
 g.setAttribute('uv',new Float32BufferAttribute([0,0,1,0,0,1,1,1],2))
 return suspension(g)
}

test('The upper selvedge sets the two-pivot axis even if vertex order changes',()=>{
 const {grip,axisOfFall}=sample().uniforms
 assert.deepEqual(grip.value.toArray(),[-2,.5,0])
 assert.deepEqual(axisOfFall.value.toArray(),[1,0,0])
})
test('Turning excites opposite ends, with separate hem and fringe response',()=>{
 const silk=sample()
 const {swings,threadAngle}=silk.uniforms
 assert.equal(silk.advance(1/60,0,0),false)
 for(let i=0;i<10;i++)silk.advance(1/60,.065,0)
 const a=swings.value
 assert(a[0]>.02&&a[a.length-2]<-.02)
 assert.notEqual(a[0],a[1])
 assert(Math.abs(threadAngle.value)>.01)
 const before=a.slice()
 silk.advance(1/60,0,0)
 assert.notDeepEqual(a,before)
})
test('The silk settles and stops requesting frames for all four fabric weights',()=>{
 for(const weight of [.56,.79,1.16,1.37])for(const rate of [20,30,60,144]){
  const silk=sample();silk.setFabric(weight);silk.lift()
  for(let i=0;i<rate;i++)silk.advance(1/rate,8/rate,-4/rate)
  for(let i=0;i<rate*12;i++){
   assert(silk.uniforms.swings.value.every(a=>Math.abs(a)<.281))
   if(!silk.advance(1/rate,0,0))break
  }
  assert.equal(silk.advance(1/rate,0,0),false)
  assert(silk.uniforms.swings.value.every(v=>v===0))
  assert.equal(silk.uniforms.threadAngle.value,0)
 }
})
