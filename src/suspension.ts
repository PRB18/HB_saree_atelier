import * as T from 'three'

// A cable of coupled pendulums along the two supports. Each station has
// a primary swing and a second, delayed hem angle. Rest is the Blender solve.
const count=15
export function suspension(g:T.BufferGeometry){
 const {position,uv}=g.attributes
 const pins=[new T.Vector3(),new T.Vector3()],samples=[0,0]
 for(let i=0;i<uv.count;i++){
  const side=Math.round(uv.getX(i))
  if(uv.getY(i)<.00001&&Math.abs(side-uv.getX(i))<.00001){
   pins[side].add(new T.Vector3().fromBufferAttribute(position,i));samples[side]++
  }
 }
 if(!samples.every(n=>n>0))throw Error('Missing upper selvedge pins')
 pins.forEach((v,i)=>v.divideScalar(samples[i]))
 const axis=pins[1].clone().sub(pins[0]),length=axis.length()
 axis.normalize()
 const a=new Float32Array(count*2),velocity=new Float32Array(a.length)
 const uniforms={grip:{value:pins[0]},axisOfFall:{value:axis},stationScale:{value:(count-1)/length},
  swings:{value:a},threadAngle:{value:0},looseAngle:{value:0},breath:{value:new T.Vector2()}}
 let response=.79,tipSpeed=0,looseSpeed=0,awake=false,airTime=0,time=0
 function breathe(dt:number){
  // Keep the tiny ambient wave separate from the decaying drag response.
  // Ramp from exact rest, without feeding energy into the pendulums.
  time+=dt
  const strength=.009*response*T.MathUtils.smoothstep(time,0,1.25)
  uniforms.breath.value.set(strength*Math.sin(time*1.26),strength*Math.cos(time*1.26))
 }
 function settle(){
  velocity.fill(0);a.fill(0);tipSpeed=looseSpeed=0;awake=false;airTime=0
  uniforms.threadAngle.value=uniforms.looseAngle.value=0
 }
 function rest(){
  settle();time=0;uniforms.breath.value.set(0,0)
 }
 function lift(){
  if(awake)return
  airTime=1.6
  for(let i=0;i<count;i++)velocity[2*i]=response*(.062-.024*i/(count-1))
  awake=true
 }
 function advance(dt:number,yaw:number,pitch:number){
  if(yaw||pitch){awake=true;airTime=2.8}
  if(!awake)return false
  const steps=Math.max(1,Math.ceil(dt*144)),h=dt/steps
  const damping=2.8/Math.sqrt(response)
  for(let j=0;j<steps;j++){
   // A passing draft excites the suspended sheet, then fades completely.
   // Integrate it as a torque so there is no jump when another drag starts.
   airTime=Math.max(0,airTime-h)
   const air=.48*response*airTime/3.6
   for(let k=0;k<count;k++){
    const i=k*2,station=k/(count-1)
    // Opposite ends lag in opposite directions during a turn. The
    // brocade end carries a little more mass than the body.
    const force=(pitch+(1-2*station)*yaw)*response/steps
    const weight=.81+.19*T.MathUtils.smoothstep(station,.06,.23)
    const draft=air*Math.sin(airTime*3.12-station*1.82)
    for(let layer=0;layer<2;layer++){
     const l=i+layer
     const curve=a[k?l-2:l]+a[k<count-1?l+2:l]-2*a[l]
     const pull=layer?40*(a[i]-a[l]):7*(a[i+1]-a[l])-21*a[l]
     velocity[l]=T.MathUtils.clamp(velocity[l]+h*((pull+68*curve)*weight+draft-
      damping*velocity[l])+force*(layer?3.8:2.1),-1.12,1.12)
    }
   }
   // Loose knotted strands continue to swing after the selvedge turns.
   const tip=uniforms.threadAngle
   tipSpeed+=h*(-114*tip.value-5.6*tipSpeed-11*velocity[1])-(yaw+pitch)*3/steps
   tip.value=T.MathUtils.clamp(tip.value+h*tipSpeed,-.49,.49)
   const loose=uniforms.looseAngle
   looseSpeed+=h*(-78*loose.value-3.65*looseSpeed-8*velocity[1])-(yaw+.62*pitch)*2.6/steps
   loose.value=T.MathUtils.clamp(loose.value+h*looseSpeed,-.46,.46)
   for(let l=0;l<a.length;l++)a[l]=T.MathUtils.clamp(a[l]+h*velocity[l],-.28,.28)
  }
  if(!airTime&&Math.abs(tipSpeed)+Math.abs(uniforms.threadAngle.value)<.002&&
    Math.abs(looseSpeed)+Math.abs(uniforms.looseAngle.value)<.002&&
    a.every((value,i)=>Math.abs(value)+Math.abs(velocity[i])<.00023))settle()
  return awake
 }
 return {uniforms,rest,lift,advance,breathe,setFabric(x:number){response=x}}
}

