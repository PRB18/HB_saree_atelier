import * as T from 'three'
import {suspension} from './suspension.ts'

// In metres. The design chart never changes, even while the cloth opens.
// Subdivide the elastic lattice four times in each direction for shading.
const cols=56,rows=12,sub=4,N=cols*sub,M=rows*sub,S=N+1,W=cols+1
const {clamp,smoothstep}=T.MathUtils
const {sin,cos,PI}=Math
const length=5.5,weft=1.15

// Use the original settled Flight surface, before Blender adds thickness.
// Coordinates in the saved NumPy v1 chart are [warp, weft, xyz], Z up.
// Cubic subdivision keeps its long curves smooth at inspection distance.
function hangingSurface(bytes:Uint8Array){
 const nx=109,ny=24
 const start=10+bytes[8]+256*bytes[9]
 if(bytes[6]!==1||bytes.length-start!==nx*ny*3*4)throw Error('Invalid Flight chart')
 const grid=new Float32Array(bytes.buffer,bytes.byteOffset+start,nx*ny*3)
 const temp=new Float32Array(S*ny*3),positions=new Float32Array(S*(M+1)*3)
 function cubic(a:Float32Array,k:number,step:number,n:number,s:number){
  const j=Math.min(n-2,Math.floor(s)),f=s-j,r=k+step*j
  const b=a[r],c=a[r+step]
  const prev=j?a[r-step]:2*b-c,next=j<n-2?a[r+2*step]:2*c-b
  const m=(c-prev)*.5,l=(next-b)*.5
  return b+f*(m+f*(3*(c-b)-2*m-l+f*(m+l-2*(c-b))))
 }
 const bounds=new T.Box3(),p=new T.Vector3()
 for(let i=0;i<=N;i++){
  for(let j=0;j<ny*3;j++)temp[i*ny*3+j]=cubic(grid,j,ny*3,nx,i*(nx-1)/N)
  for(let j=0;j<=M;j++){
   const k=i*ny*3,s=j*(ny-1)/M
   p.set(cubic(temp,k,3,ny,s),cubic(temp,k+2,3,ny,s),-cubic(temp,k+1,3,ny,s))
   p.toArray(positions,3*(j*S+i));bounds.expandByPoint(p)
  }
 }
 const centre=bounds.getCenter(p)
 for(let i=0;i<positions.length;i+=3){
  positions[i]-=centre.x;positions[i+1]-=centre.y;positions[i+2]-=centre.z
 }
 return positions
}

// A damped spring field around the hanging equilibrium. Warp, weft and
// diagonal coupling propagate a pull. The heavy pallu responds more slowly.
function elastic(){
 const n=W*(rows+1),d=new Float32Array(3*n),v=new Float32Array(3*n)
 const force=new Float32Array(n),goal=new T.Vector3()
 let held=false,moving=false,weight=1
 function grab(u:number,v:number){
  held=moving=true;goal.set(0,0,0)
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const x=(i/cols-u)*length,y=(j/rows-v)*weft
   force[j*W+i]=Math.exp(-x*x*6-y*y*9)
  }
 }
 function drag(x:number,y:number,z:number){goal.set(x,y,z).clampLength(0,.39)}
 function clear(){v.fill(0);d.fill(0);held=moving=false}
 function integrate(dt:number){
  if(!moving||!dt)return
  const steps=Math.ceil(dt*144),h=dt/steps
  let peak=0
  for(let step=0;step<steps;step++){
   peak=0
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const node=j*W+i,m=node*3
    const invMass=(.76+.24*smoothstep(i/cols,.06,.22))*weight
    const pull=held?force[node]*620:0
    const l=i?m-3:m,r=i<cols?m+3:m,t=j?m-3*W:m,b=j<rows?m+3*W:m
    const support=36+(j===0&&(i===0||i===cols)?270:0)
    for(let c=0;c<3;c++){
     const p=m+c,a=d[p]
     const tension=390*(d[l+c]+d[r+c]-2*a)+260*(d[t+c]+d[b+c]-2*a)
     const shear=52*(d[t+l-m+c]+d[t+r-m+c]+d[b+l-m+c]+d[b+r-m+c]-4*a)
     const g=c===0?goal.x:c===1?goal.y:goal.z
     const restoring=-(support+54*a*a)*a
     const acc=invMass*(tension+shear+restoring+pull*(g-a))-(8+pull*.06)*v[p]
     v[p]=clamp(v[p]+h*acc,-6,6)
    }
   }
   for(let i=0;i<d.length;i++){
    d[i]+=v[i]*h;peak=Math.max(peak,Math.abs(v[i])*.1+Math.abs(d[i]))
   }
  }
  if(dt>0&&!held&&peak<.00018)clear()
 }
 return {d,grab,drag,integrate,clear,get active(){return moving},release(){held=false},setWeight(w:number){weight=w}}
}

