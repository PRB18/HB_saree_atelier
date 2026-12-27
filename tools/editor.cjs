const {chromium}=require('playwright'),assert=require('node:assert/strict'),{resolve}=require('node:path'),{pathToFileURL}=require('node:url'),fs=require('node:fs')
const url=process.argv[2]||pathToFileURL(resolve('dist/index.html')).href
fs.mkdirSync('qa-output',{recursive:true})
;(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome',args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  for(const mobile of [false,true]){
   const errors=[]
   const name=mobile?'touch':'large'
   const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'})
   page.setDefaultTimeout(8500)
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,240))})
   await page.goto(url+'#configurator',{timeout:45000})
   await page.waitForSelector('.loading',{state:'hidden',timeout:25000})
   await page.waitForSelector('#scene',{state:'visible'})
   const click=async s=>{const el=page.locator(s).first();return mobile?el.tap():el.click()}
   const act=a=>click('[data-act='+a+']')
   const shot=async n=>{await page.waitForTimeout(200);await page.screenshot({path:'qa-output/'+name+'-'+n+'.png'})}
   const hash=async()=>{await page.waitForTimeout(120);return page.evaluate(()=>{
     const c=document.createElement('canvas');c.width=128;c.height=128;c.getContext('2d').drawImage(document.querySelector('#scene'),0,0,128,128)
     return c.toDataURL()
   })}
   const bottom=()=>page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight))
   if(mobile)await bottom()
   await act('library')
   assert.equal(await page.locator('[data-preset]').count(),20)
   await shot('all')
   if(mobile)await page.evaluate(()=>window.scrollTo(0,document.querySelector('#configurator').offsetTop+350))
   await click('[data-preset="6"]')
   await click('#acceptArt')
   await shot('bird')
   await act('detail')
   await shot('detail')
   const crop=await hash();await page.locator('#scene').press('ArrowLeft')
   assert(crop!==await hash())
   await act('detail')
   if(mobile)await bottom()
   await act('editMotif')
   await shot('edit')
   await page.locator('[data-property=size]').fill('124')
   await page.locator('[data-property=turn]').fill('15')
   await page.locator('[data-property=spacing]').fill('73')
   await click('.repeats button:last-child')
   await click('#acceptArt')
   await shot('trellis')
   if(mobile)await bottom()
   await act('newMotif')
   if(mobile)await page.evaluate(()=>window.scrollTo(0,document.querySelector('#configurator').offsetTop+205))
   const unmarked=await hash()
   await click('#mirror')
   await click('[data-tool=stamp]')
   await page.selectOption('#stamp','2')
   await page.locator('#art').scrollIntoViewIfNeeded()
   const box=await page.locator('#art').boundingBox()
   if(mobile)await page.touchscreen.tap(box.x+box.width*.27,box.y+box.height*.45)
   else await page.mouse.click(box.x+box.width*.27,box.y+box.height*.45)
   assert(unmarked!==await hash(),'Stamp should change the rendered saree')
   await click('#undo');assert(unmarked===await hash())
   await click('#redo');await click('[data-tool=ink]')
   if(!mobile){
    await page.mouse.move(box.x+box.width*.25,box.y+box.height*.58);await page.mouse.down()
    await page.mouse.move(box.x+box.width*.5,box.y+box.height*.85,{steps:15});await page.mouse.up()
   }
   await page.fill('#artName','Twin Lotus')
   await click('#saveArt')
   await click('#acceptArt')
   await click('footer .primary')
   await click('footer .primary')
   assert((await page.textContent('#panel')).includes('Twin Lotus'))
   const [dl]=await Promise.all([page.waitForEvent('download'),act('export')])
   const data=JSON.parse(fs.readFileSync(await dl.path(),'utf8'))
   assert(data.consultation.design.art.strokes.length>=1)
   await act('saved');const [input]=await Promise.all([page.waitForEvent('filechooser'),act('import')])
   await input.setFiles({name:'new.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
   await act('accept');await page.waitForSelector('dialog',{state:'hidden'})
   assert((await page.textContent('#panel')).includes('Twin Lotus'))
   await click('nav [data-step="0"]')
   if(mobile)await bottom()
   await act('library')
   await click('.filters button:last-child')
   assert((await page.textContent('.gallery')).includes('Twin Lotus'))
   await click('#cancelArt')
   if(!mobile){
    const priorFitting=await hash()
    await act('cloth')
    const seen=new Set()
    for(let i=0;i<4;i++){
     await click('[data-key=fabric][data-val="'+i+'"]')
     seen.add(await hash());await shot('fit'+i)
    }
    assert.equal(seen.size,4)
    await act('form');assert.notEqual(await hash(),priorFitting)
    await act('reset');await page.locator('#scene').focus()
    for(let i=0;i<8;i++)await page.keyboard.press('ArrowRight')
    await shot('back')
    const stats=await page.evaluate(async()=>{
      const gl=document.querySelector('#scene').getContext('webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info')
      const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'masked'
      document.querySelector('[data-act=spin]').click()
      const dt=[]
      for(let i=0;i<32;i++)dt.push(await new Promise(r=>requestAnimationFrame(r)))
      return [gpu,Math.round((dt.at(-1)-dt[1])/30)]
    })
    console.log('Adapter and mean rotation frame interval (ms)',stats)
   }
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   assert.deepEqual(errors,[])
   console.log(name,'editing, geometry, saving, JSON and library OK')
   await page.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