export const swingShader=`
#if defined(HB_FLIGHT) || defined(HB_FRINGE)
 uniform vec3 grip,axisOfFall;
 uniform float stationScale,threadAngle,looseAngle;
 uniform vec2 breath;
 uniform vec2 swings[${count}];
 vec3 turn(vec3 d,float c,float s){
  return d*c+cross(axisOfFall,d)*s+axisOfFall*dot(axisOfFall,d)*(1.-c);
 }
 vec3 suspensionOffset(vec3 p,inout vec3 n){
  float along=dot(p-grip,axisOfFall);
  vec3 r=p-grip-along*axisOfFall;
  float column=clamp(along*stationScale,0.,${count-1}.);
  int i=min(int(column),${count-2});
  float f=column-float(i);
  vec2 a=swings[i],b=swings[i+1];
  vec2 left=.5*(b-swings[max(i-1,0)]),right=.5*(swings[min(i+2,${count-1})]-a);
  // Cubic interpolation keeps normals continuous between stations.
  vec2 A=2.*(a-b)+left+right,B=3.*(b-a)-2.*left-right;
  vec2 angles=a+f*(left+f*(B+f*A));
  vec2 slope=stationScale*(left+f*(2.*B+f*3.*A));
  if(column==0.||column==${count-1}.)slope=vec2(0.);
  // Analytic derivative keeps the normal field in phase with the folds.
  vec2 phase=along*1.39+vec2(0.,-.44);
  vec2 wave=breath.x*cos(phase)-breath.y*sin(phase);
  angles+=wave*vec2(.52,1.);
  slope-=1.39*(breath.x*sin(phase)+breath.y*cos(phase))*vec2(.52,1.);
  // A much smaller travelling ripple with different phase at the hem.
  // Both the surface and the binding use the same displacement gradient.
  vec2 ripple=along*7.1+vec2(.7,-1.2);
  vec2 amplitude=vec2(.10,.23);
  angles+=amplitude*(breath.y*cos(ripple)-breath.x*sin(ripple));
  slope-=7.1*amplitude*(breath.y*sin(ripple)+breath.x*cos(ripple));
  float t=clamp(length(r)/1.55,0.,1.);
  float angle=mix(angles.x,angles.y,t*t*(3.-2.*t));
  vec3 grad=axisOfFall*mix(slope.x,slope.y,t*t*(3.-2.*t))+
            r*(angles.y-angles.x)*(6./(1.55*1.55))*(1.-t);
  float c=cos(angle),s=sin(angle);
  // Inverse transpose of the varying rotation. The pinned axis is invariant.
  n=normalize(turn(n-grad*dot(n,cross(axisOfFall,r)),c,s));
  vec3 movement=turn(r,c,s)-r;
  #ifdef HB_FRINGE
   // Vary the two pendulum modes by bundle, keeping the three roots fixed.
   float group=cos(uv.y*57.);
   float lag=mix(threadAngle,looseAngle,.51+.43*group)+wave.y*1.7;
   float side=.28*lag+.22*(looseAngle-threadAngle)*group+breath.x*(1.+group);
   vec3 tip=vec3(sin(side),1.-cos(lag)*cos(side),-sin(lag));
   movement+=turn(tip,c,s)*(.083*uv.x*uv.x);
  #endif
  return movement;
 }
#endif
`
