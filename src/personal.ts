export const zones=['Saree body','Motif','Border','Pallu','Pallu end band','Tassels','Blouse front','Blouse back','Left sleeve','Right sleeve','Neckline trim','Cuffs','Blouse hem','Back ties & tassels'] as const
export const treatments=['Original colours','Embroidery','Zari'] as const
export const cuts=['Scoop','V neck','Square neck']
export const backs=['Deep U','Raised back','V back']
export const sleeves=['Fitted','Bell sleeve']
export type Cut={front:number,back:number,depth:number,rise:number,short:number,bell:number}
export const standard:Cut={front:0,back:0,depth:80,rise:80,short:0,bell:0}
export type Placement={
 src:string,name:string,x:number,y:number,size:number,angle:number,gap:number,
 repeat:boolean,mirror:boolean,finish:number,thread:string,ratio:number
}
export type Personal={pieces?:Record<number,Placement>,cut?:Cut,width?:number,reference?:string}
export function placement(zone:number):Placement{
 return {name:'My artwork',src:'',x:0,y:0,size:100,angle:0,gap:35,repeat:![3,6,7,8,9].includes(zone),mirror:false,finish:0,thread:'#f6d791',ratio:1}
}
export const imageURL=(s:unknown):s is string=>typeof s==='string'&&s.length<900000&&/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(s)
const range=(n:number,a:number,b:number)=>Number.isFinite(n)&&n>=a&&n<=b
export function validPlacement(v:Placement){
 return !!v&&imageURL(v.src)&&typeof v.name==='string'&&v.name.length<=70&&range(v.x,-100,100)&&range(v.y,-100,100)&&
  range(v.size,10,300)&&range(v.angle,-180,180)&&range(v.gap,0,200)&&typeof v.mirror==='boolean'&&typeof v.repeat==='boolean'&&
  [0,1,2].includes(v.finish)&&typeof v.thread==='string'&&/^#[0-9a-f]{6}$/i.test(v.thread)&&range(v.ratio,.01,100)
}
export function validPersonal(d:Personal){
 if(d.width!==undefined&&!range(d.width,30,180))return false
 if(d.reference!==undefined&&!imageURL(d.reference))return false
 const c=d.cut
 if(c!==undefined&&(!c||![0,1,2].includes(c.front)||![0,1,2].includes(c.back)||![c.depth,c.rise,c.short,c.bell].every(x=>range(x,0,100))))return false
 const p=d.pieces
 return p===undefined||!!p&&typeof p==='object'&&!Array.isArray(p)&&Object.entries(p).every(([k,v])=>zones.some((_,i)=>String(i)===k)&&validPlacement(v))
}
export function descriptions(d:Personal){
 const c=d.cut
 return [...Object.entries(d.pieces??{}).map(([k,p])=>[zones[+k],p.name+' · '+treatments[p.finish]+' · '+(p.repeat?'repeat':'single')+' · '+p.size+'%']),
 ...c?[['Neckline',cuts[c.front]+' · '+c.depth+'%'],['Back cut',backs[c.back]+' · '+c.rise+'%'],['Sleeve',(c.bell?'Bell '+c.bell+'%':'Fitted')+' · shortened '+c.short+'%']]:[],
 ...d.reference?[['Blouse reference','Attached for tailoring']]:[]]
}
