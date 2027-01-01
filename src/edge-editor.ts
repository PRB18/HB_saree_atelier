import {borders,finishes,motifs,type Design} from './domain'
import {borderMM,counts,defaultEdge,drops,frames,layouts,limits,matches,transitions,type Edge} from './edge'
import {drawRow} from './brocade'

const keyNames=['Pallu','Borders','Kuchus']
const numeric=['pallu','border','zari'] as const
type Selection=typeof numeric[number]
type NumericEdge=Exclude<keyof Edge,'contrast'>
export function editEdge(panel:HTMLElement,footer:HTMLElement,design:Design,update:()=>void,close:(keep:boolean)=>void){
 const e={...defaultEdge,...design.edge}
 const query=<T extends HTMLElement=HTMLElement>(selector:string)=>panel.querySelector<T>(selector)!
 const field=(name:string,content:string)=>'<div class="edgeField"><div class="label">'+name+'</div>'+content+'</div>'
 function choices(key:string,values:readonly string[],name:string,css='segment'){
  return '<div class="'+css+'" role="group" aria-label="'+name+'">'+values.map((v,i)=>
   '<button data-trim="'+key+'" data-index="'+i+'">'+(key==='pallu'?'<canvas width="312" height="116" aria-hidden="true"></canvas>':'')+v+'</button>').join('')+'</div>'
 }
 function scale(key:keyof typeof limits,name:string,suffix:string){
  const [min,max]=limits[key]
  return '<label class="edgeRange"><span>'+name+'</span><output data-read="'+key+'" data-suffix="'+suffix+'"></output>'+
   '<input type="range" data-edge="'+key+'" aria-label="'+name+'" min="'+min+'" max="'+max+'" value="'+e[key]+'"></label>'
 }
 panel.innerHTML='<div id="edges"><div class="row"><h1 tabindex="-1">Pallu &amp; edge</h1><button class="link" id="inspectEnd">View pallu</button></div>'+
  choices('page',keyNames,'Editor section','edgePages')+
  '<section aria-label="Pallu">'+field('Layout',choices('pallu',layouts,'Layout','layoutGrid'))+
  '<label class="edgeSelect">Pallu motif<select data-edge="flower">'+motifs.map((m,i)=>i===3?'':'<option value="'+i+'">'+m+'</option>').join('')+'</select></label>'+
  scale('scale','Motif scale','%')+scale('columns','Vertical bands','')+scale('band','Band width',' mm')+'</section>'+
  '<section aria-label="Borders" hidden>'+field('Long border width',choices('border',borders.map((b,i)=>b+' · '+borderMM[i]+' mm'),'Long border width'))+
  field('Zari finish',choices('zari',finishes,'Zari finish','segment metals'))+
  field('Transition strip',choices('transition',transitions,'Transition strip'))+
  field('End frame',choices('frame',frames,'End frame'))+scale('frameWidth','Frame width',' mm')+'</section>'+
  '<section aria-label="Kuchus" hidden>'+field('Tassel style',choices('style',drops,'Tassel style'))+
  '<div id="tasselSettings">'+field('Density',choices('density',counts.map(n=>n+' groups'),'Density'))+
  field('Colour match',choices('match',matches,'Colour match'))+
  '<label class="contrast">Contrast silk <input type="color" aria-label="Contrast silk" data-edge="contrast" value="'+e.contrast+'"></label></div></section></div>'
 footer.innerHTML='<button class="ghost" id="cancelEdge">Cancel</button><button class="primary" id="applyEdge">Done</button>'
 const root=query('#edges')
 const zoom=query<HTMLButtonElement>('#inspectEnd')
 zoom.hidden=!document.querySelector<HTMLElement>('#static')!.hidden
 zoom.onclick=()=>{
  const preset=document.querySelector<HTMLSelectElement>('#preset')!
  preset.value='pallu';preset.dispatchEvent(new Event('change',{bubbles:true}))
 }
 query<HTMLSelectElement>('[data-edge=flower]').value=String(e.flower)
 // Real row previews on a neutral dark ground, independent of body colour.
 function previews(){
  root.querySelectorAll('canvas').forEach((c,pallu)=>{
   const ctx=c.getContext('2d')!,row=drawRow({...design,edge:e,pallu},1)
   const w=Math.min(row.width,row.height*c.width/c.height),h=w*c.height/c.width
   ctx.globalCompositeOperation='source-over'
   ctx.drawImage(row,(row.width-w)*.5,(row.height-h)*.5,w,h,0,0,c.width,c.height)
   ctx.globalCompositeOperation='multiply';ctx.fillStyle='#e8c181';ctx.fillRect(0,0,c.width,c.height)
   ctx.globalCompositeOperation='screen';ctx.fillStyle='#0e3933';ctx.fillRect(0,0,c.width,c.height)
  })
 }
 previews()
 let page=0
 function sync(){
  root.querySelectorAll('section').forEach((el,i)=>el.hidden=page!==i)
  root.querySelectorAll<HTMLButtonElement>('button[data-trim]').forEach(el=>{
   const key=el.dataset.trim!
   const value=key==='page'?page:numeric.includes(key as Selection)?design[key as Selection]??0:e[key as NumericEdge]
   el.setAttribute('aria-pressed',String(value===Number(el.dataset.index)))
  })
  root.querySelectorAll<HTMLOutputElement>('output').forEach(el=>{
   const key=el.dataset.read as NumericEdge
   el.value=e[key]+el.dataset.suffix!
   query('[data-edge='+key+']').setAttribute('aria-valuetext',el.value)
  })
  query('#tasselSettings').hidden=e.style===3
  query('.contrast').hidden=e.match!==2
 }
 const apply=()=>{design.edge=e;sync();update()}
 root.addEventListener('click',ev=>{
  const button=(ev.target as Element).closest<HTMLButtonElement>('button[data-trim]')
  if(!button)return
  const key=button.dataset.trim!,value=Number(button.dataset.index)
  if(key==='page'){page=value;if(!page)previews();sync();return}
  if(key==='border')delete design.width
  if(key==='pallu'&&design.pieces)delete design.pieces[3]
  if(numeric.includes(key as Selection))design[key as Selection]=value
  else e[key as NumericEdge]=value
  apply()
 })
 root.addEventListener('input',ev=>{
  const input=ev.target as HTMLInputElement,key=input.dataset.edge!
  if(key==='contrast')e.contrast=input.value
  else e[key as NumericEdge]=Number(input.value)
  apply()
 })
 root.addEventListener('change',()=>{if(!page)previews()})
 footer.querySelector<HTMLButtonElement>('#cancelEdge')!.onclick=()=>close(false)
 footer.querySelector<HTMLButtonElement>('#applyEdge')!.onclick=()=>close(true)
 sync();query('h1').focus({preventScroll:true})
}
