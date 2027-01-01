import * as T from 'three'

// Analytic latitude/longitude HDR studio panorama in scene-linear light.
// Filtering once up front avoids cube captures or per-frame lighting passes.
export function studio(scene:T.Scene,renderer:T.WebGLRenderer){
 const w=256,h=w/2
 const pixels=new Uint16Array(w*h*4)
 const half=T.DataUtils.toHalfFloat
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const lon=2*Math.PI*((i+.5)/w-.5),lat=Math.PI*((j+.5)/h-.5)
  const card=(az:number,el:number,sx:number,sy:number)=>{
   const x=2*Math.sin((lon-az)/2)/sx,y=(lat-el)/sy
   return Math.exp(-x*x*x*x-y*y*y*y)
  }
  const ceiling=.083+.04*Math.sin(lat)+.83*card(.3,1.33,1.6,.46)
  const key=5.6*card(2.53,.59,.34,.69)+1.65*card(1.99,.12,.21,.74),fill=.73*card(.65,.10,.30,.84)
  const edge=5.4*card(-.59,.37,.26,.86)+1.42*card(-2.39,.27,.32,.84)
  const l=4*(j*w+i)
  pixels[l]=half(ceiling+key+fill+.93*edge)
  pixels[l+1]=half(ceiling+.985*key+fill+.975*edge)
  pixels[l+2]=half(ceiling+.95*key+fill+edge)
  pixels[l+3]=half(1)
 }
 const hdr=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.HalfFloatType)
 hdr.mapping=T.EquirectangularReflectionMapping;hdr.colorSpace=T.LinearSRGBColorSpace;hdr.needsUpdate=true
 const pmrem=new T.PMREMGenerator(renderer)
 const env=pmrem.fromEquirectangular(hdr)
 scene.environment=env.texture;pmrem.dispose();hdr.dispose()
 const lights=[new T.DirectionalLight(),new T.DirectionalLight(),new T.DirectionalLight()]
 scene.add(...lights)
 // A single soft key casts the hand, pallu and pleats onto the layers below.
 // Fit its shadow frustum to the rotating 1.7 m display, including the train.
 const shadow=lights[0].shadow
 const resolution=matchMedia('(pointer:coarse)').matches?1024:1536
 shadow.mapSize.set(resolution,resolution)
 Object.assign(shadow.camera,{left:-.94,right:.94,top:1.15,bottom:-1.15,near:4,far:10})
 shadow.camera.updateProjectionMatrix()
 shadow.normalBias=.0022
 shadow.bias=-.00016
 shadow.intensity=.72
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 let selected=0,direction=0,current=false
 function setFitted(fitted:boolean){
  current=fitted
  // The floating cloth needs a wider light frustum. Its moving folds
  // cast onto the silk behind them, including during the opening.
  lights[0].castShadow=true
  const extent=fitted?.94:3.25
  Object.assign(shadow.camera,{left:-extent,right:extent,top:fitted?1.15:extent,bottom:fitted?-1.15:-extent,near:fitted?4:.12,far:fitted?10:19})
  shadow.camera.updateProjectionMatrix()
  shadow.normalBias=fitted?.0022:.008
  shadow.bias=fitted?-.00016:-.00038
  shadow.intensity=fitted?.72:.48
  // The open fabric has its own softbox response in the warp shader.
  // Keep the measuring light neutral, with warmth at the edges on form.
  renderer.toneMapping=fitted?T.ACESFilmicToneMapping:T.NeutralToneMapping
  renderer.toneMappingExposure=fitted?.92:1
  scene.environmentIntensity=fitted?.43:1
  const rig=fitted?
   [[-4.6,4.8,3.9,2.75,0xfff1e4],[4.2,2.8,-2.5,2.62,0xffdbad],[1,1,4,.17,0xe0edff]]:
   [[-4.7,3.5,3.8,1.68,0xffffff],[3.5,2.1,-3.4,1.52,0xffdda4],[2,1,4,.11,0xffffff]]
  // Window, neutral, evening, bridal and high contrast studio.
  const setups=[
   [1,1,1,0xffecd7,0xffd7a2,.45,.99],
   [1.1,.62,2.45,0xf8fbff,0xf3f7ff,.64,1],
   [.64,1.04,.48,0xffc188,0xff9848,.23,.89],
   [1.24,1.13,1.77,0xffdeaf,0xffc992,.51,1.07],
   [1.3,.88,.1,0xfff8ed,0xcbdfff,.18,.95]
  ]
  const [a,b,c,key,rim,env,exp]=setups[selected]
  scene.environmentIntensity=env*(fitted?1:1.8)
  renderer.toneMappingExposure=exp
  rig[0][4]=key;rig[1][4]=rim
  rig[0][0]+=direction*.10
  rig[0][1]=selected===4?2.2:4.8
  rig.forEach(([x,y,z,power,tint],i)=>{
   const light=lights[i]
   light.position.set(x,y,z)
   if(!fitted)light.position.setLength(9)
   light.intensity=power*[a,b,c][i];light.color.setHex(tint)
  })
 }
 setFitted(false)
 return {setFitted,light(index:number,value:number){selected=index;direction=value;setFitted(current)},dispose(){scene.environment=null;shadow.dispose();env.dispose()}}
}

