// Single loopback WebGL smoke test. The configurator is never modified.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const base = path.resolve(__dirname, '../..');
const three = path.resolve(process.env.THREE_ROOT || path.join(base, 'node_modules/three'));
const {transformSync}=require(path.resolve(three,'../esbuild'));
const clientLoader=transformSync(fs.readFileSync(path.join(base,'src/model-loader.ts'),'utf8'),
  {loader:'ts',format:'esm',target:'es2022'}).code;
const pageSource = `<!doctype html><script type="importmap">
{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}
</script><style>
body{margin:0;color:#292927;background:#f9f8f4;font:16px 'Segoe UI',sans-serif}
header,footer,section{display:flex;align-items:center;padding:0 36px;gap:24px}
header{height:82px;border-bottom:1px solid #ddd9d4}
header strong{font:32px Georgia,serif}
header span,footer span{color:#615e59}
header div{margin-left:auto;display:flex;gap:8px}
button{font:inherit;padding:9px 18px;background:transparent;border:1px solid #ccc7c2;border-radius:6px;color:#353432}
button[aria-pressed=true]{background:#34332f;border-color:#34332f;color:white}
canvas{display:block}
section{height:70px;padding:0;gap:0;background:#f5f4f0;border-bottom:1px solid #d8d5ce}
section div{flex:1;display:flex;justify-content:center;align-items:center;gap:8px}
i{height:18px;width:18px;border:1px solid #0001;border-radius:50%;display:inline-block}b{margin:0 6px;font-weight:500}
footer{height:55px;font-size:14px;letter-spacing:.2px}
footer span:last-child{margin-left:auto}
</style><body><header><strong>Nivi.glb</strong><span>Material preview</span>
<div><button>Plain</button><button>Woven</button><button>Compare</button><button>Elbows</button><button>Left shoulder</button></div></header>
<main></main><section></section><footer></footer></body>`;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost').pathname;
  if (url === '/') {
    res.writeHead(200, {'Content-Type':'text/html'});
    return res.end(pageSource);
  }
  if(url==='/model-loader.js'){
    res.writeHead(200,{'Content-Type':'text/javascript'});
    return res.end(clientLoader);
  }
  const file = url === '/Nivi.glb' ? path.join(base, 'studies/hbfall/Nivi.glb')
    : url === '/live.png' && process.env.FIG ? path.join(process.env.FIG,'live.png')
    : url.startsWith('/three/') && /^[/a-zA-Z0-9_.-]+$/.test(url) && !url.includes('..')
      ? path.join(three, url.slice(7)) : null;
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404);
    return res.end();
  }
  const types = {'.png':'image/png','.wasm':'application/wasm','.js':'text/javascript','.glb':'model/gltf-binary'};
  res.writeHead(200, {'Content-Type':types[path.extname(file)]});
  fs.createReadStream(file).pipe(res);
});

