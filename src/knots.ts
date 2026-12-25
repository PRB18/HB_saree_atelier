import * as T from 'three'

type Point={v:number;p:T.Vector3}
// Individual bundles share one draw. Two groups of warp ends meet at each
// knot, turn down under gravity and open into strands below its binding.
export function hangingKnots(edge:Point[]){
 const pos:number[]=[],uv:number[]=[],contact:number[]=[],idx:number[]=[]
 const count=28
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
  const v=(i+.5)/count,root=pick(v)
  const outward=pick(v+.01).sub(pick(v-.01)).cross(new T.Vector3(0,0,1)).normalize()
  outward.z=-.16+.1*Math.sin(14*i)
  const fall=new T.Vector3(-.67+.135*Math.sin(i*2),-1,-.23+.19*Math.sin(22*i)).normalize()
  const knot=root.clone().addScaledVector(outward,.016).addScaledVector(fall,.012)
  for(const k of [-1,1]){
   const anchor=pick(v+k*.33/count)
   thread(v,5,[[anchor,.0019,0],[anchor.clone().lerp(knot,.48).addScaledVector(outward,.0028),.0017,.13],[knot,.0022,.25]])
  }
  function drop(d:number){return knot.clone().addScaledVector(fall,d).addScaledVector(outward,.012*(1-Math.exp(-58*d)))}
  thread(v,9,[[drop(-.003),.0018,.22],[knot,.0049,.25],[drop(.005),.0056,.29],
   [drop(.008),.0036,.34],[drop(.013),.0045,.40],[drop(.015),.0038,.43]])
  const length=.068+.006*Math.sin(i*15)
  for(let j=0;j<7;j++){
   const a=j*2.4+3*i
   const delta=new T.Vector3(Math.cos(a),0,Math.sin(a))
   thread(v+.0023*j,5,[[drop(.013).addScaledVector(delta,.002),.0015,.40],
    [drop(.024).addScaledVector(delta,.0039),.002,.56],
    [drop(.046).addScaledVector(delta,.006),.0021,.79],
    [drop(length+.003*Math.cos(a*4)).addScaledVector(delta,.009),.00075,1]])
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
