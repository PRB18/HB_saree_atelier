import {counts,type Edge} from './edge'
import {hangingKnots} from './knots'
import * as T from 'three'

// Sample the actual terminal edge, including the curved return on the floor.
// One draw for all knotted bundles. Thread tips have their own response.
export function kuchu(g:T.BufferGeometry,air:boolean,e:Readonly<Edge>){
 const {position,uv}=g.attributes,uv1=g.attributes.uv1??g.attributes.contact
 const count=counts[e.density],style=e.style===3?0:e.style
 const edge:{v:number;p:T.Vector3;w:number}[]=[]
 for(let i=0;i<uv.count;i++)if(uv.getX(i)<.000007&&uv1.getY(i)<.5)
  edge.push({v:uv.getY(i),p:new T.Vector3().fromBufferAttribute(position,i),w:uv1.getY(i)})
 edge.sort((a,b)=>a.v-b.v)
 if(edge.length<2)throw Error('Pallu edge missing')
 // Hanging knots are bound relative to the straight selvedge, then
 // carried by the animated edge, even when rebuilt during a lift.
 if(air)return hangingKnots([{v:0,p:new T.Vector3(-2.75,.575,0)},{v:1,p:new T.Vector3(-2.75,-.575,0)}],count,style)
 const pos:number[]=[],tex:number[]=[],contact:number[]=[],idx:number[]=[]
 for(let i=0;i<count;i++){
  const h=(i+.5)/count
  const k=Math.max(1,edge.findIndex(q=>q.v>=h))
  const a=edge[k-1],b=edge[k]
  const t=T.MathUtils.clamp((h-a.v)/Math.max(.00001,b.v-a.v),0,1)
  const root=a.p.clone().lerp(b.p,t),release=T.MathUtils.lerp(a.w,b.w,t)
  const length=[.068,.045,.095][style]*(1+.06*Math.cos(7*i))
  const down=new T.Vector3(.09*Math.cos(6*h),0,-1)
  const normal=new T.Vector3(0,1,0)
  const transverse=down.clone().cross(normal).normalize()
  for(let thread=0;thread<6;thread++){
   const start=pos.length/3
   const core=thread===0
   const rings=core?[[0,.0017],[.19,.0022],[.25,.0045],[.35,.0047],[.4,.0028],[.42,.0018]]:
    [[.36,.0015],[.51,.0023],[.85,.00165],[1+.042*Math.sin(thread*32+i),.00055]]
   const sides=core?7:4
   for(let j=0;j<rings.length;j++){
    const [u,r]=rings[j]
    const axis=root.clone().addScaledVector(down,u*length)
     .addScaledVector(transverse,.0021*u*Math.sin(i*18+u*3)+(core?0:(thread-3)*(style===1?.006:.0036)*(u-.34)))
     .addScaledVector(normal,.004*Math.sin(Math.PI*u))
    for(let s=0;s<sides;s++){
     const angle=2*Math.PI*s/sides
     const v=axis.clone().addScaledVector(normal,r*Math.cos(angle)).addScaledVector(transverse,r*Math.sin(angle))
     v.y=Math.max(v.y,.00045)
     pos.push(v.x,v.y,v.z);tex.push(u,h+thread*.001)
     contact.push(.81+.18*u,release+(.36-release)*u)
     const l=start+s+j*sides,q=start+(s+1)%sides+j*sides
     if(j>0)idx.push(l-sides,q-sides,l,q-sides,q,l)
    }
   }
  }
 }
 const mesh=new T.BufferGeometry()
 mesh.setIndex(idx)
 mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 mesh.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
 mesh.setAttribute('uv1',new T.Float32BufferAttribute(contact,2))
 mesh.computeVertexNormals()
 return new T.Mesh(mesh)
}
