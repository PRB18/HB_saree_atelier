import * as T from 'three'
import {zones,type Personal} from './personal'

// A single padded atlas. Repositioning artwork changes uniforms only.
// Artwork coordinates are metres on the flat cut, before camera or wind.
const stride=512,pad=6
// Convert from the continuous 5.5 m cutting chart to the low-distortion
// fitted chart at the same point. The shoulder pleats compress the two axes
// very differently, so printing a circle on the raw bake would shear it.
function fittedAnchor(g:T.BufferGeometry,x:number,y:number,out:T.Vector2){
 const uv=g.getAttribute('uv'),fit=g.getAttribute('loomUV'),index=g.index!
 let near=Infinity
 for(let i=0;i<index.count;i+=3){
  const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
  const u=uv.getX(a),v=uv.getY(a),du=x/5.5-u,dv=y/1.15-v
  const dist=du*du+dv*dv
  if(dist<near){near=dist;out.set(fit.getX(a)*5.5,fit.getY(a)*2.2)}
  if(Math.abs(du)>.04||Math.abs(dv)>.1)continue
  const bx=uv.getX(b)-u,by=uv.getY(b)-v,cx=uv.getX(c)-u,cy=uv.getY(c)-v,det=bx*cy-by*cx
  if(Math.abs(det)<1e-12)continue
  const s=(du*cy-dv*cx)/det,t=(dv*bx-du*by)/det
  if(s<0||t<0||s+t>1)continue
  out.set(((1-s-t)*fit.getX(a)+s*fit.getX(b)+t*fit.getX(c))*5.5,
   ((1-s-t)*fit.getY(a)+s*fit.getY(b)+t*fit.getY(c))*2.2)
  return
 }
}
export function artAtlas(redraw:()=>void){
 const surface=document.createElement('canvas')
 surface.width=surface.height=stride*4
 const ctx=surface.getContext('2d')!
 const texture=new T.CanvasTexture(surface)
 texture.flipY=false;texture.colorSpace=T.SRGBColorSpace
 texture.anisotropy=4
 const layouts=zones.map(()=>new T.Vector4()),style=zones.map(()=>new T.Vector4()),threads=zones.map(()=>new T.Color())
 const anchors=[new T.Vector2(),new T.Vector2()],anchorKeys=['','']
 const uniforms={artAnchor:{value:anchors},artAtlas:{value:texture},artLayout:{value:layouts},artStyle:{value:style},artDye:{value:threads},artFocus:{value:-1}}
 const sources=zones.map(()=>''),ready=zones.map(()=>false)
 const pending=new Set<Promise<void>>()
 let disposed=false
 function update(design:Personal,cloth:T.BufferGeometry){
  zones.forEach((_,i)=>{
   const art=design.pieces?.[i]
   const src=art?.src||''
   if(src!==sources[i]){
    ready[i]=false;sources[i]=src
    const x=i%4*stride,y=Math.floor(i/4)*stride
    ctx.clearRect(x,y,stride,stride)
    if(src){
     const img=new Image()
     img.src=src
     const load=img.decode().then(()=>{
      if(disposed||sources[i]!==src)return
      ctx.drawImage(img,x+pad,y+pad,stride-2*pad,stride-2*pad)
      ready[i]=true;texture.needsUpdate=true
      layouts[i].z=Math.abs(layouts[i].z)
      redraw()
     }).catch(()=>{}).finally(()=>pending.delete(load))
     pending.add(load)
    }
   }
   if(!art){layouts[i].z=0;return}
   if(i<2&&anchorKeys[i]!==art.x+':'+art.y){
    fittedAnchor(cloth,2.335+art.x*.031458,.693+art.y*.006566,anchors[i])
    anchorKeys[i]=art.x+':'+art.y
   }
   layouts[i].set(art.x*.01,art.y*.01,(ready[i]?1:-1)*art.size*.01,art.angle*Math.PI/180)
   style[i].set(art.repeat?1+art.gap*.01:0,art.mirror?-1:1,art.finish,art.ratio)
   threads[i].set(art.thread)
  })
 }
 return {update,uniforms,ready:()=>Promise.all([...pending]),dispose(){disposed=true;texture.dispose()}}
}
export const artShader=`
uniform sampler2D artAtlas;
uniform vec4 artLayout[14],artStyle[14];
uniform vec3 artDye[14];
uniform float artFocus;
uniform vec2 artAnchor[2];
varying vec3 clothLocal;
vec4 inlay(int id,vec2 coord,vec2 extent,float lengthM,out float kind){
 vec4 layoutA=artLayout[id], s=artStyle[id];
 kind=s.z;
 if(layoutA.z<=0.)return vec4(0.);
 float a=layoutA.w;
 vec2 uv=coord-layoutA.xy*extent*.49;
 #ifdef HB_SAREE
  if(id<2)uv=fittedMetres-artAnchor[id];
 #endif
 uv=mat2(cos(a),-sin(a),sin(a),cos(a))*uv;
 uv.x*=s.y;
 if(id>=5)uv.y*=-1.;

 float ratio=s.w;
 vec2 scaleA=vec2(min(ratio,1.),min(1./ratio,1.))*lengthM*layoutA.z;
 if(id==2||id==11||id==10||id==12||id==4)scaleA=vec2(ratio,1.)*lengthM*layoutA.z;
 uv/=scaleA;
 vec2 gx=dFdx(uv),gy=dFdy(uv);
 if(s.x>0.){
  if(id==2||id==4||id==10||id==11||id==12)uv.x=mod(uv.x+s.x*.5,s.x)-s.x*.5;
  else uv=mod(uv+s.x*.5,s.x)-s.x*.5;
 }
 vec2 origin=vec2(float(id%4),float(id/4));
 vec2 tc=(origin+.5+clamp(uv,-.5,.5)*.9765625)*.25;
 vec4 sampleA=textureGrad(artAtlas,tc,gx*.24414,gy*.24414);
 sampleA.a*=1.-step(.5,max(abs(uv.x),abs(uv.y)));
 if(s.z>.5)sampleA.rgb=artDye[id];
 return sampleA;
}
void sew(inout vec4 dye,int idx,vec2 coord,vec2 extent,float sizeA,vec3 metal,vec3 baseYarn,float grainA){
 if(abs(artFocus-float(idx))<.1&&artLayout[idx].z<=0.)dye.rgb+=vec3(.014,.009,.004);
 if(artLayout[idx].z<=0.)return;
 float kind;
 vec4 ink=inlay(idx,coord,extent,sizeA,kind);
 float coverage=ink.a;
 float plated=step(1.5,kind);
 vec3 paint=mix(ink.rgb*(1.+grainA),metal,plated);
 dye.rgb=mix(dye.rgb,paint,coverage);
 wire=mix(wire,plated,coverage);
 alloy=wire*finish.x;
 roughMap=mix(roughMap,kind>.5?.34:.58,coverage);
 if(kind>.5){
  relief+=clamp(vec2(dFdx(coverage),dFdy(coverage)),-.48,.48)*.72;
  relief.x+=.085*coverage*sin(coord.y*3200.)*(1.-smoothstep(.0003,.0016,fwidth(coord.y)));
 }
}
`
export const layThreads=`
 #if defined(HB_SAREE) || defined(HB_FLIGHT)
  if(rim>.5){
   sew(dye,2,vec2(p.x-1.94,edge-loom.x*.5),vec2(3.72,loom.x),loom.x*.86,zari,fibre,slub);
  }else if(pallu>.5){
   sew(dye,3,vec2(p.x-endWidth*.5,p.y-.575),vec2(endWidth,1.15-2.*loom.x),.52,zari,fibre,slub);
   if(p.x<.09)sew(dye,4,vec2(p.y-.575,p.x-.045),vec2(.9,.09),.074,zari,fibre,slub);
  }else{
   sew(dye,0,p-vec2(2.335,.693),vec2(6.42,1.34),artStyle[0].x>0.?.154:.125,zari,fibre,slub);
   sew(dye,1,p-vec2(2.335,.693),vec2(6.42,1.34),artStyle[1].x>0.?.074:.121,zari,fibre,slub);
  }
 #elif defined(HB_BLOUSE) || defined(HB_BINDING) || defined(HB_SEAM) || defined(HB_PAISLEY)
  vec3 qA=clothLocal;
  float ax=abs(qA.x);
  bool arm=ax>.147;
  bool back=qA.z<0.;
  float h=qA.y-1.449;
  #ifdef HB_PAISLEY
   if((qA.x>0.&&artLayout[8].z>0.)||(qA.x<0.&&artLayout[9].z>0.))discard;
  #endif
  if(arm){
   float along=atan(qA.x>0.?qA.x-(.216-.27*(qA.y-1.34)):qA.x+(.216-.27*(qA.y-1.34)),qA.z-(qA.x>0.?.073-.47*(qA.y-1.34):.02))*.052;
   sew(dye,qA.x>0.?8:9,vec2(along,h),vec2(.285,.18),.083,zari,fibre,slub);
   #if defined(HB_BINDING)
    sew(dye,11,vec2(p.x-.15,(p.y-.014)),vec2(.30,.028),.022,zari,fibre,slub);
   #endif
  }else{
   sew(dye,back?7:6,vec2(back?-qA.x:qA.x,qA.y-(back?1.352:1.435)),vec2(.26,.20),back?.057:.151,zari,fibre,slub);
   if(qA.y<1.349)sew(dye,12,vec2(back?-qA.x:qA.x,qA.y-1.333),vec2(.256,.030),.022,zari,fibre,slub);
   #if defined(HB_BINDING)
    if(qA.y>=1.35)sew(dye,10,p-vec2(.18,.014),vec2(.38,.028),.022,zari,fibre,slub);
   #endif
  }
 #elif defined(HB_CORD) || defined(HB_TASSELS)
  sew(dye,13,clothLocal.xy-vec2(0.,1.486),vec2(.2,.16),.023,zari,fibre,slub);
 #elif defined(HB_TRAIN) || defined(HB_FRINGE)
  sew(dye,5,vec2(p.y-.5,p.x*.06-.03),vec2(1.,.06),.04,zari,fibre,slub);
 #endif
`
