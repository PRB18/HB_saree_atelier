// Capture the real viewer, offline, via the same orbit keys as the controls.
// node tools/flight-review.cjs <new review directory>
const {chromium}=require('playwright')
const fs=require('node:fs'),{resolve,join}=require('node:path'),{pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const dir=resolve(process.argv[2]||'qa-output/fabric')
fs.mkdirSync(dir,{recursive:true})
const W=1536,H=780
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:W,height:H},offline:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1000))})
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(pathToFileURL(resolve('dist/index.html')).href)
  await page.waitForSelector('.loading',{state:'hidden',timeout:25000})
  const act=name=>page.click('[data-act='+name+']',{timeout:5500})
  await act('cloth');await act('full')
  const items=[]
  const settle=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
  const pose=async(name,label,longitude=0,elevation=0,zoom=0)=>{
   await page.evaluate(([longitude,elevation,zoom])=>{
    const el=document.querySelector('#scene')
    const key=(key,n=1)=>{for(let i=0;i<n;i++)el.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))}
    key('Home');key('ArrowRight',longitude/22.5)
    key(elevation<0?'ArrowDown':'ArrowUp',Math.abs(elevation)/22.5)
    key('+',zoom)
   },[longitude,elevation,zoom])
   await settle()
   if(name==='pallu'){
    await page.selectOption('#preset','pallu')
    await page.waitForTimeout(360)
   }
   const measure=await page.evaluate(()=>{
    // Measure at capture resolution. A taut sheet projects much less area
    // end-on than the original deep folds, particularly at the plain cut.
    const c=document.createElement('canvas');c.width=1536;c.height=780
    const ctx=c.getContext('2d');ctx.drawImage(document.querySelector('#scene'),0,0,c.width,c.height)
    const b=ctx.getImageData(0,0,c.width,c.height).data
    let x0=c.width,x1=0,y0=c.height,y1=0,n=0
    for(let j=3;j<b.length;j+=4)if(b[j]>30){
     const k=j>>2,x=k%c.width,y=Math.floor(k/c.width)
     x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);n++
    }
    const top=x=>{for(let y=0;y<c.height;y++)if(b[(y*c.width+x)*4+3]>128)return y;return -1}
    // Sample the A2 crest and trough, then the rise to the right grip.
    return {x0,x1,y0,y1,n,drop:top(1024)-top(640),rise:top(1024)-top(1370)}
   })
   console.log(name,measure)
   const endOn=longitude%180===90
   assert(measure.n>(endOn?13000:32000),'Fabric missing at '+name)
   if(name!=='pallu')assert(measure.x0>5&&measure.y0>5&&measure.x1<W-6&&measure.y1<H-6,'Frame clipped at '+name)
   if(name==='orbit-0')assert(measure.drop>88&&measure.drop<105&&measure.rise>60&&measure.rise<83,'Expected Stage A2 wave')
   // The 1.254 m depth projects to about 319 px at 1536 / 6.04 px/m.
   if(name==='top'||name==='underside')assert(measure.y1-measure.y0>309&&measure.y1-measure.y0<330)
   if(endOn)assert(measure.x1-measure.x0>(zoom?130:108))
   const file=name+'.png'
   await page.screenshot({path:join(dir,file)})
   items.push({file,label})
  }
  for(let a=0;a<360;a+=45)await pose('orbit-'+a,a+'°'+({0:'   Front',90:'   Pallu end',180:'   Reverse',270:'   Body end'}[a]||''),a)
  await pose('top','Top',0,90)
  await pose('underside','Underside',0,-90)
  await pose('edge','Edge   /   Pallu end at 120%',90,0,1)
  await pose('pallu','Pallu   /   Bound fringe')
  await pose('orbit-337.5','337.5°   /   Near front',337.5)
  await page.selectOption('#preset','detail')
  await page.mouse.move(W*.25,H*.5);await page.mouse.down()
  await page.mouse.move(W*6,H*.5,{steps:5});await page.mouse.up()
  await settle()
  await page.screenshot({path:join(dir,'fringe.png')})
  items.push({file:'fringe.png',label:'Knot line and free strands'})
  // Capture a real release and its settled pose at the same orientation.
  await act('reset')
  await act('pause')
  await page.mouse.move(W*.42,H*.47)
  await page.mouse.down()
  await page.mouse.move(W*.54,H*.56,{steps:10})
  await page.mouse.up()
  await settle()
  const release=await page.screenshot({path:join(dir,'release.png')})
  items.push({file:'release.png',label:'Release'})
  await page.waitForTimeout(7300)
  const rest=await page.screenshot({path:join(dir,'rest.png')})
  items.push({file:'rest.png',label:'At rest'})
  assert(!release.equals(rest),'Release should excite the free cloth')
  assert.deepEqual(errors,[])
  fs.writeFileSync(join(dir,'Review.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>HB · Fabric review</title><style>body{margin:4vw auto;max-width:1550px;padding:0 4vw;background:#f8f6f0;color:#123b35;font:16px system-ui}h1{font:normal clamp(32px,4vw,64px) Georgia;margin:.35em 0}a{color:inherit;text-underline-offset:4px}main{margin:2em 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,520px),1fr));gap:26px 12px}figure{margin:0}img{display:block;width:100%;margin-bottom:10px}small{letter-spacing:.16em}figcaption{padding:.15em 0}</style>
  <small>HB &nbsp; / &nbsp; SAREE ATELIER</small><h1>Suspended silk</h1>
  <p>Banarasi · Peacock teal · Buti · Classic gold &nbsp; | &nbsp; 5.50 × 1.15 m</p>
  <p>Open any image at full size. <a href="Atelier.html">Try the interactive viewer</a></p>
  <main>${items.map(({file,label})=>'<figure><a href="'+file+'"><img alt="'+label+'" src="'+file+'"></a><figcaption>'+label+'</figcaption></figure>').join('')}</main></html>`)
  fs.copyFileSync('dist/index.html',join(dir,'Atelier.html'))
  // Contact sheets use only uncropped screenshots and labels.
  const board=await browser.newPage()
  await board.goto(pathToFileURL(join(dir,'Review.html')).href)
  for(const [name,indices,cols] of [
    ['Orbit',[0,1,2,3,4,5,6,7],2],['Profiles',[8,9,10,11],2],
    ['Nine views',[0,1,2,3,4,5,6,7,12],3]]){
   const data=await board.evaluate(async([indices,cols])=>{
    const w=cols===3?580:740,h=cols===3?295:376,g=12,bar=41
    const c=document.createElement('canvas')
    c.width=(w+g)*cols+g;c.height=g+(h+bar)*indices.length/cols
    const ctx=c.getContext('2d')
    ctx.fillStyle='#f8f6f0';ctx.fillRect(0,0,c.width,c.height)
    ctx.font='18px Segoe UI, sans-serif';ctx.fillStyle='#123b35'
    ctx.imageSmoothingQuality='high'
    for(let i=0;i<indices.length;i++){
     const el=document.querySelectorAll('figure')[indices[i]],image=el.querySelector('img')
     await image.decode()
     const x=g+(i%cols)*(w+g),y=g+Math.floor(i/cols)*(h+bar)
     ctx.drawImage(image,x,y,w,h);ctx.fillText(el.querySelector('figcaption').innerText,x+4,y+h+26)
    }
    document.body.replaceChildren(c)
    document.body.style.cssText='margin:0;padding:0;max-width:none'
    return [c.width,c.height]
   },[indices,cols])
   await board.setViewportSize({width:data[0],height:data[1]})
   await board.screenshot({path:join(dir,name+'.png')})
   await board.reload()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
