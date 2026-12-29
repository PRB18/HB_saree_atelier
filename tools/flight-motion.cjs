// Local WebGL evidence only. A mobile viewport on a desktop GPU is not a phone benchmark.
const {chromium}=require('playwright')
const {resolve}=require('node:path'),{pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader']})
 try{
  console.log('Chrome',browser.version())
  for(const mobile of [false,true]){
   const viewport=mobile?{width:390,height:844}:{width:1440,height:900}
   const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1,offline:true,reducedMotion:'no-preference'})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
   await page.addInitScript(()=>{
    const proto=WebGL2RenderingContext.prototype,draw=proto.drawElements
    window.framesDrawn=[]
    proto.drawElements=function(mode,n,...args){
     // Both the sheet and the tassels draw indexed triangles. Count one
     // submission per animation frame, independent of the mesh density.
     if(mode===this.TRIANGLES&&this.canvas.id==='scene'&&!window.frameCounted){
      window.frameCounted=true
      window.framesDrawn.push(performance.now())
      requestAnimationFrame(()=>{window.frameCounted=false})
     }
     return draw.call(this,mode,n,...args)
    }
   })
   await page.goto(pathToFileURL(resolve('dist/index.html')).href)
   await page.waitForSelector('.loading',{state:'hidden',timeout:30000})
   const act=x=>page.locator('[data-act='+x+']').click({timeout:6500})
   const image=()=>page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=320;c.height=160
    const ctx=c.getContext('2d');ctx.drawImage(document.querySelector('#scene'),0,0,c.width,c.height)
    return c.toDataURL()
   })
   const spinning=()=>page.getAttribute('[data-act=spin]','aria-pressed')
   assert.equal(await page.getAttribute('[data-act=form]','aria-pressed'),'true')
   assert.equal(await spinning(),'false','The fitting should wait for user input')
   await act('spin')
   assert.equal(await spinning(),'true')
   const start=await image()
   await page.waitForTimeout(650)
   assert.notEqual(await image(),start)
   const scene=page.locator('#scene')
   if(mobile)await scene.tap()
   else await scene.click()
   assert.equal(await spinning(),'false')
   await page.waitForTimeout(400)
   assert.equal(await spinning(),'false','Manual stop should persist')
   await act('cloth')
   assert.equal(await spinning(),'false')
   await act('spin')
   assert.equal(await spinning(),'true')
   await page.waitForTimeout(550)
   const measure=()=>page.evaluate(async()=>{
    const gl=document.querySelector('#scene').getContext('webgl2')
    const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    window.framesDrawn=[]
    await new Promise(r=>setTimeout(r,2400))
    const times=window.framesDrawn
    const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
    return {gpu,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],frames:times.length,fps:Math.round((times.length-1)*1000/(times.at(-1)-times[0])),p95:gaps[Math.floor(.95*gaps.length)]}
   })
   for(const expanded of [false,true]){
    if(expanded){await act('full');await page.waitForTimeout(650)}
    const perf=await measure()
    console.log(viewport,expanded?'expanded':'standard',perf)
    assert(Number.isFinite(perf.fps)&&perf.fps>0)
   }
   await act('full')
   await act('reset')
   assert.equal(await spinning(),'false')
   const canvas=page.locator('#scene')
   const b=await canvas.boundingBox()
   await page.mouse.move(b.x+b.width*.42,b.y+b.height*.46)
   await page.mouse.down()
   await page.mouse.move(b.x+b.width*.55,b.y+b.height*.54,{steps:12})
   await page.mouse.up()
   await page.waitForTimeout(450)
   const inFlight=await image()
   await page.waitForTimeout(390)
   assert(inFlight!==await image(),'cloth froze as soon as the orbit stopped')
   await page.waitForTimeout(6500)
   const final=await image()
   await page.waitForTimeout(660)
   assert(final!==await image(),'missing ambient motion after the turn settled')
   await act('pause')
   await page.waitForTimeout(160)
   const frozen=await image()
   await page.waitForTimeout(330)
   assert(frozen===await image(),'pause changed the pose')
   assert(await page.evaluate(()=>performance.now()-window.framesDrawn.at(-1)>240),'still drawing on pause')
   await act('reset')
   await page.waitForTimeout(150)
   const still=await image()
   await page.waitForTimeout(300)
   assert(still===await image(),'pause failed')
   if(!mobile){
    for(const name of ['pallu','border','detail','full']){
     await page.selectOption('#preset',name)
     await page.waitForTimeout(720)
     const pick=await image()
     if(name==='full')assert.equal(pick===still,true,'return to full')
     else assert.notEqual(pick===still,true,name)
    }
   }
   console.log('Live turn, lag after release, ambient wave, pause and reset passed')
   assert.deepEqual(errors,[])
   await page.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
