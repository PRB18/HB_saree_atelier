// Authored textile repeat drawings. The blue/green masks stay independent of cloth colour.
import * as T from 'three'
import type {Design} from './domain'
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
  path(c,'M0 41 Q-4 11 0 -6 M-2 31 Q-7 16 -24 12 M-1 22 Q9 7 21 6')
  flower(c,0,-16,1.28)
  leaf(c,-7,24,-.95,1.15);leaf(c,4,18,.84,1.06);leaf(c,-2,34,.92,.89)
  flower(c,-24,10,.51,6);flower(c,22,5,.51,6)
  dot(c,0,-44,2.4)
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
 }else {c.beginPath();c.arc(0,0,30,0,7);c.stroke();path(c,'M-21 21L21 -21')}
 c.restore()
}
const {sin,cos,PI}=Math
function vine(c:C,w:number,h:number){
 c.lineWidth=2;c.fillStyle=c.strokeStyle='#eee';c.beginPath()
 for(let j=0;j<=w;j++)c.lineTo(j,h/2+sin(PI*2*j/w)*h*.24)
 c.stroke()
 for(let j=0;j<12;j++){
  let x=(j+.4)*w/12
  leaf(c,x,h/2+sin(2*PI*x/w)*h*.24,j%2?.91:-2.3,h/123)
 }
}
function texture(c:C){
 const t=new T.CanvasTexture(c.canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.flipY=false;t.anisotropy=4;t.needsUpdate=true;return t
}
export function patterns(d:Design){
 const m=canvas(512,512),b=canvas(384,256),p=canvas(384,512)
 const k=d.fabric
 if(d.motif!==3){
  for(let i=0;i<2;i++)ornament(m,d.motif,128+i*256,128+i*256,[52,63,44,68][k],'white')
  if(k===1)for(let j=0;j<2;j++)for(let i=0;i<2;i++){
    let x=128+i*256,y=128+j*256
    m.strokeStyle='#888';m.lineWidth=2;path(m,'M'+x+' '+(y-128)+'l128 128 -128 128 -128 -128Z')
    if(i!==j)flower(m,x,y,.76)
  }
  if(k===0)for(let i=0;i<4;i++)for(let j=0;j<4;j++){m.fillStyle='#ccc';dot(m,64+128*i,64+128*j,3)}
 }
 b.fillStyle='#fff'
 for(const [y,h] of [[0,7],[10,3],[16,15],[38,3],[46,4],[177,6],[187,2],[194,26],[225,3]]){
 b.fillStyle=y===194||y===16?'#aaa':'#fff';b.fillRect(0,y,384,h)}
 b.fillStyle='#fff'
 for(let i=0;i<32;i++){
   dot(b,6+12*i,34,2.4);dot(b,6+12*i,207,3)
   if(i%2===0){let x=i*12;b.fillStyle='#ddd';path(b,'M'+x+' 231l12 18 12 -18Z',true)}
 }
 b.save();b.translate(0,51);vine(b,384,120);b.restore()
 for(let i=0;i<4;i++){
  const x=48+96*i,y=111+sin((x/384)*2*PI)*25
  b.save();b.translate(x,y)
  if(k===1){b.strokeStyle='#eee';b.lineWidth=4;path(b,'M-48 0 L0 -53 L48 0 L0 53Z')}
  b.fillStyle='#191919';dot(b,0,0,36);ornament(b,[0,2,0,1][k],0,0,39,'white');b.restore()
 }
 // Extra weft in the pallu. Repeated medallions and fine bands.
 for(const x of [0,8,21,64,72,306,316,357,372,380]){
  p.fillStyle='#fff';p.fillRect(x,0,x===21||x===316?13:3,512)
 }
 if(d.motif===3)return [texture(m),texture(b),texture(p)]
 for(let j=0;j<8;j++){
  flower(p,49,32+j*64,.73);flower(p,343,32+j*64,.72)
  p.strokeStyle='#aaa';p.lineWidth=1;path(p,'M74 '+(j*64)+'l230 64 M74 '+(j*64+64)+'l230 -64')
 }
 for(let j=0;j<2;j++){
  p.save();p.translate(189,128+256*j);p.fillStyle='#1d1d1d';p.strokeStyle='white';p.lineWidth=4
  path(p,'M0 -121 Q22 -94 78 -70 Q136 0 78 70 Q22 94 0 121 Q-22 94 -78 70 Q-136 0 -78 -70 Q-22 -94 0 -121Z',true)
  p.beginPath();p.ellipse(0,0,88,105,0,0,7);p.stroke()
  for(let i=0;i<36;i++){p.fillStyle='#eee';dot(p,96*cos(PI*i/18),112*sin(PI*i/18),3.2)}
  ornament(p,d.motif,0,0,89,'white');p.restore()
 }
 return [texture(m),texture(b),texture(p)]
}
export function swatch(idx:number){
 const w=260,h=148,c=canvas(w,h),a=c.createImageData(w,h)
 const hues=[[236,195,134],[181,113,106],[160,181,159],[197,176,190]][idx]
 let seed=232
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let x=i/w,y=j/h;let s=x*2.3+y*.92+.27*sin(y*2.3+x*3+idx)+idx
  const light=sin(5*s)+.38*sin(10*s-.9)+.15*sin(15*s-1.8)
  seed=seed*16807%2147483647
  let q=.93+.21*light+.15*(seed/2147483647-.5)+.04*sin(j*3+i*1.8)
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
