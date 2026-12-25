import * as T from 'three'

type Point={v:number;p:T.Vector3}
// Individual bundles share one draw. Two groups of warp ends meet at each
// knot, turn down under gravity and open into strands below its binding.
export function hangingKnots(edge:Point[]){
 const pos:number[]=[],uv:number[]=[],contact:number[]=[],idx:number[]=[]
 const count=34
 function pick(v:number){
  const i=Math.max(1,edge.findIndex(x=>x.v>=v))
  const a=edge[i-1],b=edge[i]
  return a.p.clone().lerp(b.p,(v-a.v)/(b.v-a.v))
 }
 type Ring=[T.Vector3,number,number]
 function thread(h:number,sides:number,rings:Ring[]){
  const start=pos.length/3
  let ref=new T.Vector3(0,0,1)
  for(let j=0;j<rings.length;j++){
   const [point,r,t]=rings[j]
   const tangent=rings[Math.min(j+1,rings.length-1)][0].clone().sub(rings[Math.max(0,j-1)][0]).normalize()
   const side=tangent.clone().cross(ref).normalize()
   ref=side.clone().cross(tangent)
   for(let k=0;k<sides;k++){
    const a=2*Math.PI*k/sides
    const v=point.clone().addScaledVector(ref,r*Math.cos(a)).addScaledVector(side,r*Math.sin(a))
    pos.push(v.x,v.y,v.z);uv.push(t,h+k*.0001);contact.push(.83+.17*t,.36)
    const n=start+j*sides+k,m=start+j*sides+(k+1)%sides
    if(j)idx.push(n-sides,m-sides,n,m-sides,m,n)
   }
  }
 }
 for(let i=0;i<count;i++){
  const v=(i+.5+.032*Math.sin(24*i))/count,root=pick(v)
  const outward=pick(v+.01).sub(pick(v-.01)).cross(new T.Vector3(0,0,1)).normalize()
  outward.z=-.09+.11*Math.sin(14*i)
  const fall=new T.Vector3(-.87+.11*Math.sin(i*2),-1,-.1+.24*Math.sin(22*i)).normalize()
  const fan=new T.Vector3(-fall.y,fall.x,0).normalize()
  const depth=fall.clone().cross(fan)
  const knot=root.clone().addScaledVector(outward,.017).addScaledVector(fall,.008)
  for(const k of [-1,0,1]){
   const anchor=pick(v+k*.37/count)
   thread(v,5,[[anchor,.0022,0],[anchor.clone().lerp(knot,.48).addScaledVector(outward,.0028),.0018,.09],[knot,.0025,.19]])
  }
  function drop(d:number){return knot.clone().addScaledVector(fall,d).addScaledVector(outward,.013*(1-Math.exp(-48*d)))}
  thread(v,9,[[drop(-.003),.002,.16],[knot,.005,.19],[drop(.005),.0066,.235],
   [drop(.008),.005,.26],[drop(.009),.0058,.28],[drop(.014),.0056,.35],[drop(.015),.0046,.37]])
  const length=.076+.004*Math.sin(i*15)+.003*Math.cos(i*4)
  for(let j=0;j<22;j++){
   const a=j*2.4+3*i
   const radius=Math.sqrt((j+.5)/22)
   const delta=fan.clone().multiplyScalar(Math.cos(a)*radius).addScaledVector(depth,Math.sin(a)*radius*.68)
   const tip=length+.005*Math.cos(a*4)+.003*Math.sin(i*7+j)
   const r=.00245-.00148*radius
   const curl=.002*Math.sin(5*a)
   thread(v+.0008*j,4,[[drop(.012).addScaledVector(delta,.004),.00135,.32],
    [drop(.023).addScaledVector(delta,.007),r,.47],
    [drop(.044).addScaledVector(delta,.010).addScaledVector(fan,curl),r,.70],
    [drop(tip-.011).addScaledVector(delta,.012).addScaledVector(fan,curl*.4),r*.75,.89],
    [drop(tip).addScaledVector(delta,.013+.003*Math.cos(a*9)).addScaledVector(fan,-curl),.00038,1]])
  }
 }
 const mesh=new T.BufferGeometry()
 mesh.setIndex(idx)
 mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 mesh.setAttribute('uv1',new T.Float32BufferAttribute(contact,2))
 mesh.computeVertexNormals()
 return new T.Mesh(mesh)
}
