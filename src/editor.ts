import {fresh,motifs,motifName,validArt,type Stroke,type Design,type Art} from './domain'
import {tile,printTile,ornament} from './weave'

type Mode='browse'|'edit'|'blank'
type Motif=Pick<Design,'motif'|'art'>
const key='hb.motifs.v1'
function savedMotifs():Motif[]{
 try{
  const entries=JSON.parse(localStorage.getItem(key)??'[]')
  if(!Array.isArray(entries))return []
  return entries.filter(item=>Number.isInteger(item?.motif)&&motifs[item.motif]&&validArt(item.art))
 }catch{return []}
}
export function thumbnail(canvas:HTMLCanvasElement,d:Design,ink='#896532'){
 const c=canvas.getContext('2d')!,s=canvas.width
 c.clearRect(0,0,s,s)
 if(d.motif===3&&!d.art?.strokes.length)ornament(c,3,s/2,s/2,s*.45,'#938e83')
 else printTile(c,tile(d,ink),d,s/2,s/2,s*.43/Math.max(1,(d.art?.size??100)/100))
}
const categories=['All','Floral','Birds & animals','Geometric','Saved'] as const
const floral=[0,1,2,4,5,12,16,17,19],animals=[6,10,11,15]
const money= ['#f7d38b','#ededeb','#f3af89','#f4e6cc','#d1a25c']
function colour(d:Design){
 const hex=d.colour
 const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
 return r*.25+g*.65+b*.10>160?['#86541a','#4f5359','#833e21','#6a5242','#734813'][d.zari]:money[d.zari]
}
export function editMotif(panel:HTMLElement,foot:HTMLElement,original:Design,mode:Mode,
 update:(d:Design)=>void,close:(save:boolean)=>void,toast:(msg:string)=>void){
 const d=structuredClone(original)
 let tool:Stroke['tool']='ink',stamp=0,mirror=false,thick=12,stampSize=82
 let redo:Stroke[]=[],category=0
 let frame=0
 const q=<E extends HTMLElement=HTMLElement>(s:string)=>panel.querySelector<E>(s)!
 const listen=(s:string,fn:()=>void)=>{q(s).onclick=fn}
 const jump=()=>{panel.parentElement!.scrollTop=0;document.getElementById('configurator')!.scrollIntoView();q('h1').tabIndex=-1;q('h1').focus({preventScroll:true})}
 function footer(label:string,done:()=>void){
   foot.innerHTML='<button class="ghost" id="cancelArt">Cancel</button><button class="primary" id="acceptArt">'+label+'</button>'
   foot.querySelector<HTMLButtonElement>('#cancelArt')!.onclick=()=>{cancelAnimationFrame(frame);close(false)}
   foot.querySelector<HTMLButtonElement>('#acceptArt')!.onclick=()=>{cancelAnimationFrame(frame);done()}
 }
 function select(m:Motif){
  d.motif=m.motif;d.art=structuredClone(m.art)
  update(d);library(false)
 }
 function library(reset=true){
   const list=savedMotifs()
   panel.innerHTML='<div class="row"><h1>Motif library</h1><button id="newArt" class="link">+ New motif</button></div>'+
    '<p class="sub">Choose a motif to see it on the saree.</p><div class="filters">'+categories.map((c,i)=>'<button aria-pressed="'+(category===i)+'">'+c+'</button>').join('')+'</div>'+
    '<div class="gallery"></div><div class="row field"><button id="editArt" class="link">Edit selected motif</button><span class="hair current"></span></div>'
   panel.querySelectorAll<HTMLButtonElement>('.filters button').forEach((b,i)=>b.onclick=()=>{category=i;library(false)})
   const grid=q('.gallery')
   const opts:Motif[]=category===4?list:motifs.map((_,motif)=>({motif})).filter(({motif:i})=>
     category===0||category===1&&floral.includes(i)||category===2&&animals.includes(i)||category===3&&i!==3&&!floral.includes(i)&&!animals.includes(i))
   if(!opts.length)grid.innerHTML='<p class="sub">Use “Save to library” in the editor to keep a motif here.</p>'
   for(const opt of opts){
    const item={...d,art:undefined,...opt}
    const box=document.createElement('div'),button=document.createElement('button')
    button.innerHTML='<canvas width="200" height="200"></canvas><span></span>'
    button.querySelector('span')!.textContent=motifName(item)
    button.setAttribute('aria-pressed',String(d.motif===item.motif&&JSON.stringify(d.art)===JSON.stringify(item.art)))
    button.dataset.preset=String(item.motif)
    thumbnail(button.querySelector('canvas')!,item)
    button.onclick=()=>{const top=panel.parentElement!.scrollTop,y=scrollY;select(item);panel.parentElement!.scrollTop=top;window.scrollTo(0,y);q('.gallery [aria-pressed=true]')?.focus({preventScroll:true})}
    box.append(button);grid.append(box)
    if(category===4){
     const remove=document.createElement('button')
     remove.textContent='Remove';remove.className='link'
     remove.onclick=()=>{
      if(remove.textContent==='Remove'){remove.textContent='Confirm removal';return}
      try{localStorage.setItem(key,JSON.stringify(list.filter(m=>m!==opt)));library(false)}catch{toast('Browser storage unavailable.')}
     }
     box.append(remove)
    }
   }
   q('.current').textContent=motifName(d)
   listen('#editArt',()=>editor(false));listen('#newArt',()=>editor(true))
   footer('Use motif',()=>{update(d);close(true)})
   if(reset)jump()
 }
 function editor(blank:boolean){
   if(blank){d.motif=3;d.art=fresh()}
   if(!d.art){d.art=fresh();if(d.fabric===1)d.art.repeat='Trellis'}
   const art=d.art
   redo=[]
   panel.innerHTML='<div class="row"><h1>Motif studio</h1><button class="link" id="browse">Library</button></div>'+
    '<p class="sub">Draw on the tile. The repeat updates on the saree.</p>'+
    '<div class="drawing"><canvas id="art" width="512" height="512" aria-label="Draw motif or place stamp. Use arrow keys and Space to mark." tabindex="0"></canvas>'+
    '<div class="tools"><button data-tool="ink">Pen</button><button data-tool="erase">Eraser</button><button data-tool="stamp">Stamp</button><button aria-pressed="false" id="mirror">Mirror</button><button id="undo">Undo</button><button id="redo">Redo</button><button id="clearArt">Clear</button></div></div>'+
    '<div class="row" id="pickStamp" hidden><label for="stamp">Stamp</label><select id="stamp">'+motifs.map((n,i)=>i===3?'':'<option value="'+i+'">'+n+'</option>').join('')+'</select></div>'+
    '<label class="slider"><span id="weightLabel">Pen width</span><input type="range" min="3" max="50" id="weight"><output></output></label>'+
    '<div class="label">Repeat</div><div class="segment repeats">'+['Offset','Grid','Trellis'].map(n=>'<button aria-pressed="'+(art.repeat===n)+'">'+n+'</button>').join('')+'</div>'+
    ([['size','Motif size',40,155],['spacing','Spacing',60,180],['turn','Rotation',-180,180]] as const).map(([k,name,min,max])=>'<label class="slider"><span>'+name+'</span><input type="range" data-property="'+k+'" value="'+art[k]+'" min="'+min+'" max="'+max+'"><output>'+art[k]+(k==='turn'?'°':'%')+'</output></label>').join('')+
    '<div class="librarySave"><input id="artName" aria-label="Motif name" placeholder="Motif name" maxlength="40"><button id="saveArt" class="link">Save to library</button></div><p class="sub">Saved motifs stay in this browser.</p>'
   const surface=q<HTMLCanvasElement>('#art'),ctx=surface.getContext('2d')!,name=q<HTMLInputElement>('#artName')
   name.value=art.name;name.oninput=()=>{art.name=name.value.trim()}
   let cursor:number[]=[]
   function redraw(){
    ctx.fillStyle=d.colour;ctx.fillRect(0,0,512,512)
    ctx.drawImage(tile(d,colour(d)),0,0)
    if(mirror){ctx.save();ctx.strokeStyle='#ffffffaa';ctx.lineWidth=2;ctx.setLineDash([8,8]);ctx.beginPath();ctx.moveTo(256,0);ctx.lineTo(256,512);ctx.stroke();ctx.restore()}
    if(cursor.length){ctx.strokeStyle='white';ctx.lineWidth=3;ctx.strokeRect(cursor[0]-9,cursor[1]-9,18,18)}
    q<HTMLButtonElement>('#undo').disabled=!art.strokes.length
    q<HTMLButtonElement>('#redo').disabled=!redo.length
   }
   function push(){
    redraw()
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(surface.isConnected)update(d)})
   }
   function setTool(t:Stroke['tool']){
    tool=t;const stamping=t==='stamp'
    panel.querySelectorAll<HTMLElement>('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===t)))
    const range=q<HTMLInputElement>('#weight')
    range.max=stamping?'185':'50';range.min=stamping?'18':'3';range.value=String(stamping?stampSize:thick)
    q('#pickStamp').hidden=!stamping;q('#weightLabel').textContent=stamping?'Stamp size':t==='erase'?'Eraser width':'Pen width'
    q('output').textContent=range.value
    range.oninput=()=>{if(stamping)stampSize=+range.value;else thick=+range.value;q('output').textContent=range.value}
   }
   panel.querySelectorAll<HTMLElement>('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool as Stroke['tool']))
   q<HTMLSelectElement>('#stamp').value=String(stamp);q('#stamp').onchange=()=>{stamp=+q<HTMLSelectElement>('#stamp').value}
   setTool(tool);q('#mirror').setAttribute('aria-pressed',String(mirror))
   listen('#mirror',()=>{mirror=!mirror;q('#mirror').setAttribute('aria-pressed',String(mirror));redraw()})
   listen('#undo',()=>{const a=art.strokes.pop();if(a)redo.push(a);push()})
   listen('#redo',()=>{const a=redo.pop();if(a)art.strokes.push(a);push()})
   listen('#clearArt',()=>{d.motif=3;art.strokes=[];redo=[];push()})
   listen('#browse',()=>{cancelAnimationFrame(frame);frame=0;category=0;library()})
   listen('#saveArt',()=>{
    if(!art.name){name.focus();toast('Give this motif a name first.');return}
    if(!hasMark())return
    try{
     const list=savedMotifs()
     localStorage.setItem(key,JSON.stringify([{motif:d.motif,art},...list]))
     toast('Saved to your motif library.')
    }catch{toast('Could not save in this browser. Download the consultation instead.')}
   })
   panel.querySelectorAll<HTMLInputElement>('[data-property]').forEach(r=>r.oninput=()=>{
    const k=r.dataset.property as 'turn'|'size'|'spacing'
    art[k]=+r.value;r.nextElementSibling!.textContent=r.value+(k==='turn'?'°':'%');push()
   })
   panel.querySelectorAll<HTMLElement>('.repeats button').forEach(b=>b.onclick=()=>{
    art.repeat=b.textContent as Art['repeat']
    panel.querySelectorAll<HTMLElement>('.repeats button').forEach(el=>el.setAttribute('aria-pressed',String(el===b)))
    push()
   })
   const clamp=(n:number)=>Math.round(Math.min(512,Math.max(0,n)))
   const point=(e:PointerEvent)=>{const b=surface.getBoundingClientRect();return [clamp((e.clientX-b.left)*512/b.width),clamp((e.clientY-b.top)*512/b.height)]}
   function begin(p:number[]){
    if(art.strokes.length>=240){toast('This tile has reached 240 marks. Undo a stroke to continue.');return false}
    art.strokes.push({tool,stamp,mirror,weight:tool==='stamp'?stampSize:thick,points:[...p]});redo=[];push();return true
   }
   let pointer=-1
   surface.onpointerdown=e=>{
     if(pointer!==-1)return
     cursor=[]
     if(begin(point(e))){pointer=e.pointerId;surface.setPointerCapture(pointer)}
   }
   surface.onpointermove=e=>{
    if(pointer!==e.pointerId||tool==='stamp')return
    const a=art.strokes.at(-1)?.points
    if(!a||a.length>=4096)return
    const [x,y]=point(e)
    if(Math.hypot(a.at(-2)!-x,a.at(-1)!-y)>2){a.push(x,y);push()}
   }
   surface.onlostpointercapture=()=>pointer=-1
   surface.onkeydown=e=>{
    if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Enter'].includes(e.key))return
    e.preventDefault();if(!cursor.length)cursor=[256,256]
    if(e.key===' '||e.key==='Enter')begin(cursor)
    else{const k=['ArrowLeft','ArrowRight'].includes(e.key)?0:1;cursor[k]=clamp(cursor[k]+(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1)*(e.shiftKey?30:6));redraw()}
   }
   surface.onblur=()=>{cursor=[];redraw()}
   function hasMark(){
    if(d.motif!==3||art.strokes.some(s=>s.tool!=='erase'))return true
    toast('Add a mark or choose Plain in the library.');return false
   }
   footer('Apply motif',()=>{if(hasMark()){update(d);close(true)}else frame=0})
   jump();push()
 }
 if(mode==='browse')library()
 else editor(mode==='blank')
}
