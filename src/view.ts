import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {patterns} from './weave'
import {previewDims,sample,type Measures,type Brief} from './domain'

const vertex=`
 varying float ao; varying vec2 weave; varying vec3 n; varying vec3 local;
 uniform float phase; uniform float breeze;uniform float floating;
 void main(){
   ao=1.;
   #ifdef USE_COLOR
    ao=color.r;
   #endif
   #ifdef USE_COLOR_ALPHA
    ao=color.r;
   #endif
   vec3 p=position; weave=uv;local=p;
   vec3 normal1=normal;
   if(floating>0.){
     float a=p.x*3.6+phase*1.06+p.z*.78;
     float b=p.z*2.7+phase*.71-p.y*2.;
     p.y+=breeze*(.050*sin(a)+.023*cos(b)+.035*sin(phase*.88));
     p.z+=breeze*(.051*sin(b)+.035*sin(phase*.64+position.x*2.));
     p.x+=breeze*.023*sin(phase+p.y*3.);
     normal1.x-=breeze*.176*cos(a)*normal1.y;
     normal1.z-=breeze*.04*sin(b);
   }
   n=normalMatrix*normal1;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`
const fragment=`
 varying float ao; varying vec2 weave; varying vec3 n; varying vec3 local;
 uniform vec3 hue;uniform vec3 metal;uniform vec3 textile;
 uniform float width;uniform float part;uniform float clothLength;uniform float span;
 uniform sampler2D motif,trim,brocade;
 float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){
  vec3 N=normalize(n);if(N.z<0.)N=-N;
  vec2 w=weave;
  if(part<.5){w.x*=clothLength;w.y=(w.y-.5)*span+.5;}
  float edge=min(weave.y,1.-weave.y);
  float scale=width;
  if(part==2.){edge=1.-weave.y;scale*=.89;}
  if(part==3.){edge=1.-weave.y;scale*=1.38;}
  if(part==4.){edge=1.-weave.y;scale*=.18;}
  if(part==5.){edge=1.-weave.y;scale*=.40;}
  float density=textile.z;
  vec2 coord=w;
  if(part==1.||part==3.)coord.y*=.53;
  if(part==0.)coord.x*=.82;
  float m=texture2D(motif,coord*density*vec2(2.38,2.35)).r;
  if(part>=4.)m*=.32;
  float endPoint=part==0.?.79:.28;float pallu=1.-smoothstep(endPoint-.008,endPoint,w.x);
  if(part!=0. && part!=1.)pallu=0.;
  float p=texture2D(brocade,vec2(w.x/endPoint,w.y*(part==0.?3.:1.6))).r;
  m=mix(m,p,pallu);
  float ed=edge/scale;
  float period=scale*1.40;
  if(part==3.||part==1.)period*=.56;
  float gold=texture2D(trim,vec2(w.x/period,ed)).r;
  float border=1.-smoothstep(.99,1.,ed);
  float filigree=mix(m,gold,border);
  vec3 key=normalize(vec3(-.53,.84,.53));
  float side=dot(N,key);float diffuse=.63+.47*side;
  float rim=pow(1.-abs(N.z),2.);
  float sheen=pow(max(0.,dot(N,normalize(vec3(-.37,.55,.76)))),10.)*.63+
              pow(max(0.,dot(N,normalize(vec3(.69,.37,.65)))),16.)*.54+
              pow(max(0.,dot(N,normalize(vec3(.17,-.75,.66)))),9.)*.18;
  float noise=hash(floor(gl_FragCoord.xy))-.5;
  float yarn=.04*sin(weave.x*1380.+weave.y*878.)+.035*cos(weave.y*1780.);
  float silk=(.18*rim+.8*sheen)*textile.x;
  vec3 base=hue*(diffuse+.06+textile.y*(noise*.112+yarn*.45))+
           (vec3(1.,.963,.855)*.5+.6*hue)*silk;
  base*=1.-.41*border-.25*pallu;
  if(part>=4.)base*=.79;
  if(part==6.)filigree=1.;
  float gleam=.74+.30*side+sheen*.91+.16*rim+.19*noise+yarn;
  vec3 zari=metal*gleam+.11*sheen;
  vec3 c=mix(base,zari,clamp(filigree*1.24,0.,1.));
  float alpha=1.;
  if(textile.y>1.4&&part<4.)alpha=(part==0.?.78:.94)+.20*max(filigree,border)+.04*rim;
  gl_FragColor=vec4(c*(.42+.58*ao),alpha);
 }`
