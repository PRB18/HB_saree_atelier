const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),fs=require('node:fs')
const url=pathToFileURL(path.resolve('dist/index.html')).href
const out='qa-output/'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 const errors=[],failures=[]
 try{
 for(const m of [false,true]){
 const p=await browser.newPage({viewport:m?{width:390,height:844}:{width:1440,height:900},isMobile:m,hasTouch:m,reducedMotion:'reduce',offline:true})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack.slice(0,370))})
 p.on('console',e=>{if(e.type()==='error'){errors.push(e.text());console.error(e.text().slice(0,520))}})
 p.setDefaultTimeout(6000)
 await p.goto(url)
 await p.waitForSelector('.loading',{state:'hidden',timeout:40000})
 const wait=()=>p.waitForTimeout(320),click=s=>p.click(s),sel=(s,i)=>p.selectOption(s,String(i))
 const snap=async n=>{await wait();await p.screenshot({path:out+(m?'mobile-':'desktop-')+n+'.png'})}
 const pixels=async()=>{await wait();return p.evaluate(()=>{
  const c=document.createElement('canvas'),model=document.querySelector('#scene')
  c.width=model.width;c.height=model.height
  const ctx=c.getContext('2d')
  ctx.drawImage(model,0,0)
  const data=ctx.getImageData(0,0,c.width,c.height).data
  let total=0
  for(let k=0;k<data.length;k+=4)if(data[k+1]>110&&data[k+1]>data[k]*1.65&&data[k+1]>data[k+2]*1.6)total++
  return total
 })}
 const png=await p.evaluate(()=>{
  const c=document.createElement('canvas');c.width=c.height=420
  const g=c.getContext('2d');g.translate(210,210);g.fillStyle='#18ff31'
  for(let i=0;i<8;i++){g.rotate(Math.PI/4);g.beginPath();g.ellipse(0,-116,47,89,0,0,Math.PI*2);g.fill()}
  g.fillStyle='#ef1e72';g.beginPath();g.arc(0,0,70,0,Math.PI*2);g.fill()
  return c.toDataURL().split(',')[1]
 })
 const upload=async()=>{
  await p.setInputFiles('#upload',{name:'Lotus.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
  await p.waitForSelector('#artName')
 }
 await snap('salon')
 if(m)await click('[data-act=customise]')
 await click('[data-act=personal]')
 const zones=m?[0,7,9]:[0,1,2,3,4,5,6,7,8,9,10,11,12,13]
 const missing=[]
 for(const id of zones){
  await sel('#area',id)
  const before=await pixels()
  await upload()
  const after=await pixels()
  console.log(m?'phone':'desktop','zone',id,before,after)
  if(after<=before+4)missing.push(id)
  if([1,3,6,7,9,10,11,12].includes(id))await snap('zone'+id)
  await click('#removeArt')
 }
 console.log('No visible artwork:',missing);failures.push(...missing)
 await sel('#area',7);await upload();await sel('#copyTo',2);await click('#copyArt');await sel('#treatment',2)
 await click('#commit');await click('[data-tab=fabric]');await sel('#weave',3);await snap('organza')
 await click('[data-act=draft]');await p.fill('#save-name','Lotus');await click('[data-act=confirm-save]')
 await p.waitForSelector('dialog',{state:'hidden'})
 const saved=await p.evaluate(()=>JSON.parse(localStorage['hb.saree.studio.v1'])[0])
 assert.equal(saved.data.design.pieces[7].name,'Lotus');assert.equal(saved.data.design.pieces[2].finish,2)
 await click('[data-act=saved]');await click('[data-compare="0"]');await p.waitForSelector('.comparison img')
 await snap('compare');await click('[data-act=close]')
 await click('[data-tab=blouse]');await click('[data-act=cut]');await sel('#front',1);await snap('cut');await click('#commit')
 await click('[data-act=personal]');await sel('#area',7);await click('#removeArt');await click('#discard')
 await click('[data-act=personal]');await sel('#area',7);assert(await p.isVisible('#artName'));await click('#discard')
 await click('[data-act=saved]')
 const [download]=await Promise.all([p.waitForEvent('download'),click('[data-act=export]')]);await download.saveAs(out+'lotus.json')
 const [picker]=await Promise.all([p.waitForEvent('filechooser'),click('[data-act=import]')])
 await picker.setFiles(out+'lotus.json');await click('[data-act=accept]')
 await p.waitForSelector('.fit-summary');assert.match(await p.innerText('.fit-summary'),/Lotus/)
 await click('.fit-summary + details')
 await click('#panel [data-step="0"]')
 await sel('#weave',1);await snap('kanji')
 await sel('#weave',2);await snap('chanderi')
 await click('[data-act=personal]');await p.setInputFiles('#upload',{name:'bad.jpg',mimeType:'image/jpeg',buffer:Buffer.from('broken')});await wait();assert(await p.isVisible('#toast'))
 await click('#discard')
 await p.close()
 console.log('Saved, compared, cut, cancelled, exported, imported, invalid upload OK')
 }
 assert.deepEqual(errors,[]);assert.deepEqual(failures,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
