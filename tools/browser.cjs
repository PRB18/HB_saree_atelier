const {chromium}=require('playwright'),assert=require('node:assert/strict'),{resolve}=require('node:path'),{pathToFileURL}=require('node:url'),fs=require('node:fs')
const url=pathToFileURL(resolve(process.argv[2]||'dist/index.html')).href
fs.mkdirSync('qa-output',{recursive:true})
async function checkGallery(page,mobile){
 const choose=async selector=>{
  const button=page.locator(selector)
  if(mobile)await button.tap()
  else await button.press('Enter')
 }
 const original=await page.textContent('#selected')
 const bounds=await page.locator('#start-design').boundingBox()
 assert(bounds.y+bounds.height<=page.viewportSize().height)
 const actions=[
  [null,'teal'],['#zari-detail','zari'],['#zari-detail','teal'],
  ['[aria-controls=look-maroon]','maroon'],['[aria-controls=look-teal]','teal'],['[aria-controls=look-ivory]','ivory']
 ]
 for(const [selector,look] of actions){
  if(selector)await choose(selector)
  const photo=page.locator('.portraits img:visible')
  assert.equal(await photo.getAttribute('id'),'look-'+look)
  assert(await photo.evaluate(img=>img.naturalWidth>=1200&&img.src.startsWith('data:image/webp;base64,')))
  assert.equal(await page.textContent('#concept-caption'),'Concept visual, final piece may differ')
  assert(await page.isVisible('#concept-caption'))
  assert.equal(await page.isVisible('#zari-detail'),look==='teal'||look==='zari')
  const selected=look==='zari'?'teal':look
  assert.equal(await page.getAttribute('.look-shades [aria-pressed=true]','aria-controls'),'look-'+selected)
 }
 await choose('#start-design')
 assert(await page.evaluate(()=>document.activeElement.id==='configurator'&&Math.abs(document.activeElement.getBoundingClientRect().top)<1))
 assert.equal(await page.textContent('#selected'),original)
}
async function checkMobileFit(page,bounds){
 const scene=page.locator('#scene')
 const clear=async()=>{
  const [top,canvas,bottom]=await Promise.all(['#viewtop','#scene','.controls'].map(s=>page.locator(s).boundingBox()))
  assert(top.y+top.height<=canvas.y&&canvas.y+canvas.height<=bottom.y,'mobile toolbars must stay outside the canvas')
 }
 await clear()
 for(const tilt of [null,'ArrowUp','ArrowDown']){
  await scene.press('Home')
  if(tilt){await scene.press(tilt);await scene.press(tilt)}
  for(let i=0;i<16;i++){
   const {top,bottom,height}=await bounds()
   assert(top>0&&bottom>top&&bottom<height-1,'clipped fitting at '+(tilt||'level')+' / '+i)
   await scene.press('ArrowRight')
  }
 }
 await scene.press('Home')
 await scene.press('=')
 const viewport=page.viewportSize()
 for(const [width,height] of [[320,568],[844,390],[932,430]]){
  await page.setViewportSize({width,height})
  await clear()
  await page.locator('[data-act=full]').tap()
  await clear()
  await page.keyboard.press('Escape')
 }
 await page.setViewportSize(viewport)
 await scene.press('Home')
 console.log('Mobile fitting clear at 48 angles and in zoomed and expanded layouts')
}
async function checkNavigation(page,mobile){
 const scene=page.locator('#scene'),box=await scene.boundingBox()
 const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2)
 const scroll=await page.evaluate(()=>window.scrollY)
 const session=mobile?await page.context().newCDPSession(page):null
 const touch=(type,...points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
 const drag=async dy=>{
  if(mobile){
   await touch('touchStart',[x,y]);await touch('touchMove',[x,y+dy]);await touch('touchEnd')
  }else{
   await page.mouse.move(x,y);await page.mouse.down()
   await page.mouse.move(x,y+dy,{steps:3});await page.mouse.up()
  }
 }
 // Read the rendered silhouette in CSS pixels to distinguish a pan from a tilt.
 const bounds=()=>scene.evaluate(async canvas=>{
  await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
  const c=document.createElement('canvas');c.width=canvas.clientWidth;c.height=canvas.clientHeight
  const ctx=c.getContext('2d');ctx.drawImage(canvas,0,0,c.width,c.height)
  const pixels=ctx.getImageData(0,0,c.width,c.height).data
  let top=c.height,bottom=0
  for(let i=3;i<pixels.length;i+=4)if(pixels[i]>60){
   const row=Math.floor((i>>2)/c.width)
   top=Math.min(top,row);bottom=Math.max(bottom,row)
  }
  return {top,bottom,height:c.height}
 })
 const before=await bounds()
 assert(before.bottom>before.top)
 await drag(-16)
 const moved=await bounds()
 for(const edge of ['top','bottom'])assert(Math.abs(moved[edge]-before[edge]+16)<3,'drag should move the whole model up')
 await drag(16)
 const zoom=async zoomOut=>{
  if(mobile){
   // Stay inside the new 5% margins so the anchor remains measurable.
   const pair=r=>[[x-r,y-30],[x+r,y-30]]
   await touch('touchStart',...pair(zoomOut?64:60))
   await touch('touchMove',...pair(zoomOut?60:64))
   await touch('touchEnd')
  }else{
   await page.mouse.move(x,y-30);await page.mouse.wheel(0,zoomOut?33:-33)
  }
 }
 await zoom(false)
 await page.waitForFunction(()=>parseInt(document.querySelector('#zoom').textContent)>104)
 const enlarged=await bounds()
 assert(enlarged.bottom-enlarged.top>before.bottom-before.top)
 const anchor=y-30-box.y,scale=parseInt(await page.textContent('#zoom'))/100
 assert(Math.abs(enlarged.top-(anchor+(before.top-anchor)*scale))<4,'zoom should follow the pointer or pinch midpoint')
 await drag(20)
 const panned=await bounds()
 assert(Math.abs(panned.top-enlarged.top-20)<3||Math.abs(panned.bottom-enlarged.bottom-20)<3,'drag while zoomed')
 await drag(-20)
 await zoom(true)
 await page.waitForFunction(()=>document.querySelector('#zoom').textContent==='100%')
 const restored=await bounds()
 for(const edge of ['top','bottom'])assert(Math.abs(restored[edge]-before[edge])<3,'inverse zoom should restore the view')
 assert.equal(await page.evaluate(()=>window.scrollY),scroll)
 if(session)await session.detach()
 await scene.press('Home')
 if(mobile&&await page.locator('#studio.fitted').count())await checkMobileFit(page,bounds)
 console.log(mobile?'Pinch and touch pan OK':'Wheel and mouse pan OK')
}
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
 await checkGallery(page,mobile)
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
 assert.equal(await page.getAttribute('[data-act=form]','aria-pressed'),'true')
 assert.equal(await page.getAttribute('[data-act=spin]','aria-pressed'),'false')
 await act('cloth')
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
 assert.equal(await page.locator('[data-act=plus],[data-act=minus]').count(),0)
 await checkNavigation(page,mobile)
 await act('full');await page.locator('#scene').press('=')
 assert.equal(await page.textContent('#zoom'),'120%')
 await page.keyboard.press('-')
 assert.equal(await page.textContent('#zoom'),'100%')
 await page.keyboard.press('Escape')
 assert(!await page.isVisible('.expanded'))
 await act('reset')
 if(mobile)await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight))
 await click('summary')
 await click('[data-key=border][data-val="2"]');await click('[data-key=zari][data-val="1"]')
 await click('footer .primary')
 assert(await page.evaluate(()=>Math.abs(document.querySelector('#configurator').getBoundingClientRect().top)<1))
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
 await checkNavigation(page,mobile)
 await page.evaluate(()=>{window._calls=0;window._tris=0})
 await page.locator('#scene').focus()
 await page.keyboard.press('ArrowRight');await page.waitForTimeout(120)
 console.log(mode,'Fit frame',await page.evaluate(()=>[window._calls,window._tris]))
 await act('spin');await page.waitForTimeout(180);await act('reset')
 await nav(0)
 assert.equal(await page.getAttribute('[data-act=form]','aria-pressed'),'true')
 await click('[aria-label="Midnight blue"]')
 await shot(mode+'-switch')
 await click('.finishes summary')
 const dyes={Blouse:'#f5dfb7',Border:'#de9c36',Embroidery:'#701234',Tassels:'#2f9b83'}
 const dye=k=>'[data-dye="'+k+'"]'
 for(const [k,v] of Object.entries(dyes)){
  if(k==='Tassels')for(let j=0;j<8;j++)await page.locator('#scene').press('ArrowRight')
  const before=await pixels()
  await page.fill(dye(k),v)
  assert.notEqual(before===await pixels(),true,k+' did not update')
 }
 await fits()
 await shot(mode+'-dyes')
 await act('match-blouse')
 assert.notEqual(await page.inputValue(dye('Blouse')),dyes.Blouse)
 for(const [k,v] of Object.entries(dyes))await page.fill(dye(k),v)
 await page.locator('#scene').press('Home')
 const dressed=await pixels();await act('cloth');assert((await pixels())!==dressed);await act('form')
 await nav(2)
 await act('save');await act('confirm-save')
 assert.equal(await page.evaluate(()=>localStorage.length),1)
 await act('new');await act('saved');await click('[data-load="0"]')
 assert((await page.textContent('.sub')).includes('Test & <Guest>'))
 const [dl]=await Promise.all([page.waitForEvent('download'),act('export')])
 const json=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));assert.equal(json.consultation.dims.sleeve,55.88)
 assert.deepEqual(json.consultation.design.dyes,dyes)
 await act('saved');await click('[data-del="0"]');await act('accept');await act('close')
 await act('new');await act('saved')
 const [input]=await Promise.all([page.waitForEvent('filechooser'),act('import')])
 await input.setFiles({name:'demo.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(json))})
 await page.waitForSelector('dialog',{state:'hidden'})
 assert.equal(await page.textContent('#panel h1'),'Virtual fitting')
 await act('print');await page.waitForFunction(()=>window._printed===1)
 assert.equal(await page.locator('#paper .listline').count(),22)
 for(const v of Object.values(dyes))assert((await page.textContent('#paper')).includes(v.toUpperCase()))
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
