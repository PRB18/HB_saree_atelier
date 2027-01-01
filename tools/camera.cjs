// End-to-end gesture regression. Optionally verify a production URL against dist.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const {readFileSync,mkdirSync}=require('node:fs')
const {gunzipSync}=require('node:zlib')
const {createHash}=require('node:crypto')
const assert=require('node:assert/strict')
const live=process.argv[2],local=resolve('dist/index.html')
const url=live||pathToFileURL(local).href
// Windows and Linux write different OS bytes in the gzip headers.
// Compare the decoded GLBs and all remaining HTML, including JS and CSS.
function normalize(text){
 return text.replaceAll('\r\n','\n').replace(/(id="(?:silk|fitting)">)([A-Za-z0-9+/=]+)</g,(_,prefix,encoded)=>{
  const model=gunzipSync(Buffer.from(encoded,'base64'))
  return prefix+createHash('sha256').update(model).digest('hex')+'<'
 })
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking','--disable-quic']})
 const errors=[]
 mkdirSync('qa-output',{recursive:true})
 try{
  for(const mobile of [false,true]){
   const name=mobile?'phone':'desktop'
   const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile,offline:!live,reducedMotion:mobile?'reduce':'no-preference'})
   page.setDefaultTimeout(15000)
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,300))})
   const response=await page.goto(url,{timeout:120000})
   if(live){
    assert.equal(response.status(),200)
    const body=await response.text()
    assert(normalize(body)===normalize(readFileSync(local,'utf8')),'Production HTML differs from the local release')
    console.log(name,'HTTP 200, verified release')
   }
   await page.waitForSelector('.loading',{state:'hidden',timeout:45000})
   const scene=page.locator('#scene')
   assert(await scene.isVisible())
   await page.click('#tools')
   const act=n=>page.click('[data-act='+n+']')
   const preset=n=>page.click('[data-closeup='+n+']')
   const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
   const metrics=()=>scene.evaluate(c=>{
    const a=document.createElement('canvas')
    a.width=216;a.height=190
    // Use the working frame for silhouette comparisons, excluding the
    // additional image behind the toolbar and the close-up strip.
    const g=a.getContext('2d'),safe=document.querySelector('#view')
    const sx=c.width/c.clientWidth,sy=c.height/c.clientHeight
    g.drawImage(c,safe.offsetLeft*sx,safe.offsetTop*sy,safe.clientWidth*sx,safe.clientHeight*sy,0,0,a.width,a.height)
    const px=g.getImageData(0,0,a.width,a.height).data
    let covered=0,x=0,y=0,hash=0,shoulder=0,upper=0
    for(let i=3;i<px.length;i+=4)if(px[i]>125){
     covered++;x+=(i>>2)%a.width;y+=Math.floor((i>>2)/a.width)
     if((i>>2)<a.width*60){upper++;shoulder+=(i>>2)%a.width}
     hash=(Math.imul(hash,31)+px[i-2])|0
    }
    return {covered,x:x/covered,y:y/covered,shoulder:shoulder/upper,hash}
   })
   const zoom=async()=>parseInt(await page.textContent('#zoom'))
   const spin=()=>page.getAttribute('[data-act=spin]','aria-pressed')
   const settle=async()=>{await frame();if(!mobile)await page.waitForTimeout(390)}
   async function drag(dx,dy){
    const box=await scene.boundingBox()
    const x=box.x+box.width/2,y=box.y+box.height/2
    if(mobile){
     const session=await page.context().newCDPSession(page)
     const send=(type,t)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:t==null?[]:[{x:x+t*dx,y:y+t*dy,id:1}]})
     await send('touchStart',0)
     for(let i=1;i<=6;i++)await send('touchMove',i/6)
     await send('touchEnd')
     await session.detach()
    }else{
     await page.mouse.move(x,y)
     await page.mouse.down()
     await page.mouse.move(x+dx,y+dy,{steps:6})
     await page.mouse.up()
    }
    await settle()
   }
   const wheel=(deltaY,x=.5,y=.5)=>scene.evaluate((c,[deltaY,x,y])=>{
    const r=c.getBoundingClientRect()
    c.dispatchEvent(new WheelEvent('wheel',{deltaY,clientX:r.left+x*r.width,clientY:r.top+y*r.height,cancelable:true}))
   },[deltaY,x,y])
   assert.equal(await spin(),'false')
   await act('reset')
   if(!mobile)await act('pause')
   await settle()
   const start=await metrics()
   assert(start.covered>1500)
   const inspect=async()=>{
    if(mobile){await scene.tap();await scene.tap()}
    else await scene.dblclick()
    await page.waitForTimeout(590)
   }
   await inspect()
   assert.equal(await zoom(),300,'inspect at the tapped point')
   assert((await metrics()).covered>start.covered)
   await inspect()
   assert.equal(await zoom(),100,'double tap to fit')
   await act('plus');await settle()
   assert.equal(await zoom(),120)
   await act('fit');await settle()
   assert.equal(await zoom(),100)
   if(!mobile){
    const rail=page.locator('#scale')
    assert(await rail.isVisible())
    await rail.press('ArrowUp');await settle()
    assert.equal(await zoom(),120)
    await rail.press('Home');await settle()
    assert.equal(await zoom(),100)
    const box=await rail.boundingBox()
    await page.mouse.click(box.x+box.width*.72,box.y+box.height/2)
    await settle()
    assert(await zoom()>300,'right part of the slider should magnify')
    await act('fit');await settle()
    for(let i=0;i<12;i++)await wheel(-1)
    await settle()
    assert.equal(await zoom(),102,'small trackpad deltas must accumulate')
    await act('reset');await settle()
    await preset('detail');await page.waitForTimeout(85)
    await wheel(2)
    assert(await zoom()<900,'wheel jumped to the end of the preset transition')
    await act('reset');await settle()
    await page.mouse.move(240,232)
    await page.mouse.wheel(0,-100);await settle()
    assert(await zoom()>100)
   }else{
    const session=await page.context().newCDPSession(page)
    const box=await scene.boundingBox()
    const x=box.x+box.width/2,y=box.y+box.height/2
    const send=(type,positions)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:positions.map((v,id)=>({x:v,y,id}))})
    await send('touchStart',[x-25,x+25])
    for(let r=30;r<=75;r+=5)await send('touchMove',[x-r,x+r])
    await send('touchEnd',[]);await settle()
    assert(Math.abs(await zoom()-300)<3,'pinch ratio drifted')
    const before=await metrics()
    await send('touchStart',[x-50,x+50])
    for(const t of [4,8,12,16,20,16,12,8,4,0])await send('touchMove',[x-50+t,x+50+t])
    await send('touchEnd',[]);await settle()
    const after=await metrics()
    assert.equal(await zoom(),300,'two-finger pan changed magnification')
    assert(Math.abs(before.x-after.x)<1&&Math.abs(before.y-after.y)<1,'two-finger pan drift')
    await session.detach()
   }
   assert(await page.isVisible('#gesture'))
   assert.equal(await page.getAttribute('[data-act=rotate]','aria-pressed'),'true','drag must rotate by default after zoom')
   await frame()
   const oldZoom=await zoom(),beforeTurn=await metrics()
   await drag(64,4)
   assert.notEqual((await metrics()).hash,beforeTurn.hash)
   assert.equal(await zoom(),oldZoom)
   await scene.press('ArrowRight');await settle()
   await act('pan')
   const beforePan=await metrics()
   await drag(0,45)
   assert.notEqual((await metrics()).hash,beforePan.hash)
   assert.equal(await zoom(),oldZoom)
   await scene.press('ArrowDown');await settle()
   await act('spin')
   assert.equal(await spin(),'true')
   if(mobile)await scene.tap();else await scene.click()
   assert.equal(await spin(),'false')
   await act('reset')
   await frame()
   for(let i=0;i<6;i++)await wheel(-300,.94,.14)
   await settle()
   assert.equal(await zoom(),1200)
   assert((await metrics()).covered>150,'empty view after zooming over the backdrop')
   await act('rotate')
   for(let i=0;i<16;i++){
    await scene.press('ArrowRight');await frame()
    assert((await metrics()).covered>100,'lost the figure at '+i)
   }
   await wheel(Math.log(12)/.0018/5)
   for(let i=1;i<5;i++)await wheel(Math.log(12)/.0018/5)
   await settle()
   const home=await metrics()
   assert.equal(await zoom(),100)
   assert(Math.abs(home.x-start.x)<2&&Math.abs(home.y-start.y)<2,'drift after an off-centre zoom')
   await preset('pallu');if(!mobile)await page.waitForTimeout(650)
   await settle()
   await page.screenshot({path:'qa-output/'+(live?'live-':'')+name+'-camera.png'})
   for(let i=0;i<3;i++)await wheel(240)
   await settle()
   const back=await metrics()
   // The whole silhouette is centred in both views. The neck is offset
   // to the right only in the rear view, opposite the train.
   assert(back.shoulder>start.shoulder+4,'zooming out of pallu should retain the rear view '+JSON.stringify([start.shoulder,back.shoulder]))
   await act('reset');await settle()
   assert.equal(await zoom(),100)
   assert(!await page.isVisible('#gesture'))
   assert(Math.abs((await metrics()).x-start.x)<2)
   await act('cloth');await settle()
   await wheel(-180);await settle()
   assert.equal(await page.getAttribute('[data-act=rotate]','aria-pressed'),'true')
   await drag(72,1)
   await scene.press('ArrowRight');await settle()
   assert((await metrics()).covered>150)
   await act('form');await settle()
   assert.equal(await zoom(),100)
   console.log(name,'zoom, interrupted gestures, panning, full orbit at 12×, rear angle and mode switches OK')
   await page.close()
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
