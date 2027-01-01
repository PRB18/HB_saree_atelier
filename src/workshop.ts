import {placement,zones,treatments,standard,cuts,backs,type Placement,type Cut} from './personal'
import {type Design} from './domain'

const esc=(s:string)=>s.replace(/[&<>"']/g,a=>'&#'+a.charCodeAt(0)+';')
const opts=(items:readonly string[],index:number)=>items.map((s,i)=>'<option value="'+i+'" '+(index===i?'selected':'')+'>'+esc(s)+'</option>').join('')
const select=(id:string,title:string,items:readonly string[],index:number)=>'<label class="choice">'+title+'<select id="'+id+'">'+opts(items,index)+'</select></label>'
const range=(id:string,title:string,val:number,min:number,max:number,suffix='%')=>'<label class="adjust">'+title+'<output>'+val+suffix+'</output><input id="'+id+'" type="range" min="'+min+'" max="'+max+'" value="'+val+'" aria-label="'+title+'" data-unit="'+suffix+'"></label>'
const fileInput='<input id="upload" type="file" accept="image/jpeg,image/png,image/webp" hidden>'
function buffer(w:number,h:number){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 return canvas.getContext('2d',{willReadFrequently:true})!
}
async function decode(src:string){
 const img=new Image();img.src=src;await img.decode();return img
}
async function readPhoto(input:HTMLInputElement){
 const file=input.files?.[0];if(!file)return
 input.value=''
 if(file.size>12*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPG, PNG or WebP up to 12 MB.')
 const url=URL.createObjectURL(file)
 try{
  const img=await decode(url)
  const w=img.naturalWidth,h=img.naturalHeight
  if(!w||!h||w*h>36000000||Math.max(w/h,h/w)>30)throw Error('Choose a smaller image with a less extreme aspect ratio.')
  const k=Math.min(1,768/Math.max(w,h))
  const ctx=buffer(Math.round(w*k),Math.round(h*k))
  ctx.drawImage(img,0,0,ctx.canvas.width,ctx.canvas.height)
  return {canvas:ctx.canvas,name:file.name.replace(/\.[^.]+$/,'').slice(0,56)||'My design'}
 }finally{URL.revokeObjectURL(url)}
}
function encode(c:HTMLCanvasElement){
 const src=c.toDataURL('image/webp',.91)
 if(src.length>880000)throw Error('Please crop or resize this image first.')
 return src
}
const field=(s:string)=>'<p class="help">'+s+'</p>'
export function workshop(panel:HTMLElement,footer:HTMLElement,d:Design,start:number,library:Placement[],refresh:()=>void,focus:(id:number)=>void,close:(apply:boolean)=>void,toast:(s:string)=>void){
 let id=Math.max(0,start),src:HTMLCanvasElement|undefined,version=0
 const $=<E extends HTMLElement=HTMLElement>(q:string)=>panel.querySelector<E>(q)!

 const pieces=d.pieces??={}
 const input=(key:string)=>$<HTMLInputElement>('#'+key)
 const render=(html:string,action='Apply')=>{
  version++
  panel.innerHTML='<div class="atelierEdit">'+html+'</div>'
  footer.innerHTML='<button class="ghost" id="discard">Cancel</button><button class="primary" id="commit">'+action+'</button>'
  footer.querySelector<HTMLButtonElement>('#discard')!.onclick=()=>close(false)
  footer.querySelector<HTMLButtonElement>('#commit')!.onclick=()=>{
   if(!Object.keys(pieces).length)delete d.pieces
   close(true)
  }
  panel.parentElement!.scrollTop=0
  $('.atelierEdit').oninput=e=>{
   const el=e.target as HTMLInputElement
   if(el.type==='range')el.previousElementSibling!.textContent=el.value+el.dataset.unit
  }
  $('.atelierEdit h1').setAttribute('tabindex','-1')
  $('.atelierEdit h1').focus({preventScroll:true})
 }
 function upload(next:(c:HTMLCanvasElement,name:string)=>void){
  const stamp=version
  $('#choose').onclick=()=>input('upload').click()
  input('upload').onchange=async()=>{
   try{const a=await readPhoto(input('upload'));if(a&&stamp===version&&panel.contains(input('upload')))next(a.canvas,a.name)}
   catch(e){toast(e instanceof Error?e.message:'This file could not be read.')}
  }
 }
 function setArt(c:HTMLCanvasElement,name:string){
  pieces[id]={...placement(id),src:encode(c),name,ratio:c.width/c.height}
  src=c;show();refresh()
 }
 function show(){
  const art=pieces[id]
  const available=[...new Map([...Object.values(pieces),...library].map(p=>[p.src,p])).values()]
  render('<h1>Your design</h1>'+select('area','Apply to',zones,id)+
   '<div class="artActions"><button id="choose">Upload image</button><button id="draw">Draw</button><button id="mine">My designs</button></div>'+fileInput+
   '<div id="sources" hidden></div><div id="sketch" hidden></div>'+
   (!art?field('Choose a JPG, PNG or WebP. Use a transparent PNG for separate motifs. Your artwork stays on this device.')+
    '<div class="blankArt">Select artwork to preview it on the '+zones[id].toLowerCase()+'.</div>':
    '<div id="settings"><div class="swatchRow"><img alt="Artwork preview" src="'+art.src+'"><label>Artwork name<input id="artName" value="'+esc(art.name)+'" maxlength="55"></label><button class="link" id="removeArt">Remove</button></div>'+
    '<div class="row"><button id="crop" class="link">Crop &amp; remove background</button><button id="whole" class="link">Full view</button></div>'+
    '<div id="cropPanel" hidden></div>'+select('treatment','Finish',treatments,art.finish)+
    '<label class="choice" id="threadRow" '+(art.finish!==1?'hidden':'')+'>Thread colour<input type="color" id="thread" value="'+art.thread+'"></label>'+
    (id<2?field('Tap the fabric to position your artwork.'+(id===0?' Choose Plain under Motifs for a clear background.':'')):'')+'<label class="choice">Repeat pattern<input id="repeat" type="checkbox" '+(art.repeat?'checked':'')+'></label>'+
    range('size','Size',art.size,10,300)+range('x','Move across',art.x,-100,100)+range('y','Move along',art.y,-100,100)+
    '<details><summary>More options</summary>'+range('angle','Rotation',art.angle,-180,180,'°')+range('gap','Spacing',art.gap,0,200)+
    '<label class="choice">Mirror artwork<input id="mirror" type="checkbox" '+(art.mirror?'checked':'')+'></label></details>'+
    select('copyTo','Use on another part',zones,id)+'<button class="secondary" id="copyArt">Copy to selected part</button>'+
    ([8,9].includes(id)?'<button class="secondary" id="pair">Match both sleeves</button>':'')+
    field('Each area keeps its own placement. Check edges and folds in the full view before applying.')+'</div>')+
    (Object.keys(pieces).length?'<div class="used">'+Object.keys(pieces).map(k=>'<button data-piece="'+k+'">'+zones[+k]+'</button>').join('')+'</div>':''))
  $('#area').onchange=()=>choose(+input('area').value)
  panel.querySelectorAll<HTMLButtonElement>('[data-piece]').forEach(b=>b.onclick=()=>choose(+b.dataset.piece!))
  upload((c,name)=>{setArt(c,name);if(Math.max(c.width,c.height)<120)toast('This image may look soft when enlarged.')})
  $('#draw').onclick=()=>draw()
  $('#mine').onclick=()=>{
   const grid=$('#sources');grid.hidden=!grid.hidden
   grid.innerHTML=available.length?available.map((p,i)=>'<button data-source="'+i+'"><img alt="" src="'+p.src+'">'+esc(p.name)+'</button>').join(''):field('Artwork from this project and saved designs appears here.')
   grid.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{const a=available[i];pieces[id]={...placement(id),name:a.name,src:a.src,ratio:a.ratio,finish:a.finish,thread:a.thread};show();refresh()})
  }
  if(!art)return
  $('#removeArt').onclick=()=>{delete pieces[id];src=undefined;show();refresh()}
  $('#whole').onclick=()=>{const whole=$('#whole');const full=whole.textContent==='Full view';focus(full?-1:id);whole.textContent=full?'Focus area':'Full view'}
  $('#crop').onclick=()=>crop(art)
  $('#artName').oninput=()=>{art.name=input('artName').value||'Custom artwork'}
  for(const key of ['size','x','y','angle','gap'] as const)input(key).oninput=()=>{art[key]=+input(key).value;refresh()}
  for(const key of ['mirror','repeat'] as const)input(key).onchange=()=>{art[key]=input(key).checked;refresh()}
  $('#treatment').onchange=()=>{art.finish=+input('treatment').value;$('#threadRow').hidden=art.finish!==1;refresh()}
  $('#thread').oninput=()=>{art.thread=input('thread').value;refresh()}
  const copy=(to:number,pair=false)=>{
   if(to===id){toast('Choose a different part.');return}
   pieces[to]=pair?{...art}:{...art,x:0,y:0,size:100,repeat:placement(to).repeat}
   choose(to)
  }
  $('#copyArt').onclick=()=>copy(+input('copyTo').value)
  if($('#pair'))$('#pair').onclick=()=>copy(id===8?9:8,true)
 }
 function choose(index:number){id=index;src=undefined;refresh();show();focus(id)}
 async function crop(art:Placement){
  const area=$('#cropPanel');area.hidden=!area.hidden;if(area.hidden)return
  const original=src??await decode(art.src)
  const w=original.width,h=original.height
  area.innerHTML='<div id="cropSample"></div>'+range('cropLeft','Left',0,0,90)+range('cropTop','Top',0,0,90)+range('cropRight','Right',0,0,90)+range('cropBottom','Bottom',0,0,90)+
  range('threshold','Remove corner colour',0,0,150,'')+field('Samples the top-left background. Review the crop before applying.')+'<button class="secondary" id="useCrop">Use cropped image</button>'
  let c=buffer(w,h)
  function update(){
   const x=Math.floor(w*+input('cropLeft').value/100),y=Math.floor(h*+input('cropTop').value/100)
   const W=Math.max(1,w-x-Math.floor(w*+input('cropRight').value/100)),H=Math.max(1,h-y-Math.floor(h*+input('cropBottom').value/100))
   c=buffer(W,H);c.drawImage(original,x,y,W,H,0,0,W,H)
   const amt=+input('threshold').value
   if(amt){
    const img=c.getImageData(0,0,W,H),p=img.data,[r,g,b]=p
    for(let i=0;i<p.length;i+=4)p[i+3]*=Math.min(1,Math.max(0,(Math.hypot(p[i]-r,p[i+1]-g,p[i+2]-b)-amt)/16))
    c.putImageData(img,0,0)
   }
   $('#cropSample').replaceChildren(c.canvas)
  }
  area.oninput=update;update()
  $('#useCrop').onclick=()=>{
   if(Math.min(c.canvas.width,c.canvas.height)<3||Math.max(c.canvas.width/c.canvas.height,c.canvas.height/c.canvas.width)>80){toast('Leave a larger area in the crop.');return}
   if(!c.getImageData(0,0,c.canvas.width,c.canvas.height).data.some((x,i)=>i%4===3&&x)){toast('This removes the whole design. Reduce the threshold.');return}
   art.src=encode(c.canvas);art.ratio=c.canvas.width/c.canvas.height;src=c.canvas;show();refresh()
  }
 }
 function draw(){
  const host=$('#sketch');host.hidden=!host.hidden;if(host.hidden)return
  host.innerHTML='<div class="row"><input type="color" aria-label="Brush colour" id="paint" value="#b07a30"><input type="range" min="2" max="55" value="15" aria-label="Brush width" id="penSize"><button id="erase" class="link">Clear</button></div><canvas width="512" height="512" aria-label="Draw artwork"></canvas><div class="row"><button id="cancelInk" class="link">Cancel drawing</button><button id="useInk" class="link">Use drawing</button></div>'
  const c=$<HTMLCanvasElement>('#sketch canvas'),g=c.getContext('2d')!
  g.lineCap=g.lineJoin='round';let inked=false
  const point=(e:PointerEvent)=>{
   const r=c.getBoundingClientRect()
   return [(e.clientX-r.left)*512/r.width,(e.clientY-r.top)*512/r.height] as const
  }
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);g.strokeStyle=input('paint').value;g.lineWidth=+input('penSize').value;g.beginPath();g.moveTo(...point(e));g.lineTo(...point(e));g.stroke();inked=true}
  c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId)){g.lineTo(...point(e));g.stroke()}}
  $('#erase').onclick=()=>{g.clearRect(0,0,512,512);inked=false}
  $('#cancelInk').onclick=()=>host.hidden=true
  $('#useInk').onclick=()=>inked?setArt(c,'Hand drawing'):toast('Draw a line first.')
 }
 function shape(){
  const cut=d.cut={...standard,...d.cut}
  render('<h1>Blouse cut</h1><div id="outline"><svg viewBox="0 0 240 128" role="img" aria-label="Neckline guide"><path id="cutShape"/><circle id="controlPt" r="5"/></svg><span></span></div>'+
   select('front','Neckline',cuts,cut.front)+range('depth','Front shaping',cut.depth,0,100)+select('back','Back cut',backs,cut.back)+range('rise','Back shaping',cut.rise,0,100)+
   range('short','Shorten sleeves',cut.short,0,100)+range('bell','Bell flare',cut.bell,0,100)+
   '<div class="row"><button class="link" id="showBack">View back</button><button class="link" id="shapeReset">Reset cut</button></div>'+
   '<button class="secondary" id="choose">Add tailoring reference</button>'+field('Reference photos travel with your fitting notes. Use Add your own design to put artwork on the blouse.')+fileInput+
   (d.reference?'<img class="ref" alt="Tailoring reference" src="'+d.reference+'"><button class="link" id="deleteRef">Remove reference</button>':''))
  let back=false
  const handle=$('#outline')
  function guide(){
   const model=back?cut.back:cut.front
   const amt=back?cut.rise:cut.depth
   const y=back?(model===1?88-amt*.4:model===2?88+amt*.2:88):(model===1?46+amt*.45:46)
   const corner=46+amt*.20
   const neck=model===2&&!back?'L93 '+corner+' L120 46 L147 '+corner+' L158 9':
    (back?model===2:model===1)?'L120 '+y+' L158 9':'C86 '+(y*1.31)+' 154 '+(y*1.31)+' 158 9'
   $('#cutShape').setAttribute('d','M82 9 '+neck+' L204 23 222 '+(91-cut.short*.27)+' 185 '+(101-cut.short*.27)+' 177 60 177 119 63 119 63 60 55 '+(101-cut.short*.27)+' 18 '+(91-cut.short*.27)+' 36 23Z')
   $('#controlPt').setAttribute('cx',model===2&&!back?'93':'120')
   $('#controlPt').setAttribute('cy',String(model===2&&!back?corner:y))
   $('#controlPt').setAttribute('visibility',model?'visible':'hidden')
   $('#depth').parentElement!.hidden=!cut.front
   $('#rise').parentElement!.hidden=!cut.back
   $('#outline span').textContent=(back?'Back':'Front')+(model?' · Drag the dot to shape':' · Choose a cut below')
   $('#showBack').textContent=back?'View front':'View back'
  }
  guide()
  const pattern=$<SVGSVGElement & HTMLElement>('#outline svg')
  pattern.onpointerdown=e=>{pattern.setPointerCapture(e.pointerId)}
  pattern.onpointermove=e=>{
   if(!pattern.hasPointerCapture(e.pointerId)||!(back?cut.back:cut.front))return
   const y=(e.clientY-pattern.getBoundingClientRect().y)*128/pattern.getBoundingClientRect().height
   const target=input(back?'rise':'depth')
   target.value=String(Math.round(back?(y-88)/(cut.back===1?-.4:.2):(y-46)/(cut.front===1?.45:.2)))
   target.dispatchEvent(new Event('input',{bubbles:true}))
  }
  for(const key of Object.keys(cut) as (keyof Cut)[]){
   const el=input(key)
   el.oninput=()=>{cut[key]=+el.value;back=['back','rise'].includes(key);guide();refresh();focus(back?7:6)}
  }
  $('#showBack').onclick=()=>{back=!back;guide();focus(back?7:6)}
  $('#shapeReset').onclick=()=>{d.cut={...standard};shape();refresh();focus(6)}
  upload(c=>{d.reference=encode(c);shape()})
  if($('#deleteRef'))$('#deleteRef').onclick=()=>{delete d.reference;shape()}
 }
 function pick(){
  render('<h1>Pick from image</h1>'+field('Choose a photo, then tap a colour to try it on your saree. The photo is discarded after sampling.')+'<button class="secondary" id="choose">Choose photo</button>'+fileInput+'<div id="sampleCanvas"></div><label class="choice">Colour<input type="color" id="sampled" value="'+d.colour+'"></label>')
  input('sampled').oninput=()=>{d.colour=input('sampled').value;refresh()}
  upload(c=>{
   $('#sampleCanvas').replaceChildren(c)
   c.onclick=e=>{
    const r=c.getBoundingClientRect(),p=c.getContext('2d')!.getImageData((e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height,1,1).data
    d.colour=input('sampled').value='#'+Array.from(p.slice(0,3)).map(n=>n.toString(16).padStart(2,'0')).join('');refresh()
   }
  })
 }
 if(start===-2){shape();focus(6)}
 else if(start===-3){pick();focus(-1)}
 else{show();focus(id)}
}
