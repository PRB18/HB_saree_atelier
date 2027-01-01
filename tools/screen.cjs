const {chromium}=require('playwright'),path=require('path'),url=require('url')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
 for(const m of (process.argv[2]==='desk'?[false]:[false,true])){
 const p=await b.newPage({viewport:m?{width:390,height:844}:{width:1440,height:900},isMobile:m,hasTouch:m,reducedMotion:'reduce',offline:true})
 p.on('pageerror',e=>console.error(e.stack.slice(0,430)))
 p.on('console',e=>{if(e.type()==='error'||e.type()==='warning')console.error(e.text().slice(0,950))})
 await p.goto(url.pathToFileURL(path.resolve('dist/index.html')).href)
 await p.waitForSelector('.loading',{state:'hidden',timeout:60000})
 await p.waitForTimeout(1200)
 const snap=async n=>{await p.screenshot({path:'qa-output/'+(m?'sm':'lg')+n+'.png'});console.log(n,await p.locator('#scroll').evaluate(s=>[s.scrollHeight,s.clientHeight,s.scrollWidth,s.clientWidth]))}
 await snap('front')
 if(process.argv[3]==='edit'){
  if(m)await p.click('[data-act=customise]')
  await p.click('[data-tab=blouse]');await p.waitForTimeout(700);await snap('blouse')
  await p.click('[data-act=personal]');await p.waitForTimeout(500);await snap('edit')
 }
 await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
