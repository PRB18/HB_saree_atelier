// Exercise real multi-touch transitions on a phone viewport in Chrome.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const live=process.argv[2]
const prefix='qa-output/'+(live?'published-':'')+'mobile-'
;(async()=>{
 fs.mkdirSync('qa-output',{recursive:true})
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,offline:!live})
  page.setDefaultTimeout(8000)
  page.on('pageerror',e=>errors.push(e.message.slice(0,180)))
  const response=await page.goto(live||pathToFileURL(resolve('dist/index.html')).href,{timeout:60000})
  if(live)assert.equal(response.status(),200)
  await page.waitForSelector('.loading',{state:'hidden',timeout:40000})
  const cdp=await page.context().newCDPSession(page)
  const send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
  const tap=name=>page.tap('[data-act='+name+']')
  const zoom=()=>page.textContent('#zoom')
  const settle=()=>page.waitForTimeout(350)
  const snap=async name=>{await settle();await page.screenshot({path:prefix+name+'.png'})}
  const frame=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
  const hash=()=>page.evaluate(()=>{
   const c=document.createElement('canvas');c.width=100;c.height=160
   c.getContext('2d').drawImage(document.querySelector('#scene'),0,0,c.width,c.height)
   return c.toDataURL()
  })
  const swipe=async(selector,dy)=>{
   const b=await page.locator(selector).boundingBox()
   const x=b.x+b.width*.5,y=b.y+b.height*.5
   await send('touchStart',[[x,y]])
   for(let i=1;i<=5;i++)await send('touchMove',[[x,y+dy*i/5]])
   await send('touchEnd',[]);await settle()
  }
  const clear=async()=>{
   await frame()
   const state=await page.evaluate(()=>{
    const scene=document.querySelector('#scene'),r=scene.getBoundingClientRect()
    const overlap=[...document.querySelectorAll('#studio button,#studio input,#studio select')].filter(el=>{
     const a=el.getBoundingClientRect()
     return a.width>0&&a.height>0&&(a.top<r.bottom-.1||a.right>innerWidth+.1||a.bottom>innerHeight+.1||a.left<-.1)
    }).map(b=>b.dataset.act||b.id)
    const touches=[]
    for(const x of [.02,.25,.5,.77,.98])for(const y of [.02,.3,.6,.98]){
     const node=document.elementFromPoint(r.x+r.width*x,r.y+r.height*y)
     if(node!==scene)touches.push(node?.id)
    }
    return {overlap,touches,quiet:document.querySelector('#studio').classList.contains('quiet'),
      inert:document.querySelector('aside').inert,overflow:document.documentElement.scrollWidth>innerWidth}
   })
   assert.deepEqual(state,{overlap:[],touches:[],quiet:true,inert:true,overflow:false})
  }
  await page.tap('#tools');await tap('pause');await page.tap('#tools')
  await snap('start')
  await tap('full')
  await snap('clear')
  await clear()
  await tap('plus');await tap('plus');await snap('detail')
  assert.equal(await zoom(),'150%')
  await tap('full');await settle()
  assert.equal(await zoom(),'150%')
  await tap('reset')
  await tap('customise')
  await page.tap('[data-tab=motif]')
  await page.tap('[data-key=motif][data-val="11"]')
  const top=await page.locator('#scroll').evaluate(s=>s.scrollTop)
  await tap('full');await settle()
  await clear()
  for(const mode of ['form','cloth']){
   if(mode==='cloth'){
    await swipe('.quiet .dock',-74)
    assert.equal(await page.getAttribute('[data-tab=motif]','aria-selected'),'true')
    assert.equal(await page.getAttribute('[data-key=motif][data-val="11"]','aria-pressed'),'true')
    assert.equal(await page.locator('#scroll').evaluate(s=>s.scrollTop),top)
    await page.tap('#tools');await tap('cloth');await tap('full');await settle()
   }
   await tap('reset');await frame()
   await send('touchStart',[[165,386],[225,386]])
   for(let d=36;d<=90;d+=6)await send('touchMove',[[195-d,386],[195+d,386]])
   await frame()
   assert.equal(await zoom(),'300%')
   await clear()
   const prior=await hash()
   // End just the right-hand contact. Keep contact 0 on the surface.
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[{x:285,y:386,id:1}]})
   for(let i=1;i<=8;i++)await send('touchMove',[[105+i*17,386]])
   await send('touchEnd',[]);await settle()
   assert.equal(await zoom(),'300%')
   assert(prior!==await hash(),'pinch to one-finger turn in '+mode)
   assert.equal(await page.locator('.handling').count(),0)
   await snap(mode+'-rotated')
   await tap('spin');await page.waitForTimeout(250)
   assert.equal(await page.getAttribute('[data-act=spin]','aria-pressed'),'true')
   await page.touchscreen.tap(165,330)
   assert.equal(await page.getAttribute('[data-act=spin]','aria-pressed'),'false')
   await tap('reset')
   console.log(mode,'pinch, one-finger handoff and auto turn passed')
  }
  await page.emulateMedia({reducedMotion:'reduce'})
  for(const [width,height] of [[320,568],[360,800],[412,915],[430,932],[768,1024],[667,375],[844,390],[932,430],[390,844]]){
   await page.setViewportSize({width,height});await clear()
   if(width===844||width===320)await snap('clear-'+width)
  }
  await page.keyboard.press('Escape');await frame()
  assert.equal(await page.locator('aside').evaluate(a=>a.inert),false)
  await tap('sheet');await frame();await tap('full');await frame();await clear()
  await tap('full');await frame()
  assert.equal(await page.getAttribute('[data-act=sheet]','aria-expanded'),'true')
  await tap('sheet')
  await page.tap('[data-step="1"]:visible',{timeout:1000}).catch(()=>page.tap('footer .primary'))
  await tap('collapse');await frame();await clear()
  await tap('full')
  assert(await page.isVisible('[data-dim=sleeve]'))
  assert.deepEqual(errors,[])
  console.log('Panel restore, rotation, safe controls, 9 viewports and reduced motion OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,680),e.stack?.split('\n').slice(-3).join('\n'));process.exitCode=1})
