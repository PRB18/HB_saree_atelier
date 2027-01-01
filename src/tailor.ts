import * as T from 'three'
import {standard,type Personal} from './personal'

// Evaluate the Blender cuts once per shape change. This also updates ray
// picking, cast shadows and the physical edge sampled by the tassels.
export function tailor(root:T.Object3D,saree:T.Mesh){
 const deform:((d:Personal&{fabric:number})=>void)[]=[]
 root.traverse(mesh=>{
  if(!(mesh instanceof T.Mesh))return
  const g=mesh.geometry as T.BufferGeometry, targets=g.morphAttributes
  if(!targets.position?.length)return
  const cloth=mesh===saree
  const attrs=['position','normal'] as const
  for(const a of attrs){
   const dst=g.getAttribute(a),shapes=targets[a]
   if(!shapes)continue
   const rest=new Float32Array(dst.array)
   deform.push(d=>{
    const c=d.cut??standard
    const weights=cloth?[0,1,2,3].map(n=>Number(n===d.fabric)):[
     c.front===1?c.depth/100:0,c.front===2?c.depth/100:0,
     c.back===1?c.rise/100:0,c.back===2?c.rise/100:0,c.short/100,c.bell/100]
    dst.array.set(rest)
    weights.forEach((weight,i)=>{
     if(!weight)return
     const delta=shapes[i].array
     for(let j=0;j<rest.length;j++)dst.array[j]+=weight*delta[j]
    })
    dst.needsUpdate=true
    if(a==='normal')g.normalizeNormals()
    else{g.computeBoundingBox();g.computeBoundingSphere()}
   })
  }
  g.morphAttributes={}
  mesh.morphTargetInfluences=undefined
 })
 let key=''
 return (design:Personal&{fabric:number})=>{
  const next=JSON.stringify([design.fabric,design.cut])
  if(key===next)return false
  key=next
  for(const apply of deform)apply(design)
  return true
 }
}
