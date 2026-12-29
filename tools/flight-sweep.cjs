const {chromium}=require('playwright')
const {resolve}=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1200,height:850},reducedMotion:'reduce',offline:true})
  const issues=[]
  page.on('pageerror',e=>issues.push(e.message));page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  await page.goto(pathToFileURL(resolve('dist/index.html')).href)
  await page.waitForSelector('.loading',{state:'hidden',timeout:24000})
  await page.click('[data-act=cloth]')
  for(let f=0;f<4;f++){
   await page.click('[data-tab=fabric]')
   await page.locator('[data-key=fabric]').nth(f).click()
   await page.locator('[data-key=colour]').nth([0,4,1,6][f]).click()
   await page.click('[data-tab=motif]')
   await page.locator('[data-key=motif]').nth([0,1,2,3][f]).click()
   const stats=await page.evaluate(async f=>{
    const el=document.querySelector('#scene'),c=document.createElement('canvas')
    c.width=224;c.height=210
    const ctx=c.getContext('2d',{willReadFrequently:true})
    function press(key){el.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))}
    let min=1e6,clipped=0
    for(let v=f;v<16;v+=4){
     press('Home')
     for(let i=0;i<v;i++)press('ArrowUp')
     for(let a=0;a<16;a++){
      press('ArrowRight')
      await new Promise(r=>requestAnimationFrame(r))
      ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(el,0,0,c.width,c.height)
      const px=ctx.getImageData(0,0,c.width,c.height).data
      let n=0,clip=false
      for(let j=3;j<px.length;j+=4)if(px[j]>60){
       const x=(j>>2)%c.width,y=Math.floor((j>>2)/c.width)
       if(x===0||y===0||x===c.width-1||y===c.height-1)clip=true
       n++
      }
      min=Math.min(min,n);if(clip)clipped++
     }
    }
    return {min,clipped}
   },f)
   console.log('fabric',f,stats); assert(stats.min>250&&stats.clipped===0)
  }
  assert.deepEqual(issues,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
