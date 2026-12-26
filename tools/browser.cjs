const {chromium}=require('playwright'),assert=require('node:assert/strict'),{resolve}=require('node:path'),{pathToFileURL}=require('node:url'),fs=require('node:fs')
const url=pathToFileURL(resolve(process.argv[2]||'dist/index.html')).href
fs.mkdirSync('qa-output',{recursive:true})
;(async()=>{
const browser=await chromium.launch({headless:true,channel:'chrome',args:['--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking']})
const issues=[]
try {
for(const mode of ['desktop','mobile','fallback']){
 const mobile=mode!=='desktop',fallback=mode==='fallback'
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,acceptDownloads:true,reducedMotion:'reduce',offline:true})
 page.setDefaultTimeout(7000)
 page.on('pageerror',e=>issues.push(e.message))
 page.on('request',req=>{if(/^https?:/.test(req.url()))issues.push('Unexpected '+req.url())})
 await page.addInitScript(flag=>{
   window.print=()=>window._printed=1
   const get=HTMLCanvasElement.prototype.getContext
   if(flag){window.failGL=true;HTMLCanvasElement.prototype.getContext=function(type,...rest){return type.startsWith('webgl')&&window.failGL?null:get.call(this,type,...rest)}}
   const draw=WebGL2RenderingContext.prototype.drawElements
   window._calls=0;window._tris=0
   WebGL2RenderingContext.prototype.drawElements=function(...args){if(args[0]===this.TRIANGLES)window._tris+=args[1]/3;window._calls++;return draw.apply(this,args)}
 },fallback)
 const click=async s=>{const el=page.locator(s).first();return mobile?el.tap():el.click()}
 const act=a=>click('[data-act='+a+']')
 const nav=i=>click('nav [data-step="'+i+'"]')
 const shot=async n=>{await page.waitForTimeout(150);await page.screenshot({path:'qa-output/'+n+'.png'})}
 const fits=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 await page.goto(url);await page.waitForSelector('.loading',{state:'hidden',timeout:18000})
 await fits()
 const pixels=async()=>{await page.waitForTimeout(95);return page.evaluate(()=>{let c=document.createElement('canvas');c.width=128;c.height=128;c.getContext('2d').drawImage(document.querySelector('#scene'),0,0,128,128);return c.toDataURL()})}
 if(fallback){
  assert(await page.isVisible('#static'))
  await click('[aria-label="Saffron"]');await nav(1);await page.fill('[data-dim=length]','578')
  await shot('flat');await page.evaluate(()=>window.failGL=false)
  await act('retry');await page.waitForSelector('.loading',{state:'hidden'})
  assert.equal(await page.inputValue('[data-dim=length]'),'578');assert(await page.isVisible('#scene'));console.log('Fallback and recovery OK')
  await page.close();continue
 }
 assert(!await page.isVisible('#static'))
 await shot(mode+'-start')
 let base=await pixels();assert.equal(await pixels(),base)
 if(!mobile){
  await act('pause');await page.waitForTimeout(200);assert((await pixels())!==base);await act('pause')
  await page.waitForTimeout(100)
  await page.evaluate(()=>{window._calls=0;window._tris=0})
  await page.locator('#scene').focus();await page.keyboard.press('ArrowLeft');await page.waitForTimeout(100)
  console.log('Cloth frame',await page.evaluate(()=>[window._calls,window._tris]))
  await act('reset')
  for(const key of ['fabric','colour','motif']){
   const was=await pixels()
   await click(key==='colour'?'[aria-label="Aubergine"]':'[data-key='+key+'][data-val="2"]')
   assert.notEqual((await pixels())===was,true)
  }
  await page.fill('#custom','#2c4372')
  assert.equal(await page.textContent('#selected'),'#2C4372')
 }
 await act('full');await act('plus')
 assert.equal(await page.textContent('#zoom'),'120%')
 await page.keyboard.press('Escape')
 assert(!await page.isVisible('.expanded'))
 await act('reset')
 if(mobile)await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight))
 await click('summary')
 await click('[data-key=border][data-val="2"]');await click('[data-key=zari][data-val="1"]')
 await click('footer .primary')
 assert.deepEqual(await page.locator('[data-dim]').evaluateAll(list=>list.map(e=>e.dataset.dim)),['blouse','sleeve','length','width'])
 await page.fill('[data-dim=sleeve]','')
 await click('footer .primary')
 assert.equal(await page.locator('input[aria-invalid=true]').count(),1)
 await page.fill('[data-dim=sleeve]','52')
 await click('[data-unit=in]')
 assert.equal(await page.inputValue('[data-dim=sleeve]'),'20.47')
 await page.fill('[data-dim=sleeve]','22')
 await click('[data-unit=cm]')
 assert.equal(await page.inputValue('[data-dim=sleeve]'),'55.88')
 const fixed=await pixels()
 await page.fill('[data-dim=blouse]','38')
 assert.equal((await pixels())===fixed,true)
 await page.fill('[data-person=name]','Test & <Guest>')
 await page.fill('[data-person=contact]','sample@example.invalid')
 await page.fill('[data-person=occasion]','Reception')
 await page.fill('[data-person=notes]','Test only. Confirm border.\nBring swatches.')
 await click('footer .primary');await fits()
 assert.equal(await page.textContent('#panel h1'),'Virtual fitting')
 await shot(mode+'-dress')
 await page.evaluate(()=>{window._calls=0;window._tris=0})
 await page.locator('#scene').focus()
 await page.keyboard.press('ArrowRight');await page.waitForTimeout(120)
 console.log(mode,'Fit frame',await page.evaluate(()=>[window._calls,window._tris]))
 await act('spin');await page.waitForTimeout(180);await act('reset')
 await nav(0)
 assert.equal(await page.getAttribute('[data-act=form]','aria-pressed'),'true')
 await click('[aria-label="Midnight blue"]')
 await shot(mode+'-switch')
 const dressed=await pixels();await act('cloth');assert((await pixels())!==dressed);await act('form')
 await nav(2)
 await act('save');await act('confirm-save')
 assert.equal(await page.evaluate(()=>localStorage.length),1)
 await act('new');await act('saved');await click('[data-load="0"]')
 assert((await page.textContent('.sub')).includes('Test & <Guest>'))
 const [dl]=await Promise.all([page.waitForEvent('download'),act('export')])
 const json=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));assert.equal(json.consultation.dims.sleeve,55.88)
 await act('saved');await click('[data-del="0"]');await act('accept');await act('close')
 await act('new');await act('saved')
 const [input]=await Promise.all([page.waitForEvent('filechooser'),act('import')])
 await input.setFiles({name:'demo.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(json))})
 await page.waitForSelector('dialog',{state:'hidden'})
 assert.equal(await page.textContent('#panel h1'),'Virtual fitting')
 await act('print');await page.waitForFunction(()=>window._printed===1)
 assert.equal(await page.locator('#paper .listline').count(),18)
 assert.match(await page.locator('#paper').textContent(),/End frame.*68 mm/)
 if(!mobile){
  await page.emulateMedia({media:'print'});await page.setViewportSize({width:701,height:1010});await shot('print')
  const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true,path:'qa-output/check.pdf'})
  assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,1)
 }
 await page.close()
 console.log(mode,'flow OK')
}
assert.deepEqual(issues,[])
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
