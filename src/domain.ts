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
export const finishes=['Gold','Silver','Copper','Tonal'] as const
export const colours=[
 ['Peacock teal','#13615d'],['Sindoor red','#a12935'],['Rosewater','#df9f9f'],['Saffron','#d69132'],
 ['Champagne','#ebd7ad'],['Sage','#90a48a'],['Midnight blue','#293b65'],['Aubergine','#683f62']
] as const
export type Design={fabric:number;motif:number;colour:string;border:number;zari:number;art?:Art}
export const initial:Design={fabric:0,motif:0,colour:colours[0][1],border:1,zari:0}
export const fields=[
 ['height','Height',130,210,164,'Barefoot, floor to crown'],
 ['bust','Bust',65,155,90,'Around the fullest point'],
 ['waist','Waist',48,150,71,'Where the saree sits'],
 ['hip','Hips',68,170,97,'Around the fullest point'],
 ['shoulder','Shoulder width',28,58,37,'Shoulder tip to tip'],
 ['drop','Waist to hem',65,135,100,'With the intended shoes'],
 ['blouse','Blouse length',25,58,32,'Shoulder to blouse hem'],
 ['sleeve','Sleeve length',9,40,22,'From shoulder tip'],
 ['length','Saree length',450,700,550,'Excludes blouse piece'],
 ['width','Saree width',90,155,114,'Selvedge to selvedge']
] as const
export type Dim=typeof fields[number][0]
export type Measures=Record<Dim,number>
export const sample=Object.fromEntries(fields.map(([k,,,,v])=>[k,v])) as Measures
export type Brief={name:string,contact:string,notes:string,occasion:string,unit:'cm'|'in',dims:Partial<Measures>,design:Design}
export function empty():Brief{return {name:'',contact:'',notes:'',occasion:'',unit:'cm',dims:{length:550,width:114},design:{...initial}}}
export function colourName(c:string){return colours.find(a=>a[1]===c)?.[0]??c.toUpperCase()}
export function selected(d:Design){return [fabrics[d.fabric],colourName(d.colour),motifName(d),borders[d.border]+' border',finishes[d.zari]+' zari']}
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
 const {height=0,drop=0,width=0,bust=0,waist=0,hip=0}=b.dims
 if(!err.height&&!err.drop&&(drop>height*.73||drop<height*.43))err.drop='Check against height'
 if(!err.drop&&!err.width&&width<drop)err.width='Shorter than waist to hem'
 if(!err.waist&&!err.hip&&waist>hip*1.32)err.waist='Check against hips'
 if(!err.bust&&!err.waist&&bust<waist*.6)err.bust='Check against waist'
 return err
}
export function previewDims(b:Brief){
 const dims={...sample}
 for(const [k,,lo,hi] of fields){
 const q=b.dims[k];if(typeof q==='number'&&q>=lo-.015&&q<=hi+.015)dims[k]=q
 }
 dims.drop=Math.max(dims.height*.43,Math.min(dims.height*.73,dims.drop))
 return dims
}
