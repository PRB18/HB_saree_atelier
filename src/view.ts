import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {drape} from './drape'
import {patterns} from './weave'
import {previewDims,sample,type Measures,type Brief} from './domain'

const vertex=`
 varying float ao; varying vec2 weave; varying vec3 n; varying vec3 local;
 attribute float crease;
 uniform float phase; uniform float breeze;uniform float floating;
 void main(){
   ao=1.;
   #ifdef USE_COLOR
    ao=color.r;
   #endif
   #ifdef USE_COLOR_ALPHA
    ao=color.r;
   #endif
   ao*=1.-min(crease,.65);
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
  float m=texture2D(motif,coord*density*vec2(1.51,1.58)).r;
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
  filigree=smoothstep(.035,.86,filigree);
  vec3 key=normalize(vec3(-.53,.84,.53));
  float side=dot(N,key);float diffuse=.58+.44*side+.065*N.z;
  float rim=pow(1.-abs(N.z),2.);
  float sheen=pow(max(0.,dot(N,normalize(vec3(-.37,.55,.76)))),10.)*.63+
              pow(max(0.,dot(N,normalize(vec3(.69,.37,.65)))),16.)*.54+
              pow(max(0.,dot(N,normalize(vec3(.17,-.75,.66)))),9.)*.18;
  float noise=hash(floor(gl_FragCoord.xy))-.5;
  float yarn=.04*sin(weave.x*1380.+weave.y*878.)+.035*cos(weave.y*1780.);
  float silk=(.13*rim+.60*sheen)*textile.x;
  float crossLight=pow(1.-abs(dot(N,normalize(vec3(.25,.82,.30)))),5.);
  silk+=.07*crossLight*textile.x;
  vec3 base=hue*(diffuse+.06+textile.y*(noise*.112+yarn*.45))+
           (vec3(.94,.91,.86)*.41+.62*hue)*silk;
  base*=1.-.41*border-.25*pallu;
  if(part>=4.)base*=.79;
  if(part==6.)filigree=1.;
  float gleam=.74+.30*side+sheen*.91+.16*rim+.125*noise+.76*yarn;
  vec3 zari=metal*(gleam+.07)+.15*sheen;
  float edgeThread=clamp(fwidth(filigree),0.,1.);
  base*=1.-.24*edgeThread;
  zari+=.045*edgeThread;
  vec3 c=mix(base,zari,clamp(filigree*1.24,0.,1.));
  float alpha=1.;
  if(textile.y>1.4&&part<4.)alpha=(part==0.?.78:.94)+.20*max(filigree,border)+.04*rim;
  gl_FragColor=vec4(c*(.32+.68*ao),alpha);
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
 const restGrain=new Map<T.Mesh,T.BufferAttribute>()
 const sizes=new Map<T.Mesh,Float32Array>(),cloth:T.ShaderMaterial[]=[]
 const glints=new T.MeshStandardMaterial({color:0xab7433,roughness:.34,metalness:.51})
 const ec=new T.MeshStandardMaterial({color:0xe4d0ac,roughness:.85,side:T.DoubleSide})
 stage.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  if(o.parent===dress)sizes.set(o,new Float32Array(o.geometry.attributes.position.array))
  if(o.name==='Pleats')restGrain.set(o,o.geometry.attributes.uv.clone())
  o.material.dispose()
  const k=classify[o.name]
  if(k===undefined){o.material=o.name==='Form'?ec:glints;return}
  o.geometry.setAttribute('crease',new T.BufferAttribute(new Float32Array(o.geometry.attributes.position.count),1))
  const mat=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:o.geometry.hasAttribute("color"),uniforms:{...common,part:{value:k},floating:{value:o.parent===air?1:0}},vertexShader:vertex,fragmentShader:fragment})
  o.material=mat;cloth.push(mat)
 })
 let prevKey='',prevSize='',fit=false,disposing=false,active=true,zoom=1,theta=0,tilt=0,spin=false,frame=0,last=0,dirty=true
 let detail=false,panX=0,panY=0
 const detailButton=document.querySelector<HTMLButtonElement>('[data-act=detail]')!
 const hint=document.querySelector<HTMLElement>('.hint')!
 function focusDetail(value:boolean){
   detail=value;panX=0;panY=0
   if(detail){zoom=fit?2.5:2.8;spin=false;theta=0;tilt=0;panX=fit?0:.50;panY=fit?radius*.14:.16}
   else zoom=1
   detailButton.setAttribute('aria-pressed',String(detail))
   detailButton.querySelector('span')!.textContent=detail?'Full view':'Detail'
   hint.lastChild!.textContent=detail?'Drag to pan':'Drag to rotate'
   canvas.style.cursor=detail?'move':''
   notify(zoom,spin)
 }
 let autoWind=!reduced.matches
 let radius=1.9,centreY=.8,ratio=1
 const shadow=el.querySelector<HTMLElement>('.shadow')!
 function project(){
   const compact=el.clientHeight<550
   const span=(fit?Math.max(radius*(compact?1.31:1.16),radius*.66/ratio):Math.max(2.94,3.97/ratio))/zoom
   const offset=compact&&fit?.067:0
   camera.position.x=panX
   camera.position.y=panY-(detail?0:offset*span)
   camera.top=span/2;camera.bottom=-span/2;camera.right=span*ratio/2;camera.left=-camera.right;camera.updateProjectionMatrix()
   shadow.style.top=(fit?47.8-offset*100+50*radius/span:48+112/span)+'%'
   shadow.style.transform='translateX(-50%) scale('+zoom+')'
   shadow.style.opacity=zoom>1.17?'0':'.75'
   el.parentElement!.classList.toggle('zoomed',zoom>1.17)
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
 // Interpolate the body, the seam and the hanging folds together. The
 // unmodified Blender positions remain the basis for each new calculation.
 type Glide={attr:T.BufferAttribute,from:Float32Array,to:Float32Array}
 let moving:Glide[]=[],start=0,duration=0,fromRadius=0,toRadius=0
 function settle(now:number){
   if(!moving.length)return
   const t=reduced.matches?1:clamp((now-start)/duration,0,1)
   const k=t*t*(3-2*t)
   for(const {attr,from,to} of moving){
    const values=attr.array
    if(t===1)values.set(to)
    else for(let i=0;i<values.length;i++)values[i]=from[i]+k*(to[i]-from[i])
    attr.needsUpdate=true
   }
   radius=T.MathUtils.lerp(fromRadius,toRadius,k)
   dress.position.y=-radius/2
   if(t===1)moving=[]
   project()
 }
 function changeFit(m:Measures,fabric:number,animate:boolean){
   moving=[]
   if(animate&&!reduced.matches){
    fromRadius=radius
    for(const obj of sizes.keys()){
     if(obj.name==='Base')continue
     for(const name of ['position','normal','crease']){
      const attr=obj.geometry.getAttribute(name) as T.BufferAttribute
      if(attr)moving.push({attr,from:new Float32Array(attr.array),to:new Float32Array(attr.array.length)})
     }
    }
   }
   sizeDress(m,fabric)
   if(moving.length){
    for(const change of moving)change.to.set(change.attr.array)
    toRadius=radius;start=performance.now();duration=[360,410,320,380][fabric]
    settle(start)
   }
 }
 function loop(now:number){
  frame=0
  if(disposing||!active||document.hidden)return
  const dt=last?Math.min(.05,(now-last)/1000):0;last=now
  settle(now)
  if(spin){theta+=dt*.46;dirty=true}
  if(!fit&&autoWind){common.phase.value+=dt*.94;dirty=true}
  if(dirty)draw()
  if(moving.length||spin||(!fit&&autoWind))invalidate()
 }
 function invalidate(){dirty=true;if(!frame&&!disposing&&active&&!document.hidden)frame=requestAnimationFrame(loop)}
 function sizeDress(m:Measures,fabric:number){
  const adapt=drape(m,fabric)
  const tall=m.height/sample.height,upper=(m.height-m.drop)/64,hem=m.drop/100
  const bust=m.bust/90,hips=m.hip/97,waist=m.waist/71,shoulder=m.shoulder/37
  const sx=[[0,.58*hips+.42],[.41,.72*hips+.28],[.85,hips],[1.027,waist],[1.238,bust],[1.385,shoulder],[1.51,.5+.5*shoulder]]
  const sz=sx.map(([y,q])=>[y,y>1.35?q*.5+.5:q])
  const trainLength=adapt.trainLength
  const width=clamp(m.width/114,.8,1.28)
  for(const [obj,origin] of sizes){
    const key=obj.name
    if(key==='Base')continue
    const a=obj.geometry.attributes.position as T.BufferAttribute
    const uv=restGrain.get(obj)??obj.geometry.attributes.uv
    const crease=obj.geometry.getAttribute('crease')
    const tail=key==='Tassels'||key==='Train', sleeve=key.startsWith('Sleeve')
    for(let i=0;i<a.count;i++){
     let x=origin[3*i],y=origin[3*i+1],z=origin[3*i+2]
     if(crease){
       const p=adapt.fold(key,uv.getX(i),uv.getY(i),x,y,z)
       x=p.x;y=p.y;z=p.z;crease.setX(i,p.shade)
       if(key==='Pleats'){
        // Match the edge of the fan to the hip wrap. Allow the grain to
        // compress into the tucked blades through the centre.
        const v=uv.getY(i),a=(uv.getX(i)-.4)/.395
        const angle=Math.atan2(x*.78,z+.005)
        const grain=1.23+angle*1.54/(2*Math.PI)
        const gather=Math.sin(Math.PI*a)*.009*Math.sin(a*adapt.foldCount*2*Math.PI)
        obj.geometry.attributes.uv.setX(i,grain+gather*(1.15-v*.4))
       }
     }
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
      Y=1.05*hem+.4*upper+(ry-1.45)*T.MathUtils.lerp(upper,tall,T.MathUtils.smoothstep(1.39-ry,0,.24))-w*trainLength
      x+=(x-.142)*(width-1)*w;z-=w*.034*Math.max(0,hips-1)
     }
     if(key==='Pleats')z+=.005*hips
     if(key==='Sash')z*=1+.075*(width-1)*T.MathUtils.smoothstep(1.4-ry,0,.1)
     a.setXYZ(i,x*X,Y,z*Z)
    }
    if(key==='Pleats')obj.geometry.attributes.uv.needsUpdate=true
    if(crease)crease.needsUpdate=true
    a.needsUpdate=true;obj.geometry.computeVertexNormals();obj.geometry.computeBoundingSphere()
  }
  radius=1.05*hem+.52*upper;centreY=radius/2;dress.position.y=-centreY
 }
 function update(b:Brief,mannequin:boolean){
   const d=b.design
   common.hue.value.copy(rgb(d.colour))
   common.metal.value.copy(d.zari===3?rgb(d.colour).lerp(rgb('#ffffff'),.36):rgb(['#f4cc7b','#e6e6e5','#e79863'][d.zari]))
   common.width.value=[.049,.106,.162][d.border]
   common.textile.value.fromArray([[1.02,.82,1],[1.28,1.05,.93],[.58,1.28,1.07],[.78,1.6,.95]][d.fabric])
   common.textile.value.z*=100/(d.art?.spacing??100)
   const key=d.fabric+':'+d.motif+JSON.stringify(d.art)
   if(key!==prevKey){
    for(const t of [common.motif,common.trim,common.brocade])t.value?.dispose()
    ;[common.motif.value,common.trim.value,common.brocade.value]=patterns(d)
    for(const m of cloth){if(m.transparent!==(d.fabric===3)){m.transparent=d.fabric===3;m.needsUpdate=true}}
    prevKey=key
   }
   const sm=previewDims(b)
   common.clothLength.value=sm.length/550;common.span.value=sm.width/114
   common.breeze.value=[.87,.48,1.14,1.54][d.fabric]
   const stay=fit&&mannequin
   if(fit!==mannequin){settle(Infinity);fit=mannequin;theta=0;tilt=0;spin=false;focusDetail(false)}
   dress.visible=fit;air.visible=!fit
   const rigKey=d.fabric+JSON.stringify(sm)
   if(fit&&rigKey!==prevSize){changeFit(sm,d.fabric,stay);prevSize=rigKey}
   shadow.classList.toggle('small',fit);project();invalidate()
 }
 function action(kind:string){
   if(kind==='detail')focusDetail(!detail)
   if(kind==='plus'||kind==='minus'){
    zoom=clamp(Math.round(10*zoom)+(kind==='plus'?2:-2),6,50)/10
    if(detail&&zoom<=1)focusDetail(false)
   }
   if(kind==='spin'){if(detail)focusDetail(false);spin=!spin}
   if(kind==='reset'){spin=false;theta=tilt=0;focusDetail(false)}
   if(detail&&['left','right','up','down'].includes(kind)){
     pan((kind==='left'?1:kind==='right'?-1:0)*64,(kind==='up'?1:kind==='down'?-1:0)*64)
   }else if(kind==='left'||kind==='right'){spin=false;theta+=(kind==='right'?1:-1)*Math.PI/8}
   if(kind==='pause')autoWind=!autoWind
   project();notify(zoom,spin);invalidate()
   return autoWind
 }
 function pan(x:number,y:number){
   const scale=(camera.top-camera.bottom)/canvas.clientHeight
   const half=fit?radius/2:1.02
   panX=clamp(panX-x*scale,fit?-.38:-1.55,fit?.38:1.55)
   panY=clamp(panY+y*scale,-half,half)
   project()
 }
 const abort=new AbortController();const opts={signal:abort.signal}
 let drag:{x:number;y:number;id:number}|undefined
 canvas.addEventListener('pointerdown',e=>{if(drag)return;canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId};spin=false;notify(zoom,false)},opts)
 canvas.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return
  if(detail)pan(e.clientX-drag.x,e.clientY-drag.y)
  else {theta+=(e.clientX-drag.x)*5.4/canvas.clientWidth;tilt=clamp(tilt+(e.clientY-drag.y)*.005,-.59,.55)}
  drag.x=e.clientX;drag.y=e.clientY;invalidate()
 },opts)
 canvas.addEventListener('lostpointercapture',()=>{drag=undefined},opts)
 canvas.addEventListener('keydown',e=>{const a=({ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down','+':'plus','=':'plus','-':'minus',Home:'reset',' ':'spin'} as Record<string,string>)[e.key];if(a){e.preventDefault();action(a)}},opts)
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
   settle(Infinity)
   const prev=[theta,tilt,zoom]
   try{
    theta=0;tilt=0;zoom=1
    renderer.setPixelRatio(1);renderer.setSize(720,1120,false)
    camera.top=radius*.54;camera.bottom=-camera.top
    camera.right=camera.top*720/1120;camera.left=-camera.right
    camera.position.x=0;camera.position.y=0;camera.updateProjectionMatrix()
    draw()
    return canvas.toDataURL()
   }finally{
    ;[theta,tilt,zoom]=prev;resize();draw()
   }
 }}
}
