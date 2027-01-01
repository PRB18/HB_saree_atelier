// Test the quick switch without first opening the View menu.
const assert=require('node:assert/strict'),{chromium}=require('playwright')
const {pathToFileURL}=require('node:url'), {resolve}=require('node:path')
const url=pathToFileURL(resolve(process.argv[2]||'dist/index.html')).href
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 const errors=[]
 try{
 for(const mobile of [false,true]){
  const prefix=mobile?'phone':'desktop'
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,isMobile:mobile,offline:true,reducedMotion:'reduce'})
  page.setDefaultTimeout(6000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url)
  await page.waitForSelector('.loading',{state:'hidden',timeout:45000})
  const choose=async act=>{const el=page.locator('[data-act="'+act+'"]');if(mobile)await el.tap();else await el.click();await frame()}
  const frame=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
  const shot=async name=>{await frame();await page.screenshot({path:'qa-output/switch-'+prefix+'-'+name+'.png'})}
  const coverage=()=>page.evaluate(()=>{
   const c=document.createElement('canvas');c.width=200;c.height=220
   const g=c.getContext('2d');g.drawImage(document.querySelector('#scene'),0,0,c.width,c.height)
   const pixels=g.getImageData(0,0,c.width,c.height).data
   let count=0,x0=200,x1=0,y0=220,y1=0
   for(let i=3;i<pixels.length;i+=4)if(pixels[i]>140){
    count++;const x=(i>>2)%200,y=Math.floor((i>>2)/200)
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
   }
   return {count,width:x1-x0,height:y1-y0}
  })
  async function checkControls(tag){
   const issues=await page.evaluate(()=>{
    const elems=[...document.querySelectorAll('#studio button,#studio select,#studio input')].filter(e=>e.offsetWidth)
    return elems.filter(el=>{
     const b=el.getBoundingClientRect(),r=document.querySelector('#studio').getBoundingClientRect()
     return b.left<r.left-.5||b.right>r.right+.5||b.bottom>r.bottom+.5||b.top<r.top-.5||!el.contains(document.elementFromPoint(b.left+b.width*.5,b.top+b.height*.5))
    }).map(e=>e.dataset.act||e.dataset.view||e.id||e.dataset.closeup)
   })
   if(issues.length)errors.push(tag+' '+issues)
  }
  await frame()
  await shot('home')
  assert.equal(await page.getAttribute('#tools','aria-expanded'),'false')
  assert(await page.isVisible('[data-act=cloth]'))
  const original=await coverage()
  await choose('cloth');await shot('full')
  const flat=await coverage()
  // The standard view keeps the original long, gently undulating profile.
  // Only the expanded portrait view turns it lengthwise.
  console.log(prefix,'silhouette',flat)
  assert(flat.width>170&&flat.width<198&&flat.width>original.width)
  assert(mobile?flat.height>32&&flat.height<55:flat.height>50&&flat.height<75)
  assert(flat.count>flat.width*flat.height*.58)
  assert.equal(await page.getAttribute('[data-act=cloth]','aria-pressed'),'true')
  for(const name of ['pallu','corner','border','detail','thread','full']){
   const s='[data-view='+name+']'
   if(mobile)await page.tap(s);else await page.click(s)
   await shot(name)
   assert.equal(await page.inputValue('#preset'),name)
   const visible=await coverage()
   console.log(prefix,name,visible)
   assert(visible.count>1000)
   if(name==='thread')assert(parseInt(await page.textContent('#zoom'))>1200&&visible.count>24000)
   await checkControls(prefix+name)
  }
  await choose('plus');await choose('cloth')
  assert.equal(await page.textContent('#zoom'),'120%')
  await choose('form')
  assert.equal(await page.textContent('#zoom'),'100%')
  const restored=await coverage()
  assert(Math.abs(restored.count-original.count)<original.count*.02&&Math.abs(restored.width-original.width)<=2&&Math.abs(restored.height-original.height)<=2)
  await choose('full');await choose('cloth');await shot('expanded')
  await checkControls(prefix+' expanded')
  if(mobile){
   const vertical=await coverage()
   assert(vertical.height>175&&vertical.width>94)
   for(const [width,height] of [[320,568],[360,800],[768,1024],[667,375],[844,390],[390,844]]){
    await page.setViewportSize({width,height});await frame()
    await checkControls('expanded '+width)
    if(width===320||width===667)await shot('expanded'+width)
   }
  }
  await choose('form');await choose('full')
  if(mobile)await choose('customise')
  await choose('cloth')
  if(mobile){
   for(const [width,height] of [[320,568],[360,800],[390,844],[412,915],[667,375],[768,1024],[390,844]]){
    await page.setViewportSize({width,height});await frame()
    await checkControls('editor '+width)
    await shot('editor'+width)
   }
  }
  if(await page.isVisible('[data-act=customise]'))await choose('customise')
  await choose('personal');await page.waitForSelector('#area')
  await page.selectOption('#area','3');await frame()
  const art=await page.evaluate(()=>{
   const c=document.createElement('canvas');c.width=c.height=224
   const g=c.getContext('2d');g.fillStyle='#10ff18'
   g.beginPath();g.arc(112,112,90,0,2*Math.PI);g.fill()
   return c.toDataURL().split(',')[1]
  })
  await page.setInputFiles('#upload',{name:'Dot.png',mimeType:'image/png',buffer:Buffer.from(art,'base64')})
  await page.waitForSelector('#artName')
  const checkArt=async()=>{
   await page.waitForFunction(()=>{
    const c=document.createElement('canvas');c.width=220;c.height=240
    const g=c.getContext('2d');g.drawImage(document.querySelector('#scene'),0,0,c.width,c.height)
    const pixels=g.getImageData(0,0,c.width,c.height).data
    let hits=0
    for(let i=0;i<pixels.length;i+=4)
     if(pixels[i+1]>100&&pixels[i+1]>pixels[i]*1.8&&pixels[i+1]>pixels[i+2]*1.7)hits++
    return hits>12
   },null,{timeout:6000})
  }
  await checkArt()
  await choose('form');await checkArt()
  await choose('cloth');await checkArt()
  console.log(prefix,'uploaded pallu rendered through both switches')
  assert.equal(await page.inputValue('#area'),'3')
  assert.equal(await page.inputValue('#preset'),'pallu')
  // Track the centre of the uploaded mark through an actual pull.
  const centre=()=>page.evaluate(()=>{
   const canvas=document.querySelector('#scene'),box=canvas.getBoundingClientRect()
   const c=document.createElement('canvas'),w=c.width=300,h=c.height=240
   const g=c.getContext('2d');g.drawImage(canvas,0,0,w,h)
   const pixels=g.getImageData(0,0,w,h).data
   let n=0,x=0,y=0
   for(let i=0;i<pixels.length;i+=4)if(pixels[i+1]>100&&pixels[i+1]>pixels[i]*1.8&&pixels[i+1]>pixels[i+2]*1.7){
    x+=(i>>2)%w;y+=Math.floor((i>>2)/w);n++
   }
   return {n,x:box.x+box.width*(x/n+.5)/w,y:box.y+box.height*(y/n+.5)/h}
  })
  await choose('lift')
  const spot=await centre()
  const cdp=await page.context().newCDPSession(page)
  const touch=(type,x=spot.x,y=spot.y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:2}]})
  if(mobile){
   await touch('touchStart');await touch('touchMove',spot.x+32,spot.y-12)
  }else{
   await page.mouse.move(spot.x,spot.y);await page.mouse.down()
   await page.mouse.move(spot.x+32,spot.y-12,{steps:4})
  }
  await page.waitForTimeout(300);await frame()
  const moved=await centre()
  if(mobile)await touch('touchEnd');else await page.mouse.up()
  await frame()
  const back=await centre()
  console.log(prefix,'custom pallu anchor in CSS pixels',spot.x,moved.x,back.x)
  assert(moved.n>spot.n*.5&&moved.x>spot.x+5&&Math.abs(back.x-spot.x)<1.5)
  await choose('rotate')
  if(await page.isVisible('#preset'))await page.selectOption('#preset','thread')
  else await page.click('[data-view=thread]')
  await frame();await checkArt()
  const macro=parseInt(await page.textContent('#zoom'))
  assert(macro>1000)
  for(let i=0;i<16;i++){
   await page.locator('#scene').press('ArrowRight');await frame()
   const vis=await coverage()
   if(vis.count<500)await shot('low-'+i)
   assert(vis.count>500,prefix+' macro coverage at turn '+i+' was '+vis.count)
   assert.equal(parseInt(await page.textContent('#zoom')),macro)
  }
  await checkArt()
  console.log(prefix,'uploaded pallu visible at',macro+'% after full orbit')
  await page.click('#discard')
  await page.click('#tab-blouse')
  assert.equal(await page.getAttribute('[data-act=form]','aria-pressed'),'true')
  await page.close()
 }
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
