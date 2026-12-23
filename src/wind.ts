import {DataTexture,DataUtils,HalfFloatType,LinearFilter,RGBAFormat} from 'three'

// Damped transverse modes on the two yarn axes. The rest shape takes
// gravity. Moving air pressure acts only on the displacement from that shape.
export function breezeField(){
 const nx=53,ny=15,N=nx*ny
 const height=new Float32Array(N),velocity=new Float32Array(N)
 const sample=new Float32Array(N)
 const texels=new Uint16Array(4*N)
 const texture=new DataTexture(texels,nx,ny,RGBAFormat,HalfFloatType)
 texture.magFilter=texture.minFilter=LinearFilter
 texture.needsUpdate=true
 let clock=0,debt=0,launch=-.58,life=3.75,strength=1,across=.38,seed=874
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const dt=1/90
 function step(response:number){
  clock+=dt
  if(clock-launch>life){
    launch=clock;life=3.4+rand()*3.1
    strength=(.68+.51*rand())*(rand()<.25?-1:1);across=.08+.84*rand()
  }
  const centre=(clock-launch)*(.285+.055*response)-.13
  const weight=1/response
  const drag=2.1+.30*weight
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const k=j*nx+i,h=height[k],u=i/(nx-1),v=j/(ny-1)
   const mass=1+.82*(v<.13||v>.87?1:0)+.63*Math.max(0,1-u*7)
   const warp=height[k-(i>0?1:0)]+height[k+(i<nx-1?1:0)]-2*h
   const weft=height[k-(j>0?nx:0)]+height[k+(j<ny-1?nx:0)]-2*h
   const dist=(u-centre+.098*(v-across))/.119
   const thrust=2.24*strength*(1-1.84*dist*dist)*Math.exp(-dist*dist-2.35*(v-across)**2)
   const tether=17+61*(1-v)**4*(Math.exp(-180*(u-.234)**2)+Math.exp(-165*(u-.897)**2))
   const load=(warp*280+weft*115-tether*h+thrust*response)/mass
   velocity[k]+=(load-drag*velocity[k])*dt
  }
  for(let i=0;i<N;i++)height[i]+=velocity[i]*dt
 }
 function advance(seconds:number,response:number){
  debt+=Math.min(seconds,.06)
  while(debt>=dt){step(response);debt-=dt}
  // Reconstruct the surface between fixed solver ticks on high refresh displays.
  for(let i=0;i<N;i++)sample[i]=height[i]-velocity[i]*(dt-debt)
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const k=i+j*nx
   const hx=sample[i<nx-1?k+1:k]-sample[i?k-1:k]
   const hy=sample[j<ny-1?k+nx:k]-sample[j?k-nx:k]
   texels[4*k]=DataUtils.toHalfFloat(sample[k])
   texels[4*k+1]=DataUtils.toHalfFloat(hx*5.7)
   texels[4*k+2]=DataUtils.toHalfFloat(hy*6.2)
   texels[4*k+3]=DataUtils.toHalfFloat(velocity[k])
  }
  texture.needsUpdate=true
 }
 return {texture,advance}
}
