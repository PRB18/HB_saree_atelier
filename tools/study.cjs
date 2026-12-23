// Render the same turntable and details at each review, without client records.
const {chromium}=require('playwright'),fs=require('fs'),{pathToFileURL}=require('url'),{resolve}=require('path')
;(async()=>{
 const [tag='review',fabric='1',colour='Peacock teal',dims='{}']=process.argv.slice(2)
 const base='qa-output/'+tag
 fs.mkdirSync(base,{recursive:true})
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
 page.setDefaultTimeout(6000)
 page.on('pageerror',e=>console.error(e.message));page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,1200))})
 await page.goto(pathToFileURL(resolve('dist/index.html')).href)
 await page.waitForSelector('.loading',{state:'hidden'})
 const click=async sel=>page.locator(sel).first().click()
 await click('[data-key=fabric][data-val="'+fabric+'"]');await click('[aria-label="'+colour+'"]')
 const preset=async val=>page.selectOption('#preset',val)
 const modern=await page.locator('#preset').count()
 const save=(file,val)=>fs.writeFileSync(base+'/'+file+'.png',Buffer.from(val.split(',')[1],'base64'))
 for(const [i,mode] of ['air','form'].entries()){
  if(i){await click('nav [data-step="1"]');await click('[data-act=sample]')
    for(const [k,v] of Object.entries(JSON.parse(dims)))await page.fill('[data-dim="'+k+'"]',String(v))}
  const capture=async (key,slot)=>{
   const png=await page.evaluate(async ({i,slot})=>{
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
    const c=document.querySelector('#scene')
    if(!window.sheet){window.sheet=document.createElement('canvas');sheet.width=1320;sheet.height=1050;const g=sheet.getContext('2d');g.fillStyle='#f4f1ea';g.fillRect(0,0,1320,1050)}
    const g=sheet.getContext('2d')
    if(!i)g.drawImage(c,slot*330,0,330,305)
    else if(slot<=3)g.drawImage(c,197,0,490,820,slot*330,310,330,550)
    else g.drawImage(c,0,240,c.width,350,(slot-4)*660,865,660,260)
    return c.toDataURL()
   },{i,slot})
   save(mode+'-'+key,png)
  }
  for(const [j,k] of ['front','side','back','detail'].entries()){
    if(j===3)await click('[data-act=detail]')
    else if(j)await page.evaluate(()=>{for(let n=0;n<4;n++)document.querySelector('#scene').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))})
    await capture(k,j)
  }
  if(modern)for(const [j,k] of ['pallu','border'].entries()){await preset(k);await capture(k,4+j)}
  await click('[data-act=reset]')
 }
 save('sheet',await page.evaluate(()=>sheet.toDataURL()))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

