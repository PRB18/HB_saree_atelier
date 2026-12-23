import {MathUtils, type Mesh, type BufferAttribute} from 'three'

// Project the palm and the three layers below it onto narrow strips across
// the hip. Fit once per measurement edit, before interpolating to the new size.
export function restPalm(parts:Map<Mesh,Float32Array>){
 const hand:Mesh[]=[],layers:Mesh[]=[]
 const pos=(o:Mesh)=>o.geometry.attributes.position as BufferAttribute
 let wrist=0,end=-Infinity,y0=0,y1=0,count=0
 for(const [o,source] of parts){
   const p=pos(o)
   if(o.name==='ArmR'){
     hand.push(o)
     for(let i=0;i<p.count;i++)if(Math.abs(source[3*i+1]-.84)<.007){
       wrist+=p.getX(i);y0+=p.getY(i);count++
     }
   }else if(o.name.startsWith('FingerR')){
     hand.push(o)
     for(let i=0;i<p.count;i++)if(p.getX(i)>end){end=p.getX(i);y1=p.getY(i)}
   }else if(['Pleats','Sash','Wrap'].includes(o.name))layers.push(o)
 }
 if(!count||end<=wrist/count)return
 wrist/=count;y0/=count
 const n=18,step=(end-wrist)/n
 const strip=(x:number)=>(x-wrist)/step
 const centre=(s:number)=>y0+(y1-y0)*s/n
 const surface=new Float32Array(n+1)
 const inner=new Float32Array(n+1).fill(Infinity)
 for(const o of [...hand,...layers]){
   const p=pos(o),palm=hand.includes(o)
   for(let i=0;i<p.count;i++){
     const s=strip(p.getX(i)),z=p.getZ(i)
     if(s< -1||s>n+1||z<=0||Math.abs(p.getY(i)-centre(s))>.037)continue
     for(let j=Math.max(0,Math.floor(s));j<=Math.min(n,Math.ceil(s));j++){
       if(palm)inner[j]=Math.min(inner[j],z)
       else surface[j]=Math.max(surface[j],z)
     }
   }
 }
 // Smooth the support envelope so the fingers bridge individual pleat valleys.
 const offset=surface.map((z,i)=>z&&isFinite(inner[i])?MathUtils.clamp(z+.003-inner[i],-.052,.038):0)
 const support=offset.map((d,i)=>{
   for(let j=0;j<=n;j++)d=Math.max(d,offset[j]-.0038*Math.abs(i-j))
   return d
 })
 const smooth=support.map((d,i)=>(2*d+support[Math.max(0,i-1)]+support[Math.min(n,i+1)])/4)
 for(const o of hand){
   const p=pos(o),original=parts.get(o)!
   for(let i=0;i<p.count;i++){
     const u=MathUtils.clamp(strip(p.getX(i)),0,n),j=Math.min(n-1,Math.floor(u))
     const weight=MathUtils.clamp((1.052-original[i*3+1])/.212,0,1)
     // Blend towards the palm over the full length of the forearm so
     // the wrist doesn't kink when the hand meets a deeper pleat.
     const shift=MathUtils.lerp(smooth[j],smooth[j+1],u-j)
     const forearm=Math.max(-.021,smooth[0])
     p.setZ(i,p.getZ(i)+weight*MathUtils.lerp(forearm,shift,MathUtils.smoothstep(u,0,6)))
   }
   p.needsUpdate=true;o.geometry.computeVertexNormals();o.geometry.computeBoundingSphere()
 }
 for(const o of layers){
   const p=pos(o),ao=o.geometry.getAttribute('crease')
   for(let i=0;i<p.count;i++){
     const s=strip(p.getX(i)),j=Math.round(MathUtils.clamp(s,0,n))
     if(Math.abs(s-j)>6||p.getZ(i)<.04)continue
     const r2=((s-j)*step/.032)**2+((p.getY(i)-centre(j))/.044)**2+((p.getZ(i)-surface[j])/.051)**2
     ao.setX(i,ao.getX(i)+.48*Math.exp(-r2))
   }
   ao.needsUpdate=true
 }
}
