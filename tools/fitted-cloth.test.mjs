import test from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry,Float32BufferAttribute,Group,Mesh} from 'three'
import {clothPoint,fitCloth} from '../src/fitted-cloth.ts'

test('The four AO strips map continuously to one cloth with the pallu at U=0',()=>{
 for(let strip=0;strip<4;strip++){
  for(const along of [0,.5,1])for(const across of [0,.5,1]){
   const [u,v]=clothPoint(.008+along*.984,1-(.216+strip*.196+(1-across)*.187))
   const i=92*(strip+along)
   const position=i<=340?i*5080/340:5080+(i-340)*15
   assert(Math.abs(u*5500-(5500-position))<1e-6)
   assert(Math.abs(v-across)<1e-6)
  }
 }
})

test('The fitting preserves the authored atlas, positions and AO while pinning the shoulder',()=>{
 const form=new Group(),sheet=new Group()
 sheet.name='Saree'
 sheet.userData.finish='nivi-silk'
 form.add(sheet)
 for(const strip of [1,2,3]){
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute([strip,0,0],3))
  g.setAttribute('uv',new Float32BufferAttribute([.25,.5],2))
  g.setAttribute('uv1',new Float32BufferAttribute([.992,1-(.216+strip*.196)],2))
  sheet.add(new Mesh(g))
 }
 const {geometry}=fitCloth(form)
 const {position,uv,uv1,loomUV,contact}=geometry.attributes
 assert.deepEqual(Array.from(position.array),[1,0,0,2,0,0,3,0,0])
 assert.equal(loomUV.getY(0),.5)
 assert(Math.abs(uv1.getX(1)-.992)<1e-6)
 assert.equal(contact.getY(1),0)
 assert(contact.getY(2)>0)
 assert(uv.getX(2)<.000007)
 assert.equal(sheet.children.length,1)
})
