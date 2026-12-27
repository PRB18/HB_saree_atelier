import {CanvasTexture,ClampToEdgeWrapping,RepeatWrapping} from 'three'
import {chart,defaultEdge,panelMM,transitionMM} from './edge'
import type {Design} from './domain'
import {canvas,ornament} from './weave'

// One complete row, including the end frame and the transition. Work in mm
// before rasterising so a round medallion is round even between unequal rails.
export function drawRow(d:Design,precision=2){
 const e=d.edge??defaultEdge,layout=d.pallu??0
 const {height:h,radius:r,pitch,field}=chart(d.border,layout,e)
 const c=canvas(panelMM*precision,Math.ceil(h*precision))
 c.scale(precision,c.canvas.height/h)
 c.fillStyle='#101010';c.fillRect(0,0,panelMM,h)
 const gold='#fafafa',soft='#bdbdbd'
 function line(x:number,w:number,tone=gold){
  c.fillStyle=tone;c.fillRect(x-w/2,0,w,h)
 }
 function spot(x:number,y:number,radius:number,tone=gold){
  c.fillStyle=tone;c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill()
 }
 function ring(radius:number,width:number,tone=gold){
  c.strokeStyle=tone;c.lineWidth=width;c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.stroke()
 }
 function trail(points:number[],w:number,tone=gold,fill=false){
  c.strokeStyle=c.fillStyle=tone;c.lineWidth=w;c.beginPath()
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  if(fill)c.fill();else c.stroke()
 }
 function repeat(x:number,spacing:number,paint:(y:number,step:number)=>void){
  const n=Math.max(1,Math.round(h/spacing)),step=h/n
  c.save();c.translate(x,0)
  for(let j=0;j<n;j++)paint((j+.5)*step,step)
  c.restore()
 }
 function band(x:number,w:number){
  line(x,w,soft);line(x,.68*w,'#373737');line(x,.49*w,'#ccc')
  if(w>11)repeat(x,.72*w,(y,step)=>{
   const a=.215*w,b=.44*step
   trail([0,y-b,a,y,0,y+b,-a,y],1,'#303030',true)
   spot(0,y,.087*w)
  })
  else line(x,w*.18)
 }
 // Bound cross-border, with independent outer and inner cords.
 const f=e.frameWidth
 line(f/2,f,'#393939')
 for(const t of [.023,.183,.817,.977])line(f*t,Math.min(2,f*.04))
 for(const x of [.1*f,.9*f])band(x,.108*f)
 if(e.frame===2){
  for(let i=0;i<9;i++)line(f*(.25+.0625*i),f*(i%2?.019:.043),i%2?soft:gold)
 }else repeat(f/2,f*.62,(y,step)=>{
  const a=Math.min(.28*f,.46*step)
  c.save();c.translate(0,y)
  if(e.frame===1){
   ring(a,.075*a);ring(a*.84,.038*a)
   ornament(c,14,0,0,a*.8,gold,true)
  }else{
   trail([0,-step/2,a*.52,-a*.66,0,0,-a*.52,a*.66,0,step/2],1.25)
   ornament(c,16,0,0,.69*a,gold,true)
   for(const s of [-1,1])ornament(c,9,s*a*.67,s*a*.53,.36*a,soft,true)
  }
  c.restore()
 })
 for(let i=0;i<e.columns;i++){
  const start=f+i*pitch
  band(start+e.band/2,e.band)
  c.save();c.translate(start+e.band+field/2,h/2)
  const stem=field*.5
  const mark=(s:number)=>ornament(c,e.flower,0,0,r*s*e.scale/100,gold,true)
  if(layout===0){
   // Pearl rim, petals at the four cardinal points and fine inner cord.
   for(const s of [-1,1]){
    lineAt(s*stem*.93,1.3)
    for(const side of [-1,1]){
     const a=Math.min(field,h)*.088
     ornament(c,16,s*(stem*.78),side*h*.387,a,soft,true)
     trail([s*stem*.92,side*h*.22,s*stem*.92,side*h*.48,s*stem*.54,side*h*.48],1.2)
    }
   }
   ring(r,.033*r);ring(r*.84,.042*r);ring(r*.76,.017*r,soft)
   for(let j=0;j<40;j++){
    const a=j*Math.PI/20
    spot(.922*r*Math.cos(a),.922*r*Math.sin(a),r*(j%5?.027:.038))
   }
   // Fine pointed petals between the pearl rim and the central motif.
   c.save()
   for(let j=0;j<32;j++){
    c.rotate(Math.PI/16)
    trail([0,.58*r,.043*r,.672*r,0,.744*r,-.043*r,.672*r,0,.58*r],1.1,soft)
    spot(0,.67*r,r*.018)
   }
   c.restore()
   mark(.63)
  }else if(layout===2){
   const n=Math.max(1,Math.round(field/h)),a=field/n
   for(let j=0;j<n;j++){
    c.save();c.translate(-stem+a*(j+.5),0)
    for(const s of [1,.86]){
     const x=a*s/2,y=h*s/2
     trail([0,-y,x,0,0,y,-x,0,0,-y],s===1?2.5:1.25)
    }
    const size=Math.min(a,h)
    ornament(c,e.flower,0,0,.26*size*e.scale/100,gold,true)
    for(const s of [-1,1])for(const t of [-1,1]){
     ornament(c,8,s*.364*a,t*.36*h,.146*size,soft,true)
    }
    c.restore()
   }
  }else if(layout===1){
   for(const s of [-1,1]){
    for(let j=0;j<6;j++)lineAt(s*stem*(.48+j*.088),stem*(j%2?.021:.059))
   }
   mark(.38)
  }else{
   lineAt(-stem*.87,1);lineAt(stem*.87,1)
   mark(.32)
  }
  c.restore()
 }
 function lineAt(x:number,w:number){c.fillStyle=gold;c.fillRect(x-w/2,-h/2,w,h)}
 const t=panelMM-transitionMM
 band(t+5,10);line(t+13,1.7);line(t+46,3.6);line(t+51,1.8)
 if(e.transition===2){line(t+24,6);line(t+35,4)}
 else repeat(t+14,e.transition===0?31:20,(y,s)=>{
  if(e.transition===0){
   trail([1,y-.48*s,28,y,1,y+.48*s],1.45)
   trail([1,y-.31*s,18,y,1,y+.31*s],1,soft,true)
  }else{
   ornament(c,8,14,y,Math.min(s*.51,14),gold,true)
   spot(2.8,y,1.7);spot(25.2,y,1.7)
  }
 })
 return c.canvas
}

export function panelMap(d:Design){
 const map=new CanvasTexture(drawRow(d))
 map.flipY=false
 map.wrapS=ClampToEdgeWrapping;map.wrapT=RepeatWrapping
 return map
}
