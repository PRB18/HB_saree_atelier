// Run after npm run build. Optional directory receives actual offline viewer
// captures and four anonymous HB-1 files that can be opened in Saved designs.
const {chromium}=require('playwright')
const {resolve,join}=require('node:path'),{pathToFileURL}=require('node:url')
const fs=require('node:fs'),assert=require('node:assert/strict')
const dir=process.argv[2]
const selections=[
 ['obsidian','#101117',0,1,0,6,102,3,20,1,4,1,1,86,0,1,0],
 ['ivory','#fff1d5',2,0,3,16,110,2,8,0,0,2,2,40,2,0,1],
 ['magenta','#be005d',0,2,1,1,108,4,12,1,1,1,0,68,1,1,0],
 ['emerald','#064b38',1,2,2,8,112,4,24,2,0,0,1,120,0,2,2]
]
;(async()=>{
 if(dir)fs.mkdirSync(dir,{recursive:true})
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try{
 const errors=[]
 for(const mobile of [false,true]){
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1,offline:true,reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1000))})
  await page.addInitScript(()=>{
   window.modelReads=0
   const original=window.DecompressionStream
   window.DecompressionStream=class extends original{constructor(format){super(format);window.modelReads++}}
  })
  await page.goto(pathToFileURL(resolve('dist/index.html')).href)
  await page.waitForSelector('.loading',{state:'hidden',timeout:30000})
  page.setDefaultTimeout(7500)
  const click=s=>mobile?page.tap(s):page.click(s)
  const act=async a=>{if(a==='edge')await click('[data-tab=border]');await click('[data-act='+a+']')}
  const choose=(k,i)=>click('[data-key='+k+'][data-val="'+i+'"]')
  const trim=(k,i)=>click('[data-trim='+k+'][data-index="'+i+'"]')
  const tab=i=>trim('page',i)
  const fill=(k,v)=>page.fill('[data-edge='+k+']',String(v))
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  const shot=async name=>{
   await settle()
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+name)
   if(dir)await page.screenshot({path:join(dir,name+'.png')})
  }
  const pixels=async()=>{await settle();return page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=540;c.height=460
    c.getContext('2d').drawImage(document.querySelector('#scene'),0,0,c.width,c.height)
    return c.toDataURL()
  })}
  const changed=async callback=>{
    const before=await pixels(),zoom=await page.textContent('#zoom'),preset=await page.inputValue('#preset')
    await callback()
    assert(before!==await pixels(),'edit did not change the rendered canvas')
    assert.equal(await page.textContent('#zoom'),zoom)
    assert.equal(await page.inputValue('#preset'),preset)
  }
  const camera=name=>page.selectOption('#preset',name)
  const orbit=async n=>{for(let i=0;i<n;i++)await page.locator('#scene').press('ArrowRight')}
  await page.evaluate(()=>{window.initialScene=document.querySelector('#scene')})
  await act('cloth')
  if(mobile){
    await act('edge');await click('#inspectEnd');await shot('phone-pallu')
    await changed(()=>trim('pallu',2))
    await tab(1);await trim('frame',1);await fill('frameWidth',140);await trim('border',2)
    await shot('phone-border')
    await tab(2);await trim('match',2);await fill('contrast','#be005d');await trim('style',1)
    await shot('phone-kuchus');await click('#applyEdge');await act('form');await act('edge')
    await click('#inspectEnd');await changed(()=>trim('pallu',1));await click('#cancelEdge')
    assert.equal(await page.getAttribute('[data-act=form]','aria-pressed'),'true')
  }else{
   await orbit(2);const angled=await pixels()
   await act('edge');await changed(()=>trim('pallu',3))
   await page.focus('[data-edge=band]');await page.keyboard.press('ArrowRight')
   assert.equal(await page.inputValue('[data-edge=band]'),'19')
   await click('#cancelEdge');assert(angled===await pixels(),'cancel should preserve the camera and restore materials')
   await act('reset')
   for(const [name,colour,fabric,motif,layout,flower,scale,columns,band,border,zari,transition,frame,width,style,density,match] of selections){
    await click('[data-tab=fabric]');await choose('fabric',fabric);await page.fill('#custom',colour)
    await click('[data-tab=motif]');await choose('motif',motif)
    await act('edge');await click('#inspectEnd')
    if(name==='emerald'){
     await trim('pallu',0);await tab(1);await trim('border',2);await trim('zari',0)
     await tab(0);await shot('fabric-before')
    }
    await trim('pallu',layout);await page.selectOption('[data-edge=flower]',String(flower))
    await fill('scale',scale);await fill('columns',columns);await fill('band',band)
    await tab(1);await trim('border',border);await trim('zari',zari)
    await trim('transition',transition);await trim('frame',frame);await fill('frameWidth',width)
    await tab(2);await trim('style',style);await trim('density',density);await trim('match',match)
    if(match===2)await fill('contrast','#ac254d')
    if(name==='emerald'){
     await shot('fabric-kuchus');await tab(1);await shot('fabric-border');await tab(0);await shot('fabric-after')
     await act('form');await click('#inspectEnd')
     const end=await pixels()
     await changed(()=>trim('pallu',0));await shot('form-before')
     await changed(()=>trim('pallu',layout));await shot('form-after')
     assert(end===await pixels(),'mannequin camera drift')
     await tab(1);await changed(()=>trim('transition',1));await trim('transition',transition)
     await changed(()=>fill('frameWidth',24));await fill('frameWidth',width)
     await changed(()=>trim('zari',1));await trim('zari',zari)
     await act('reset');await orbit(8);await tab(2)
     await changed(()=>trim('style',3));await changed(()=>trim('style',0))
     await changed(()=>trim('match',1));await trim('match',match)
     await shot('form-rear');await act('cloth')
    }
    await click('#applyEdge')
    if(dir){
     await act('saved')
     const [download]=await Promise.all([page.waitForEvent('download'),act('export')])
     await download.saveAs(join(dir,name+'.json'))
     await act('close')
    }
    await act('full');await page.setViewportSize({width:1600,height:900})
    // Hide only viewer chrome for the textile plates. Editor evidence is unmodified.
    const styleEl=await page.addStyleTag({content:'#viewtop,.controls{opacity:0}#scene:focus-visible{outline:none}'})
    await camera('full');await shot(name+'-front')
    await orbit(2);await shot(name+'-45')
    await orbit(6);await shot(name+'-reverse')
    await camera('pallu');await shot(name+'-pallu')
    await camera('corner');await shot(name+'-corner')
    await camera('detail')
    await page.mouse.move(400,360);await page.mouse.down();await page.mouse.move(8200,360,{steps:5});await page.mouse.up()
    await shot(name+'-thread')
    await camera('full');await styleEl.evaluate(e=>e.remove())
    await page.setViewportSize({width:1440,height:900});await act('full')
    console.log('captured',name)
   }
   await act('saved');await act('save');await act('confirm-save')
   const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('hb.saree.studio.v1'))[0].data)
   assert.equal(saved.design.edge.frameWidth,120)
   assert.equal(saved.design.edge.contrast,'#ac254d')
   await act('new');await act('saved')
   const [input]=await Promise.all([page.waitForEvent('filechooser'),act('import')])
   await input.setFiles({name:'demo.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'HB-1',consultation:saved}))})
   await page.waitForSelector('dialog',{state:'hidden'})
   assert.match(await page.textContent('#panel'),/39 groups · Contrast #AC254D/)
   await click('nav [data-step="0"]');await act('edge')
   assert.equal(await page.inputValue('[data-edge=columns]'),'4')
   await tab(1);assert.equal(await page.inputValue('[data-edge=frameWidth]'),'120')
   await tab(2);assert.equal(await page.inputValue('[data-edge=contrast]'),'#ac254d')
  }
  assert(await page.evaluate(()=>window.initialScene===document.querySelector('#scene')))
  assert.equal(await page.evaluate(()=>window.modelReads),2)
  console.log(mobile?'touch':'desktop','OK. Same canvas and two initial model reads.')
  await page.close()
 }
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
