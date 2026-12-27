import {editEdge} from './edge-editor'
import {borderMM,defaultEdge,edgeNotes,layouts,validEdge} from './edge'
import {drawRow} from './brocade'
import {editMotif,thumbnail} from './editor'
import {blouseParts,blouseDyes,validDyes,fabrics,pallus,blouses,motifs,motifName,validArt,borders,finishes,colours,colourName,fields,empty,errors,display,toCm,garmentValues,selected,type Brief,type Dim,type Design} from './domain'
import {printTile,tile,swatch,canvas} from './weave'
import {viewer} from './view'

const $=<E extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<E>(s)!
const all=(s:string)=>Array.from(document.querySelectorAll<HTMLElement>(s))
const icons:Record<string,string>={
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
const samples=fabrics.map((_,i)=>swatch(i))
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
 }
}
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
 el.insertAdjacentHTML('beforeend','<div>'+safe(selected(b.design).join(' · '))+'</div><p>3D is unavailable. This is a flat colour study.<br>Enable graphics acceleration to use the fitting.</p><button class="link" data-act="retry">Retry 3D preview</button>')}
}
function failure(){
 toggleSetting(false)
 $('#closeups').hidden=true
 studio.classList.remove('fitted')
 failed=true;$('#static').hidden=false;$('#scene').hidden=true;$('.controls').hidden=true;$('.loading').hidden=true;$('.shadow').hidden=true;$('#viewtop').hidden=true
 if(studio.classList.contains('expanded'))expand()
 fallback()
}
function refresh(){
 const switchable=step===0&&!Object.keys(errors(b)).length
 const form=step>0||(switchable&&onForm)
 $('.mode').hidden=!switchable
 $('.tag').hidden=switchable
 $('[data-act=cloth]').setAttribute('aria-pressed',String(!form))
 $('[data-act=form]').setAttribute('aria-pressed',String(form))
 $('[data-act=pause]').hidden=false
 if(failed)fallback()
 else view?.update(b,form)
}
function nav(){
 $('nav').innerHTML=['Design','Details','Fitting'].map((t,i)=>'<button data-step="'+i+'" class="'+(step===i?'active':step>i?'done':'')+'" '+(i===step?'aria-current="step"':'')+'><b>'+(step>i?icon('check'):i+1)+'</b>'+t+'</button>').join('<i></i>')
}
function options(key:keyof Design,names:readonly string[],type:string){
 return '<div class="'+type+'" role="group" aria-label="'+key+'">'+names.map((name,i)=>'<button data-key="'+key+'" data-val="'+i+'" aria-pressed="'+(b.design[key]===i)+'">'+(key==='fabric'?'<span><img alt="" src="'+samples[i]+'"></span>':key==='motif'?'<span><canvas width="160" height="160"></canvas></span>':'')+name+'</button>').join('')+'</div>'
}
function sync(){
 const d=b.design
 all('button[data-key]').forEach(e=>e.setAttribute('aria-pressed',String(String(d[e.dataset.key as keyof Design]??0)===e.dataset.val)))
 all('button[data-key=motif]').forEach(el=>{
  if(d.art||d.motif>3)el.setAttribute('aria-pressed',String(el.dataset.current==='yes'))
 })
 $('#selected').textContent=colourName(d.colour)
 const custom=!colours.some(([_,c])=>c===d.colour)
 $('.picker').classList.toggle('selected',custom);$('.picker').style.background=custom?d.colour:''
 $('.picker').style.color=custom?'white':''
 $<HTMLInputElement>('#custom').value=d.colour
 const dyes=blouseDyes(d)
 for(const part of blouseParts)$<HTMLInputElement>('[data-dye="'+part+'"]').value=dyes[part]
 $('#edgeSummary').textContent=layouts[d.pallu??0]
 $('#finish').textContent=borders[d.border]+' · '+finishes[d.zari]
 refresh()
}
function design(){
 panel.innerHTML='<h1>Design your saree</h1>'+
 '<div class="flourish" aria-hidden="true"><svg viewBox="0 0 50 33"><path d="M25 29C13 20 23 6 25 2c2 4 12 18 0 27Zm0 0C13 29 8 20 7 11c8 2 14 9 18 18Zm0 0c12 0 17-9 18-18-8 2-14 9-18 18Zm-1 0C14 33 7 27 2 21c6 0 10 2 13 5m11 3c10 4 17-2 22-8-6 0-10 2-13 5M25 14v15"/></svg></div>'+
 '<div class="field"><div class="label">Fabric</div>'+options('fabric',fabrics,'options fabric')+'</div>'+
 '<div class="field"><div class="row"><div class="label">Colour</div><span id="selected" class="hair"></span></div><div class="palette" role="group" aria-label="Colour">'+
 colours.map(([name,c],i)=>'<button class="chip" data-key="colour" data-val="'+c+'" aria-label="'+name+'" title="'+name+'" style="--colour:'+c+';--mark:'+([3,5,6,9].includes(i)?'#213833':'white')+'"></button>').join('')+
 '<label class="picker" title="Custom colour">'+icon('plus')+'<input id="custom" type="color" aria-label="Custom colour"></label></div></div>'+
 '<div class="field"><div class="row"><div class="label">Motif</div><button data-act="library" class="link">All '+motifs.length+' motifs '+icon('arrow')+'</button></div>'+options('motif',motifs.slice(0,4),'options motif')+
 '<div class="arts"><button data-act="editMotif"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5 4 4 M4 16 17 3l4 4L8 20l-5 1Z"/></svg>Edit motif</button><button data-act="newMotif">'+icon('plus')+'New motif</button></div></div>'+
 '<button class="edgeOpen" data-act="edge"><span>Pallu &amp; edge</span><span id="edgeSummary"></span>'+icon('arrow')+'</button>'+
 '<details class="finishes"><summary>Finishing<span class="hair" id="finish"></span>'+icon('down')+'</summary><div class="extra"><p>Border width</p>'+options('border',borders,'segment')+'<p>Zari finish</p>'+options('zari',finishes,'segment metals')+'<p>Pallu</p>'+options('pallu',pallus,'segment quickLayout')+'<p>Blouse weave</p>'+options('blouse',blouses,'segment')+
 '<div class="row"><p>Blouse colours</p><button type="button" class="link" data-act="match-blouse">Reset colours</button></div>'+
 '<div class="dyes">'+blouseParts.map(part=>'<label><input type="color" data-dye="'+part+'" aria-label="Blouse colours, '+part+'">'+part+'</label>').join('')+'</div></div></details>'
 const d=b.design
 const extra=d.motif>3||!!d.art
 all('.motif canvas').forEach((c,i)=>{
  const special=extra&&i===3
  const entry=special?d:{...d,motif:i,art:undefined}
  thumbnail(c as HTMLCanvasElement,entry)
  const button=c.closest('button')!
  if(special){
   button.dataset.val=String(entry.motif)
   button.dataset.current='yes'
   button.lastChild!.textContent=motifName(entry)
   button.title=motifName(entry)
  }
 })
 $('details').ontoggle=()=>{
  if(!$<HTMLDetailsElement>('details')?.open)return
  if(matchMedia('(max-width:900px)').matches)window.scrollTo(0,document.body.scrollHeight)
  else $('#scroll').scrollTop=$('#scroll').scrollHeight
 }
 sync()
}
function inputs(start:number,end:number){
 return '<div class="form">'+fields.slice(start,end).map(([k,name,,,,help])=>'<label>'+name+'<span class="entry"><input type="number" step="any" inputmode="decimal" required aria-label="'+name+'" aria-describedby="help-'+k+'" data-dim="'+k+'" value="'+display(b.dims[k],b.unit)+'" placeholder="—"><b>'+b.unit+'</b></span><em id="help-'+k+'">'+help+'</em></label>').join('')+'</div>'
}
function measures(){
 panel.innerHTML='<h1>Garment details</h1><p class="sub">Enter your measurements for the atelier. The display form stays the same size.</p>'+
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
 return line('Fabric',fabrics[d.fabric])+line('Colour',colourName(d.colour)+(forPaper&&!colourName(d.colour).startsWith('#')?'  ·  '+d.colour.toUpperCase():''))+line('Motif',motifName(d)+(d.art?' · '+d.art.repeat+' · '+d.art.size+'%':''))+line('Border',borders[d.border]+' · '+borderMM[d.border]+' mm')+line('Zari',finishes[d.zari])+line('Pallu',pallus[d.pallu??0])+edgeNotes(d.edge??defaultEdge,motifs).map(([k,v])=>line(k,v)).join('')+line('Blouse weave',blouses[d.blouse??0])+
  blouseParts.filter(k=>d.dyes?.[k]).map(k=>line(k==='Border'?'Blouse border':k,colourName(blouseDyes(d)[k]))).join('')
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
 nav()
 if(step===0)design()
 if(step===1)measures()
 if(step===2)review()
 $('footer').innerHTML=step===2?'<button class="ghost" data-act="print">'+icon('print')+'Print / PDF</button><button class="primary" data-act="save">'+icon('bookmark')+'Save design</button>':
 (step===1?'<button class="ghost" data-step="0" aria-label="Back to design">'+icon('back')+'</button>':'')+
 '<button class="primary" data-step="'+(step+1)+'">'+(step?'View 360° fitting':'Continue to details')+icon('arrow')+'</button>'
 refresh()
}
function go(i:number){
 $('#toast').hidden=true
 if(i===2&&Object.keys(errors(b)).length){
  if(step!==1){step=1;render()}invalid=true;validate(true);return
 }
 if(i===0&&step>0)onForm=!Object.keys(errors(b)).length
 step=i;invalid=false;render();$('#scroll').scrollTop=0
 window.scrollTo(0,0);$('h1').tabIndex=-1;$('h1').focus({preventScroll:true})
}
panel.addEventListener('input',e=>{
 const el=e.target as HTMLInputElement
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
type Saved={id:string,date:number,label:string,data:Brief}
function read():Saved[]{
 try{const a=JSON.parse(localStorage.getItem(storageKey)??'[]');return Array.isArray(a)?a.filter(x=>x&&typeof x.id==='string'&&typeof x.label==='string'&&x.data?.design&&validDyes(x.data.design.dyes)&&(x.data.design.edge===undefined||validEdge(x.data.design.edge,motifs.length))):[]}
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
 if(write([{id:key,label,data:b,date:Date.now()},...read().filter(x=>x.id!==key)])){
  id=key;dirty=false;modal.close();toast('Saved on this device')
 }
}
function saved(){
 const list=read()
 dialog('Saved designs','<p>Stored in this browser on this device.</p><button class="primary" data-act="save">'+icon('bookmark')+'Save current design</button>'+
 (list.length?list.map((x,i)=>'<div class="saved-item"><i style="background:'+(/^#[0-9a-f]{6}$/i.test(x.data.design.colour)?x.data.design.colour:'#ccc')+'"></i><button data-load="'+i+'">'+safe(x.label)+'<span>'+new Date(x.date).toLocaleDateString()+' · '+(Object.keys(errors(x.data)).length?'Draft':'Ready for fitting')+'</span></button><button data-del="'+i+'" aria-label="Delete '+safe(x.label)+'">'+icon('delete')+'</button></div>').join(''):'<p class="field">No saved designs yet.</p>')+
 '<div class="row field"><button class="link" data-act="export">Download current file</button><button class="link" data-act="import">Import file</button></div>')
}
let pending:()=>void=()=>{}
function ask(title:string,msg:string,label:string,accept:()=>void){
 pending=accept;dialog(title,'<p>'+safe(msg)+'</p>'+buttons('accept',label))
}
function replace(next:Brief,k=''){
 const open=()=>{modal.close();b={...next,dims:garmentValues(next.dims)};id=k;dirty=false;onForm=true;go(!Object.keys(errors(b)).length?2:0)}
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
   const file=input.files![0];if(!file||file.size>5000000)throw Error()
   const json=JSON.parse(await file.text()),d=json.consultation as Brief
   if(json.format!=='HB-1'||!d.dims||Array.isArray(d.dims)||typeof d.dims!=='object'||typeof d.design.colour!=='string'||!['cm','in'].includes(d.unit)||![d.name,d.contact,d.occasion,d.notes].every(s=>typeof s==='string'&&s.length<=1500)||!/^#[a-f0-9]{6}$/i.test(d.design.colour))throw Error()
   for(const k of ['fabric','motif','zari','border'] as const)if(!Number.isInteger(d.design[k])||d.design[k]<0||d.design[k]>(k==='border'?2:k==='motif'?motifs.length-1:k==='zari'?finishes.length-1:3))throw Error()
   for(const k of ['blouse','pallu'] as const){
    const i=d.design[k]??0
    if(!Number.isInteger(i)||i<0||i>=(k==='pallu'?pallus.length:blouses.length))throw Error()
   }
   if(!validDyes(d.design.dyes))throw Error()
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
 const img=paper.querySelector('img');if(img)img.decode().then(()=>window.print(),()=>{img.remove();window.print()});else window.print()
}
window.addEventListener('afterprint',()=>$('#paper').replaceChildren())
function expand(){
 const full=studio.classList.toggle('expanded')
 for(const el of all('header, aside'))el.inert=full
 titleButton('full',full?'Exit expanded view':'Expand preview',full?'shrink':'expand')
 $('[data-act=full]').focus({preventScroll:true})
}
const setting=$('#setting'),appearance=$('#appearance')
function toggleSetting(open:boolean){
 appearance.hidden=!open
 setting.setAttribute('aria-expanded',String(open))
}
setting.addEventListener('click',()=>toggleSetting(appearance.hidden))
document.addEventListener('pointerdown',e=>{
 if(!(e.target as Element).closest('.setting'))toggleSetting(false)
})
document.addEventListener('focusin',e=>{
 if(!(e.target as Element).closest('.setting'))toggleSetting(false)
})
appearance.addEventListener('click',e=>{
 const choice=(e.target as Element).closest('button')
 if(!choice)return
 const value=choice.dataset.act
 choice.parentElement!.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button===choice)))
 if(value==='ivory'||value==='velvet')studio.dataset.backdrop=value
 else{
  studio.dataset.finish=value
  view?.finishForm(value==='bronze')
 }
})
document.addEventListener('click',ev=>{
 const el=(ev.target as HTMLElement).closest('button')
 if(!el||appearance.contains(el))return
 const {act,step:next,key,val,unit,load,del}=el.dataset
 if(next!==undefined){go(+next);return}
 if(key&&val!==undefined){
  if(key==='motif'){
   if(el.dataset.current)return
   delete b.design.art;b.design.motif=+val;dirty=true;design()
   $(`[data-key=motif][data-val="${val}"]`).focus({preventScroll:true});return
  }
  if(key==='colour')b.design.colour=val;else b.design[key as Exclude<keyof Design,'colour'|'art'|'edge'|'dyes'>]=Number(val)
  dirty=true;sync();return
 }
 if(unit){b.unit=unit as 'cm'|'in';measures();$('[data-unit="'+unit+'"]').focus({preventScroll:true});return}
 if(load!==undefined){const item=read()[+load];if(item)replace(item.data,item.id)}
 if(del!==undefined){const item=read()[+del];if(item)ask('Delete design?',item.label+' will be removed from this device.','Delete',()=>{if(write(read().filter(q=>q.id!==item.id)))saved()})}
 switch(act){
  case 'match-blouse':delete b.design.dyes;dirty=true;sync();break
  case 'edge':{
    const prior=structuredClone(b.design),wasDirty=dirty
    editEdge(panel,$('footer'),b.design,()=>{dirty=true;refresh()},keep=>{
     if(!keep){b.design=prior;dirty=wasDirty}
     render()
     $('[data-act=edge]').focus()
    })
    $('#scroll').scrollTop=0;window.scrollTo(0,0)
    break
  }
  case 'library':case 'editMotif':case 'newMotif':{
    const prior=structuredClone(b.design),wasDirty=dirty
    editMotif(panel,$('footer'),b.design,act==='library'?'browse':act==='editMotif'?'edit':'blank',
     d=>{b.design=d;dirty=true;refresh()},
     apply=>{
      if(!apply){b.design=prior;dirty=wasDirty}
      go(0)
     },toast)
    break
  }
  case 'pause':airOn=view?.action('pause')??true;wind();break
  case 'full':expand();break
  case 'saved':saved();break
  case 'save':save();break
  case 'confirm-save':commit();break
  case 'duplicate':commit(true);break
  case 'accept':modal.close();pending();break
  case 'new':replace(empty());break
  case 'close':modal.close();break
  case 'print':printSheet();break
  case 'cloth':case 'form':toggleSetting(false);onForm=act==='form';refresh();break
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
 if(e.key==='Escape'&&!appearance.hidden){toggleSetting(false);setting.focus({preventScroll:true});return}
 if(e.key==='Escape'&&studio.classList.contains('expanded'))expand()
 if(e.key==='Enter'&&modal.open&&$('#save-name'))commit()
})
matchMedia('(prefers-reduced-motion:reduce)').addEventListener('change',e=>{airOn=!e.matches;wind()})
all('button[aria-label]').forEach(e=>e.title=e.getAttribute('aria-label')!)
wind();render()
async function startPreview(){
 try{
  view=await viewer($('#view'),failure,controls,b)
  if(studio.dataset.finish==='bronze')view.finishForm(true)
  failed=false
  for(const el of all('#scene,.controls,.shadow,#viewtop'))el.hidden=false
  $('.loading').hidden=true
  if(airOn===matchMedia('(prefers-reduced-motion:reduce)').matches)view.action('pause')
  refresh()
 }catch(e){console.warn('3D preview unavailable',e);failure()}
}
void startPreview()
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
window.addEventListener('pagehide',e=>{if(!e.persisted)view?.dispose()})
