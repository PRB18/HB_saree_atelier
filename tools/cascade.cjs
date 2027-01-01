// Exercise real pointer capture, the animated opening and a complete macro orbit.
const {chromium}=require('playwright'), assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url'), {resolve}=require('node:path')
const url=pathToFileURL(resolve(process.argv[2]||'dist/index.html')).href
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 const errors=[]
 try{
 for(const mobile of [false,true]){
  const id=mobile?'mobile':'desktop'
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,offline:true,reducedMotion:'no-preference'})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'&&errors.length<5)errors.push(m.text().slice(0,155))})
  p.setDefaultTimeout(10000)
  await p.goto(url);await p.waitForSelector('.loading',{state:'hidden',timeout:45000})
  const click=s=>mobile?p.tap(s):p.click(s)
  const act=a=>click('[data-act="'+a+'"]')
  const frame=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
  const shot=name=>p.screenshot({path:'qa-output/cascade-'+id+'-'+name+'.png'})
  const sample=()=>p.evaluate(()=>{
   const scene=document.querySelector('#scene'),box=scene.getBoundingClientRect()
   const c=document.createElement('canvas'),w=c.width=144,h=c.height=144
   const g=c.getContext('2d');g.drawImage(scene,0,0,w,h)
   const a=g.getImageData(0,0,w,h).data
   let n=0,x=0,y=0,dist=1e5,px=0,py=0,hash=0
   for(let i=0;i<a.length;i+=4){
    hash=(Math.imul(hash,31)+a[i+1])|0
    if(a[i+3]<200)continue
    const u=(i>>2)%w,v=Math.floor((i>>2)/w)
    n++;x+=u;y+=v
    const d=(u-w*.49)**2+(v-h*.47)**2
    if(d<dist){dist=d;px=box.x+(u+.5)*box.width/w;py=box.y+(v+.5)*box.height/h}
   }
   return {n,hash,cx:x/n,cy:y/n,px,py,z:parseInt(document.querySelector('#zoom').textContent)}
  })
  await frame()
  await act('cloth')
  await p.waitForFunction(()=>!document.querySelector('#departing').hidden&&+document.querySelector('#scene').style.opacity>.12)
  await shot('opening')
  await p.waitForSelector('#departing',{state:'hidden'})
  const initial=await sample()
  await p.waitForTimeout(520)
  assert.notEqual(initial.hash,(await sample()).hash,'fabric breathes after opening')
  await click('#tools');await act('pause')
  if(await p.getAttribute('#tools','aria-expanded')==='true')await click('#tools')
  await act('reset');await act('lift');await frame()
  const before=await sample()
  assert.equal(before.hash,(await sample()).hash,'paused surface')
  assert.equal(before.z,100)
  assert.equal(await p.getAttribute('[data-act=lift]','aria-pressed'),'true')
  const {px,py}=before
  const cdp=await p.context().newCDPSession(p)
  const touch=(type,t=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:px+42*t,y:py-62*t,id:1}]})
  if(mobile){
   await touch('touchStart')
   for(let i=1;i<=5;i++)await touch('touchMove',i/5)
  }else{
   await p.mouse.move(px,py);await p.mouse.down();await p.mouse.move(px+42,py-62,{steps:5})
  }
  await p.waitForTimeout(450);await frame()
  const held=await sample()
  await shot('held')
  if(mobile)await touch('touchEnd');else await p.mouse.up()
  console.log(id,'lift',before.n,held.n,before.cy,held.cy)
  assert.notEqual(before.hash,held.hash)
  assert(held.n>before.n*.80&&held.z===100&&Math.abs(held.cy-before.cy)>.04)
  assert.equal(await p.isVisible('#area'),false)
  await p.waitForFunction(async expected=>{
   const c=document.createElement('canvas'),w=c.width=c.height=144
   const g=c.getContext('2d');g.drawImage(document.querySelector('#scene'),0,0,w,w)
   const a=g.getImageData(0,0,w,w).data
   let hash=0
   for(let i=1;i<a.length;i+=4)hash=(Math.imul(hash,31)+a[i])|0
   return hash===expected
  },before.hash,{timeout:22000})
  await act('rotate');await click('[data-view=thread]');await p.waitForTimeout(730);await frame()
  const macro=await sample()
  assert(macro.z>1200)
  const counts=[]
  for(let i=0;i<16;i++){
   await p.locator('#scene').press('ArrowRight');await frame()
   const view=await sample()
   assert.equal(view.z,macro.z)
   if(view.n<550)await shot("blank-"+i)
   counts.push(view.n)
  }
  console.log(id,'full orbit at',macro.z+'%',counts)
  assert(Math.min(...counts)>550)
  assert(Math.abs(counts[15]-macro.n)<macro.n*.015)
  for(let i=0;i<4;i++)await p.locator('#scene').press('=')
  await p.waitForTimeout(740);await frame()
  const maximum=await sample()
  assert(maximum.z===4800&&maximum.n>1000)
  await p.locator('#scene').press('ArrowLeft');await frame()
  const turned=await sample()
  assert(turned.n>1000&&turned.z===4800&&turned.hash!==maximum.hash)
  await p.locator('#scene').press('-');await p.waitForTimeout(600);await frame()
  assert.equal((await sample()).z,4000)
  console.log(id,'48x maximum, turn and zoom out OK')
  await p.locator('#scene').press('Home');await frame()
  assert.equal((await sample()).z,100)
  await p.close()
 }
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
