// Display the five unaltered Cycles frames with orientation labels.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path')
;(async()=>{
 const dir=path.resolve('qa-output',process.argv[2])
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try {
  const page=await browser.newPage()
  const check=process.argv[3]==='checker'
  const views=check?['check-front','check-back']:['front','angle','left','right','back']
  const png=await page.evaluate(async ({images,views})=>{
   const frames=await Promise.all(images.map(async bytes=>{
    const img=new Image();img.src='data:image/png;base64,'+bytes;await img.decode();return img
   }))
   const w=frames[0].width,h=frames[0].height,gap=Math.round(w*.012),band=Math.round(h*.062)
   const canvas=document.createElement('canvas')
   canvas.width=views.length*w+(views.length-1)*gap;canvas.height=h+band
   const g=canvas.getContext('2d')
   g.fillStyle='#efefee';g.fillRect(0,0,canvas.width,canvas.height)
   g.fillStyle='#373738';g.font=Math.round(band*.31)+'px Arial';g.textAlign='center'
   frames.forEach((img,i)=>{
     g.drawImage(img,i*(w+gap),0)
     g.fillText(views[i].startsWith('check-')?views[i].slice(6).toUpperCase()+'   /   50 mm':i===1?'45°':views[i].toUpperCase(),i*(w+gap)+w/2,h+.63*band)
   })
   return canvas.toDataURL()
  },{views,images:views.map(key=>fs.readFileSync(path.join(dir,key+'.png')).toString('base64'))})
  fs.writeFileSync(path.join(dir,check?'checker.png':'review.png'),Buffer.from(png.split(',')[1],'base64'))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
