const {chromium}=require('playwright'),fs=require('node:fs')
const {resolve}=require('node:path'),{pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome',args:['--disable-background-networking','--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1440,height:940},reducedMotion:'reduce',offline:true})
  page.on('console',m=>{if(m.type()!=='debug')console.log(m.text().slice(0,2600))})
  page.on('pageerror',e=>console.log(e))
  const path='qa-output/'+process.argv[2]
  fs.mkdirSync(path,{recursive:true})
  await page.goto(pathToFileURL(resolve('dist/index.html')).href)
  await page.waitForSelector('.loading',{state:'hidden',timeout:30000})
  const shot=async n=>{await page.waitForTimeout(240);await page.screenshot({path:path+'/'+n+'.png'})}
  const tap=async k=>page.click('[data-act='+k+']',{timeout:6000})
  console.log(await page.evaluate(()=>{let gl=document.querySelector('#scene').getContext('webgl2');return gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}))
  await shot('open');await tap('form');await shot('front')
  await page.locator('#scene').focus()
  for(let i=0;i<8;i++){await page.keyboard.press('ArrowRight');if(i===1)await shot('angle')}
  await shot('back')
  for(const detail of ['border','detail','pallu']){await page.selectOption('#preset',detail);await shot(detail)}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
