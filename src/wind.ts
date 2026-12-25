import {Vector2,MathUtils} from 'three'

// Camera deltas give the free cloth an impulse. Integrate with bounded time
// steps so a slow frame or a background tab cannot explode the spring.
export function inertia(){
 const lag=new Vector2(),speed=new Vector2()
 const uniforms={silkTime:{value:0},dragLag:{value:lag},mobility:{value:.8}}
 let target=.8
 return {uniforms,setFabric(v:number){target=v},
  rest(){lag.set(0,0);speed.set(0,0)},
  advance(dt:number,x:number,y:number,ambient:boolean){
   if(ambient)uniforms.silkTime.value+=dt
   uniforms.mobility.value=MathUtils.damp(uniforms.mobility.value,target,5,dt)
   speed.x-=MathUtils.clamp(x*13,-4,4)
   speed.y-=MathUtils.clamp(y*11,-4,4)
   speed.clampLength(0,8)
   const n=Math.max(1,Math.ceil(dt*100))
   for(let i=0;i<n;i++){
    const h=dt/n
    speed.addScaledVector(lag,-h*55).multiplyScalar(Math.exp(-h*6.7))
    lag.addScaledVector(speed,h).clampLength(0,.68)
   }
   return lag.lengthSq()+speed.lengthSq()>.000002
  }}
}
