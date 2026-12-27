// Isolate only the canvas and ground shadow for the plates. Do not override
// any production camera, lighting, colour, material, or model settings.
const {chromium}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs')
const {join,resolve}=require('node:path'),{pathToFileURL}=require('node:url')
const {gunzipSync}=require('node:zlib')
const root=process.env.FIG
const id=process.argv[2]||'after',before=id==='before'
const url=resolve(before?join(root,'before.html'):'dist/index.html')
const glb=fs.readFileSync(before?join(root,'Before.glb'):'studies/hbfall/Nivi.glb')
const meta=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)))
assert(meta.extensionsRequired.includes('KHR_draco_mesh_compression'))
assert(meta.extensionsRequired.includes('EXT_texture_webp'))
const names=['Banarasi','Kanjivaram','Chanderi','Organza']
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader']})
 try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:1440,height:1100},deviceScaleFactor:1.25,offline:true,reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,1400));console.error(errors.at(-1))}})
  await page.goto(pathToFileURL(url).href)
  await page.waitForSelector('.loading',{state:'hidden',timeout:35000})
  const bytes=Buffer.from(await page.textContent('#fitting'),'base64')
  assert(gunzipSync(bytes).equals(glb))
  await page.click('[data-act=form]')
  const canvas=page.locator('#scene')
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))))
  await settle()
  const path=name=>join(root,id+'-'+name+'.png')
  await page.screenshot({path:path('desktop')})
  await page.addStyleTag({content:'#viewtop,.controls,#closeups{visibility:hidden!important}#scene{outline:none!important}'})
  async function shot(name){
   await settle()
   const bounds=await canvas.evaluate(c=>{
    const t=document.createElement('canvas')
    t.width=c.width;t.height=c.height
    const g=t.getContext('2d')
    g.drawImage(c,0,0)
    const pixels=g.getImageData(0,0,c.width,c.height).data
    let l=c.width,r=0,b=0,a=c.height
    for(let i=3;i<pixels.length;i+=4)if(pixels[i]>150){
     const x=(i>>2)%c.width,y=Math.floor((i>>2)/c.width)
     l=Math.min(x,l);r=Math.max(x,r);a=Math.min(a,y);b=Math.max(b,y)
    }
    return [l,a,c.width-r,c.height-b,Math.round((b-a+1)*1000/c.height)/10]
   })
   console.log(name,bounds)
   assert(bounds.slice(0,4).every(value=>value>0),'model cropped in '+name)
   if(!before)assert(bounds[4]>=89&&bounds[4]<=92,'unexpected framing')
   await page.locator('#view').screenshot({path:path(name)})
   return bounds
  }
  const yaw=async n=>{for(let i=0;i<Math.abs(n);i++)await canvas.press(n<0?'ArrowLeft':'ArrowRight')}
  await shot('front')
  await yaw(-1);await shot('angle')
  await yaw(-3);await shot('side')
  await yaw(-4);await shot('back')
  await yaw(-4);await shot('opposite')
  await canvas.press('Home')
  if(!process.env.QUICK){
   for(let i=0;i<4;i++){
    await page.click('[data-key=fabric][data-val="'+i+'"]')
    await shot(names[i])
   }
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
