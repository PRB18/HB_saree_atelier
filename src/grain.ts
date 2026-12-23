import type {BufferAttribute,BufferGeometry} from 'three'

// The returns of a knife pleat consume cloth even where they disappear in
// projection. Integrate the deformed section at each height. Use the middle
// fold as the registration point so a change in yardage opens outwards.
export function pleatGrain(mesh:BufferGeometry,ratio:number){
 const p=mesh.attributes.position,uv=mesh.attributes.uv,cut=mesh.attributes.cut as BufferAttribute
 const n=200,k=78,stride=n+1
 const id=(i:number)=>Math.round(uv.getY(i)*k)*stride+Math.round((uv.getX(i)-.4)*n/.395)
 const points=new Uint32Array(stride*(k+1))
 const arc=new Float32Array(points.length)
 for(let i=p.count-1;i>=0;i--)points[id(i)]=i
 for(let j=0;j<=k;j++){
  const start=j*stride
  for(let i=start+1;i<start+stride;i++){
   const a=points[i-1],b=points[i]
   arc[i]=arc[i-1]+Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b))
  }
  const middle=arc[start+n/2]
  for(let i=start;i<start+stride;i++)arc[i]=.71+(arc[i]-middle)/ratio
 }
 for(let i=0;i<p.count;i++)cut.setX(i,arc[id(i)])
 cut.needsUpdate=true
}

