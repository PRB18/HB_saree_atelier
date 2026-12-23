import type {Measures} from './domain.ts'

// Weight, bending stiffness and the spacing of the folds are artistic proxies.
// The Blender surface provides the rest position and the UVs follow the grain.
export const clothProfiles=[
 {weight:.82,stiff:.59,ribs:15,lift:.18,folds:7}, // Banarasi
 {weight:1,stiff:.91,ribs:11,lift:.46,folds:6},    // Kanjivaram
 {weight:.46,stiff:.29,ribs:20,lift:.24,folds:8},  // Chanderi
 {weight:.23,stiff:.72,ribs:17,lift:1,folds:7}    // Organza
]
const {min,max,sin,cos,PI,exp}=Math
const tau=2*PI
const limit=(x:number,lo:number,hi:number)=>min(hi,max(lo,x))
function ramp(a:number,b:number,x:number){
 const t=limit((x-a)/(b-a),0,1);return t*t*(3-2*t)
}

export function drape(m:Measures,fabric:number){
 const cloth=clothProfiles[fabric]
 const {weight,stiff,ribs,lift}=cloth
 const ease=limit((m.length-550-1.8*(m.hip-97)-.75*(m.waist-71)-.4*(m.bust-90))/125,-1,1)
 const hip=limit((m.hip-m.waist)/26,.2,1.9)
 const clothWidth=limit(m.width/114,.8,1.28)
 const foldCount=limit(cloth.folds+Math.round(1.75*ease),4,10)
 const width=(.90+ease*.17+lift*.13+stiff*.08)*clothWidth
 const spread=.91+lift*.14+stiff*.085+ease*.035
 const tension=limit(.5+(m.bust-m.waist-19)/66+.34*(1-clothWidth),.15,.85)
 const drop=limit(m.drop/100,.68,1.3)
 const sway=(.91+.25*ease)/drop
 const trainLength=limit(.17*ease+.037*(weight-.7)-.032*lift,-.18,.18)

 function fold(part:string,u:number,v:number,x:number,y:number,z:number){
  let shade=0
  if(part==='Pleats'){
    const a=limit((u-.4)/.395,0,1)
    // Accordion blades have a long exposed face and a short return.
    // The pleat packet spreads towards the hem but stays pinned at the navel.
    const old=.061+(a-.5)*(.49+.83*v)+.012*cos(tau*a*7)
    const foundation=z/cos(old)-(.008+.013*v)*sin(tau*a*7)
    const fall=.75*ramp(.04,.94,v)+.25*v
    const phi=tau*(a*foldCount+.044*sin(6*v+a*11)*v+.10*sin(a*3)*fall+.062*sin(a*15+.74*v))
    const roll=Math.tanh(2.6*sin(phi))
    const arc=.06+(a-.5)*(.47+.88*fall)*width-.172*fall+.032*sin(v*5)*ease
    const sweep=arc+(.50+.83*fall)/foldCount*(.24*sin(phi)+.045*sin(2*phi))
    const liftEdge=(.011+.016*fall)*(.78+.37*stiff)*(1+.14*sin(a*21))
    const ridge=liftEdge*(.74-.60*cos(phi)+.21*roll)
    x=(foundation+.04+ridge)*sin(sweep)
    const turnback=1-ramp(0,.045,min(a,1-a))
    z=(foundation+.002+ridge)*cos(sweep)-turnback*(.024+.033*fall+ridge*.85)
    y+=v**4*(.004*sin(phi)-.006*sin(a*4+.8)+.002*sin(a*13))
    shade=.18*(1+cos(phi))+.07*(1-roll)+turnback*.18
  }
  if(part==='Wrap'){
    const t=((u-.46)/1.54-.5)*tau
    const base=ramp(.145,.82,v)
    const front=1-ramp(.25,.92,Math.abs(t))
    const phase=t*(ribs-4)+1.16*sin(t*3+.7)+sway*(2.35*v-.51*sin(4*v+t*4))+.84*(hip-1)
    const crease=sin(phase)+.31*sin(2*phase+.66)+.37*cos(t*6+1.7*v)
    const bias=sin(36*v-5.6*sin(.92*Math.abs(t))-.81*hip)
    const gather=exp(-(((v-.21-.070*sin(Math.abs(t)))/.166)**2))
    const d=(1-.95*front)*((.002+.015*base)*(.73+.41*stiff)*crease+.0024*bias*gather+.006*sin(5*t-6*v)*base)
    x=x*(1+(spread-1)*base)+d*sin(t)
    z=z*(1+(spread-1)*base*(1-front))+d*cos(t)-.003*front
    y+=.004*base*crease+.004*lift*base*cos(7*t)-.003*weight*v
    shade=(1-.74*front)*(.11*max(0,-crease)+.065*gather*max(0,-bias))
  }
  if(part==='Sash'){
    const along=(1.67-u)/1.16
    const free=ramp(.32,.5,along)*(1-ramp(.73,.97,along))
    const fold=tau*(v*(3.5+1.7*(1-stiff))+.11*sin(7*along)+tension*.33)
    const flute=sin(fold)+.28*sin(2*fold+.4)
    const scoop=(.017+.011*weight-.018*tension)*free
    const billow=free*(.005+.007*lift+.006*flute-.006*tension)
    x-=billow*(1-ramp(.45,.67,along))
    z+=billow*ramp(.38,.6,along)+.005*free*cos(v*10)
    y-=scoop*(.22+.87*v*v)+.005*free*sin(fold)
    shade=.26*free*max(0,-flute)
  }
  if(part==='Train'||part==='Tassels'){
    const t=part==='Tassels'?1:limit(1-u/.51,0,1)
    const open=ramp(0,.95,t)
    const phase=tau*(v*(3.5+2.2*(1-stiff))+.23*t+.11*sin(5*t+v*3))
    const fluting=sin(phase)+.32*cos(2*phase+.85)
    const air=lift*.031+.009*(1-weight)
    x+=open*((v-.5)*(.09*lift+.056*ease-.036*weight)+.010*sin(t*7+ease)+.016*lift)
    z+=ramp(.06,.58,t)*(.009*fluting+.006*sin(v*10+t*4))-air*open
    y+=open*(.016*sin(6*v+hip)+.009*cos(phase)*t)
    shade=.29*open*max(0,-fluting)
  }
  return {x,y,z,shade}
 }
 return {fold,foldCount,trainLength}
}
