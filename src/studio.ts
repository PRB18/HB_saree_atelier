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
  const ceiling=.105+.052*Math.sin(lat)+1.15*card(.3,1.33,1.6,.46)
  const key=3.15*card(2.44,.53,.31,.61)+3.55*card(1.919,.12,.156,.67),fill=1.75*card(.65,.10,.24,.74)
  const edge=4.7*card(-.49,.37,.24,.71)+1.6*card(-2.39,.27,.28,.84)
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
 for(const [x,y,z,power] of [[-3.4,4.1,4.7,1.7],[3.8,1.2,-2.9,1.56],[3,1.8,3.1,.175]]){
  const light=new T.DirectionalLight(0xffffff,power);light.position.set(x,y,z);scene.add(light)
 }
 return ()=>{scene.environment=null;env.dispose()}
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
