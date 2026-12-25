// Screenshot the page using only consultation actions. These frames are the
// same app a client opens. A contact sheet links to every full-size frame.
const {chromium}=require('playwright')
const fs=require('node:fs'),{resolve}=require('node:path'),{pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const dir=resolve('qa-output',process.argv[2]||'WebReview')
fs.mkdirSync(dir,{recursive:true})
const url=pathToFileURL(resolve('dist/index.html')).href
const looks=[
 ['Noir','#101820',0,1,0,2,0,1],
 ['Ivory','#fff1d5',2,0,0,1,1,2],
 ['Vermilion','#e73246',3,2,1,0,0,0],
 ['Damson','#542052',1,6,0,2,2,2]
]
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try{
  const page=await browser.newPage({viewport:{width:1536,height:1000},offline:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.setDefaultTimeout(15000)
  await page.goto(url);await page.waitForSelector('.loading',{state:'hidden',timeout:36000})
  const shots=[]
  const shot=async(set,angle)=>{
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
   const file=set+'-'+angle+'.png'
   await page.screenshot({path:resolve(dir,file)})
   shots.push({set,angle,file})
  }
  const action=async a=>page.click('[data-act='+a+']')
  const choice=(k,i)=>page.click('[data-key='+k+'][data-val="'+i+'"]')
  const pose=async(x,y=0)=>{
   await action('reset')
   await page.locator('#scene').focus()
   for(let i=0;i<Math.abs(x);i++)await page.keyboard.press(x>0?'ArrowLeft':'ArrowRight')
   for(let i=0;i<Math.abs(y);i++)await page.keyboard.press(y>0?'ArrowUp':'ArrowDown')
   await page.mouse.click(71,40)
  }
  await action('form')
  for(const [set,col,fabric,motif,zari,border,pallu,blouse] of looks){
   await action('reset')
   await choice('fabric',fabric);await page.fill('#custom',col)
   if(motif<4)await choice('motif',motif)
   else{
    await action('library');await page.click('[data-preset="'+motif+'"]');await page.click('#acceptArt')
   }
   if(!await page.locator('details').getAttribute('open')&&!(await page.locator('details').evaluate(e=>e.open)))await page.click('summary')
   for(const [key,val] of Object.entries({zari,border,pallu,blouse}))await choice(key,val)
   await page.click('summary')
   await page.locator('#scroll').evaluate(e=>e.scrollTop=0)
   assert.equal(await page.getAttribute('[data-act=form]','aria-pressed'),'true')
   for(const [label,n] of [['Front',0],['45',2],['Left',4],['Right',-4],['Back',8]]){
    await pose(n);await shot(set,label)
   }
   await page.selectOption('#preset','border')
   await shot(set,'Zari')
   await page.selectOption('#preset','detail')
   await shot(set,'Weave')
   console.log(set,'captured')
  }
  await action('cloth')
  await choice('fabric',0);await page.fill('#custom','#0f594c')
  await choice('motif',0);await page.click('summary')
  await choice('border',1);await choice('pallu',0);await page.click('summary')
  await action('full')
  for(const [label,x,y] of [['Front',0,0],['Top',0,4],['Underside',0,-4],['Edge',4,0],['Back',8,0],['Oblique',7,1]]){
   await pose(x,y);await shot('Flight',label)
  }
  await pose(0)
  await page.selectOption('#preset','pallu');await shot('Flight','Pallu')
  await action('reset')
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.waitForTimeout(370)
  await page.mouse.move(630,510)
  await page.mouse.down()
  await page.mouse.move(804,550,{steps:8})
  await shot('Flight','Drag')
  await page.mouse.up()
  await page.waitForTimeout(1400);await shot('Flight','Settle')
  await page.emulateMedia({reducedMotion:'reduce'})
  assert.deepEqual(errors,[])
  fs.writeFileSync(resolve(dir,'shots.json'),JSON.stringify(shots))
  await require('./sheets.cjs')(browser,dir,shots)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