const rgb=(h:string)=>new T.Color(h).convertLinearToSRGB()
const clamp=T.MathUtils.clamp
const ratios=(y:number,arr:number[][])=>{
 for(let i=1;i<arr.length;i++){
  if(y<=arr[i][0]){const [l,a]=arr[i-1],[r,b]=arr[i];return a+(b-a)*T.MathUtils.smoothstep(y,l,r)}
 }
 return arr.at(-1)![1]
}
async function fromBlender(id:string){
 const packed=document.getElementById(id)!.textContent!.trim()
 const bytes=Uint8Array.from(atob(packed),c=>c.charCodeAt(0))
 const ab=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 return (await new GLTFLoader().parseAsync(ab,'')).scene
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const classify:Record<string,number>={Flight:0,Train:1,Wrap:2,Pleats:2,Sash:3,Bodice:4,SleeveL:5,SleeveR:5,Fringe:6,Tassels:6}
export async function viewer(el:HTMLElement,failed:()=>void,notify:(z:number,spin:boolean)=>void){
 const canvas=el.querySelector('canvas')!
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:true})
 renderer.setClearColor(0x000000,0)
 const [air,dress]=await Promise.all([fromBlender('silk'),fromBlender('fitting')])
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,2,-2,.1,40)
 const stage=new T.Group();scene.add(stage);stage.add(air,dress)
 const ambient=new T.HemisphereLight(0xfff8ed,0xdbccd0,1.85),sun=new T.DirectionalLight(0xfffaf1,2.4)
 sun.position.set(-2,4,4);scene.add(ambient,sun)
 const common={hue:{value:rgb('#13615d')},metal:{value:rgb('#f2ca76')},textile:{value:new T.Vector3(1,1,1)},width:{value:.098},
 motif:{value:null as T.Texture|null},trim:{value:null as T.Texture|null},brocade:{value:null as T.Texture|null},
 phase:{value:0},breeze:{value:1},clothLength:{value:1},span:{value:1}}
 const sizes=new Map<T.Mesh,Float32Array>(),cloth:T.ShaderMaterial[]=[]
 const glints=new T.MeshStandardMaterial({color:0xab7433,roughness:.34,metalness:.51})
 const ec=new T.MeshStandardMaterial({color:0xe4d0ac,roughness:.85,side:T.DoubleSide})
 stage.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  if(o.parent===dress)sizes.set(o,new Float32Array(o.geometry.attributes.position.array))
  o.material.dispose()
  const k=classify[o.name]
  if(k===undefined){o.material=o.name==='Form'?ec:glints;return}
  const mat=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:o.geometry.hasAttribute("color"),uniforms:{...common,part:{value:k},floating:{value:o.parent===air?1:0}},vertexShader:vertex,fragmentShader:fragment})
  o.material=mat;cloth.push(mat)
 })
 let prevKey='',prevSize='',fit=false,disposing=false,active=true,zoom=1,theta=0,tilt=0,spin=false,frame=0,last=0,dirty=true
 let autoWind=!reduced.matches
 let radius=1.9,centreY=.8,ratio=1
 const shadow=el.querySelector<HTMLElement>('.shadow')!
 function project(){
   const compact=el.clientHeight<550
   const span=(fit?Math.max(radius*(compact?1.31:1.16),radius*.66/ratio):Math.max(2.94,3.97/ratio))/zoom
   const offset=compact&&fit?.067:0
   camera.position.y=-offset*span
   camera.top=span/2;camera.bottom=-span/2;camera.right=span*ratio/2;camera.left=-camera.right;camera.updateProjectionMatrix()
   shadow.style.top=(fit?47.8-offset*100+50*radius/span:48+112/span)+'%'
   shadow.style.transform='translateX(-50%) scale('+zoom+')'
   shadow.style.opacity=zoom>1.17?'0':'.75'
   dirty=true
 }
 function resize(){
  const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return
  ratio=w/h;renderer.setPixelRatio(Math.min(devicePixelRatio,1.85));renderer.setSize(w,h,false);project();invalidate()
 }
 function draw(){
  stage.rotation.y=theta;stage.rotation.x=tilt
  renderer.render(scene,camera);dirty=false
 }
 function loop(now:number){
  frame=0
  if(disposing||!active||document.hidden)return
  const dt=last?Math.min(.05,(now-last)/1000):0;last=now
  if(spin){theta+=dt*.46;dirty=true}
  if(!fit&&autoWind){common.phase.value+=dt*.94;dirty=true}
  if(dirty)draw()
  if(spin||(!fit&&autoWind))invalidate()
 }
 function invalidate(){dirty=true;if(!frame&&!disposing&&active&&!document.hidden)frame=requestAnimationFrame(loop)}
 function sizeDress(m:Measures){
  const tall=m.height/sample.height,upper=(m.height-m.drop)/64,hem=m.drop/100
  const bust=m.bust/90,hips=m.hip/97,waist=m.waist/71,shoulder=m.shoulder/37
  const sx=[[0,.58*hips+.42],[.41,.72*hips+.28],[.85,hips],[1.027,waist],[1.238,bust],[1.385,shoulder],[1.51,.5+.5*shoulder]]
  const sz=sx.map(([y,q])=>[y,y>1.35?q*.5+.5:q])
  const extra=(m.length-550)/100
  const drape=clamp(extra*.26,-.22,.22)
  const width=clamp(m.width/114,.8,1.28)
  for(const [obj,origin] of sizes){
    const key=obj.name
    if(key==='Base')continue
    const a=obj.geometry.attributes.position as T.BufferAttribute
    const tail=key==='Tassels'||key==='Train', sleeve=key.startsWith('Sleeve')
    for(let i=0;i<a.count;i++){
     let x=origin[3*i],y=origin[3*i+1],z=origin[3*i+2]
     const ry=y
     let X=ratios(y,sx),Z=ratios(y,sz)
     if(sleeve){X=shoulder;Z=.5+.5*bust}
     if(tail){
      const blend=T.MathUtils.smoothstep(1.39-y,0,.18)
      X=T.MathUtils.lerp(X,shoulder,blend)
      Z=Math.max(Z,Math.max(hips,bust,waist)*T.MathUtils.smoothstep(1.44-y,.03,.26))
     }
     if(key==='Bodice'){
       y-=(m.blouse-32)*.009*(1-T.MathUtils.smoothstep(y,1.095,1.27))
       X=ratios(y,sx);Z=ratios(y,sz)
       const padding=T.MathUtils.smoothstep(1.075-y,0,.155)
       x*=1+.43*padding;z*=1+.36*padding
     }
     if(sleeve){
       const w=1-T.MathUtils.smoothstep(y,1.15,1.34);y-=(m.sleeve-22)*.008*w;x+=Math.sign(x)*.0016*(m.sleeve-22)*w
     }
     let Y=1.05*hem+(y-1.05)*(y<1.05?hem:upper)
     if(tail){
      const w=T.MathUtils.smoothstep(1.44-ry,0,.88)
      Y=1.05*hem+.4*upper+(ry-1.45)*T.MathUtils.lerp(upper,tall,T.MathUtils.smoothstep(1.39-ry,0,.24))-w*drape
      x+=(x-.142)*(width-1)*w;z-=w*.034*Math.max(0,hips-1)
     }
     if(key==='Pleats')x*=1+extra*.145
     if(key==='Sash')z*=1+.075*(width-1)*T.MathUtils.smoothstep(1.4-ry,0,.1)
     a.setXYZ(i,x*X,Y,z*Z)
    }
    a.needsUpdate=true;obj.geometry.computeVertexNormals();obj.geometry.computeBoundingSphere()
  }
  radius=1.05*hem+.52*upper;centreY=radius/2;dress.position.y=-centreY
 }
 function update(b:Brief,mannequin:boolean){
   const d=b.design
   common.hue.value.copy(rgb(d.colour))
   common.metal.value.copy(d.zari===3?rgb(d.colour).lerp(rgb('#ffffff'),.36):rgb(['#f4cc7b','#e6e6e5','#e79863'][d.zari]))
   common.width.value=[.049,.106,.162][d.border]
   common.textile.value.fromArray([[1.02,.82,1.03],[1.28,1.05,.83],[.52,1.28,1.24],[.83,1.6,.9]][d.fabric])
   const key=d.fabric+':'+d.motif
   if(key!==prevKey){
    for(const t of [common.motif,common.trim,common.brocade])t.value?.dispose()
    ;[common.motif.value,common.trim.value,common.brocade.value]=patterns(d)
    for(const m of cloth){m.transparent=d.fabric===3;m.needsUpdate=true}
    prevKey=key
   }
   const sm=previewDims(b)
   common.clothLength.value=sm.length/550;common.span.value=sm.width/114
   common.breeze.value=[.87,.48,1.14,1.54][d.fabric]
   if(fit!==mannequin){fit=mannequin;theta=0;tilt=0;zoom=1;spin=false;notify(zoom,false)}
   dress.visible=fit;air.visible=!fit
   if(fit&&JSON.stringify(sm)!==prevSize){sizeDress(sm);prevSize=JSON.stringify(sm)}
   shadow.classList.toggle('small',fit);project();invalidate()
 }
 function action(kind:string){
   if(kind==='plus'||kind==='minus')zoom=clamp(Math.round(10*zoom)+(kind==='plus'?2:-2),6,26)/10
   if(kind==='spin')spin=!spin
   if(kind==='reset'){spin=false;theta=tilt=0;zoom=1}
   if(kind==='left'||kind==='right'){spin=false;theta+=(kind==='right'?1:-1)*Math.PI/8}
   if(kind==='pause')autoWind=!autoWind
   project();notify(zoom,spin);invalidate()
   return autoWind
 }
 const abort=new AbortController();const opts={signal:abort.signal}
 let drag:{x:number;y:number;id:number}|undefined
 canvas.addEventListener('pointerdown',e=>{if(drag)return;canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId};spin=false;notify(zoom,false)},opts)
 canvas.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return
  theta+=(e.clientX-drag.x)*5.4/canvas.clientWidth;tilt=clamp(tilt+(e.clientY-drag.y)*.005,-.59,.55)
  drag.x=e.clientX;drag.y=e.clientY;invalidate()
 },opts)
 canvas.addEventListener('lostpointercapture',()=>{drag=undefined},opts)
 canvas.addEventListener('keydown',e=>{const a=({ArrowLeft:'left',ArrowRight:'right','+':'plus','=':'plus','-':'minus',Home:'reset',' ':'spin'} as Record<string,string>)[e.key];if(a){e.preventDefault();action(a)}},opts)
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;failed()},opts)
 const io=new IntersectionObserver(([entry])=>{active=entry.isIntersecting;last=0;invalidate()});io.observe(el)
 const ro=new ResizeObserver(resize);ro.observe(el)
 document.addEventListener('visibilitychange',()=>{last=0;invalidate()},opts)
 reduced.addEventListener('change',()=>{autoWind=!reduced.matches;spin=false;notify(zoom,false);invalidate()},opts)
 camera.position.set(0,0,7);camera.lookAt(0,0,0);resize()
 function dispose(){
  disposing=true;abort.abort();cancelAnimationFrame(frame);io.disconnect();ro.disconnect()
  stage.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}})
  for(const t of [common.motif,common.trim,common.brocade])t.value?.dispose()
  renderer.dispose()
 }
 return {update,action,dispose,stats:()=>renderer.info.render,shot:()=>{
   const prev=[theta,tilt,zoom]
   try{
    theta=0;tilt=0;zoom=1
    renderer.setPixelRatio(1);renderer.setSize(720,1120,false)
    camera.top=radius*.54;camera.bottom=-camera.top
    camera.right=camera.top*720/1120;camera.left=-camera.right
    camera.position.y=0;camera.updateProjectionMatrix()
    draw()
    return canvas.toDataURL()
   }finally{
    ;[theta,tilt,zoom]=prev;resize();draw()
   }
 }}
}
