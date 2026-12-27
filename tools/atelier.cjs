// Offline checks for the fitted studio. Use the same Chrome and Playwright as browser.cjs.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')
const fs=require('node:fs')

async function sweep(page){
 // Test actual alpha against the interactive rectangles rather than
 // guessing how much room the asymmetrical train needs at each angle.
 return page.evaluate(async()=>{
  const scene=document.querySelector('#scene')
  const box=scene.getBoundingClientRect()
  const controls=[...document.querySelectorAll('#closeups button,#viewtop button,.dock,#setting')]
    .map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.top<box.bottom&&r.bottom>box.top)
  const tmp=document.createElement('canvas')
  const w=tmp.width=scene.clientWidth,h=tmp.height=scene.clientHeight
  const g=tmp.getContext('2d',{willReadFrequently:true})
  const press=key=>scene.dispatchEvent(new KeyboardEvent('keydown',{key}))
  const faults=[]
  press('Home')
  for(let n=0;n<16;n++){
   await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
   g.clearRect(0,0,w,h)
   g.drawImage(scene,0,0,w,h)
   const pixels=g.getImageData(0,0,w,h).data
   for(let j=3;j<pixels.length;j+=4){
    if(pixels[j]<160)continue
    const x=(j>>2)%w,y=Math.floor((j>>2)/w)
    if(!x||!y||x>=w-1||y>=h-1){faults.push(['clipped',n,x,y]);break}
    const u=x+box.left,v=y+box.top
    if(controls.some(r=>u>=r.left&&u<=r.right&&v>=r.top&&v<=r.bottom)){
     faults.push(['covered',n,Math.round(u),Math.round(v)]);break
    }
   }
   press('ArrowRight')
  }
  press('Home')
  return faults
 })
}

;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 fs.mkdirSync('qa-output',{recursive:true})
 const errors=[]
 try{
  for(const mobile of [false,true]){
   const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},
    reducedMotion:'reduce',offline:true,hasTouch:mobile,isMobile:mobile})
   page.setDefaultTimeout(10000)
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,300))})
   await page.goto(pathToFileURL(resolve('dist/index.html')).href+'#configurator')
   await page.waitForSelector('.loading',{state:'hidden',timeout:30000})
   const click=s=>mobile?page.tap(s):page.click(s)
   const act=name=>click('[data-act='+name+']')
   const preset=name=>click('[data-closeup='+name+']')
   const settled=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
   const proofs=()=>page.locator('#closeups canvas').evaluateAll(list=>list.map(c=>c.toDataURL()))
   await page.waitForFunction(()=>[...document.querySelectorAll('#closeups canvas')].every(c=>c.getContext('2d').getImageData(80,68,1,1).data[3]>0))
   const teal=await proofs()
   assert.equal(new Set(teal).size,3)
   for(const name of ['border','detail','pallu']){
    await preset(name)
    assert.equal(await page.inputValue('#preset'),name)
    await preset(name)
    assert.equal(await page.inputValue('#preset'),'full')
   }
   await click('[aria-label=Black]')
   await page.waitForFunction(old=>[...document.querySelectorAll('#closeups canvas')].every((c,i)=>c.toDataURL()!==old[i]),teal)
   await page.locator('#configurator').evaluate(el=>el.scrollIntoView());await settled()
   const pixels=async()=>{await settled();return page.locator('#scene').evaluate(c=>c.toDataURL())}
   const dark=await pixels()
   if(mobile)await click('#setting')
   else await page.locator('#setting').press('Enter')
   await act('ivory')
   assert.equal(await page.getAttribute('#studio','data-backdrop'),'ivory')
   assert.equal(dark===await pixels(),true,'The backdrop must not recolour the silk')
   await act('bronze')
   assert.notEqual(dark===await pixels(),true,'Mannequin did not change')
   await page.keyboard.press('Escape')
   assert.equal(await page.isVisible('#appearance'),false)
   await click('#setting');await act('velvet');await act('black');await click('#setting')
   const sizes=mobile?[[390,844],[320,568],[360,800],[412,915],[768,1024],[667,375],[844,390],[932,430]]:
    [[1440,900],[1280,800],[1024,768],[950,1050],[1366,768],[1920,1080]]
   for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    await page.locator('#configurator').evaluate(el=>el.scrollIntoView())
    for(const full of mobile?[false,true]:[false]){
     if(full)await act('full')
     await settled()
     const label=width+'x'+height+(full?'-expanded':'')
     if(mobile)assert(await page.evaluate(()=>{
      const bounds=selector=>document.querySelector(selector).getBoundingClientRect()
      const canvas=bounds('#scene')
      return bounds('#viewtop').bottom<=canvas.top&&canvas.bottom<=bounds('.controls').top
     }),'toolbar overlap at '+label)
     const faults=await sweep(page)
     if(faults.length)errors.push([label,...faults.slice(0,4)])
     console.log(label,faults.length?'obstructed':'clear')
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
     if(faults.length||full||width===1024)await page.screenshot({path:'qa-output/orbit-'+label+'.png'})
     if(full)await page.keyboard.press('Escape')
    }
   }
   await page.close()
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
