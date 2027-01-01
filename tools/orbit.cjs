// Regression for the *rendered* framing, not only the number on the zoom control.
const assert=require('node:assert/strict')
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),{resolve}=require('node:path')
const url=pathToFileURL(resolve(process.argv[2]||'dist/index.html')).href
const prefix=process.argv[3]||'after'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 const errors=[]
 try{
 for(const mobile of [false,true]){
  const label=mobile?'phone':'desktop',viewport=mobile?{width:390,height:844}:{width:1440,height:900}
  const p=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference',offline:true})
  p.setDefaultTimeout(6000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,230))})
  await p.goto(url)
  await p.waitForSelector('.loading',{state:'hidden',timeout:45000})
  await p.waitForTimeout(400)
  const act=a=>p.locator('[data-act='+a+']'),press=a=>mobile?act(a).tap():act(a).click()
  const shot=async s=>p.screenshot({path:'qa-output/'+prefix+'-'+label+'-'+s+'.png'})
  const settle=async()=>p.waitForTimeout(540)
  const metrics=()=>p.evaluate(()=>{
    const scene=document.querySelector('#scene'),c=document.createElement('canvas')
    c.width=300;c.height=220
    const g=c.getContext('2d');g.drawImage(scene,0,0,c.width,c.height)
    const a=g.getImageData(0,0,c.width,c.height).data
    let total=0,x=0,y=0
    for(let j=0;j<a.length;j+=4)if(a[j+3]>140){total++;x+=j/4%c.width;y+=Math.floor(j/4/c.width)}
    return {x:+(x/total).toFixed(2),y:+(y/total).toFixed(2),total,zoom:document.querySelector('#zoom').textContent}
  })
  const start=await metrics()
  const position=async()=>{const {x,y}=await act('plus').boundingBox();return {x,y}}
  assert(await act('plus').isVisible(),label+' missing zoom')
  const atFit=await position()
  await press('plus');await settle()
  const first=await metrics()
  await shot('plus')
  assert.deepEqual(await position(),atFit)
  // Repeated layout measurements must leave the world origin intact.
  await p.evaluate(async()=>{
   const v=document.querySelector('#view')
   for(let i=0;i<12;i++){
    v.style.right=i%2?'':'1px'
    await new Promise(requestAnimationFrame)
   }
  })
  await settle()
  const idle=await metrics()
  // Reproject without changing pose or scale. Directional keys in cancelling pairs
  // exercise turn/release and redraw even if the idle renderer has suspended.
  const scene=p.locator('#scene')
  await scene.focus()
  for(let i=0;i<4;i++){
   await scene.press('ArrowRight');await p.waitForTimeout(80)
   await scene.press('ArrowLeft');await p.waitForTimeout(80)
  }
  const returned=await metrics()
  await shot('returned')
  console.log(label,{start,first,idle,returned})
  assert.equal(first.zoom,'120%')
  assert(first.total>1.2*start.total&&Math.hypot(start.x-first.x,start.y-first.y)<12,label+' zoom lost the subject')
  for(const next of [idle,returned]){
   assert.equal(next.zoom,first.zoom)
   assert(Math.hypot(first.x-next.x,first.y-next.y)<3,label+' drift')
  }
  const toggle=async()=>mobile?p.tap('#tools'):p.click('#tools')
  await toggle();await settle()
  assert.deepEqual(await position(),atFit)
  const colors=await act('plus').evaluate(el=>[getComputedStyle(el).color,getComputedStyle(el.closest('.dock')).color])
  assert.equal(colors[0],colors[1],'opening View changed the contrast of the camera controls')
  await shot('tools')
  await toggle()
  await press('plus');await settle()
  const second=await metrics()
  assert.equal(second.zoom,'150%')
  assert(Math.abs(second.x-start.x)<12)
  await press('minus');await settle()
  assert(Math.abs((await metrics()).x-first.x)<3)
  await press('spin');await settle()
  assert.equal(await act('spin').textContent(),'Stop')
  await press('spin');await settle()
  assert.equal(await act('spin').getAttribute('aria-pressed'),'false')
  assert.deepEqual(await position(),atFit)
  await press('reset');await settle()
  await shot('start')
  const home=await metrics()
  assert.equal(home.zoom,'100%')
  assert(Math.hypot(home.x-start.x,home.y-start.y)<2)
  // A tap to stop an ongoing turn should never open the garment editor.
  await press('spin');await p.waitForTimeout(240)
  if(mobile)await scene.tap();else await scene.click()
  await settle()
  assert.equal(await act('spin').getAttribute('aria-pressed'),'false')
  assert.equal(await p.locator('#area').count(),0)
  await press('reset')
  if(mobile){
   for(const [width,height] of [[320,568],[365,750],[412,915],[768,1024],[667,375],[844,390],[390,844]]){
    await p.setViewportSize({width,height})
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    const blocked=await p.evaluate(()=>{
     const elements=[...document.querySelectorAll('#tools,.dock button,[data-act=full]')]
     return elements.filter(el=>{
      const b=el.getBoundingClientRect()
      return b.width<32||b.left<0||b.right>innerWidth||!el.contains(document.elementFromPoint(b.left+b.width*.5,b.top+b.height*.5))
     }).map(el=>el.dataset.act||el.id)
    })
    assert.deepEqual(blocked,[],width+' covered controls '+blocked)
   }
   // In the shorter viewer above the open panel, detail thumbnails
   // must not sit under Rotate or the zoom controls.
   await press('customise');await toggle();await press('plus')
   for(const [width,height] of [[320,568],[390,844],[667,375],[412,915]]){
    await p.setViewportSize({width,height});await settle()
    const collisions=await p.evaluate(()=>{
     const buttons=[...document.querySelectorAll('#studio button')].filter(el=>el.offsetWidth)
     const boxes=buttons.map(el=>[el.dataset.act||el.id||el.dataset.closeup,el.getBoundingClientRect()])
     return boxes.flatMap(([name,r],i)=>boxes.slice(i+1).filter(([n,b])=>
      Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>1&&Math.min(b.right,r.right)-Math.max(b.left,r.left)>1
     ).map(([n])=>name+'/'+n))
    })
    assert.deepEqual(collisions,[],width+' camera controls overlapping '+collisions)
   }
  }
  console.log(label,'zoom framing, turning, stop, reset and control hit tests OK')
  await p.close()
 }
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
