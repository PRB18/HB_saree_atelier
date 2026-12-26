// Single loopback WebGL smoke test. The configurator is never modified.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const base = path.resolve(__dirname, '../..');
const three = path.resolve(process.env.THREE_ROOT || path.join(base, 'node_modules/three'));
const pageSource = `<!doctype html><script type="importmap">
{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}
</script><body style="margin:0"></body>`;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost').pathname;
  if (url === '/') {
    res.writeHead(200, {'Content-Type':'text/html'});
    return res.end(pageSource);
  }
  const file = url === '/Nivi.glb' ? path.join(base, 'studies/hbfall/Nivi.glb')
    : url.startsWith('/three/') && /^[/a-zA-Z0-9_.-]+$/.test(url) && !url.includes('..')
      ? path.join(three, url.slice(7)) : null;
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404);
    return res.end();
  }
  const types = {'.wasm':'application/wasm','.js':'text/javascript','.glb':'model/gltf-binary'};
  res.writeHead(200, {'Content-Type':types[path.extname(file)]});
  fs.createReadStream(file).pipe(res);
});

async function verify() {
  const T = await import('three');
  const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
  const {DRACOLoader} = await import('three/addons/loaders/DRACOLoader.js');
  const {RoomEnvironment} = await import('three/addons/environments/RoomEnvironment.js');
  const decoder = new DRACOLoader().setDecoderPath('/three/examples/jsm/libs/draco/gltf/');
  const loader = new GLTFLoader().setDRACOLoader(decoder);
  const model = (await loader.loadAsync('/Nivi.glb')).scene;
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
    (slots[mat.name] ||= new Set()).add(mat);
  });
  const expected = ['mannequin_body','blouse_body','blouse_trim','saree_body','saree_border','saree_pallu'];
  if (triangles >= 150000 || Object.keys(slots).length !== 6 || !expected.every(s => slots[s])) {
    throw Error('Unexpected geometry or slots ' + JSON.stringify([triangles,Object.keys(slots)]));
  }
  const width = 460, height = 660;
  const renderer = new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(width,height);
  document.body.appendChild(renderer.domElement);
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
  const blacks=[0xf9f2eb,0x211b1d,0x6d1224,0x21181b,0x74162c,0x8a2539];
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
  pattern.repeat.set(55,11.5);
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
  model.traverse(o=>{if(o.isMesh)o.geometry.dispose()});
  for(const list of Object.values(slots))for(const m of list)m.dispose();
  pattern.dispose(); room.dispose(); hdri.dispose(); pm.dispose(); decoder.dispose(); renderer.dispose();
  return {triangles,responses,changedPixels:results};
}
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let browser;
  try{
    browser=await chromium.launch({headless:true,channel:'chrome',
      args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
    const page=await browser.newPage();
    page.on('pageerror',e=>console.error(e.message));
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    console.log(await page.evaluate(verify));
  } finally {
    if(browser) await browser.close();
    server.close();
  }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
