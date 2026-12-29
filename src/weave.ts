// Authored textile repeat drawings. The blue/green masks stay independent of cloth colour.
import * as T from 'three'
import {borderMM,panelMM} from './edge'
import type {Design,Stroke} from './domain'
type C=CanvasRenderingContext2D
export function canvas(w:number,h:number){
 const a=document.createElement('canvas');a.width=w;a.height=h;return a.getContext('2d')!
}
function path(c:C,p:string,fill=false){const b=new Path2D(p);if(fill)c.fill(b);else c.stroke(b)}
function dot(c:C,x:number,y:number,r:number){c.beginPath();c.arc(x,y,r,0,7);c.fill()}
function leaf(c:C,x:number,y:number,a:number,size:number){
 c.save();c.translate(x,y);c.rotate(a);c.scale(size,size);path(c,'M0 0 Q-9 -11 1 -19 Q8 -9 0 0Z',true);c.restore()
}
function flower(c:C,x:number,y:number,size:number,n=8){
 c.save();c.translate(x,y);c.scale(size,size)
 for(let j=0;j<n;j++){c.rotate(2*Math.PI/n);leaf(c,0,-4.8,0,.75)}
 dot(c,0,0,3.5);c.restore()
}
export function ornament(c:C,id:number,x:number,y:number,r:number,col:string,small=false){
 c.save();c.translate(x,y);c.scale(r/50,r/50);c.fillStyle=c.strokeStyle=col;c.lineWidth=small?3.5:2.4;c.lineCap='round';c.lineJoin='round'
 if(id===0){
  path(c,'M0 43V-35 M0 30 Q-37 28 -31 2 M0 30 Q37 28 31 2')
  flower(c,0,-8,1.32,10)
  for(const s of [-1,1]){
   c.save();c.scale(s,1)
   leaf(c,2,35,1.05,1.03);leaf(c,5,25,.72,1.07)
   leaf(c,14,19,1.22,.97);leaf(c,24,8,.48,.77)
   leaf(c,6,-23,.67,.81);dot(c,24,-15,3.7)
   dot(c,13,36,2.3);dot(c,31,16,2.6)
   c.restore()
  }
  leaf(c,0,-25,0,1.13)
  dot(c,0,41,3.1)
 }else if(id===1){
  path(c,'M7 -41 C-19 -36 -39 -2 -32 21 C-26 49 22 50 30 20 C39 -11 1 -10 4 -25 C4 -35 23 -27 16 -18 C32 -24 29 -45 7 -41Z')
  path(c,'M-24 21 Q-31 0 -6 -29 Q-12 -12 13 -3 M-22 28 Q5 46 22 24')
  flower(c,2,14,1.04,9);leaf(c,-17,5,.3,.63)
  for(let i=0;i<13;i++)dot(c,-26+i*3.8,30+9*sin(i/12*Math.PI),1.3)
  dot(c,15,-26,2.7)
 }else if(id===2){
  path(c,'M0 28 Q-4 10 -39 -26 Q-44 23 0 28 Q43 22 39 -26 Q5 2 0 28Z M0 22 Q-24 -6 0 -42 Q23 -6 0 22Z')
  path(c,'M0 18 Q-10 -9 0 -26 Q10 -10 0 18Z M0 27 Q-18 6 -32 -8 Q-31 17 0 27Z M0 27 Q18 6 32 -8 Q31 17 0 27Z',true)
  path(c,'M-44 18 Q-26 43 0 31 Q26 43 44 18 M0 31L0 42')
  dot(c,0,39,4);dot(c,21,-24,3);dot(c,-21,-24,3)
 }else if(id===3){c.beginPath();c.arc(0,0,30,0,7);c.stroke();path(c,'M-21 21L21 -21')}
 else {
  const line=(p:string)=>path(c,p),solid=(p:string)=>path(c,p,true)
  function ring(x:number,y:number,r:number){c.beginPath();c.arc(x,y,r,0,2*PI);c.stroke()}
  function radial(n:number,fn:(i:number)=>void){
   c.save()
   for(let i=0;i<n;i++){fn(i);c.rotate(2*PI/n)}
   c.restore()
  }
  function pair(fn:()=>void){c.save();fn();c.scale(-1,1);fn();c.restore()}
  c.lineWidth=small?3.1:2.8
  switch(id){
   case 4: // Interlaced flower with linked ogees
    radial(4,()=>{
     line('M0 -44 Q-4 -29 -21 -24 Q-36 -19 -44 0 M-5 -34 Q-8 -25 -16 -22')
     leaf(c,-22,-24,-.76,.86);leaf(c,0,-27,0,.72);dot(c,11,-26,2.3)
    });ring(0,0,19);flower(c,0,0,.88);break
   case 5:
    line('M-7 44 C-30 5 33 3 4 -29 M-4 38 Q-4 12 -29 12 M-2 14 Q19 -13 30 7 M5 -6 Q-5 -27 -25 -9')
    flower(c,1,-30,.91);flower(c,-29,12,.72);flower(c,30,9,.74)
    leaf(c,-7,38,.86,1.22);leaf(c,-2,15,-.86,1.13);leaf(c,11,-18,.97,1.13);leaf(c,-17,-15,-.48,.87);break
   case 6:
    // Peacock enclosed in a bangle
    ring(0,0,43);radial(20,()=>dot(c,0,-38,1.45))
    line('M-10 13 C-30 21 -34 0 -27 -13 Q-9 -21 2 6 M-24 -12 Q-18 -27 -7 -12 Q4 -27 14 -11 Q33 -9 22 6')
    for(let i=-2;i<=2;i++){const xx=i*10;const yy=-14+Math.abs(i)*6;leaf(c,xx*.75,5,i*.32,.86);dot(c,xx,yy,2.5)}
    solid('M-21 15 Q-9 0 7 4 Q15 6 12 -8 C0 -30 29 -31 26 -13 L33 -8 L21 -9 C17 -3 30 8 9 21 Q-2 28 -21 15Z')
    line('M14 -24L12 -32M18 -24L20 -32M21 -23L26 -29 M6 22L1 30 M13 21L14 29 M-12 31L17 31')
    c.globalCompositeOperation='destination-out';dot(c,20,-17,2.1);line('M-13 15Q7 23 12 8Q-5 8 -13 15');break
   case 7:
    pair(()=>{line('M0 -44 L7 -27 H12 V-17 H18 V-7 H24 V3 H30 V14 H38 V24 H44 V35 H0 M0 -20L30 27 H0')
     for(let i=0;i<4;i++)dot(c,10+i*6,-12+10*i,1.8)})
    leaf(c,0,18,0,1.3);line('M-40 42H40');break
   case 8:
    ring(0,0,41);ring(0,0,30);radial(24,()=>dot(c,0,-35.5,2.5))
    radial(8,()=>{leaf(c,0,-11,0,.84);dot(c,4,-10,1.65)})
    ring(0,0,7);dot(c,0,0,3);break
   case 9:
    line('M0 42Q-60 -14 0 -45Q61 -14 0 42Z M0 30Q-40 -9 0 -34Q41 -9 0 30Z')
    ring(0,-5,14);dot(c,0,-5,7);pair(()=>{for(let i=0;i<7;i++)dot(c,25*sin((i+1)*PI/8),-35+i*10,1.4)});break
   case 10:
    line('M-38 36Q-17 21 21 21L43 9M-5 14L-3 24M4 15L10 22')
    solid('M-29 -19C-38 -47 -2 -51 4 -27Q24 -20 17 -3L39 28L8 13Q-14 19 -20 -7L-22 -16Z M-29 -27 Q-41 -26 -36 -11L-27 -18Z')
    leaf(c,-19,26,-1.8,.94);leaf(c,23,19,.25,1.04)
    c.globalCompositeOperation='destination-out';dot(c,-19,-30,2.5)
    line('M-22 -14 Q-5 -13 -4 -26 M-5 -15 Q19 -19 15 4 Q-6 3 -5 -15 M1 -9L10 -1');break
   case 11:
    solid('M-29 -20 Q-11 -30 9 -19 Q23 -31 34 -19 Q43 -12 39 16 Q36 35 25 24 L28 17 Q34 20 32 6L24 0 L17 9V31H7V11H-12V31H-23L-27 5Q-39 -4 -29 -20Z')
    line('M-30 -17Q-41 -13 -38 8L-41 15 M-7 -22 V-36 M-16 -29L-7 -39L3 -29 M-26 38H23')
    c.globalCompositeOperation='destination-out';line('M-23 -24V-4 Q-6 10 9 -4 V-22 M12 -16Q21 -20 22 -6Q14 0 12 -16Z')
    flower(c,-7,-12,.52);dot(c,30,-12,2.3);break
   case 12:
    line('M2 43Q6 9 -3 -11M4 34 Q4 15 25 18 M0 20Q-6 11 -27 11')
    solid('M-3 -6Q-24 -4 -32 -32Q-15 -27 -16 -42Q-4 -37 0 -30 Q6 -34 10 -43 Q11 -31 28 -37Q23 -7 -3 -6Z')
    pair(()=>{leaf(c,3,28,.83,1.17);leaf(c,16,17,1.7,1.12)})
    c.globalCompositeOperation='destination-out';line('M-16 -34Q-13 -21 -2 -11Q9 -19 11 -33 M-2 -11L-2 -30');break
   case 13:
    radial(8,()=>{line('M0 -46 L11 -25L0 -13 L-11 -25 Z M0 -35L5 -25L0 -21L-5 -25Z')})
    ring(0,0,9);dot(c,0,0,4);break
   case 14:
    ring(0,0,34);radial(6,()=>{line('M0 -34Q16 -23 1 -10Q-12 -22 0 -34Z');leaf(c,0,-17,0,.67);dot(c,0,-40,3.4)})
    flower(c,0,0,.51);break
   case 15:
    line('M-37 22C-1 25 -5 34 36 22 M-25 32 Q0 42 26 32')
    solid('M-42 -14 Q-22 -6 -17 -15 Q-11 3 11 -2C24 -14 1 -17 9 -31 Q20 -45 31 -33 L42 -26 L29 -25C24 -14 41 -3 25 12 Q-15 32 -42 -14Z')
    c.globalCompositeOperation='destination-out';dot(c,23,-31,2.1);line('M-31 -4Q-12 -4 11 4Q-2 21 -31 -4 M-13 1L1 6');break
   case 16:
    radial(6,()=>{line('M-13 -21 Q-26 -40 0 -41 Q23 -42 12 -22');leaf(c,0,-23,0,.75)})
    radial(6,()=>{c.save();c.rotate(.5);line('M-10 -8 Q-18 -22 0 -24 Q14 -22 10 -8');c.restore()})
    flower(c,0,0,.62);break
   case 17:
    pair(()=>{solid('M0 -46L10 -16L24 -26L19 -6L41 -13L32 4L43 9L22 18L28 28L2 22L0 -46Z')})
    line('M0 20V43');c.globalCompositeOperation='destination-out';line('M0 21L0 -26 M0 14L26 2 M0 14L-26 2 M0 5L15 -10 M0 5L-15 -10');break
   case 18:
    radial(4,()=>{line('M0 -44H6V-36H14V-28H22V-20H29V-13H36V-6H44V0')
      solid('M0 -35L10 -25L0 -15L-10 -25Z');dot(c,12,-12,3.3)})
    line('M0 -10L10 0L0 10L-10 0Z');break
   case 19:
    c.save();c.translate(-8,-5);c.scale(.76,.76);ornament(c,1,0,0,50,col);c.restore()
    line('M-27 40C12 54 46 19 24 -14Q18 -34 37 -36')
    leaf(c,7,39,1.42,.94);leaf(c,27,16,.61,.98);leaf(c,25,-9,.72,.84);flower(c,34,-35,.45);break
  }
 }
 c.restore()
}
const {sin,cos,PI}=Math
function vine(c:C,w:number,h:number){
 c.lineWidth=2;c.fillStyle=c.strokeStyle='#eee';c.beginPath()
 for(let j=0;j<=w;j++)c.lineTo(j,h/2+sin(PI*2*j/w)*h*.24)
 c.stroke()
 for(let j=0;j<12;j++){
  const x=(j+.5)*w/12
  leaf(c,x,h/2+sin(2*PI*x/w)*h*.24,j%2?.91:-2.3,h/123)
 }
}
// Two alternating ten-petal florets, joined across the repeat boundary.
// Leave openings around each leaf so the base silk shows through the gold.
function floralBorder(c:C){
 c.save()
 c.fillStyle=c.strokeStyle='#fff'
 c.lineWidth=3.6
 for(let i=0;i<2;i++){
  c.save()
  c.translate(i*192+96,113)
  // A continuous interlaced vine, enclosing a brocade rosette with
  // two rows of seed stitches. The ground shows through each petal.
  path(c,'M-96 0 C-45 -85 45 -85 96 0 M-96 0 C-45 85 45 85 96 0')
  c.lineWidth=1.6
  path(c,'M-96 -8 C-43 -86 43 -86 96 -8 M-96 8 C-43 86 43 86 96 8')
  for(const sign of [-1,1]){
   c.save();c.scale(sign,1)
   for(const side of [-1,1]){
    c.save();c.scale(1,side)
    path(c,'M43 56 Q58 37 100 23')
    for(let j=0;j<5;j++)leaf(c,49+10*j,54-j*8,.97-j*.29,.88)
    for(let j=0;j<3;j++)leaf(c,54+9*j,21-j*6,-.36-j*.23,.77-j*.12)
    c.restore()
   }
   flower(c,87,47,.76,8)
   c.restore()
  }
  for(let j=0;j<16;j++){
   c.rotate(Math.PI/8)
   path(c,'M0 -16 C-6 -17 -9 -37 0 -45 C9 -37 6 -17 0 -16Z',true)
   c.fillStyle='#353535'
   path(c,'M0 -18 Q-3 -30 0 -39 Q3 -30 0 -18Z',true)
   c.fillStyle='white'
   dot(c,0,-50,2.2);dot(c,9,-46,1.9)
  }
  c.lineWidth=2
  for(const r of [16,48,54]){c.beginPath();c.arc(0,0,r,0,2*PI);c.stroke()}
  flower(c,0,0,.69)
  c.restore()
 }
 c.restore()
}
// Four linear channels per tile. RG hold relief gradients, B is metal
// coverage, and A controls roughness. Antialias before differentiating.
function texture(c:C){
 const w=Math.round(c.canvas.width*(c.canvas.width===1024?.5:c.canvas.width===1152?7/12:.625))
 const h=Math.round(w*c.canvas.height/c.canvas.width)
 const out=canvas(w,h)
 out.imageSmoothingQuality='high'
 out.fillStyle='black';out.fillRect(0,0,w,h);out.drawImage(c.canvas,0,0,w,h)
 const img=out.getImageData(0,0,w,h).data
 const packed=new Uint8Array(w*h*4)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const k=4*(i+j*w),m=img[k]
  packed[k]=128+Math.round(.46*(img[i?k-4:k+4*(w-1)]-img[i<w-1?k+4:k-4*(w-1)]))
  packed[k+1]=128+Math.round(.46*(img[j?k-4*w:k+4*w*(h-1)]-img[j<h-1?k+4*w:k-4*w*(h-1)]))
  packed[k+2]=m
  packed[k+3]=Math.round(158-.31*m+9*Math.sin(2*Math.PI*(i*5+j*3)/16))
 }
 return repeatMap(packed,w,h)
}
function repeatMap(bytes:Uint8Array<ArrayBuffer>,w:number,h:number){
 const t=new T.DataTexture(bytes,w,h,T.RGBAFormat)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
 t.generateMipmaps=true;t.needsUpdate=true
 return t
}
export function silkGrain(){
 const side=512,pixels=new Uint8Array(side*side*4)
 let seed=3542
 function random(){
  seed=(seed*16807)%2147483647
  return seed/2147483647-.5
 }
 // Periodic filtered noise. Mipmaps average the individual filaments
 // away at distance, leaving just the wide undulations in the silk.
 for(let channel=0;channel<4;channel++){
  const values=new Float32Array(side*side)
  const layers=[
   [[53,256,.62],[127,512,.42],[19,85,.5]],
   [[512,128,.52],[217,73,.40],[154,256,.45]],
   [[43,203,.65],[13,105,.44],[9,34,.36]],
   [[21,43,.5],[35,26,.44],[7,7,.48]]
  ][channel]
  for(const [w,h,weight] of layers){
   const grid=Float32Array.from({length:w*h},random)
   for(let j=0;j<side;j++){
    const fy=j*h/side,iy=Math.floor(fy),dy=fy-iy
    const top=w*iy,bot=w*((iy+1)%h)
    for(let i=0;i<side;i++){
     const fx=i*w/side,x=Math.floor(fx),dx=fx-x,next=(x+1)%w
     const a=grid[top+x]*(1-dx)+grid[top+next]*dx,b=grid[bot+x]*(1-dx)+grid[bot+next]*dx
     values[i+side*j]+=weight*(a*(1-dy)+b*dy)
    }
   }
  }
  for(let i=0;i<values.length;i++)pixels[i*4+channel]=Math.min(255,Math.max(0,128+215*values[i]))
 }
 return repeatMap(pixels,side,side)
}
// Opposing crowns alternate at warp/weft crossings.
export function yarn(){
 const n=128,bytes=new Uint8Array(n*n*4)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const k=4*(i+n*j),x=i*Math.PI/2,y=j*Math.PI/2
  const twist=Math.cos(x*.5)*Math.cos(y*.5)
  bytes[k]=128+Math.round(74*Math.sin(x+.18*Math.sin(y))*(.68+.29*twist))
  bytes[k+1]=128+Math.round(69*Math.sin(y+.21*Math.sin(x))*(.71-.29*twist))
  bytes[k+2]=128+Math.round(42*twist+21*Math.cos(x)+21*Math.cos(y)+10*Math.sin(13*i+j))
  bytes[k+3]=128+Math.round(57*Math.sin(y+x*.5)+12*Math.sin(i*2+j*5))
 }
 return repeatMap(bytes,n,n)
}
function drawStroke(c:C,s:Stroke,col:string){
 const a=s.points
 c.save()
 if(s.tool==='stamp')ornament(c,s.stamp,a[0],a[1],s.weight,col)
 else{
  c.strokeStyle=c.fillStyle=col;c.lineCap='round';c.lineJoin='round';c.lineWidth=s.weight
  if(s.tool==='erase')c.globalCompositeOperation='destination-out'
  if(a.length===2)dot(c,a[0],a[1],s.weight/2)
  else{
   c.beginPath();c.moveTo(a[0],a[1])
   for(let i=2;i<a.length-2;i+=2)c.quadraticCurveTo(a[i],a[i+1],(a[i]+a[i+2])/2,(a[i+1]+a[i+3])/2)
   c.lineTo(a.at(-2)!,a.at(-1)!);c.stroke()
  }
 }
 c.restore()
}
export function tile(d:Design,col='white'){
 const c=canvas(512,512)
 if(d.motif!==3)ornament(c,d.motif,256,256,257,col)
 for(const stroke of d.art?.strokes??[]){
  drawStroke(c,stroke,col)
  if(stroke.mirror){c.save();c.translate(512,0);c.scale(-1,1);drawStroke(c,stroke,col);c.restore()}
 }
 return c.canvas
}
export function printTile(c:C,t:HTMLCanvasElement,d:Design,x:number,y:number,size:number){
 c.save();c.translate(x,y);c.rotate((d.art?.turn??0)*PI/180)
 const radius=size*(d.art?.size??100)/100
 c.drawImage(t,-radius,-radius,2*radius,2*radius);c.restore()
}
export function patterns(d:Design,spacing:number){
 const m=canvas(1024,1024),b=canvas(1152,768)
 m.scale(2,2);b.scale(3,3);const stamp=tile(d)
 const k=d.fabric
 const rail=borderMM[d.border],along=5500-panelMM,across=1150-2*rail
 const cell=(span:number)=>span/Math.max(1,Math.round(span*.002/spacing))
 const xStep=cell(along),yStep=cell(across),unit=Math.min(xStep,yStep)
 const angle=(d.art?.turn??0)*PI/180
 const fit=124/((Math.abs(cos(angle))+Math.abs(sin(angle)))*(d.art?.size??100)/100)
 const plain=d.motif===3&&!d.art?.strokes.length
 if(!plain){
  const grid=d.art?.repeat==='Grid'
  for(let i=-1;i<3;i++)for(let j=-1;j<3;j++){
   if((i+j)%2===0||grid){
    m.save();m.translate(128+i*256,128+j*256)
    m.scale(unit/xStep,unit/yStep)
    printTile(m,stamp,d,0,0,Math.min(fit,[86,79,65,68][k]))
    m.restore()
   }
  }
  if(d.art?.repeat==='Trellis')for(let j=0;j<2;j++)for(let i=0;i<2;i++){
    let x=128+i*256,y=128+j*256
    m.strokeStyle='#888';m.lineWidth=2;path(m,'M'+x+' '+(y-128)+'l128 128 -128 128 -128 -128Z')
    if(i!==j)flower(m,x,y,.76)
  }
  // The offset repeat carries a single tiny satellite between Butis.
  if(k===0&&!d.art)for(const x of [128,384])dot(m,x,512-x,2.35)
 }
 b.fillStyle='#fff'
 for(const [y,h] of [[0,7],[10,3],[16,15],[38,3],[46,4],[177,6],[187,2],[194,26],[225,3]]){
 b.fillStyle=y===194||y===16?'#aaa':'#fff';b.fillRect(0,y,384,h)}
 b.fillStyle='#fff'
 for(let i=0;i<32;i++){
   dot(b,6+12*i,34,2.4);dot(b,6+12*i,207,3)
   if(i%2===0){let x=i*12;b.fillStyle='#ddd';path(b,'M'+x+' 231l12 18 12 -18Z',true)}
 }
 // Fine couched diamond and seed rails along the selvedges.
 for(let i=0;i<24;i++){
  b.save();b.translate(i*16,0)
  b.strokeStyle='#3a3a3a';b.lineWidth=1.2
  path(b,'M0 23.5l8 -6 8 6 -8 6Z M0 207l8 -11 8 11 -8 11Z')
  b.fillStyle='#fff';dot(b,8,23.5,1.8);dot(b,8,207,2.4)
  b.restore()
 }
 if(k===0){floralBorder(b);return [texture(m),texture(b)]}
 b.save();b.translate(0,51);vine(b,384,120);b.restore()
 for(let i=0;i<4;i++){
  const x=48+96*i,y=111+sin((x/384)*2*PI)*25
  b.save();b.translate(x,y)
  b.scale(Math.round(5500/(1.5*rail))*(1.5*rail)/5500,1)
  if(k===1){b.strokeStyle='#eee';b.lineWidth=3;path(b,'M-44 0 L0 -49 L44 0 L0 49Z')}
  b.fillStyle='#191919';dot(b,0,0,36);
  b.strokeStyle='#ddd';b.lineWidth=1.25;b.beginPath();b.arc(0,0,37,0,2*PI);b.stroke()
  for(let j=0;j<48;j++){b.fillStyle='white';dot(b,40*cos(PI*j/24),40*sin(PI*j/24),1.4)}
  ornament(b,[0,2,0,1][k],0,0,39,'white');b.restore()
 }
 return [texture(m),texture(b)]
}
export function swatch(idx:number){
 const w=260,h=148,c=canvas(w,h),a=c.createImageData(w,h)
 const hues=[[206,159,94],[149,73,75],[119,154,128],[158,136,163]][idx]
 let seed=232
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let x=i/w,y=j/h;let s=x*2.3+y*.92+.27*sin(y*2.3+x*3+idx)+idx
  const light=sin(5*s)+.38*sin(10*s-.9)+.15*sin(15*s-1.8)
  seed=seed*16807%2147483647
  const slub=sin(j*3.5+sin(i*.13))*.02+sin(2.6*i+j*.24)*.029
  let q=.94+.235*light+.15*(seed/2147483647-.5)+slub
  for(let k=0;k<3;k++)a.data[(j*w+i)*4+k]=hues[k]*q+Math.max(0,light)*16
  a.data[(j*w+i)*4+3]=255
 }
 c.putImageData(a,0,0)
 c.save();c.translate(130,74);c.rotate(-.42)
 if(idx===0||idx===2){
 for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++)ornament(c,idx===2?0:1,i*61+(j%2)*30,j*48,idx===2?10:17,'#fff0bd')
 }else if(idx===1){
 c.strokeStyle='#efc37dbb';c.lineWidth=2
 for(let i=-9;i<=9;i++)path(c,'M'+i*32+' -155l180 310 M'+i*32+' -155l-180 310')
 for(let i=0;i<7;i++){c.fillStyle='#f3ce8cdd';c.fillRect(-200,8+i*5,400,2)}
 }else{
 c.globalAlpha=.45
 for(let j=0;j<5;j++){c.fillStyle='#ffecf8';c.fillRect(-160,4+9*j,320,1.4)}
 }
 c.restore();return c.canvas.toDataURL('image/jpeg',.92)
}
