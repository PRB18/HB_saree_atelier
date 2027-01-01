const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url')
const url=pathToFileURL(path.resolve(process.argv[2]||'dist/index.html')).href
;(async()=>{
 const b=await chromium.launch({headless:true,channel:'chrome',args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
 const errors=[]
 for(const flat of [false,true]){
 const p=await b.newPage({viewport:flat?{width:390,height:844}:{width:1440,height:900},isMobile:flat,hasTouch:flat,offline:true,reducedMotion:'reduce'})
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(9000)
 if(flat)await p.addInitScript(()=>{const fn=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){return k.startsWith('webgl')?null:fn.apply(this,[k,...a])}})
 await p.goto(url);await p.waitForSelector('.loading',{state:'hidden',timeout:60000})
 const click=s=>p.click(s),wait=()=>p.waitForTimeout(430),sel=(s,i)=>p.selectOption(s,String(i))
 const snap=async n=>{await wait();await p.screenshot({path:'qa-output/'+n+'.png'})}
 if(flat){
  await click('[data-act=customise]');await click('[data-act=personal]');await click('#draw')
  await p.locator('#sketch canvas').scrollIntoViewIfNeeded()
  const r=await p.locator('#sketch canvas').boundingBox()
  await p.mouse.move(r.x+40,r.y+15);await p.mouse.down();await p.mouse.move(r.x+185,r.y+180,{steps:4});await p.mouse.up()
  await click('#useInk');await click('#commit')
  assert.equal(await p.locator('#static canvas').count(),2)
  await snap('flat-fallback');await click('[data-act=retry]');await wait()
  assert(await p.isVisible('#static'));await p.close();console.log('WebGL fallback with artwork, draw, retry OK');continue
 }
 await snap('release')
 await p.focus('#tab-fabric');await p.keyboard.press('ArrowRight')
 assert.equal(await p.getAttribute('#tab-motif','aria-selected'),'true')
 await click('#tab-fabric')
 const scene=await p.locator('#scene').boundingBox()
 await p.mouse.click(scene.x+scene.width*.44,scene.y+scene.height*.56)
 await p.waitForSelector('#area');await p.keyboard.press('Escape');await p.waitForSelector('#tab-fabric')
 await click('[data-act=personal]');await sel('#area',7)
 const ink=await p.evaluate(()=>{
  const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d')
  g.translate(256,256);g.fillStyle='#ffcc60';g.strokeStyle='#ffdc86';g.lineWidth=6
  for(let i=0;i<12;i++){g.rotate(Math.PI/6);g.beginPath();g.ellipse(0,-139,32,96,0,0,Math.PI*2);g.stroke();g.beginPath();g.ellipse(0,-115,16,58,0,0,Math.PI*2);g.fill()}
  g.beginPath();g.arc(0,0,32,0,Math.PI*2);g.fill()
  return c.toDataURL().split(',')[1]
 })
 await p.setInputFiles('#upload',{name:'Marigold.png',mimeType:'image/png',buffer:Buffer.from(ink,'base64')});await p.waitForSelector('#artName')
 await sel('#copyTo',9);await click('#copyArt');await click('#pair');await sel('#area',7)
 await snap('release-custom');await click('#commit')
 await click('[data-act=draft]');await p.fill('#save-name','Marigold');await click('[data-act=confirm-save]');await wait()
 await p.reload();await p.waitForSelector('.loading',{state:'hidden',timeout:60000})
 await click('[data-act=saved]');await click('[data-load="0"]');await p.waitForSelector('.fit-summary')
 assert.match(await p.innerText('.fit-summary'),/Marigold/)
 await p.evaluate(()=>{window.print=()=>window.__printed=true})
 await click('[data-act=print]');await p.waitForFunction(()=>window.__printed)
 assert.equal(await p.locator('.printArt img').count(),3)
 await click('#panel [data-step="0"]');await click('#tab-blouse');await click('[data-edit-zone="7"]')
 assert.equal(await p.inputValue('#artName'),'Marigold')
 await click('#discard');await click('#tab-fabric')
 for(let i=0;i<5;i++)await sel('#light',i)
 await click('#tools');await click('[data-act=tour]');await wait()
 assert((await p.innerText('#zoom')).includes('1070'));await p.keyboard.press('Home')
 await click('#tools');await click('[data-act=reset]')
 await p.close();console.log('Keyboard, ray selection, matching sleeves, full reload, uploaded art, print, lighting, reveal OK')
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