export function floatingSheet(bytes:Uint8Array){
 const geometry=new T.BufferGeometry(),count=(N+1)*(M+1)
 const p=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const uv=new T.BufferAttribute(new Float32Array(count*2),2),ao=uv.clone()
 const index:number[]=[]
 for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
  const n=j*S+i
  p.setXYZ(n,length*(i/N-.5),weft*(.5-j/M),0)
  uv.setXY(n,i/N,j/M);ao.setXY(n,1,.36)
  if(i<N&&j<M)index.push(n,n+S,n+1,n+1,n+S,n+S+1)
 }
 geometry.setIndex(index);geometry.setAttribute('position',p);geometry.setAttribute('uv',uv)
 geometry.setAttribute('uv1',ao);geometry.computeVertexNormals()
 const group=new T.Group(),mesh=new T.Mesh(geometry)
 mesh.name='Flight';mesh.userData.grid={cols,rows,sub};group.add(mesh)
 const pendulum=suspension(geometry),spring=elastic()
 const original=hangingSurface(bytes),pose=new Float32Array(original.length)
 let portrait=false,response=.79,time=0
 const guide=new Float32Array((N/2+1)*(M/2+1)*3)
 // Only the real, deformed surface is picked. Both light and raycaster
 // see the same triangles. The framing guide uses the quiescent pose.
 function layout(vertical:boolean){
  portrait=vertical
  // Change the orientation alone. Never squeeze extra folds into the phone view.
  const angle=vertical?1.39:0,c=cos(angle),s=sin(angle)
  let k=0
  for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
   const n=3*(j*S+i),x=original[n],y=original[n+1]
   pose[n]=x*c-y*s;pose[n+1]=x*s+y*c;pose[n+2]=original[n+2]
   if(!(j%2||i%2))for(let a=0;a<3;a++)guide[k++]=pose[n+a]
  }
 }
 layout(false)
 function sample(u:number,v:number,rest=false){
  const s=clamp(u,0,1)*N,t=clamp(v,0,1)*M
  const i=Math.min(N-1,Math.floor(s)),j=Math.min(M-1,Math.floor(t)),f=s-i,g=t-j
  const k=3*(j*S+i),a=rest?pose:p.array
  const xyz=(c:number)=>(1-g)*((1-f)*a[k+c]+f*a[k+3+c])+g*((1-f)*a[k+3*S+c]+f*a[k+3*S+3+c])
  return new T.Vector3(xyz(0),xyz(1),xyz(2))
 }
 let ties:T.BufferGeometry|undefined,local:Float32Array
 function bindFringe(fringe:T.Mesh){
  ties=fringe.geometry;local=new Float32Array(ties.attributes.position.array)
  const pos=ties.attributes.position,anchors=ties.attributes.tie
  for(let i=0;i<pos.count;i++){
   local[i*3]+=length*.5
   local[i*3+1]-=weft*(.5-anchors.getX(i))
  }
  fringe.frustumCulled=false
 }
 function updateFringe(){
  if(!ties)return
  const pos=ties.attributes.position,anchors=ties.attributes.tie,tex=ties.attributes.uv,A=p.array
  const a=pendulum.uniforms.threadAngle.value,b=pendulum.uniforms.looseAngle.value
  for(let i=0;i<pos.count;i++){
   const v=anchors.getX(i)*M,j=Math.min(M-1,Math.floor(v)),t=v-j,k=j*S*3,h=k+S*3
   const x=local[i*3],y=local[i*3+1],z=local[i*3+2],tip=tex.getX(i)**2
   const lag=tip*(a+(b-a)*(.51+.43*cos(tex.getY(i)*57)))
   pos.setXYZ(i,A[k]+(A[h]-A[k])*t+x*(portrait?.36:1)+lag*.021,
    A[k+1]+(A[h+1]-A[k+1])*t+y+(portrait?x*.44:0)+.045*lag*lag,
    A[k+2]+(A[h+2]-A[k+2])*t+z-.087*lag)
  }
  pos.needsUpdate=true;ties.computeBoundingSphere()
 }
 function render(open=1){
  const A=p.array,B=pose,D=spring.d
  const swings=pendulum.uniforms.swings.value,breath=pendulum.uniforms.breath.value
  const breeze=response*smoothstep(time,0,1.1)
  for(let i=0;i<=N;i++){
   const u=i/N,s=u*length,f=Math.min(Math.floor(i/sub),cols-1),gx=i/sub-f
   const st=u*(swings.length/2-1),l=Math.min(Math.floor(st),swings.length/2-2)*2
   const a=T.MathUtils.lerp(swings[l],swings[l+2],st-l/2)
   const b=T.MathUtils.lerp(swings[l+1],swings[l+3],st-l/2)
   const unfurl=open<1?smoothstep(open*1.08-.08*u,0,1):1
   for(let j=0;j<=M;j++){
    const v=j/M,n=(j*S+i)*3,g=Math.min(Math.floor(j/sub),rows-1),gy=j/sub-g
    const q=(g*W+f)*3,r=q+W*3
    const w0=(1-gx)*(1-gy),w1=gx*(1-gy),w2=(1-gx)*gy,w3=gx*gy
    const x=B[n],y=B[n+1],z=B[n+2]
    const sail=(.028*sin(1.88*s-time*1.22+v*.76)+.008*cos(3.35*s-time*1.75+v*1.2))*breeze
    const depth=(.65*(a*(1-v)+b*v)+sail)*(.24+.88*v)*sin(.32+2.50*u)
    const fall=(.008*breeze*sin(2.2*s-time*1.16+v*.8)+breath.x*sin(2*s)+breath.y*cos(2*s))*v
    A[n]=x+depth*(portrait?.42:.11)
    A[n+1]=y+fall+.19*depth
    A[n+2]=z+depth
    if(spring.active)for(let c=0;c<3;c++)A[n+c]+=w0*D[q+c]+w1*D[q+c+3]+w2*D[r+c]+w3*D[r+c+3]
    if(unfurl<1){
     // One broad sweep replaces the tightly gathered accordion at entry.
     const release=sin(PI*unfurl)
     A[n]=T.MathUtils.lerp((u-.5)*.64-.14*(v-.5),A[n],unfurl)
     A[n+1]=T.MathUtils.lerp((.5-v)*2.1+.22*(u-.5),A[n+1],unfurl)+release*.13
     A[n+2]=T.MathUtils.lerp(.12*sin(PI*2*u+.5*v),A[n+2],unfurl)+release*.2*sin(2*PI*u+.45*v)
    }
   }
  }
  p.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere()
  updateFringe()
 }
 function advance(dt:number,dx:number,dy:number,wind:boolean,open=1){
  if(wind){time+=dt;pendulum.breathe(dt);pendulum.advance(dt,dx,dy)}
  spring.integrate(dt)
  render(open)
 }
 function rest(){time=0;spring.clear();pendulum.rest()}
 return {group,mesh,geometry,guide,layout,sample,render,bindFringe,spring,advance,rest,
  setFabric(w:number){response=w;spring.setWeight(w);pendulum.setFabric(w)},lift:pendulum.lift}
}

export type Cascade=ReturnType<typeof floatingSheet>

// Allow clearance for both edges and the hanging fringe through a turn.
export function frameSheet(points:Float32Array,yaw:number,pitch:number,ratio:number){
 const c=cos(yaw),s=sin(yaw),a=cos(pitch),b=sin(pitch)
 let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity
 for(let i=0;i<points.length;i+=3){
  const x=c*points[i]+s*points[i+2],y=a*points[i+1]-b*(c*points[i+2]-s*points[i])
  left=Math.min(left,x);right=Math.max(right,x);bottom=Math.min(bottom,y);top=Math.max(top,y)
 }
 return {x:(left+right)/2,y:(top+bottom)/2-.042,span:Math.max((right-left+.26)/ratio,top-bottom+.32)*1.046}
}
