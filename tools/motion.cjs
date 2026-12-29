// Exercise the animated path separately from the reduced-motion visual tests.
const {chromium}=require('playwright')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
  await page.goto(process.argv[2]||pathToFileURL(resolve('dist/index.html')).href)
  await page.waitForSelector('.loading',{state:'hidden'})
  const click=s=>page.locator(s).first().click()
  const sample=()=>page.evaluate(()=>{
   const c=document.createElement('canvas');c.width=c.height=96
   const g=c.getContext('2d');g.drawImage(document.querySelector('#scene'),0,0,96,96)
   const a=g.getImageData(0,0,96,96).data
   return [c.toDataURL(),a.filter((x,i)=>i%4===3&&x>30).length]
  })
  const timed=async name=>{
   const before=await sample()
   const result=await page.evaluate(async()=>{
    const frames=[]
    for(let i=0;i<48;i++)frames.push(await new Promise(ok=>requestAnimationFrame(ok)))
    const gaps=frames.slice(4).map((t,i)=>t-frames[i+3]).sort((a,b)=>a-b)
    return {medianMs:gaps[22].toFixed(2),p95Ms:gaps[41].toFixed(2)}
   })
   const after=await sample()
   console.log(name,result);assert.notEqual(before[0],after[0])
  }
  await click('[data-act=cloth]')
  await timed('Breeze')
  await click('nav [data-step="1"]')
  await click('[data-act=spin]');await timed('Rotation');await click('[data-act=reset]')
  await timed('Fitted hem and train')
  await click('[data-act=pause]')
  for(const preset of ['pallu','border','detail','full']){
    await click(preset==='full'?'[data-act=reset]':'[data-closeup='+preset+']')
    await page.waitForTimeout(800)
    const [frame,pixels]=await sample()
    assert(pixels>300,preset+' outside viewport')
    await page.waitForTimeout(250)
    assert.equal((await sample())[0]===frame,true,preset+' failed to settle')
  }
  await page.fill('[data-dim="sleeve"]','44')
  await page.waitForTimeout(680)
  const fitted=await sample()
  const b=await page.locator('#scene').boundingBox()
  await page.mouse.move(b.x+b.width*.45,b.y+b.height*.5)
  await page.mouse.down();await page.mouse.move(b.x+b.width*.75,b.y+b.height*.5,{steps:12});await page.mouse.up()
  await page.waitForTimeout(500);assert.notEqual(fitted[0],(await sample())[0])
  assert.deepEqual(errors,[]);console.log('Animated detail views, fixed fitting and orbit passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
