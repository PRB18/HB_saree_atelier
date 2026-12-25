const fs=require('node:fs'),{resolve}=require('node:path')
module.exports=async(browser,dir,shots)=>{
 const page=await browser.newPage({viewport:{width:1440,height:960}})
 const sets=[...new Set(shots.map(s=>s.set))]
 const html=(title,content)=>`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><style>
 body{font:16px system-ui;color:#263733;background:#f9f8f4;margin:3vw}h1,h2{font:36px Georgia;margin:1.25em 0 .55em}h1{font-size:44px}
 section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:20px}
 a{color:inherit;text-decoration:none}img{display:block;width:100%;margin-bottom:6px}nav a{margin-right:1.4em}
 </style><h1>${title}</h1>${content}</html>`
 fs.writeFileSync(resolve(dir,'Review.html'),html('HB / Silk studies','<nav>'+sets.map(k=>'<a href="#'+k+'">'+k+'</a>').join('')+'</nav>'+sets.map(k=>'<h2 id="'+k+'">'+k+'</h2><section>'+shots.filter(s=>s.set===k).map(s=>'<a href="'+s.file+'"><img loading="lazy" src="'+s.file+'" alt="'+k+' '+s.angle+'">'+s.angle+'</a>').join('')+'</section>').join('')))
 const board=async(name,list,cols,w,h,mode)=>{
  const files=list.map(s=>({name:mode==='looks'?s.set:s.angle==='45'?'45°':s.angle,src:fs.readFileSync(resolve(dir,s.file)).toString('base64')}))
  const png=await page.evaluate(async({files,cols,w,h,mode})=>{
   const canvas=document.createElement('canvas'),g=canvas.getContext('2d')
   const pad=8,band=38
   canvas.width=cols*(w+pad)-pad;canvas.height=Math.ceil(files.length/cols)*(h+band)
   g.fillStyle='#f7f6f3';g.fillRect(0,0,canvas.width,canvas.height)
   g.font='16px Arial';g.textAlign='center';g.fillStyle='#20312e'
   for(let i=0;i<files.length;i++){
    const img=new Image();img.src='data:image/png;base64,'+files[i].src;await img.decode()
    const x=i%cols*(w+pad),y=Math.floor(i/cols)*(h+band)
    const sw=mode==='air'?1536:mode==='macro'?884:588,sh=sw*h/w
    const sx=mode==='air'?0:(950-sw)/2
    g.drawImage(img,sx,(mode==='air'?500:538)-sh/2,sw,sh,x,y,w,h)
    g.fillText(files[i].name,x+w/2,y+h+24)
   }
   return canvas.toDataURL().split(',')[1]
  },{files,cols,w,h,mode})
  fs.writeFileSync(resolve(dir,name+'.png'),Buffer.from(png,'base64'))
 }
 const dress=shots.filter(s=>s.set!=='Flight')
 await board('Silhouettes',dress.filter(s=>s.angle==='Front'),4,432,610,'looks')
 await board('Views',dress.filter(s=>!['Zari','Weave'].includes(s.angle)),5,280,396,'views')
 await board('Detail',dress.filter(s=>['Zari','Weave'].includes(s.angle)),2,625,425,'macro')
 await board('Floating',shots.filter(s=>s.set==='Flight'),3,590,221,'air')
 await page.close()
}