async function verify() {
  const T = await import('three');
  const {loadModel}=await import('/model-loader.js');
  const {RoomEnvironment}=await import('three/addons/environments/RoomEnvironment.js');
  const result=await loadModel('/Nivi.glb',{path:'/three/examples/jsm/libs/draco/gltf/'});
  const g=result.parser.json;
  if(!g.extensionsRequired.includes('KHR_draco_mesh_compression') ||
     !g.extensionsRequired.includes('EXT_texture_webp') ||
     !g.meshes.every(m=>m.primitives.every(p=>p.extensions.KHR_draco_mesh_compression)) ||
     !g.textures.every(t=>t.extensions.EXT_texture_webp && t.source===undefined) ||
     !g.images.every(im=>im.mimeType==='image/webp')) throw Error('Expected the compressed GLB');
  const model=result.scene;
  document.querySelector('header span').textContent='Draco  /  WebP';
  const slots = {};
  let triangles = 0;
  model.traverse(m => {
    if (!m.isMesh) return;
    const g = m.geometry, mat = m.material;
    triangles += (g.index || g.attributes.position).count / 3;
    if (!g.attributes.uv || !g.attributes.uv1 || !g.attributes.normal) throw Error(m.name);
    if (mat.color.getHex() !== 0xffffff || mat.map || mat.aoMap?.channel !== 1) throw Error(mat.name);
    if (mat.name.startsWith('saree_') && (!mat.sheen || !mat.normalMap || mat.side !== T.DoubleSide))
      throw Error('Silk material missing ' + mat.name);
    if(mat.aoMap.image.width!==2048 || mat.aoMap.image.height!==2048 ||
       (mat.normalMap && (mat.normalMap.image.width!==2048 || mat.normalMap.image.height!==2048)))
      throw Error('Invalid WebP maps');
    (slots[mat.name] ||= new Set()).add(mat);
  });
  const expected = ['mannequin_body','blouse_body','blouse_trim','saree_body','saree_border','saree_pallu'];
  if (triangles >= 150000 || Object.keys(slots).length !== 6 || !expected.every(s => slots[s])) {
    throw Error('Unexpected geometry or slots ' + JSON.stringify([triangles,Object.keys(slots)]));
  }
  const width = 460, height = 660;
  const renderer = new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(width,height);
  document.querySelector('main').appendChild(renderer.domElement);
  const scene = new T.Scene();
  const room = new RoomEnvironment(), pm = new T.PMREMGenerator(renderer);
  const hdri = pm.fromScene(room,0.05);
  scene.environment = hdri.texture;
  scene.background = new T.Color(0xbbbbbb);
  scene.add(model);
  const key = new T.DirectionalLight(0xfff4e6,1.7);
  key.position.set(-2,3,4);
  scene.add(key);
  const camera = new T.PerspectiveCamera(27,width/height,0.01,40);
  const gl = renderer.getContext();
  function render(back) {
    camera.position.set(.12,1.19,back ? -4.35 : 4.35);
    camera.lookAt(.12,.86,0);
    renderer.render(scene,camera);
    const array = new Uint8Array(width*height*4);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,array);
    if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL error');
    return array;
  }
  const paint = (cols,tex) => expected.forEach((name,i)=>{
    slots[name].forEach(m=>{
      m.color.setHex(cols[i]);
      m.map = i ? tex : null;
      m.needsUpdate = true;
    });
  });
  const blacks=[0xe1d9ce,0x211b1d,0x6d1224,0x21181b,0x74162c,0x8a2539];
  const creams=[0xe0dace,0xe8d7b4,0xcb9547,0xf1e4c7,0xd3a153,0x996a28];
  const fabric = document.createElement('canvas');
  fabric.width=fabric.height=64;
  const ctx=fabric.getContext('2d');
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,64,64);
  ctx.fillStyle='#243439'; ctx.fillRect(0,0,32,32); ctx.fillRect(32,32,32,32);
  const pattern = new T.CanvasTexture(fabric);
  pattern.flipY=false;
  pattern.colorSpace=T.SRGBColorSpace;
  pattern.wrapS=pattern.wrapT=T.RepeatWrapping;
  pattern.repeat.set(55,22);
  const diff=(a,b)=>a.reduce((n,v,i)=>n+(i%4===0 && Math.abs(v-b[i])>8 ? 1:0),0);
  const results=[];
  for(const back of [false,true]){
    paint(blacks,null);
    const a=render(back);
    paint(creams,null);
    const b=render(back);
    paint(creams,pattern);
    const c=render(back);
    paint(blacks,null);
    const d=render(back);
    const counts = [diff(a,b),diff(b,c),diff(a,d)];
    if(counts[0]<5000 || counts[1]<2000 || counts[2]>10) throw Error('Swap failed '+counts);
    results.push(counts);
  }
  const responses={};
  for(const name of expected){
    const back=name==='saree_pallu';
    paint(creams,null);
    const base=render(back);
    for(const m of slots[name])m.color.setHex(0x152544);
    const color=diff(base,render(back));
    for(const m of slots[name]){
      m.color.setHex(creams[expected.indexOf(name)]);
      m.map=pattern;
      m.needsUpdate=true;
    }
    const repeat=diff(base,render(back));
    if(!color || !repeat) throw Error('Unresponsive slot '+name);
    responses[name]=[color,repeat];
  }
  // Keep the actual GLB and renderer alive until the browser screenshot.
  // Changes apply to individual material uniforms on the same decoded meshes.
  const cloth=await new T.TextureLoader().loadAsync('/live.png');
  const buf=document.createElement('canvas');
  buf.width=buf.height=2048;
  const tc=buf.getContext('2d');
  tc.drawImage(cloth.image,0,0);
  const pixel=tc.getImageData(0,0,2048,2048);
  for(let i=0;i<pixel.data.length;i+=4){
    const val=255-135*pixel.data[i]/255;
    pixel.data[i]=pixel.data[i+1]=pixel.data[i+2]=val;
  }
  tc.putImageData(pixel,0,0);
  const brocade=new T.CanvasTexture(buf);
  brocade.flipY=false;
  brocade.colorSpace=T.SRGBColorSpace;
  brocade.anisotropy=4;
  const w=552,h=865;
  renderer.setSize(w*3,h);
  renderer.setScissorTest(true);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.02;
  scene.background=new T.Color(0xe5e3df);
  scene.environmentIntensity=.68;
  key.intensity=1.28;
  key.position.set(-.95,5,1.75);
  const fill=new T.DirectionalLight(0xfffbf5,.82);
  fill.position.set(1,2,-3.2);
  scene.add(fill);
  key.shadow.radius=7;
  key.castShadow=true;
  key.shadow.mapSize.set(768,768);
  Object.assign(key.shadow.camera,{left:-1.5,right:1.5,top:2,bottom:-.9,near:.5,far:9});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias=.0008;
  key.shadow.bias=-.00018;
  model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  const floor=new T.Mesh(new T.PlaneGeometry(8,8),new T.ShadowMaterial({opacity:.10}));
  floor.rotation.x=-Math.PI/2;
  floor.position.y=-.0004;
  floor.receiveShadow=true;
  scene.add(floor);
  const swatches=[blacks,creams,[0xf4eee4,0xe2dfda,0xb1a699,0xe9e6df,0xc9c2b9,0xf4f3f2]];
  const descriptions=['Black & maroon','Ivory & gold','UV checker'];
  const buttons=Array.from(document.querySelectorAll('button'));
  const labels=document.querySelector('section');
  document.querySelector('footer').innerHTML='<span>Three.js r'+T.REVISION+'  /  WebGL 2</span><span>'+
    triangles.toLocaleString('en-US')+' triangles</span><span>'+Object.keys(responses).length+
    ' of 6 slots responded to colour and pattern changes</span>';
  function draw(mode){
    labels.replaceChildren();
    buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(mode===n)));
    const count=mode===4 ? 1 : mode===3 ? 2 : 3;
    const pane=3*w/count;
    for(let n=0;n<count;n++){
      const palette=swatches[mode>=3 ? 0 : n];
      paint(palette,null);
      if(mode===1 || mode===2){
        for(const slot of expected.slice(3))for(const m of slots[slot]){
          if(n===2 && mode===2)m.map=pattern;
          else if(n===1 || mode===1)m.map=brocade;
          m.needsUpdate=true;
        }
      }
      const div=document.createElement('div');
      for(const tint of palette.slice(3,5)){
        const dot=document.createElement('i');
        dot.style.background='#'+tint.toString(16).padStart(6,'0');div.append(dot);
      }
      const tag=document.createElement('b');
      tag.textContent=mode===4?'Left shoulder':mode===3?['Right elbow','Left elbow'][n]:
        n===2 && mode!==2 ? 'Neutral' : descriptions[n];
      div.append(tag);
      labels.append(div);
      const a=[.39,Math.PI,0][n];
      camera.aspect=pane/h;
      camera.updateProjectionMatrix();
      camera.position.set(.147+4.18*Math.sin(a),1.253,-.054+4.18*Math.cos(a));
      camera.lookAt(.147,.855,-.054);
      if(mode===3){
        const center=n===0 ? new T.Vector3(-.219,1.311,.034) : new T.Vector3(.221,1.346,.118);
        const offset=n===0 ? new T.Vector3(-.355,.035,.584) : new T.Vector3(.422,.095,.526);
        camera.position.copy(center).add(offset);
        camera.lookAt(center);
      }else if(mode===4){
        const center=new T.Vector3(.147,1.611,.036);
        camera.position.copy(center).add(new T.Vector3(.416,.164,.496));
        camera.lookAt(center);
      }
      renderer.setViewport(n*pane,0,pane,h);
      renderer.setScissor(n*pane,0,pane,h);
      renderer.render(scene,camera);
    }
    if(gl.getError()!==gl.NO_ERROR) throw Error('Comparison rendering failed');
  }
  buttons.forEach((b,n)=>b.onclick=()=>draw(n));
  draw(0);
  window.releasePreview=()=>{
  floor.geometry.dispose();floor.material.dispose();cloth.dispose();brocade.dispose();
  model.traverse(o=>{if(o.isMesh)o.geometry.dispose()});
  for(const list of Object.values(slots))for(const m of list)m.dispose();
  pattern.dispose(); room.dispose(); hdri.dispose(); pm.dispose(); renderer.dispose();
  };
  return {triangles,responses,changedPixels:results};
}
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let browser;
  try{
    browser=await chromium.launch({headless:true,channel:'chrome',
      args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
    const page=await browser.newPage({viewport:{width:1656,height:1074}});
    page.on('pageerror',e=>console.error(e.message));
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    console.log(await page.evaluate(verify));
    await page.getByRole('button',{name:'Woven'}).click();
    await page.getByRole('button',{name:'Compare'}).click();
    await page.locator('button[aria-pressed=true]',{hasText:'Compare'}).waitFor();
    for(const [name,file] of [['Compare','WebGL'],['Elbows','Elbows'],['Left shoulder','Left-Shoulder']]){
      if(name!=='Compare')await page.getByRole('button',{name}).click();
      await page.locator('button[aria-pressed=true]',{hasText:name}).waitFor();
      await page.screenshot({path:path.join(base,'studies/hbfall/Nivi-'+file+'.png')});
    }
    await page.evaluate(()=>window.releasePreview());
  } finally {
    if(browser) await browser.close();
    server.close();
  }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
