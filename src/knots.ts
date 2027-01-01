import * as T from 'three'

type Point={v:number;p:T.Vector3}
// Individual bundles share one draw. Two groups of warp ends meet at each
// knot, turn down under gravity and open into strands below its binding.
export function hangingKnots(edge:Point[],count:number,style:number){
 const pos:number[]=[],uv:number[]=[],contact:number[]=[],idx:number[]=[],ties:number[]=[]
 const strands=style===1?24:30,flared=style===1
 function pick(v:number){
  const i=Math.max(1,edge.findIndex(x=>x.v>=v))
  const a=edge[i-1],b=edge[i]
  return a.p.clone().lerp(b.p,(v-a.v)/(b.v-a.v))
 }
 type Ring=[T.Vector3,number,number]
 function thread(h:number,sides:number,rings:Ring[],rootV:number,startV=rootV){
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
    ties.push(j?rootV:startV);pos.push(v.x,v.y,v.z);uv.push(t,h+k*.0001);contact.push(.83+.17*t,.36)
    const n=start+j*sides+k,m=start+j*sides+(k+1)%sides
    if(j)idx.push(n-sides,m-sides,n,m-sides,m,n)
   }
  }
 }
 for(let i=0;i<count;i++){
  const v=(i+.5+.032*Math.sin(24*i))/count,root=pick(v)
  const outward=pick(v+.01).sub(pick(v-.01)).cross(new T.Vector3(0,0,1)).normalize()
  outward.z=-.09+.11*Math.sin(14*i)
  const fall=new T.Vector3(-.46+.067*Math.sin(i*2),-1,-.1+.23*Math.sin(22*i)).normalize()
  const fan=new T.Vector3(-fall.y,fall.x,0).normalize()
  const depth=fall.clone().cross(fan)
  const knot=root.clone().addScaledVector(outward,.022).addScaledVector(fall,.009)
  for(const k of [-1,0,1]){
   const anchor=pick(v+k*.37/count)
   thread(v,5,[[anchor,.0022,0],[anchor.clone().lerp(knot,.48).addScaledVector(outward,.0028),.0018,.09],[knot,.0025,.19]],v,v+k*.37/count)
  }
  function drop(d:number){
   const curl=Math.max(0,d-.035)
   return knot.clone().addScaledVector(fall,d)
    .addScaledVector(outward,.019*(1-Math.exp(-44*d)))
    .addScaledVector(fan,curl*curl*(1.9+1.43*Math.cos(i*22)))
  }
  thread(v,12,[[drop(-.003),.002,.16],[knot,.0059,.19],[drop(.003),.0071,.214],[drop(.006),.0059,.235],
   [drop(.008),.0045,.255],[drop(.009),.0061,.27],[drop(.011),.0065,.29],
   [drop(.012),.0059,.31],[drop(.014),.0066,.34],[drop(.016),.0054,.37]],v)
  const length=[.078,.051,.107][style]+.005*Math.sin(i*15)+.003*Math.cos(i*4)
  for(let j=0;j<strands;j++){
   const a=j*2.4+3*i
   const radius=Math.sqrt((j+.5)/strands)
   const delta=fan.clone().multiplyScalar(Math.cos(a)*radius).addScaledVector(depth,Math.sin(a)*radius*.68)
   const tip=length+.006*Math.cos(a*4)+.004*Math.sin(i*7+j)
   const r=(flared?.00265:.00225)-.00132*radius
   const curl=.0026*Math.sin(5*a)
   thread(v+.00038*(j-15),4,[[drop(.014).addScaledVector(delta,.004),.00132,.33],
    [drop(.024).addScaledVector(delta,.007),r,.47],
    [drop(length*.56).addScaledVector(delta,flared?.011:.0095).addScaledVector(fan,curl),r,.70],
    [drop(tip-.009).addScaledVector(delta,flared?.016:.012).addScaledVector(fan,curl*.6),r*.78,.89],
    [drop(tip).addScaledVector(delta,(flared?.018:.014)+.003*Math.cos(a*9)).addScaledVector(fan,-curl),flared?.00093:.00031,1]],v)
  }
 }
 const mesh=new T.BufferGeometry()
 mesh.setIndex(idx)
 mesh.setAttribute('tie',new T.Float32BufferAttribute(ties,1))
 mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 mesh.setAttribute('uv1',new T.Float32BufferAttribute(contact,2))
 mesh.computeVertexNormals()
 return new T.Mesh(mesh)
}
