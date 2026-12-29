// Integration checks for the studio panel and zoom/turn interaction.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')

;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader']})
 fs.mkdirSync('qa-output',{recursive:true})
 const errors=[]
 try{
  for(const phone of [false,true]){
   const page=await browser.newPage({isMobile:phone,hasTouch:phone,offline:true,reducedMotion:'reduce',
    viewport:phone?{width:390,height:844}:{width:1440,height:900}})
   const id=phone?'phone':'desktop'
   page.on('pageerror',e=>errors.push(e.message))
   page.setDefaultTimeout(8000)
   const click=selector=>phone?page.tap(selector):page.click(selector)
   const act=name=>click('[data-act='+name+']:visible')
   const tab=name=>click('[data-tab='+name+']')
   const scene=page.locator('#scene')
   const wait=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
   const snap=async name=>{await wait();await page.screenshot({path:'qa-output/studio-'+id+'-'+name+'.png'})}
   const zoom=()=>page.textContent('#zoom')
   const thumb=()=>page.evaluate(()=>{
    const a=document.createElement('canvas');a.width=116;a.height=117
    const context=a.getContext('2d');context.drawImage(document.getElementById('scene'),0,0,a.width,a.height)
    return a.toDataURL()
   })
   await page.goto(pathToFileURL(resolve('dist/index.html')).href)
   await page.waitForSelector('.loading',{state:'hidden',timeout:45000})
   await page.waitForFunction(()=>document.querySelector('#closeups canvas').getContext('2d').getImageData(80,68,1,1).data[3]>0)
   await snap('start')
   const original=await thumb()
   for(const backdrop of ['velvet','ivory','room']){
    await click('#setting');await act(backdrop);await click('#setting');await wait()
    assert(original===await thumb(),'backdrop changed the canvas')
   }
   const colour=await page.textContent('#selected')
   await click('[aria-label="Rosewater"]')
   if(phone)await act('menu')
   await act('undoDesign');assert.equal(await page.textContent('#selected'),colour)
   if(phone)await act('menu')
   await act('redoDesign');assert.equal(await page.textContent('#selected'),'Rosewater')
   if(phone){
    const h=await page.locator('aside').boundingBox()
    await act('sheet');await wait()
    assert((await page.locator('aside').boundingBox()).height>h.height)
   }else{
    await page.keyboard.press('Control+z')
    assert.equal(await page.textContent('#selected'),colour)
    await page.locator('[data-tab=fabric]').press('ArrowRight')
    assert.equal(await page.getAttribute('[data-tab=motif]','aria-selected'),'true')
   }
   await tab('motif')
   const fixed=await scene.boundingBox()
   await click('[data-key=motif][data-val="19"]')
   assert.equal(await page.textContent('#motif-title'),'Kalka bel')
   assert.deepEqual(await scene.boundingBox(),fixed)
   await tab('border')
   assert.equal(await page.locator('#scroll').evaluate(e=>e.scrollTop),0)
   await snap('border')
   await tab('blouse');await click('[data-key=blouse][data-val="2"]')
   await tab('fabric')
   if(phone)await act('sheet')
   await wait()
   for(const view of ['form','cloth']){
    await act(view);await act('reset');await wait()
    const plus=page.locator('[data-act=plus]'),before=await plus.boundingBox()
    await act('plus');await act('plus');await act('plus');await wait()
    assert.deepEqual(await plus.boundingBox(),before,'zoom moved its own button')
    assert.equal(await zoom(),'200%')
    assert.equal(await page.getAttribute('[data-act=rotate]','aria-pressed'),'true')
    const initial=await thumb()
    await scene.evaluate(c=>c.dispatchEvent(new WheelEvent('wheel',{deltaX:160,deltaY:1,cancelable:true})))
    await wait()
    assert(initial!==await thumb(),'horizontal trackpad swipe did not rotate')
    assert.equal(await zoom(),'200%')
    await act('pan');await act('rotate');await wait()
    await snap('zoom-'+view)
    await act('reset');assert.equal(await zoom(),'100%')
   }
   await snap('floating')
   await act('form')
   for(const [width,height] of (phone?[[320,568],[360,800],[390,844],[412,915],[768,1024],[667,375],[844,390]]:[[980,690],[1280,720],[1366,768],[1440,900],[1920,1080]])){
    await page.setViewportSize({width,height});await wait()
    const faults=await page.evaluate(()=>{
     const problems=[]
     for(const css of ['body','header','#viewtop','.controls','.categories','#scroll','footer','.palette']){
      const e=document.querySelector(css)
      if(e.scrollWidth>e.clientWidth+1)problems.push(css)
     }
     const rect=css=>document.querySelector(css).getBoundingClientRect()
     if(rect('footer').bottom>innerHeight+1)problems.push('actions clipped')
     const box=rect('#scroll')
     if(box.height<60)problems.push('scroll area')
     return problems
    })
    assert.deepEqual(faults,[],width+'×'+height+' layout '+faults)
   }
   console.log(id,'history, panel navigation, colour, camera stability, two-axis trackpad, layout OK')
   await page.close()
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,500),e.stack.split('\n').slice(-3).join('\n'));process.exitCode=1})
