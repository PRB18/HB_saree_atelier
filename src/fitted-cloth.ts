import {BufferAttribute, Group, Mesh, MathUtils} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Invert the four strips of the original bake atlas (tools/hbfall/runtime.py).
// The last 28 stations cover the 420 mm end panel. The pallu end is U=0
// in the live designer. Keep the actual AO channel for the baked shadows.
export function clothPoint(x:number,y:number){
 const strip=MathUtils.clamp(Math.floor((1-y-.216+.004)/.196),0,3)
 const across=MathUtils.clamp((x-.008)/.984,0,1)
 const station=92*(strip+across)
 const metres=station<=340?station*5.08/340:5.08+(station-340)*.42/28
 const v=MathUtils.clamp((y+.216+.196*strip+.187-1)/.187,0,1)
 return [1-metres/5.5,v]
}

// The three primitives share the same local frame. Join their draw buffers
// so the live border can cross the authored material boundaries. Keep all
// positions, split normals and triangle indices in their original order.
export function fitCloth(form:Group){
 const sheet=form.getObjectByName('Saree')
 if(sheet?.userData.finish!=='nivi-silk')throw Error('Missing Nivi fitting')
 const parts=sheet.children.filter((o):o is Mesh=>o instanceof Mesh)
 if(parts.length!==3)throw Error('Invalid Nivi silk panels')
 const geometry=mergeGeometries(parts.map(mesh=>mesh.geometry))
 if(!geometry)throw Error('Incompatible Nivi panels')
 const bake=geometry.getAttribute('uv1')
 const uv=new BufferAttribute(new Float32Array(bake.count*2),2)
 const contact=new BufferAttribute(new Float32Array(bake.count*2),2)
 for(let i=0;i<bake.count;i++){
  const [u,v]=clothPoint(bake.getX(i),bake.getY(i))
  uv.setXY(i,u,v)
  // Motion is confined to the free train. The shoulder and tuck stay pinned.
  contact.setXY(i,1,.22*(1-MathUtils.smoothstep(u,.015,.20)))
 }
 // Keep the low-distortion fitted atlas for motifs. Only the adjustable
 // border, end panel and tassels need the continuous rectangular chart.
 geometry.setAttribute('loomUV',geometry.getAttribute('uv'))
 geometry.setAttribute('uv',uv)
 geometry.setAttribute('contact',contact)
 const silk=parts[0]
 for(const part of parts){
  part.geometry.dispose()
  if(part!==silk){
   sheet.remove(part)
   for(const material of [part.material].flat())material.dispose()
  }
 }
 silk.geometry=geometry
 return silk
}
