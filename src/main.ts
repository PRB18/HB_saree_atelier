import {workshop} from './workshop'
import {validPersonal,zones,descriptions} from './personal'
import {watchDrawer} from './mobile'
import {editEdge} from './edge-editor'
import {borderMM,defaultEdge,edgeNotes,validEdge} from './edge'
import {drawRow} from './brocade'
import {editMotif,thumbnail} from './editor'
import {blouseParts,blouseDyes,validDyes,fabrics,pallus,blouses,motifs,motifName,validArt,borders,finishes,colours,colourName,fields,empty,errors,display,toCm,garmentValues,selected,type Brief,type Dim,type Design} from './domain'
import {printTile,tile,canvas} from './weave'
import {viewer} from './view'

const $=<E extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<E>(s)!
const all=(s:string)=>Array.from(document.querySelectorAll<HTMLElement>(s))
const icons:Record<string,string>={
 sun:'M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 menu:'M3 6h18M3 12h18M3 18h18',
 dress:'M9 3h6l-1 2 4 2-3 5 4 9H5l4-9-3-5 4-2zM9 12h6',
 wave:'M2 8c5-9 15 8 20-1M2 13c5-9 15 8 20-1M2 18c5-9 15 8 20-1',
 sliders:'M3 7h4m4 0h10M3 17h11m4 0h3M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m7 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 move:'M3 12h18M12 3v18M6 9l-3 3 3 3m12-6 3 3-3 3M9 6l3-3 3 3M9 18l3 3 3-3',
 hand:'M8 11V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-7 7h-1c-3 0-4-1-6-4l-3-5a1.7 1.7 0 0 1 3-1l2 2z',
 orbit:'M6 7c-6 2-6 9 6 9s13-7 3-9H9m3-3L9 7l3 3M12 13v7',
 lens:'M17 17l5 5M2 10a8 8 0 1 0 16 0 8 8 0 1 0-16 0M6 10h8M10 6v8',
 undo:'M3 11l5-5M3 11l5 5M3 11h10q7 0 7 7',
 redo:'M21 11l-5-5M21 11l-5 5M21 11h-10q-7 0-7 7',
 pen:'M15 5l4 4M4 16 17 3l4 4L8 20l-5 1Z',
 dropper:'M14 5l5 5M12 7l5 5M13 8l-9 9-1 4 4-1 9-9M14 6l3-3a2.8 2.8 0 0 1 4 4l-3 3',
 minus:'M5 12h14',
 bookmark:'M6 4Q6 3 7 3H17Q18 3 18 4V21L12 17L6 21Z',new:'M5 12H19M12 5V19',
 cube:'M12 2L21 7V17L12 22L3 17V7ZM3 7L12 12L21 7M12 12V22M8 4L16.7 9',
 expand:'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15',
 shrink:'M4 9H9V4M15 4V9H20M20 15H15V20M9 20V15H4',
 plus:'M5 12H19M12 5V19',
 spin:'M4 9C-1 12 3 17 12 17S25 12 20 9M9 14L12 17L9 20M9 7a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
 reset:'M3 5V10H8M3.8 9A8.4 8.4 0 1 1 4 16',
 arrow:'M3 12H21M15 6L21 12L15 18',back:'M21 12H3M9 6L3 12L9 18',down:'M5 9L12 16L19 9',close:'M5 5L19 19M19 5L5 19',
 pause:'M9 5V19M15 5V19',play:'M7 5L18 12L7 19Z',check:'M4 12L10 18L20 6',delete:'M4 6H20M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17',
 print:'M6 8V3H18V8M6 17H3V8H21V17H18M6 14H18V21H6ZM17 11H18',download:'M4 16V20H20V16M12 3V15M7 10L12 15L17 10'
}
function icon(n:string){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[n]+'"/></svg>'}
all('[data-icon]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.icon!)))
const safe=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
let b=empty(),step=0,invalid=false,dirty=false,failed=false,airOn=!matchMedia('(prefers-reduced-motion:reduce)').matches
let view:Awaited<ReturnType<typeof viewer>>|undefined
let id='',revision=0,onForm=true
const studio=$('#studio'),panel=$('#panel'),modal=$<HTMLDialogElement>('dialog'),storageKey='hb.saree.studio.v1'

const toast=(s:string)=>{
 const t=$('#toast');t.textContent=s;t.hidden=false
 const n=++revision;setTimeout(()=>{if(n===revision)t.hidden=true},3400)
}
function titleButton(act:string,title:string,glyph:string){
 const e=$('[data-act="'+act+'"]');e.setAttribute('aria-label',title);e.title=title;e.innerHTML=icon(glyph)
}
function wind(){titleButton('pause',airOn?'Pause fabric motion':'Resume fabric motion',airOn?'pause':'play')}
function controls(z:number,spin:boolean){
 const zoom=$('#zoom'),turn=$('[data-act=spin]'),label=Math.round(z*100)+'%'
 if(zoom.textContent!==label){
  zoom.textContent=label
  zoom.setAttribute('aria-label',label+' · Fit to view')
  $('#scale').setAttribute('aria-valuetext',label)
 }
 if(turn.getAttribute('aria-pressed')!==String(spin)){
  turn.setAttribute('aria-pressed',String(spin))
  turn.title=spin?'Stop rotation':'Auto-rotate'
  turn.setAttribute('aria-label',turn.title)
  turn.innerHTML=icon(spin?'pause':'spin')+(spin?'Stop':'360°')
 }
}
// A touch immediately after a pinch may omit its synthetic click. Let native
// activation run first so moving a toolbar cannot activate its neighbour.
function cameraTap(button:HTMLElement,activate:()=>void){
 let down:PointerEvent|undefined,timer=0,handled=-1000
 button.onpointerdown=e=>{down=e.pointerType==='touch'?e:undefined}
 button.onpointerup=e=>{
  if(down?.pointerId===e.pointerId&&Math.hypot(down.clientX-e.clientX,down.clientY-e.clientY)<8){
   clearTimeout(timer)
   timer=window.setTimeout(()=>{handled=performance.now();activate()},180)
  }
  down=undefined
 }
 button.onclick=e=>{
  e.stopPropagation();clearTimeout(timer)
  if(!e.detail||performance.now()-handled>400)activate()
 }
}
cameraTap($('[data-act=spin]'),()=>view?.action('spin'))
function fallback(){
 if(failed){const el=$('#static');el.innerHTML=''
 const c=canvas(420,160);c.fillStyle=b.design.colour;c.fillRect(0,0,420,160)
 const g=['#eed281','#e3e1dc','#db9267','#ffffff77','#b58a48'][b.design.zari];c.fillStyle=g
 const w=[6,15,25][b.design.border];c.fillRect(0,0,420,w);c.fillRect(0,160-w,420,w)
 const mask=tile(b.design,g)
 for(let i=0;i<8;i++)for(let j=0;j<2;j++)printTile(c,mask,b.design,20+52*i+j*12,52+j*52,19)
 const row=drawRow(b.design,1)
 const chart=b.design.edge??defaultEdge
 const strip=canvas(row.width,row.height)
 strip.drawImage(row,0,0);strip.globalCompositeOperation='multiply'
 strip.fillStyle=g;strip.fillRect(0,0,row.width,row.height)
 strip.globalCompositeOperation='screen';strip.fillStyle=b.design.colour;strip.fillRect(0,0,row.width,row.height)
 const n=Math.max(1,Math.round((160-2*w)*chart.columns/65))
 for(let i=0;i<n;i++)c.drawImage(strip.canvas,0,w+i*(160-2*w)/n,90,(160-2*w)/n)
 el.append(c.canvas)
 for(const [zone,art] of Object.entries(b.design.pieces??{})){
  const label=document.createElement('div');label.textContent=zones[+zone]+' · '+art.name
  const proof=canvas(320,96);proof.fillStyle=b.design.colour;proof.fillRect(0,0,320,96)
  const img=new Image();img.src=art.src;img.onload=()=>{
   proof.translate(160+art.x*1.6,48-art.y*.48);proof.rotate(-art.angle*Math.PI/180)
   const size=.72*art.size,span=art.repeat?Math.min(32,Math.ceil(360/size)):0
   for(let i=-span;i<=span;i++)for(let j=-span;j<=span;j++)proof.drawImage(img,i*size*(1+art.gap/100)-size*.5,j*size*(1+art.gap/100)-size*.5,size,size)
  }
  el.append(label,proof.canvas)
 }
 el.insertAdjacentHTML('beforeend','<div>'+safe(selected(b.design).join(' · '))+'</div><p>3D is unavailable. This is a flat colour study.<br>Enable graphics acceleration to use the fitting.</p><button class="link" data-act="retry">Retry 3D preview</button>')}
}
function failure(){
 toggleSetting(false)
 $('.inspection').hidden=true
 studio.classList.remove('fitted')
 $('#silkCast').hidden=$('#departing').hidden=$('#gesture').hidden=true
 failed=true;$('#static').hidden=false;$('#scene').hidden=true;$('.controls').hidden=true;$('.loading').hidden=true;$('.shadow').hidden=true;$('#viewtop').hidden=true
 if(studio.classList.contains('expanded'))expand()
 fallback()
}
function refresh(){
 const switchable=step===0
 const form=step>0||(switchable&&onForm)
 $('#previewModes').hidden=!switchable||failed
 $('#designHead .kicker').textContent=form?'Nivi drape':'Floating saree'
 $('.tag').hidden=switchable
 $('[data-act=cloth]').setAttribute('aria-pressed',String(!form))
 $('[data-act=form]').setAttribute('aria-pressed',String(form))
 $('[data-act=pause]').hidden=false
 if(failed)fallback()
 else view?.update(b,form)
}
type Section='fabric'|'motif'|'border'|'blouse'
let section:Section='fabric',editing=false
const undo:Design[]=[], redo:Design[]=[]
let prior=structuredClone(b.design)
function historyButtons(){
 for(const el of all('[data-act=undoDesign]'))el.toggleAttribute('disabled',!undo.length)
 for(const el of all('[data-act=redoDesign]'))el.toggleAttribute('disabled',!redo.length)
}
function remember(){
 if(JSON.stringify(prior)===JSON.stringify(b.design))return
 undo.push(prior);if(undo.length>40)undo.shift()
 redo.length=0;prior=structuredClone(b.design);dirty=true;historyButtons()
}
function travel(source:Design[],destination:Design[]){
 const entry=source.pop();if(!entry)return
 destination.push(b.design);b.design=entry;prior=structuredClone(entry)
 dirty=true;design()
}
const menu=$('[data-act=menu]')
function toggleMenu(open:boolean){
 menu.setAttribute('aria-expanded',String(open));$('nav').classList.toggle('open',open)
 if(open)$('nav button').focus({preventScroll:true})
}
function toggleSheet(open:boolean){
 $('main').classList.toggle('tall',open)
 const label=open?'Restore panel height':'Enlarge customisation panel'
 $('[data-act=sheet]').title=label
 $('[data-act=sheet]').setAttribute('aria-label',label)
 $('[data-act=sheet]').setAttribute('aria-expanded',String(open))
}
function nav(){
 $('nav').innerHTML=['Design','Measurements','Fitting'].map((t,i)=>'<button data-step="'+i+'" class="'+(step===i?'active':'')+'" '+(i===step?'aria-current="step"':'')+'>'+t+'</button>').join('')+
  (step===0?'<div class="mobileHistory"><button data-act="undoDesign">'+icon('undo')+'Undo</button><button data-act="redoDesign">'+icon('redo')+'Redo</button></div>':'')
}
function options(key:keyof Design,names:readonly string[],type:string){
 return '<div class="'+type+'" role="group" aria-label="'+key+'">'+names.map((name,i)=>{
  const preview=key==='fabric'?'<span class="sample"></span><i>'+icon('check')+'</i>':
    key==='motif'?'<canvas width="160" height="160" aria-hidden="true"></canvas>':
    key==='zari'?'<i class="metal"></i>':key==='border'?'<i class="rail"></i>':''
  return '<button data-key="'+key+'" data-val="'+i+'" aria-pressed="'+((b.design[key]??0)===i)+'">'+preview+'<span>'+safe(name)+'</span></button>'
 }).join('')+'</div>'
}
function sync(){
 const d=b.design
 $('#designHead h1').textContent=colourName(d.colour).replace(/\b\w/g,s=>s.toUpperCase())
 $('#subtitle').textContent=fabrics[d.fabric]+(d.fabric<2?' silk':'')+'  ·  '+finishes[d.zari]+' zari'
 main.dataset.section=section
 if(section==='fabric'){
  $<HTMLSelectElement>('#weave').value=String(d.fabric)
  if(![0,1,2,5,6,10].some(i=>colours[i][1]===d.colour)){panel.classList.add('more');$('[data-act=more]').textContent='Fewer colours'}
 }
 all('button[data-key]').forEach(e=>{
  const active=String(d[e.dataset.key as keyof Design]??0)===e.dataset.val
  e.setAttribute('aria-pressed',String(active&&!(e.dataset.key==='motif'&&(d.art||d.pieces?.[1]))&&!(e.dataset.key==='border'&&d.width)&&!(e.dataset.key==='pallu'&&d.pieces?.[3])))
 })
 if(section==='fabric'){
  $('#selected').textContent=colourName(d.colour)
  const custom=!colours.some(([_,c])=>c===d.colour)
  $('.picker').classList.toggle('selected',custom)
  $('.picker').style.background=custom?d.colour:''
  $<HTMLInputElement>('#custom').value=d.colour
 }
 if(section==='blouse'){
  const dyes=blouseDyes(d)
  for(const part of blouseParts)$<HTMLInputElement>('[data-dye="'+part+'"]').value=dyes[part]
 }
 refresh()
}
const main=$('main')
const portrait=matchMedia('(max-width:970px) and (orientation:portrait),(max-width:640px)')
let lightIndex=0,direction=0
let workshopOpen=false,workshopZone=-1,returnToForm=true
const scenes=['Window light','Neutral daylight','Royal evening','Bridal reception','Editorial studio']
function light(){
 studio.dataset.light=String(lightIndex)
 view?.light(lightIndex,direction)
}
portrait.addEventListener('change',()=>{if(!step&&!editing&&section==='fabric')fold(portrait.matches)})
function fold(closed:boolean){
 main.classList.toggle('compact',closed&&step===0&&!editing)
 if(closed)toggleSheet(false)
 $('#scroll').scrollTop=0
}
function custom(start:number){
 if(step||editing)return
 toggleMenu(false);showTools(false)
 fold(false)
 const old=structuredClone(b.design),wasDirty=dirty
 returnToForm=onForm
 const savedPieces=read().flatMap(s=>Object.values(s.data.design.pieces??{}))
 panelMode(true);workshopOpen=true
 workshop(panel,$('footer'),b.design,start,savedPieces,refresh,id=>{
  workshopZone=id
  if(id>=6||start===-2){onForm=true;refresh()}
  view?.inspect(id)
 },apply=>{
  if(!apply){b.design=old;dirty=wasDirty}
  else remember()
  onForm=returnToForm;workshopOpen=false;workshopZone=-1
  view?.inspect(-1);render()
  $('#scroll').scrollTop=0
  $('[data-act=personal]')?.focus({preventScroll:true})
 },toast)
}
function showTools(open:boolean){
 studio.classList.toggle('tools',open)
 $('#tools').setAttribute('aria-expanded',String(open))
 if(!open)toggleSetting(false)
}
function personalise(){
 const used=Object.entries(b.design.pieces??{}).filter(([k])=>section===(+k>=6?'blouse':+k>=2?'border':+k===1?'motif':'fabric'))
 return '<button class="own" data-act="personal">'+icon('plus')+'Add your own design</button>'+
 (used.length?'<div class="used">'+used.map(([k,p])=>'<button data-edit-zone="'+k+'"><img src="'+p.src+'" alt="">'+zones[+k]+icon('pen')+'</button>').join('')+'</div>':'')
}
function lightMenu(){
 return '<div class="lighting"><label class="choice">'+icon('sun')+'<select id="light" aria-label="Studio lighting">'+scenes.map((s,i)=>'<option value="'+i+'" '+(i===lightIndex?'selected':'')+'>'+s+'</option>').join('')+'</select></label><button data-act="lighting" class="link">Adjust</button></div>'+
 '<div id="lightDetail" hidden><label class="adjust">Light direction<output>'+direction+'°</output><input type="range" min="-80" max="90" id="azimuth" value="'+direction+'"></label><button class="link" data-act="neutral">Reset lighting</button></div>'
}
const tools=$('#tools')
const toggleTools=()=>showTools(!studio.classList.contains('tools'))
cameraTap(tools,toggleTools)
const loupe=$<HTMLCanvasElement>('#loupe'),exitLoupe=$('#exitLoupe')
function lens(open:boolean){
 loupe.hidden=exitLoupe.hidden=!open
 if(open){showTools(false);const r=$('#scene').getBoundingClientRect();magnify(r.x+r.width/2,r.y+r.height/2)}
}
function magnify(x:number,y:number){
 const c=$<HTMLCanvasElement>('#scene'),r=c.getBoundingClientRect()
 x-=r.x;y-=r.y
 const w=loupe.clientWidth,s=c.width/r.width
 loupe.style.left=Math.max(0,Math.min(r.width-w,x-w/2))+'px'
 loupe.style.top=Math.max(0,Math.min(r.height-w,y-w*.68))+'px'
 const ctx=loupe.getContext('2d')!;ctx.clearRect(0,0,370,370)
 ctx.drawImage(c,(x-w/5)*s,(y-w/5)*s,w*.4*s,w*.4*s,0,0,370,370)
}
exitLoupe.onclick=()=>lens(false)
for(const event of ['pointerdown','pointermove','pointerup'] as const)studio.addEventListener(event,e=>{
 if((e.target as Element).id==='scene'&&!loupe.hidden){
  e.stopPropagation();magnify(e.clientX,e.clientY)
 }
},true)
function editAt(x:number,y:number){
 if(!loupe.hidden||studio.classList.contains('expanded')||step)return
 if(workshopOpen){
  if(!$('#area')||!$('#x')||+$<HTMLSelectElement>('#area').value>=2)return
  const patch:number[]=[]
  const picked=view?.pick(x,y,(u,v)=>patch.push(u,v))
  if(picked!==0||!patch.length)return
  const [u,v]=patch
  for(const [key,value] of [['x',(u-2.335)/.031458],['y',(v-.693)/.006566]] as const){
   const slider=$<HTMLInputElement>('#'+key)
   slider.value=String(Math.round(value));slider.dispatchEvent(new Event('input',{bubbles:true}))
  }
 }else if(!editing&&!studio.classList.contains('zoomed')){
  const v=view?.pick(x,y)
  if(v===undefined)return
  section=v>=6?'blouse':v>=2?'border':'fabric'
  design();fold(false);custom(v)
 }
}
const runTour=()=>{
 if(!view||failed)return
 showTools(false)
 const preset=$<HTMLSelectElement>('#preset')
 const frames=['detail','border','pallu','full']
 let i=0,timeout=0
 const events=new AbortController()
 const cancel=()=>{events.abort();clearTimeout(timeout)}
 for(const evt of ['pointerdown','keydown','wheel'])document.addEventListener(evt,cancel,{signal:events.signal})
 const next=()=>{
  preset.value=frames[i++];preset.dispatchEvent(new Event('change'))
  if(i<frames.length)timeout=window.setTimeout(next,1750)
  else cancel()
 }
 next()
}
function fabricsPanel(){
 const swatches=[0,1,2,5,6,10,3,4,7,8,9]
 return '<label class="choice weave">Weave<select aria-label="Weave" id="weave">'+fabrics.map((s,i)=>'<option value="'+i+'" '+(b.design.fabric===i?'selected':'')+'>'+s+'</option>').join('')+'</select></label>'+
 '<div class="silkColours"><div class="row"><h3>Colour</h3><span id="selected" class="hair" aria-live="polite"></span><button data-act="more" class="link">All colours</button></div><div class="palette" role="group" aria-label="Colour">'+
 swatches.map((i)=>{const [name,c]=colours[i];return '<button class="chip" data-key="colour" data-val="'+c+'" aria-label="'+name+'" title="'+name+'" style="--colour:'+c+'">'+icon('check')+'</button>'}).join('')+
 '<label class="picker" title="Custom colour">'+icon('dropper')+'<input id="custom" type="color" aria-label="Custom colour"></label></div>'+
 '<button data-act="sample" class="link">'+icon('dropper')+'Pick from image</button></div>'+lightMenu()+personalise()
}
function motifPanel(){
 return personalise()+'<div class="row"><h3 id="motif-title">'+safe(b.design.pieces?.[1]?.name??motifName(b.design))+'</h3><button data-act="library" class="link">Motif library '+icon('arrow')+'</button></div>'+
 '<div class="arts"><button data-act="editMotif">'+icon('pen')+'Edit motif</button><button data-act="newMotif">'+icon('plus')+'New motif</button></div>'+
 options('motif',motifs,'options motif')
}
function borderPanel(){
 return personalise()+'<div class="row"><h3>Border width</h3><button class="link" data-act="edge">Edges &amp; tassels '+icon('arrow')+'</button></div>'+options('border',borders,'options widths')+'<label class="adjust">Custom width<output>'+(b.design.width??borderMM[b.design.border])+' mm</output><input id="borderSize" aria-label="Border width" type="range" min="30" max="180" value="'+(b.design.width??borderMM[b.design.border])+'"></label>'+
 '<div class="field"><h3>Zari finish</h3>'+options('zari',finishes,'options metals')+'</div>'+
 '<div class="field"><h3>Pallu</h3>'+options('pallu',pallus,'segment quickLayout')+'</div>'
}
function blousePanel(){
 return personalise()+'<div class="pairBtns"><button data-act="cut">Cut & sleeves</button><button data-act="isolate">View blouse only</button></div><h3>Blouse weave</h3>'+options('blouse',blouses,'segment')+
 '<div class="field row"><h3>Colours</h3><button type="button" class="link" data-act="match-blouse">Match saree</button></div>'+
 '<div class="dyes">'+blouseParts.map(part=>'<label><input type="color" data-dye="'+part+'" aria-label="Blouse colours, '+part+'">'+part+icon('dropper')+'</label>').join('')+'</div>'
}
function design(){
 historyButtons()
 panel.classList.remove('more')
 for(const el of all('[data-tab]')){
  const active=el.dataset.tab===section
  el.setAttribute('aria-selected',String(active));el.tabIndex=active?0:-1
 }
 panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','tab-'+section)
 panel.dataset.section=section
 panel.innerHTML=({fabric:fabricsPanel,motif:motifPanel,border:borderPanel,blouse:blousePanel})[section]()
 all('.motif canvas').forEach((c,i)=>thumbnail(c as HTMLCanvasElement,{...b.design,motif:i,art:undefined}))
 sync()
}
function switchTab(next:Section){
 if(next===section)return
 view?.inspect(-1);section=next
 if(section==='blouse')onForm=true
 design();$('#scroll').scrollTop=0
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches)
  panel.animate([{opacity:.55,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:170,easing:'ease-out'})
}
$('.categories').addEventListener('keydown',e=>{
 const tabs=all('[data-tab]'),i=tabs.indexOf(e.target as HTMLElement)
 const key=e.key
 if(!['ArrowRight','ArrowLeft','Home','End'].includes(key))return
 e.preventDefault()
 const tab=tabs[key==='Home'?0:key==='End'?tabs.length-1:(i+(key==='ArrowRight'?1:-1)+tabs.length)%tabs.length]
 switchTab(tab.dataset.tab as Section);tab.focus()
})
function panelMode(advanced=false){
 editing=advanced
 main.classList.toggle('advanced',advanced||!!step)
 $('#designHead').hidden=step!==0||advanced
 $('.mobileHistory')?.toggleAttribute('hidden',advanced)
 if(step||advanced){
  panel.removeAttribute('role');panel.removeAttribute('aria-labelledby');delete panel.dataset.section
 }
}
function inputs(start:number,end:number){
 return '<div class="form">'+fields.slice(start,end).map(([k,name,,,,help])=>'<label>'+name+'<span class="entry"><input type="number" step="any" inputmode="decimal" required aria-label="'+name+'" aria-describedby="help-'+k+'" data-dim="'+k+'" value="'+display(b.dims[k],b.unit)+'" placeholder="—"><b>'+b.unit+'</b></span><em id="help-'+k+'">'+help+'</em></label>').join('')+'</div>'
}
function measures(){
 panel.innerHTML='<h1>Measurements</h1><p class="sub">These measurements go on your consultation sheet. The mannequin stays the same size.</p>'+
 '<div class="field row"><span class="label">Blouse</span><div class="unit segment">'+['cm','in'].map(u=>'<button data-unit="'+u+'" aria-pressed="'+(b.unit===u)+'">'+u+'</button>').join('')+'</div></div>'+
 inputs(0,2)+'<div class="field label">Saree dimensions</div>'+inputs(2,4)+
 '<div class="field row"><span class="label">Client details</span><span class="hair">Optional</span></div>'+
 '<div class="form">'+(['name','contact','occasion','notes'] as const).map((k,i)=>'<label class="'+(i>1?'wide':'')+'">'+['Name','Phone or email','Occasion','Design & fitting notes'][i]+(k==='notes'?'<textarea maxlength="1500" data-person="notes">'+safe(b.notes)+'</textarea>':'<input autocomplete="off" maxlength="120" data-person="'+k+'" value="'+safe(b[k])+'">')+'</label>').join('')+'</div>'+
 '<p class="sub">Client details stay on this device. Save only with permission.</p>'
 if(invalid)validate(false)
}
function validate(scroll:boolean){
 const err=errors(b)
 if(!Object.keys(err).length)$('#toast').hidden=true
 for(const [k,,,,,help] of fields){
  const e=$('[data-dim="'+k+'"]');e.setAttribute('aria-invalid',String(!!err[k]))
  $('#help-'+k).classList.toggle('err',!!err[k]);$('#help-'+k).textContent=err[k]||help
 }
 if(Object.keys(err).length&&scroll){const first=$('[aria-invalid=true]');first.focus({preventScroll:true});first.scrollIntoView({block:'center'});toast('Check the highlighted dimensions.')}
 return !Object.keys(err).length
}
const line=(k:string,v:string)=>'<div class="listline"><span>'+k+'</span><strong>'+safe(v)+'</strong></div>'
function brief(forPaper=false){
 const d=b.design
 return line('Fabric',fabrics[d.fabric])+line('Colour',colourName(d.colour)+(forPaper&&!colourName(d.colour).startsWith('#')?'  ·  '+d.colour.toUpperCase():''))+line('Motif',d.pieces?.[1]?.name??(motifName(d)+(d.art?' · '+d.art.repeat+' · '+d.art.size+'%':'')))+line('Border',(d.width?'Custom':borders[d.border])+' · '+(d.width??borderMM[d.border])+' mm')+line('Zari',finishes[d.zari])+line('Pallu',d.pieces?.[3]?.name??pallus[d.pallu??0])+edgeNotes(d.edge??defaultEdge,motifs).map(([k,v])=>line(k,v)).join('')+line('Blouse weave',blouses[d.blouse??0])+
  blouseParts.filter(k=>d.dyes?.[k]).map(k=>line(k==='Border'?'Blouse border':k,colourName(blouseDyes(d)[k]))).join('')+descriptions(d).map(([k,v])=>line(k,v)).join('')+(d.reference?'<img class="ref" src="'+d.reference+'" alt="Tailoring reference">':'')
}
const sizes=()=>fields.map(([k,name])=>line(name,display(b.dims[k],b.unit)+' '+b.unit)).join('')
function review(){
 panel.innerHTML='<h1>Virtual fitting</h1><p class="sub">'+(b.name?safe(b.name)+' · ':'')+'Nivi drape</p><div class="fit-summary">'+brief()+'</div>'+
 '<details class="field"><summary>Garment details<span class="hair">'+b.unit+'</span>'+icon('down')+'</summary>'+sizes()+'</details>'+
 '<p class="note">The design is shown on a fixed display form. Your measurements are saved for the atelier.</p>'+
 '<div class="row field"><button data-step="0" class="link">Edit design</button><button data-step="1" class="link">Edit details</button></div>'+
 '<button data-act="export" class="link field">'+icon('download')+'Download consultation file</button>'
}
function render(){
 panelMode();nav()
 if(step)fold(false)
 if(step===0)design()
 if(step===1)measures()
 if(step===2)review()
 $('footer').innerHTML=step===2?'<button class="ghost" data-act="print">'+icon('print')+'Print / PDF</button><button class="primary" data-act="save">'+icon('bookmark')+'Save design</button>':
 (step===1?'<button class="ghost" data-step="0" aria-label="Back to design">'+icon('back')+'</button>':'<button class="ghost" aria-label="Save design" title="Save design" data-act="draft">'+icon('bookmark')+'</button><button class="ghost" data-act="customise">Customise</button>')+
 '<button class="primary" data-step="'+(step+1)+'">'+(step?'View fitting':'Measurements')+icon('arrow')+'</button>'
 refresh()
}
function go(i:number){
 if(workshopOpen)return
 view?.inspect(-1)
 toggleMenu(false)
 $('#toast').hidden=true
 if(i===2&&Object.keys(errors(b)).length){
  if(step!==1){step=1;render()}invalid=true;validate(true);return
 }
 if(editing)remember()
 step=i;invalid=false;render();$('#scroll').scrollTop=0
 window.scrollTo(0,0);const heading=$<HTMLElement>('#'+(step===0?'designHead':'panel')+' h1');heading.tabIndex=-1;heading.focus({preventScroll:true})
}
panel.addEventListener('input',e=>{
 const el=e.target as HTMLInputElement
 if(workshopOpen||el.id==='light')return
 if(el.id==='azimuth'){direction=+el.value;el.previousElementSibling!.textContent=direction+'°';light();return}
 if(el.id==='borderSize'){b.design.width=+el.value;el.previousElementSibling!.textContent=el.value+' mm';refresh()}
 dirty=true
 if(el.id==='custom'){b.design.colour=el.value;sync()}
 if(el.dataset.dye){
  b.design.dyes={...b.design.dyes,[el.dataset.dye]:el.value}
  if(!onForm)onForm=true
  sync()
 }
 if(el.dataset.dim){
  const k=el.dataset.dim as Dim
  const v=toCm(el.value,b.unit);if(v===undefined)delete b.dims[k];else b.dims[k]=v
  refresh();if(invalid)validate(false)
 }
 if(el.dataset.person)b[el.dataset.person as 'name'|'notes'|'occasion'|'contact']=el.value
})
panel.addEventListener('change',e=>{
 const input=e.target as HTMLInputElement
 if(input.id==='weave'){b.design.fabric=+input.value;remember();sync()}
 if(input.id==='light'){lightIndex=+input.value;light()}
 if(input.matches('#custom,[data-dye],#borderSize'))remember()
})
type Saved={photo?:string,id:string,date:number,label:string,data:Brief}
function read():Saved[]{
 try{const a=JSON.parse(localStorage.getItem(storageKey)??'[]');return Array.isArray(a)?a.filter(x=>x&&typeof x.id==='string'&&typeof x.label==='string'&&x.data?.design&&validPersonal(x.data.design)&&validDyes(x.data.design.dyes)&&(x.data.design.edge===undefined||validEdge(x.data.design.edge,motifs.length))):[]}
 catch{return []}
}
function write(list:Saved[]){
 try{localStorage.setItem(storageKey,JSON.stringify(list));return true}
 catch{modal.close();toast('Browser storage unavailable. Download a consultation file instead.');return false}
}
function dialog(title:string,content:string){
 $('#modal-title').textContent=title;$('#modal-content').innerHTML=content
 if(!modal.open)modal.showModal()
}
function buttons(act:string,label:string){return '<div class="buttons"><button class="ghost" data-act="close">Cancel</button><button class="primary" data-act="'+act+'">'+label+'</button></div>'}
function save(){
 const old=read().find(item=>item.id===id)?.label
 dialog('Save design','<p>This saves the design and any client information in this browser on this device. Anyone using this profile can open it.</p><label>Design name<input id="save-name" maxlength="90" value="'+safe(old||[b.name,colourName(b.design.colour),fabrics[b.design.fabric]].filter(Boolean).join(' · '))+'"></label>'+buttons('confirm-save',old?'Update design':'Save design')+(old?'<button class="field link" data-act="duplicate">Save as a new design</button>':''))
 $<HTMLInputElement>('#save-name').select()
}
function commit(copy=false){
 const label=$<HTMLInputElement>('#save-name').value.trim()
 if(!label){$('#save-name').focus();return}
 const key=!copy&&id?id:crypto.randomUUID()
 if(write([{id:key,label,data:b,date:Date.now(),photo:view&&!failed&&onForm&&!studio.classList.contains('blouseOnly')?view.shot():undefined},...read().filter(x=>x.id!==key)])){
  id=key;dirty=false;modal.close();toast('Saved on this device')
 }
}
async function compare(index:number){
 const other=read()[index]
 if(!other||!view||failed)return
 dialog('Compare designs','<p>Preparing both drapes in the same light…</p>')
 const front=view;const shots:string[]=[]
 try{
  front.inspect(-1)
  for(const item of [b,other.data]){
   front.update(item,true);await front.artReady();shots.push(front.shot())
  }
  if(!modal.open)return
  dialog('Compare designs','<div class="comparison">'+shots.map((s,i)=>'<figure><img src="'+s+'" alt="Front drape"><figcaption>'+safe(i?other.label:'Current design')+'</figcaption></figure>').join('')+'</div><button class="secondary" data-act="saved">Back to saved designs</button>')
 }finally{refresh()}
}
function saved(){
 const list=read()
 dialog('Saved designs','<p>Private lookbook · Stored in this browser.</p><button data-act="new" class="ghost">New design</button> <button class="primary" data-act="save">'+icon('bookmark')+'Save current design</button>'+
 (list.length?list.map((x,i)=>'<div class="saved-item">'+(typeof x.photo==='string'&&/^data:image\/webp;base64,[a-z0-9+/=]+$/i.test(x.photo)?'<img class="look" alt="" src="'+x.photo+'">':'<i style="background:'+(/^#[0-9a-f]{6}$/i.test(x.data.design.colour)?x.data.design.colour:'#ccc')+'"></i>')+'<button data-load="'+i+'">'+safe(x.label)+'<span>'+new Date(x.date).toLocaleDateString()+' · '+(Object.keys(errors(x.data)).length?'Draft':'Ready for fitting')+'</span></button>'+(view&&!failed?'<button class="link" data-compare="'+i+'">Compare</button>':'')+'<button data-del="'+i+'" aria-label="Delete '+safe(x.label)+'">'+icon('delete')+'</button></div>').join(''):'<p class="field">No saved designs yet.</p>')+
 '<div class="row field"><button class="link" data-act="export">Download current file</button><button class="link" data-act="import">Import file</button></div>')
}
let pending:()=>void=()=>{}
function ask(title:string,msg:string,label:string,accept:()=>void){
 pending=accept;dialog(title,'<p>'+safe(msg)+'</p>'+buttons('accept',label))
}
function replace(next:Brief,k='',newDesign=false){
 const open=()=>{
  modal.close();b={...next,dims:garmentValues(next.dims)}
  id=k;dirty=false;onForm=true;section='fabric';editing=false
  prior=structuredClone(b.design);undo.length=redo.length=0
  toggleSheet(false);go(newDesign?0:!Object.keys(errors(b)).length?2:0);fold(portrait.matches);view?.action('reset')
 }
 if(dirty)ask('Replace current design?','Any unsaved changes to this consultation will be lost.','Continue',open)
 else open()
}
function download(){
 const out=new Blob([JSON.stringify({format:'HB-1',design:selected(b.design),consultation:b},null,2)],{type:'application/json'})
 const link=document.createElement('a');link.download='HB-consultation-'+new Date().toISOString().slice(0,10)+'.json';link.href=URL.createObjectURL(out);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500)
}
function importFile(){
 const input=document.createElement('input');input.type='file';input.accept='.json'
 input.onchange=async()=>{
  try{
   const file=input.files![0];if(!file||file.size>16000000)throw Error()
   const json=JSON.parse(await file.text()),d=json.consultation as Brief
   if(json.format!=='HB-1'||!d.dims||Array.isArray(d.dims)||typeof d.dims!=='object'||typeof d.design.colour!=='string'||!['cm','in'].includes(d.unit)||![d.name,d.contact,d.occasion,d.notes].every(s=>typeof s==='string'&&s.length<=1500)||!/^#[a-f0-9]{6}$/i.test(d.design.colour))throw Error()
   for(const k of ['fabric','motif','zari','border'] as const)if(!Number.isInteger(d.design[k])||d.design[k]<0||d.design[k]>(k==='border'?2:k==='motif'?motifs.length-1:k==='zari'?finishes.length-1:3))throw Error()
   for(const k of ['blouse','pallu'] as const){
    const i=d.design[k]??0
    if(!Number.isInteger(i)||i<0||i>=(k==='pallu'?pallus.length:blouses.length))throw Error()
   }
   if(!validPersonal(d.design)||!validDyes(d.design.dyes))throw Error()
   if(d.design.edge!==undefined&&!validEdge(d.design.edge,motifs.length))throw Error()
   if(d.design.art!==undefined&&!validArt(d.design.art))throw Error()
   for(const v of Object.values(d.dims))if(!Number.isFinite(v))throw Error()
   replace(d)
  }catch{toast('Choose a valid HB consultation file.');modal.close()}
 };input.click()
}
function printSheet(){
 const paper=$('#paper')
 paper.innerHTML='<h1>HB · Saree Atelier</h1><p>Consultation sheet &nbsp; / &nbsp; '+new Date().toLocaleDateString()+'</p>'+(view&&!failed?'<img alt="Fitting" src="'+view.shot()+'">':'')+
 '<div class="paper-data">'+(b.name?line('Client',b.name):'')+(b.contact?line('Contact',b.contact):'')+(b.occasion?line('Occasion',b.occasion):'')+brief(true)+sizes()+'</div><p class="paper-notes">'+safe(b.notes)+'</p><p>Fixed display form. Confirm fit in person. Garment dimensions in '+b.unit+'.</p>'
 const works=Object.entries(b.design.pieces??{})
 if(works.length)paper.insertAdjacentHTML('beforeend','<div class="printArt">'+works.map(([k,p])=>'<figure><img alt="" src="'+p.src+'"><figcaption>'+zones[+k]+' · '+safe(p.name)+'</figcaption></figure>').join('')+'</div>')
 Promise.all(Array.from(paper.querySelectorAll('img')).map(img=>img.decode().catch(()=>img.remove()))).then(()=>window.print())
}
window.addEventListener('afterprint',()=>$('#paper').replaceChildren())
const mobileView=matchMedia('(max-width:970px), (pointer:coarse)')
const fullButton=$('[data-act=full]'),collapse=$('[data-act=collapse]'),sheet=$('aside')
let returnTo:HTMLElement=fullButton
let slide:Animation|undefined
function arrangePreview(){
 const full=studio.classList.contains('expanded'),quiet=full&&mobileView.matches
 studio.classList.toggle('quiet',quiet)
 // Keep one set of controls and one canvas through orientation changes.
 if(quiet){
  $('.controls').prepend($('#previewModes'))
  $('#previewModes').append($('[data-act=lift]'))
  $('.dock').prepend(fullButton)
  const label=step===0?'Customise':step===1?'Measurements':'Fitting'
  titleButton('full','Show '+(step===0?'customisation':label.toLowerCase())+' panel','down')
  fullButton.append(label)
 }else{
  $('#viewtop').insertBefore($('#previewModes'),$('.utilities'))
  $('#gesture').append($('[data-act=lift]'))
  $('.utilities').append(fullButton)
  titleButton('full',full?'Exit expanded view':'Expand preview',full?'shrink':'expand')
 }
 fullButton.setAttribute('aria-controls','customisation')
 fullButton.setAttribute('aria-expanded',String(!full))
 collapse.setAttribute('aria-expanded',String(!full))
}
mobileView.addEventListener('change',arrangePreview)
function expand(source=fullButton){
 const full=studio.classList.toggle('expanded')
 if(full)returnTo=source
 toggleMenu(false);toggleSetting(false)
 for(const el of all('header, aside'))el.inert=full
 if(full&&mobileView.matches&&$('[data-act=pan]').getAttribute('aria-pressed')==='true')view?.action('rotate')
 arrangePreview()
 slide?.cancel()
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches&&mobileView.matches&&matchMedia('(orientation:portrait)').matches&&!failed){
  const from={transform:'translateY(0)',visibility:'visible',zIndex:7}
  const to={...from,transform:'translateY(105%)'}
  slide=sheet.animate(full?[from,to]:[to,from],{duration:245,easing:'cubic-bezier(.22,.75,.25,1)'})
 }
 const focus=full||!returnTo.offsetWidth?fullButton:returnTo
 if(!failed)focus.focus({preventScroll:true})
}
watchDrawer(mobileView,()=>{
 if(!step&&!editing&&!main.classList.contains('compact')){section='fabric';view?.inspect(-1);design();fold(true)}else if(!failed&&!studio.classList.contains('expanded'))expand(collapse)
},()=>{
 if(studio.classList.contains('quiet'))expand();else if(main.classList.contains('compact'))fold(false);else toggleSheet(true)
})
const setting=$('#setting'),appearance=$('#appearance')
function toggleSetting(open:boolean){
 appearance.hidden=!open
 setting.setAttribute('aria-expanded',String(open))
}
setting.addEventListener('click',()=>toggleSetting(appearance.hidden))
document.addEventListener('pointerdown',e=>{
 if(!(e.target as Element).closest('.setting'))toggleSetting(false)
 if(!(e.target as Element).closest('nav,[data-act=menu]'))toggleMenu(false)
})
document.addEventListener('focusin',e=>{
 if(!(e.target as Element).closest('.setting'))toggleSetting(false)
})
appearance.addEventListener('click',e=>{
 const choice=(e.target as Element).closest('button')
 if(!choice)return
 const value=choice.dataset.act
 choice.parentElement!.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button===choice)))
 if(value==='room'||value==='ivory'||value==='velvet')studio.dataset.backdrop=value
 else{
  studio.dataset.finish=value
  view?.finishForm(value==='bronze',value==='porcelain')
 }
})
document.addEventListener('click',ev=>{
 const el=(ev.target as HTMLElement).closest('button')
 if(!el||appearance.contains(el))return
 const {act,step:next,key,val,unit,load,del}=el.dataset
 if(workshopOpen&&(next!==undefined||['new','saved','save','undoDesign','redoDesign'].includes(act??''))){toggleMenu(false);toast('Apply or cancel the current edit first.');return}
 if(el.dataset.editZone!==undefined){custom(+el.dataset.editZone);return}
 if(next!==undefined){go(+next);return}
 if(el.dataset.tab){fold(false);switchTab(el.dataset.tab as Section);return}
 if(key&&val!==undefined){
  if(key==='motif'){
   const replacing=!!b.design.pieces?.[1]
   if(b.design.pieces)delete b.design.pieces[1]
   delete b.design.art;b.design.motif=+val;remember()
   if(replacing)design()
   else{$('#motif-title').textContent=motifName(b.design);sync()}
   return
  }
  if(key==='blouse')onForm=true
  if(key==='pallu'&&b.design.pieces?.[3]){
   delete b.design.pieces[3];b.design.pallu=+val;remember();design();return
  }
  if(key==='border'){delete b.design.width;const width=$<HTMLInputElement>('#borderSize');width.value=String(borderMM[+val]);width.previousElementSibling!.textContent=width.value+' mm'}
  if(key==='colour')b.design.colour=val;else b.design[key as 'fabric'|'border'|'blouse'|'pallu'|'zari']=Number(val)
  remember();sync();return
 }
 if(unit){b.unit=unit as 'cm'|'in';measures();$('[data-unit="'+unit+'"]').focus({preventScroll:true});return}
 if(el.dataset.compare!==undefined)void compare(+el.dataset.compare)
 if(load!==undefined){const item=read()[+load];if(item)replace(item.data,item.id)}
 if(del!==undefined){const item=read()[+del];if(item)ask('Delete design?',item.label+' will be removed from this device.','Delete',()=>{if(write(read().filter(q=>q.id!==item.id)))saved()})}
 switch(act){
  case 'macro':showTools(true);(studio.classList.contains('zoomed')?$('[data-act=reset]'):$('[data-closeup=border]')).click();break
  case 'customise':fold(false);$('#tab-fabric').focus({preventScroll:true});break
  case 'personal':custom(({fabric:0,motif:1,border:2,blouse:6})[section]);break
  case 'cut':custom(-2);break
  case 'sample':custom(-3);break
  case 'more':{const open=panel.classList.toggle('more');el.textContent=open?'Fewer colours':'All colours';break}
  case 'isolate':{const iso=studio.classList.contains('blouseOnly');onForm=true;refresh();view?.inspect(iso?-1:6,false);el.textContent=iso?'View blouse only':'Full drape';break}
  case 'lighting':$('#lightDetail').hidden=!$('#lightDetail').hidden;if(!$('#lightDetail').hidden)$('#lightDetail').scrollIntoView({block:'nearest'});break
  case 'neutral':lightIndex=direction=0;light();design();break
  case 'tour':runTour();break
  case 'loupe':lens(true);break
  case 'menu':toggleMenu(menu.getAttribute('aria-expanded')!=='true');break
  case 'sheet':if(main.classList.contains('compact'))fold(false);else toggleSheet(!main.classList.contains('tall'));break
  case 'undoDesign':travel(undo,redo);toggleMenu(false);break
  case 'redoDesign':travel(redo,undo);toggleMenu(false);break
  case 'draft':save();break
  case 'match-blouse':delete b.design.dyes;onForm=true;remember();sync();break
  case 'edge':{
    panelMode(true)
    const prior=structuredClone(b.design),wasDirty=dirty
    editEdge(panel,$('footer'),b.design,()=>{dirty=true;refresh()},keep=>{
     if(!keep){b.design=prior;dirty=wasDirty}
     else remember()
     render()
     $('[data-act=edge]').focus()
    })
    $('#scroll').scrollTop=0;window.scrollTo(0,0)
    break
  }
  case 'library':case 'editMotif':case 'newMotif':{
    panelMode(true)
    const prior=structuredClone(b.design),wasDirty=dirty
    editMotif(panel,$('footer'),b.design,act==='library'?'browse':act==='editMotif'?'edit':'blank',
     d=>{b.design=d;dirty=true;refresh()},
     apply=>{
      if(!apply){b.design=prior;dirty=wasDirty}
      else if(b.design.pieces)delete b.design.pieces[1]
      editing=false;if(apply)remember()
      go(0)
     },toast)
    break
  }
  case 'pause':airOn=view?.action('pause')??true;wind();break
  case 'collapse':if(!step&&!editing){section='fabric';view?.inspect(-1);design();fold(!main.classList.contains('compact'))}else if(!failed)expand(collapse);break
  case 'full':expand();break
  case 'saved':saved();break
  case 'save':save();break
  case 'confirm-save':commit();break
  case 'duplicate':commit(true);break
  case 'accept':modal.close();pending();break
  case 'new':replace(empty(),'',true);break
  case 'close':modal.close();break
  case 'print':printSheet();break
  case 'cloth':case 'form':{
   if(step||failed||onForm===(act==='form'))break
   toggleSetting(false);lens(false)
   onForm=act==='form'
   refresh()
   const isolate=$('[data-act=isolate]')
   if(isolate)isolate.textContent='View blouse only'
   // Keep an explicit choice after Apply. Automatic switches for blouse
   // editing are temporary and never change the preferred saree view.
   if(workshopOpen)returnToForm=onForm
   if(workshopOpen&&workshopZone>=0){
    if(onForm||workshopZone<6)view?.inspect(workshopZone)
    else toast('Blouse details are visible in Draped view.')
   }
   break
  }
  case 'retry':{
    view?.dispose();view=undefined
    const scene=$('#scene')
    scene.replaceWith(scene.cloneNode(false))
    $('#static').hidden=true;$('.loading').hidden=false
    void startPreview()
    break
  }
  case 'export':download();break
  case 'import':importFile();break
  default:if(act)view?.action(act)
 }
})
window.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&!e.altKey&&!step&&!editing&&!modal.open&&!(e.target as Element).matches('input,textarea,select')){
  const key=e.key.toLowerCase()
  if(key==='z'||key==='y'){e.preventDefault();if(e.shiftKey||key==='y')travel(redo,undo);else travel(undo,redo);return}
 }
 if(e.key==='Escape'&&!loupe.hidden){lens(false);return}
 if(e.key==='Escape'&&workshopOpen&&!modal.open&&!studio.classList.contains('expanded')){$('#discard').click();return}
 if(e.key==='Escape'&&$('nav').classList.contains('open')){toggleMenu(false);menu.focus();return}
 if(e.key==='Escape'&&!appearance.hidden){toggleSetting(false);setting.focus({preventScroll:true});return}
 if(e.key==='Escape'&&studio.classList.contains('expanded'))expand()
 if(e.key==='Enter'&&modal.open&&$('#save-name'))commit()
})
matchMedia('(prefers-reduced-motion:reduce)').addEventListener('change',e=>{airOn=!e.matches;wind()})
all('button[aria-label]').forEach(e=>e.title=e.getAttribute('aria-label')!)
arrangePreview();wind();render();fold(portrait.matches)
async function startPreview(){
 try{
  view=await viewer($('#view'),failure,controls,b,editAt)
  view.finishForm(studio.dataset.finish==='bronze',studio.dataset.finish==='porcelain');light()
  failed=false
  for(const el of all('#scene,.controls,.shadow,#viewtop,.inspection'))el.hidden=false
  $('.loading').hidden=true
  if(airOn===matchMedia('(prefers-reduced-motion:reduce)').matches)view.action('pause')
  refresh()
 }catch(e){console.warn('3D preview unavailable',e);failure()}
}
void startPreview()
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
window.addEventListener('pagehide',e=>{if(!e.persisted)view?.dispose()})
