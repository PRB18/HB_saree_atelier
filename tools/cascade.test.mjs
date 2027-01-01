import {test} from 'node:test'
import {readFileSync} from 'node:fs'
const chartBytes=readFileSync('assets/flight.npy')
import assert from 'node:assert/strict'
import {floatingSheet,frameSheet} from '../src/cascade.ts'
import {zoomStep,fromScale,toScale} from '../src/camera.ts'
import {Euler,Vector3} from 'three'

test('whole length keeps the original Flight curves in both orientations',()=>{
 const silk=floatingSheet(chartBytes),grid=new Float32Array(chartBytes.buffer,chartBytes.byteOffset+128)
 const first=new Vector3(grid[0],grid[2],-grid[1])
 const corner=silk.sample(0,0,true),delta=new Vector3()
 for(let i=0;i<=108;i++)for(let j=0;j<=23;j++){
  const k=(i*24+j)*3
  delta.set(grid[k],grid[k+2],-grid[k+1]).sub(first)
  const p=silk.sample(i/108,j/23,true).sub(corner)
  assert(p.distanceTo(delta)<.0025,'reference point drifted by more than 2.5 mm')
 }
 const flat=silk.guide.slice()
 silk.layout(true)
 for(let i=0;i<flat.length;i+=3){
  assert.equal(silk.guide[i+2],flat[i+2])
  assert(Math.abs(Math.hypot(...silk.guide.subarray(i,i+2))-Math.hypot(flat[i],flat[i+1]))<1e-6)
 }
 silk.geometry.dispose();silk.mesh.material.dispose()
})

test('art chart stays fixed throughout unfolding, moving and lifting on every cut',()=>{
 const silk=floatingSheet(chartBytes),a=silk.geometry.attributes
 const chart=a.uv.array.slice()
 for(const [portrait,weight] of [[false,.58],[true,.82],[true,1.13]]){
  silk.rest();silk.layout(portrait);silk.setFabric(weight)
  for(const t of [0,.15,.52,.82,1]){
   silk.render(t)
   assert(a.position.array.every(Number.isFinite))
   assert.deepEqual(a.uv.array,chart)
  }
  const grip=silk.sample(.516,.487),corner=silk.sample(.012,.01)
  silk.spring.grab(.516,.487);silk.spring.drag(.14,.25,.11)
  for(let i=0;i<18;i++)silk.advance(1/40,0,0,false)
  assert(a.position.array.every(Number.isFinite)&&a.normal.array.every(Number.isFinite))
  assert(silk.sample(.516,.487).distanceTo(grip)>.17)
  assert(silk.sample(.012,.01).distanceTo(corner)<.003)
  assert.deepEqual(a.uv.array,chart)
  silk.spring.release()
  for(let i=0;i<120&&silk.spring.active;i++)silk.spring.integrate(1/30)
  assert.equal(silk.spring.active,false)
  silk.render()
  assert.deepEqual(silk.sample(.516,.487),grip)
  for(let i=0;i<25;i++)silk.advance(.04,.014,.002,true)
  assert(silk.sample(.516,.487).distanceTo(grip)>.0003)
  assert.deepEqual(a.uv.array,chart)
  const wind=a.position.array.slice()
  silk.advance(.05,0,0,false)
  assert.deepEqual(a.position.array,wind)
 }
 silk.geometry.dispose();silk.mesh.material.dispose()
})

test('at fit scale the borders remain inside the camera during a full turn',()=>{
 const silk=floatingSheet(chartBytes),p=new Vector3()
 for(const [portrait,ratio] of [[false,1.4],[false,1.07],[true,.51]]){
  silk.layout(portrait);silk.render()
  const pos=silk.geometry.attributes.position
  for(let k=0;k<32;k++){
   const yaw=k*Math.PI/16,pitch=.45*Math.sin(yaw*2),angle=new Euler(pitch,yaw,0)
   const {x,y,span}=frameSheet(silk.guide,yaw,pitch,ratio)
   for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyEuler(angle)
    assert(Math.abs(p.x-x)<span*ratio*.5&&Math.abs(p.y-y)<span*.5)
   }
  }
 }
 silk.geometry.dispose();silk.mesh.material.dispose()
})

test('floating magnification supports stepping in both directions through 48x',()=>{
 assert.equal(zoomStep(12,true),12)
 assert.equal(zoomStep(12,true,48),16)
 assert.equal(zoomStep(48,true,48),48)
 assert.equal(zoomStep(48,false,48),40)
 assert(Math.abs(fromScale(toScale(48))-48)<1e-10)
})
