import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const data=p=>read(p).toString('base64')
// Keep the compressed mannequin and its decoder available without a network.
const decoder=Object.fromEntries(['draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'].map(file=>[
 file,'data:application/octet-stream;base64,'+data('node_modules/three/examples/jsm/libs/draco/gltf/'+file)
]))
const result=await build({loader:{'.npy':'binary'},define:{__DRACO__:JSON.stringify(decoder)},entryPoints:['src/main.ts'],bundle:true,write:false,format:'iife',minify:true,target:'es2022',legalComments:'inline'})
let css=read('src/app.css','utf8')+'\n'+read('src/couture.css','utf8')
css=css.replace('@room@','data:image/png;base64,'+data('assets/salon.png'))
for(const backdrop of ['velvet','ivory','silks']){
 css=css.replace('@'+backdrop+'@','data:image/webp;base64,'+data('assets/'+backdrop+'.webp'))
}
for (const [key,file] of Object.entries({sans:'-variable/dm-sans/files/dm-sans-latin-wght-normal',display:'/cormorant-garamond/files/cormorant-garamond-latin-500-normal',bold:'/cormorant-garamond/files/cormorant-garamond-latin-600-normal'})){
 css=css.replace('@'+key+'@','data:font/woff2;base64,'+data('node_modules/@fontsource'+file+'.woff2'))
}
let html=read('src/index.html','utf8').replace('/*CSS*/',()=>css)
html=html.replace('@fitting@',()=>gzipSync(read('studies/hbfall/Couture.glb')).toString('base64'))
html=html.replace('/*JS*/',()=>result.outputFiles[0].text.replaceAll('</script','<\\/script'))
const legal='Google Draco decoder, Apache License 2.0\n'+read('assets/Apache-2.0.txt','utf8')+'\n'+['three','@fontsource-variable/dm-sans','@fontsource/cormorant-garamond'].map(x=>x+'\n'+read('node_modules/'+x+'/LICENSE','utf8')).join('\n')
mkdirSync('dist',{recursive:true});write('dist/index.html',html+'\n<!--\n'+legal.replaceAll('--','—')+'\n-->'); console.log('Built offline atelier',html.length)
