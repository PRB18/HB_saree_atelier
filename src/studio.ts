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
  const key=3.65*card(2.53,.59,.47,.72)+1.85*card(1.99,.12,.29,.74),fill=.86*card(.65,.10,.30,.84)
  const edge=3.52*card(-.59,.37,.33,.86)+1.12*card(-2.39,.27,.32,.84)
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
 function setFitted(fitted:boolean){
  // The open fabric has its own softbox response in the warp shader.
  // Keep the measuring light neutral, with warmth at the edges on form.
  renderer.toneMapping=fitted?T.ACESFilmicToneMapping:T.NeutralToneMapping
  renderer.toneMappingExposure=fitted?.88:1
  scene.environmentIntensity=fitted?.58:1
  const rig=fitted?
   [[-5,3.7,3.2,2.06,0xffefdd],[3.6,2,-3,2.4,0xffe4ba],[1,1.5,4,.27,0xe2efff]]:
   [[-4.7,3.5,3.8,1.42,0xffffff],[3.5,2.1,-3.4,1.02,0xffffff],[2,1,4,.14,0xffffff]]
  rig.forEach(([x,y,z,power,tint],i)=>{
   const light=lights[i]
   light.position.set(x,y,z);light.intensity=power;light.color.setHex(tint)
  })
 }
 setFitted(false)
 return {setFitted,dispose(){scene.environment=null;env.dispose()}}
}

// A density print of the actual hem and train. The floor plane rotates
// together with the garment so the contact follows each pleat.
export function footprint(sheet:T.Mesh){
 const n=256,span=1.46
 const c=document.createElement('canvas');c.width=c.height=n
 const g=c.getContext('2d')!,p=sheet.geometry.getAttribute('position')
 g.fillStyle='#000'
 for(let j=0;j<p.count;j+=2){
  const y=p.getY(j)
  if(y>.08)continue
  g.globalAlpha=.135*Math.exp(-y*50)
  g.beginPath();g.arc(n*(.5+p.getX(j)/span),n*(.5-p.getZ(j)/span),3+54*y,0,2*Math.PI);g.fill()
 }
 const soft=document.createElement('canvas');soft.width=soft.height=n
 const brush=soft.getContext('2d')!
 for(const [radius,alpha] of [[15,.64],[5,.45],[1.5,.82]]){
  brush.globalAlpha=alpha;brush.filter='blur('+radius+'px)';brush.drawImage(c,0,0)
 }
 const map=new T.CanvasTexture(soft)
 const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.78,toneMapped:false,side:T.DoubleSide})
 const floor=new T.Mesh(new T.PlaneGeometry(span,span),mat)
 floor.rotation.x=-Math.PI/2;floor.position.y=.0002
 floor.scale.y=-1
 floor.renderOrder=-2
 return floor
}