// A density print of the actual hem and train. The floor plane rotates
// together with the garment so the contact follows each pleat.
export function footprint(sheet:T.Mesh){
 const n=384,span=1.65
 const c=document.createElement('canvas');c.width=c.height=n
 const g=c.getContext('2d')!,p=sheet.geometry.getAttribute('position')
 g.fillStyle='#000'
 for(let j=0;j<p.count;j+=2){
  const y=p.getY(j)
  if(y>.08)continue
  g.globalAlpha=.47*Math.exp(-y*62)
  g.beginPath();g.arc(n*(.5+p.getX(j)/span),n*(.5-p.getZ(j)/span),5+65*y,0,2*Math.PI);g.fill()
 }
 const soft=document.createElement('canvas');soft.width=soft.height=n
 const brush=soft.getContext('2d')!
 for(const [radius,alpha] of [[24,.70],[9,.68],[2,.98]]){
  brush.globalAlpha=alpha;brush.filter='blur('+radius+'px)';brush.drawImage(c,0,0)
 }
 const map=new T.CanvasTexture(soft)
 const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.92,toneMapped:false,side:T.DoubleSide})
 const floor=new T.Mesh(new T.PlaneGeometry(span,span),mat)
 floor.rotation.x=-Math.PI/2;floor.position.y=.0002
 floor.scale.y=-1
 floor.renderOrder=-2
 return floor
}


// Soft wall projection plus a short reflection across the satin floor.
// Project a decimated silhouette from the live mesh instead of reading
// back the GPU framebuffer during drags. The light moves with the studio.
export function silkCast(canvas:HTMLCanvasElement){
 const ctx=canvas.getContext('2d')!,w=canvas.width,h=canvas.height
 const vp=new T.Matrix4(),point=new T.Vector3()
 let xs=new Float32Array(),ys=new Float32Array()
 let last=-1
 return (mesh:T.Mesh,camera:T.Camera,light:T.Vector3,zoom:number,room:boolean,now:number,moving:boolean)=>{
  if(zoom>1.7){canvas.hidden=true;return}
  if(moving&&!canvas.hidden&&now-last<50)return
  last=now;canvas.hidden=false
  const attr=mesh.geometry.getAttribute('position')
  const {cols,rows,sub}=mesh.userData.grid
  const stride=cols*sub+1
  if(xs.length!==cols+1){xs=new Float32Array(cols+1);ys=new Float32Array(cols+1)}
  vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld)
  const strength=1-T.MathUtils.smoothstep(zoom,1.03,1.7)
  ctx.clearRect(0,0,w,h)
  ctx.fillStyle='#1a0c05'
  ctx.globalAlpha=.26*strength
  for(let i=0;i<=cols;i++){
   let low=-Infinity
   for(let j=0;j<=rows;j++){
    point.fromBufferAttribute(attr,(i+j*stride)*sub).applyMatrix4(vp)
    const x=(1+point.x)*w*.5,y=(1-point.y)*h*.5
    if(y>low){low=y;xs[i]=x}
   }
   ys[i]=low
  }
  // Trace the two long boundaries in opposite order.
  ctx.beginPath()
  for(let i=0;i<=cols;i++){
   point.fromBufferAttribute(attr,i*sub).applyMatrix4(vp)
   ctx.lineTo((1+point.x)*w*.5-light.x*25,(1-point.y)*h*.5+light.y*18)
  }
  for(let i=cols;i>=0;i--){
   point.fromBufferAttribute(attr,(i+rows*stride)*sub).applyMatrix4(vp)
   ctx.lineTo((1+point.x)*w*.5-light.x*25,(1-point.y)*h*.5+light.y*18)
  }
  ctx.fill()
  if(!room)return
  const tint=(mesh.material as T.MeshPhysicalMaterial).color.getStyle()
  // Composite each pool once. The end-on and portrait views otherwise
  // stack many translucent patches onto the same few floor pixels.
  ctx.beginPath()
  for(let i=0;i<=cols;i++){
   const amount=T.MathUtils.clamp(ys[i]/h,.15,.9)
   const x=xs[i]-light.x*11,y=h*.842+amount*5
   ctx.moveTo(x+14,y)
   ctx.ellipse(x,y,14,3+amount*4,0,0,Math.PI*2)
  }
  ctx.globalAlpha=.16*strength;ctx.fillStyle='#250f04';ctx.fill()
  ctx.beginPath()
  for(let i=0;i<=cols;i++)ctx.rect(xs[i]-9,h*.924,18,15)
  ctx.globalAlpha=.078*strength;ctx.fillStyle=tint;ctx.fill()
  ctx.globalAlpha=1
 }
}
