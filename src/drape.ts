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
    const fan=(a-.5)*(.61+.56*v)*width
    const lean=-.125+fan+.05*sin(4*v)*v+.04*sin(4.8*v+hip)*v*sway
    const press=2.1+stiff*1.2
    const wave=tau*(a*foldCount+.044*sin(5*v+hip)+.036*sin(a*14+v*4)+.09*a*v)
    const ridge=Math.tanh(press*sin(wave)*.62)
    const turn=cos(wave)
    const depth=(.009+.017*v)*(.81+.39*stiff)*(1+.18*sin(a*25+v*3))
    const original=tau*(a*7+.035*sin(6*v)+.2)
    const oldAngle=-.125+(a-.5)*(.61+.56*v)+.05*sin(4*v)*v+.016*cos(original)
    // Remove the reference blade before forming a new pressed fold. At the
    // waistband the underfold doubles back, then opens under its own weight.
    const base=z/cos(oldAngle)-(.008+.013*v)*(sin(original)+.19*sin(2*original+.4))
    const angle=lean+turn*(.65+.5*v)*width/foldCount*(.24-.097*v)
    const blade=depth*(.45+.72*ridge+.5*turn+.11*sin(wave*2+.3))
    x=(base+.042+.014*v+blade)*sin(angle)
    z=(base+.005+blade+.009*lift*v*v)*cos(angle)
    y+=v**4*(.005*turn-.008*sin(a*4+.8)+.004*sin(a*13))+.005*turn*(1-v)**5
    shade=.29*(1-ridge)*.5+.13*max(0,-turn)
  }
  if(part==='Wrap'){
    const t=((u-.46)/1.54-.5)*tau
    const unlock=ramp(.07,.89,v)
    const inside=1-ramp(.34,.95,Math.abs(t))
    const phase=t*ribs+1.5*sin(t*3+.7)+sway*(2.55*v-.67*sin(5*v+t*4))+.83*(hip-1)
    const crease=sin(phase)+.37*sin(2*phase+.66)+.26*cos(t*(ribs+6)+2.7*v)
    const tug=exp(-(((v-.21)/.21)**2))*(.55+.45*cos(t*3))
    const pull=sin(51*v-3.4*cos(t+.4)+hip*2)
    const amp=(.004+.016*unlock)*(.8+.42*stiff)
    const d=(1-.82*inside)*(amp*crease+tug*.0056*pull*(1.25-.47*stiff)+.005*sin(6*t+5*v)*v)
    x=x*(1+(spread-1)*unlock)+d*sin(t)
    z=z*(1+(spread-1)*unlock*(1-inside))+d*cos(t)-.006*inside
    y+=.007*unlock*v*v*crease+.006*lift*unlock*cos(7*t)-.004*weight*v
    // Keep hip gathers outside the curved back of the wooden form.
    if(y>.68&&y<1.02){
      const hipArc=ramp(.03,.17,v)*(1-ramp(.32,.43,v))
      const centre=-.010*exp(-(((y-.826)/.1)**2))
      const r=Math.hypot(x/(.142+.048*hipArc),(z-centre)/(.107+.032*hipArc))
      const out=1+max(0,1/r-1)
      x*=out;z=(z-centre)*out+centre
    }
    shade=(1-.8*inside)*(.18*max(0,-crease)+.08*tug*max(0,-pull))
  }
  if(part==='Sash'){
    const along=(1.67-u)/1.16
    const free=ramp(.32,.5,along)*(1-ramp(.73,.97,along))
    const fold=tau*(v*(3.5+1.7*(1-stiff))+.11*sin(7*along)+tension*.33)
    const flute=sin(fold)+.28*sin(2*fold+.4)
    const scoop=(.029+.015*weight-.025*tension)*free
    const billow=free*(.013+.01*lift+.008*flute-.007*tension)
    x-=billow*(1-ramp(.45,.67,along))
    z+=billow*ramp(.38,.6,along)+.005*free*cos(v*10)
    y-=scoop*(.22+.87*v*v)+.005*free*sin(fold)
    shade=.14*free*max(0,-flute)
  }
  if(part==='Train'||part==='Tassels'){
    const t=part==='Tassels'?1:limit(1-u/.51,0,1)
    const open=ramp(0,.95,t)
    const phase=tau*(v*(3.5+2.2*(1-stiff))+.23*t+.11*sin(5*t+v*3))
    const fluting=sin(phase)+.32*cos(2*phase+.85)
    const air=lift*.074+.023*(1-weight)
    x+=open*((v-.5)*(.18*lift+.056*ease-.026*weight)+.024*sin(t*7+ease)+.033*lift)
    z+=ramp(.06,.58,t)*(.019*fluting+.012*sin(v*10+t*4))-air*open
    y+=open*(.016*sin(6*v+hip)+.009*cos(phase)*t)
    shade=.16*open*max(0,-fluting)
  }
  return {x,y,z,shade}
 }
 return {fold,foldCount,trainLength}
}
