import type {Personal} from './personal.ts'
import {type Edge,edgeNotes} from './edge.ts'
export const fabrics=['Banarasi','Kanjivaram','Chanderi','Organza'] as const
export const motifs=['Buti','Paisley','Lotus','Plain','Jaal','Asavali','Peacock','Temple','Ashrafi','Mayilkan','Parrot','Gaj','Poppy','Jali','Rudraksha','Hamsa','Gulab','Chinar','Patola','Kalka bel'] as const
export type Stroke={tool:'ink'|'erase'|'stamp',points:number[],weight:number,mirror:boolean,stamp:number}
export type Art={name:string,size:number,turn:number,spacing:number,repeat:'Offset'|'Grid'|'Trellis',strokes:Stroke[]}
export const fresh=():Art=>({name:'',size:100,turn:0,spacing:100,repeat:'Offset',strokes:[]})
export function validArt(a:Art){
 const inRange=(v:number,lo:number,hi:number)=>Number.isFinite(v)&&v>=lo&&v<=hi
 return !!a&&typeof a.name==='string'&&a.name.length<=40&&inRange(a.size,40,155)&&inRange(a.turn,-180,180)&&inRange(a.spacing,60,180)&&['Offset','Grid','Trellis'].includes(a.repeat)&&Array.isArray(a.strokes)&&a.strokes.length<=240&&a.strokes.every(s=>!!s&&['ink','erase','stamp'].includes(s.tool)&&typeof s.mirror==='boolean'&&Number.isInteger(s.stamp)&&inRange(s.stamp,0,motifs.length-1)&&inRange(s.weight,1,256)&&Array.isArray(s.points)&&s.points.length>=2&&s.points.length%2===0&&s.points.length<=4096&&s.points.every(n=>inRange(n,0,512)))
}
export const motifName=(d:Design)=>d.art?.name.trim()||(d.art?.strokes.length?'Custom motif':motifs[d.motif])
export const borders=['Fine','Classic','Grand'] as const
export const pallus=['Medallion','Striped','Dense brocade','Minimal zari'] as const
export const blouses=['Raw silk','Matte silk','Velvet'] as const
export const finishes=['Gold','Silver','Copper','Tonal','Antique gold'] as const
export const colours=[
 ['Peacock teal','#075563'],['Maroon','#70192c'],['Sindoor red','#a12935'],['Rosewater','#df9f9f'],['Saffron','#d69132'],
 ['Champagne','#ebd7ad'],['Sage','#90a48a'],['Midnight blue','#293b65'],['Aubergine','#683f62'],
 ['Ivory','#fff1d5'],['Black','#101117']
] as const
export type Design=Personal & {fabric:number;motif:number;colour:string;border:number;zari:number;pallu?:number;blouse?:number;art?:Art;edge?:Edge;dyes?:BlouseDyes}
export const blouseParts=['Blouse','Border','Embroidery','Tassels'] as const
export type BlouseDyes=Partial<Record<typeof blouseParts[number],string>>
export function validDyes(value:unknown){
 return value===undefined||!!value&&typeof value==='object'&&!Array.isArray(value)&&
  Object.entries(value).every(([k,v])=>blouseParts.some(part=>part===k)&&typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v))
}
export function blouseDyes(d:Design){
 const deeper=d.colour.replace(/[a-f\d]{2}/gi,p=>Math.round(parseInt(p,16)*.84).toString(16).padStart(2,'0'))
 const trim=['#ffd580','#eef0f5','#eb9d71',d.colour,'#bd853f'][d.zari]
 const thread=d.dyes?.Embroidery??'#892e3e'
 return {Blouse:d.dyes?.Blouse??deeper,Border:d.dyes?.Border??trim,Embroidery:thread,Tassels:d.dyes?.Tassels??'#91293b'}
}
export const initial:Design={fabric:0,motif:0,colour:colours[0][1],border:1,zari:4,pallu:0,blouse:0}
export const fields=[
 ['blouse','Blouse length',25,58,32,'Shoulder to blouse hem'],
 ['sleeve','Sleeve length',9,70,52,'From shoulder tip to cuff'],
 ['length','Saree length',450,700,550,'Excludes blouse piece'],
 ['width','Saree width',90,155,115,'Selvedge to selvedge']
] as const
export type Dim=typeof fields[number][0]
export type Measures=Record<Dim,number>
export const garmentDefaults=Object.fromEntries(fields.map(([k,,,,v])=>[k,v])) as Measures
export type Brief={name:string,contact:string,notes:string,occasion:string,unit:'cm'|'in',dims:Partial<Measures>,design:Design}
export function empty():Brief{return {name:'',contact:'',notes:'',occasion:'',unit:'cm',dims:{...garmentDefaults},design:{...initial}}}
export function colourName(c:string){return colours.find(a=>a[1]===c)?.[0]??(c==='#13615d'?'Peacock teal':c.toUpperCase())}
export function selected(d:Design){return [fabrics[d.fabric],colourName(d.colour),motifName(d),borders[d.border]+' border',finishes[d.zari]+' zari',pallus[d.pallu??0]+' pallu',blouses[d.blouse??0]+' blouse',...d.edge?edgeNotes(d.edge,motifs).map(pair=>pair.join(' · ')):[]]}
export function display(v:number|undefined,unit:string){return v===undefined?'':String(+(v/(unit==='in'?2.54:1)).toFixed(2))}
export function toCm(v:string,unit:string){
 if(!v.trim()||!Number.isFinite(Number(v)))return undefined
 return +(Number(v)*(unit==='in'?2.54:1)).toFixed(3)
}
export function errors(b:Brief){
 const err:Partial<Record<Dim|string,string>>={}
 for(const [k,,lo,hi] of fields){
  const val=b.dims[k]
  if(val===undefined||!Number.isFinite(val))err[k]='Required'
  else if(val<lo-.015||val>hi+.015)err[k]='Use '+display(lo,b.unit)+'–'+display(hi,b.unit)+' '+b.unit
 }
 return err
}
// Older consultations can still supply their design and garment dimensions.
// Whitelist garment keys so a legacy record never drives the display form.
export function garmentValues(input:Partial<Measures>){
 const values={...garmentDefaults}
 for(const [k] of fields){
  if(input[k]!==undefined)values[k]=input[k]!
 }
 return values
}
export function previewDims(b:Brief){
 const values=garmentValues(b.dims)
 const invalid=errors(b)
 for(const [k] of fields)if(invalid[k])values[k]=garmentDefaults[k]
 return values
}
