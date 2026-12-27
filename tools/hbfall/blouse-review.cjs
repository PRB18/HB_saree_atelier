// Build a review-only camera around the production viewer. Only visibility
// and projection change. Reuse its exact GLB bytes, lights and handloom.
const {buildSync}=require('esbuild')
const {readFileSync:read,writeFileSync:write}=require('node:fs')
const {resolve,join}=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const root=process.env.FIG
const html=read('dist/index.html','utf8')
const decoder=Object.fromEntries(['draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'].map(file=>[
 file,'data:application/octet-stream;base64,'+read('node_modules/three/examples/jsm/libs/draco/gltf/'+file).toString('base64')
]))
const hook=`
 window.plate=(angle,mode,close=false)=>{
  const isolated=mode!=='dressed'
  dress.traverse(o=>{
   if(o.name==='Saree')o.visible=!isolated
   if(o instanceof T.Mesh){
    const m=o.material
    o.visible=!(isolated&&m===textile.fittedSheet.material)
    if(o.name==='Porcelain_form')o.visible=mode!=='alone'
    if(o.parent===dress&&o.name!=='Porcelain_form'&&o.name!=='Tailoring_seams'&&o.name!=='Raised_paisleys')o.visible=!isolated
   }
  })
  floor.visible=false
  const span=close?.375:mode==='alone'?.455:.72
  const w=close?1250:mode==='alone'?1440:1200,h=close?1140:mode==='alone'?1040:1280
  renderer.setPixelRatio(1);renderer.setSize(w,h,false)
  dress.position.set(0,0,0)
  stage.rotation.set(0,0,0)
  const target=new T.Vector3(0,close?1.483:mode==='alone'?1.477:1.425,0)
  const dir=new T.Vector3(Math.sin(angle),0,Math.cos(angle))
  camera.position.copy(target).addScaledVector(dir,5.)
  camera.up.set(0,1,0);camera.lookAt(target)
  camera.top=span/2;camera.bottom=-span/2;camera.right=span*w/h/2;camera.left=-camera.right
  camera.updateProjectionMatrix()
  renderer.render(scene,camera)
  return canvas.toDataURL()
 }
`
const source=read('src/view.ts','utf8').replace(' return {update,action,dispose,stats:',hook+' return {update,action,dispose,stats:')
const bundle=buildSync({stdin:{contents:source+'\nwindow.inspectViewer=viewer',loader:'ts',resolveDir:resolve('src')},
 define:{__DRACO__:JSON.stringify(decoder)},bundle:true,write:false,format:'iife',minify:true,target:'es2022'}).outputFiles[0].text
const embedded=['silk','fitting'].map(k=>html.match(new RegExp('<script[^>]*id="'+k+'"[^>]*>[^<]+</script>'))[0])
const doc=join(root,'plates.html')
write(doc,'<!doctype html><meta charset="utf-8"><div><div id="view" style="width:800px;height:900px"><div class="shadow"></div><canvas></canvas></div></div><button data-act="detail"><span></span></button><div id="dragHint"></div><select id="preset"><option value="corner"></option></select>'+embedded.join('')+'<script>'+bundle.replaceAll('</script','<\\/script')+'</script>')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,1000));console.error(errors.at(-1))}})
  await page.goto(pathToFileURL(doc).href)
  await page.evaluate(async()=>{
   window.viewer=await window.inspectViewer(document.querySelector('#view'),()=>{},()=>{})
   window.viewer.update({design:{fabric:0,colour:'#13615d',motif:0,zari:0,border:1,pallu:0,blouse:0,
     dyes:{Blouse:'#f5dfb7',Border:'#eab965',Embroidery:'#892e3e',Tassels:'#91293b'}}},true)
   await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
  })
  for(const mode of ['alone','form','dressed']){
   for(const [name,yaw] of [['front',0],['left',1],['back',2],['right',-1],['close',2]]){
    const url=await page.evaluate(args=>window.plate(...args),[yaw*Math.PI/2,mode,name==='close'])
    write(join(root,mode+'-'+name+'.png'),Buffer.from(url.split(',')[1],'base64'))
   }
  }
  await page.evaluate(()=>window.viewer.dispose())
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
