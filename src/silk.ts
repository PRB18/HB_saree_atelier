// All pattern coordinates in the second UV channel are in metres.
// Screen derivatives provide a moving warp direction and a pixel footprint.
export const vertex=`
 varying float ao; varying vec2 weave; varying vec2 metres;
 varying vec3 n; varying vec3 local; varying vec3 shadeCoord;
 attribute vec2 cut; attribute float crease;
 uniform float floating,part;
 uniform sampler2D windMap;
 uniform mat4 toLamp;
 void main(){
   ao=1.;
   #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
    ao=color.r;
   #endif
   ao*=1.-min(crease,.65);
   vec3 p=position;
   vec3 normal1=normal;
   weave=uv;metres=cut;
   if(floating>0.){
     float tail=part==6.?uv.x:0.;
     vec2 grid=vec2(part==6.?0.:uv.x/5.5,uv.y);
     vec4 f=texture2D(windMap,(grid*vec2(52.,14.)+.5)/vec2(53.,15.));
     float d=f.x-.083*tail*f.w;
     p+=vec3(.36*d,.47*d+.053*f.w,d);
     normal1-=vec3(f.y,-f.z,0.)*dot(normal,vec3(.36,.47,1.));
   }
   shadeCoord=(toLamp*modelMatrix*vec4(p,1.)).xyz*.5+.5;
   local=(modelViewMatrix*vec4(p,1.)).xyz;
   n=normalMatrix*normal1;
   gl_Position=projectionMatrix*vec4(local,1.);
 }`
export const fragment=`
 varying float ao; varying vec2 weave; varying vec2 metres;
 varying vec3 n; varying vec3 local; varying vec3 shadeCoord;
 uniform vec3 hue,metal,textile;
 uniform float width,part,clothLength,span,floating,hemLength,trainRatio,hipRatio;
 uniform sampler2D motif,trim,brocade,depthMap;
 float hash(vec2 p){
   vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
   a+=dot(a,a.yzx+33.33);
   return fract((a.x+a.y)*a.z);
 }
 float shadow(float ndl){
   if(floating>.5||ndl<.02)return 1.;
   float bias=.00052+.00086*(1.-ndl);
   float shade=0.;
   for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    float z=texture2D(depthMap,shadeCoord.xy+vec2(float(i),float(j))*.00148).r;
    shade+=smoothstep(bias,bias+.0014,shadeCoord.z-z);
   }
   return 1.-shade*.079;
 }
 // A soft rectangular strip light reflected by a bundle of parallel filaments.
 float strip(vec3 h,vec3 tangent,vec3 bitangent,vec2 power){
   vec2 st=vec2(dot(tangent,h),dot(bitangent,h));
   return exp(-dot(power,st*st));
 }
 float band(float a,float lo,float hi,float aa){
   return smoothstep(lo-aa,lo+aa,a)*(1.-smoothstep(hi-aa,hi+aa,a));
 }
 void main(){
   vec3 N=normalize(n); if(N.z<0.)N=-N;
   vec3 L=normalize(vec3(-.58,.88,1.17));
   float nl=dot(N,L);
   float shadowing=shadow(nl);
   float key=max(nl,0.)*shadowing;
   float bounce=max(dot(N,normalize(vec3(.98,.36,-.21))),0.);
   float fill=.175+.075*N.y+.14*bounce;
   vec3 eye=vec3(0.,0.,1.);
   vec3 ray=reflect(-eye,N);
   // Two tall diffusors and a narrow rim card in the studio.
   float tall=exp(-13.*pow(abs(ray.x+.74),2.)-2.1*ray.y*ray.y)*smoothstep(-.15,.42,ray.z)*shadowing;
   float rim=pow(max(0.,dot(ray,normalize(vec3(.95,.24,-.47)))),12.);
   float ambient=clamp(ao,.23,1.);
   vec3 silkKey=normalize(eye+L);
   vec3 softbox=normalize(eye+vec3(.89,.28,.28));
   if(part==8.){
     vec3 resin=vec3(.71,.61,.51)*(.14+fill+key*.73+.19*rim)*(.40+.60*ambient);
     resin+=.051*pow(max(dot(N,silkKey),0.),12.)*shadowing;
     gl_FragColor=vec4(resin,1.);
     #include <colorspace_fragment>
     return;
   }
   vec2 w=metres;
   float edge=w.y,scale=width;
   if(part<.5){w*=vec2(clothLength,span);edge=min(w.y,1.14*span-w.y);}
   if(part==1.){w.x*=trainRatio;w.y*=span;edge=w.y;}
   if(part==2.){w*=vec2(hipRatio,hemLength);edge=w.y;}
   if(part==3.){
     float pinch=smoothstep(1.19,1.45,weave.x);
     edge=w.y;scale=mix(min(width,.115),.019,pinch);
     w.y=mix(w.y,metres.y*.86+.14*(1.-weave.y),pinch);
   }
   if(part==4.){edge=w.y;scale=.012;}
   if(part==5.){edge=w.y;scale=.033;}
   vec2 dx=dFdx(w),dy=dFdy(w);
   vec3 T=dFdx(local)*dy.y-dFdy(local)*dx.y;
   T-=dot(N,T)*N;
   T=dot(T,T)>1.e-20?normalize(T):normalize(cross(N,vec3(.001,1.,.002)));
   vec3 B=normalize(cross(N,T));
   float satin=strip(silkKey,T,B,vec2(7.,38.))*shadowing;
   float window=strip(softbox,T,B,vec2(33.,8.));
   float fres=pow(1.-clamp(N.z,0.,1.),3.);
   float pixel=max(length(dx),length(dy));
   // Filter out threads smaller than a pixel. No screen-space glitter.
   vec2 grain=w*vec2(1180.,1490.);
   float yarn=1.-smoothstep(.00019,.00084,pixel);
   float spun=hash(floor(w*1150.))-.5;
   float twist=(sin(grain.x*6.283)*.46+sin(grain.y*6.283+.6*sin(grain.x*3.14))*.54)*yarn;
   float slub=(hash(floor(w*vec2(380.,73.)))-.5)*(1.-smoothstep(.001,.006,pixel));
   float speck=(spun*.166+twist*.21)*(1.-smoothstep(.0009,.003,pixel))+.102*slub;
   float s=textile.x;
   float stripe=.5+.5*sin(6.283*(w.x*465.+w.y*57.));
   float sheen=(satin*.29+window*.19+.19*fres+.38*tall+.36*rim)*s*(1.+speck);
   vec3 base=hue*((fill+.95*key)*(1.+speck*textile.y)+sheen*.85);
   base+=vec3(1.,.978,.924)*sheen*(.127+.34*hue);
   float ed=max(0.,edge)/scale;
   float aa=clamp(fwidth(ed)*.6,.002,.15);
   float border=1.-smoothstep(1.-aa,1.+aa,ed);
   float mask=texture2D(motif,w*textile.z/.177).r;
   if(part==4.||part==5.)mask*=.17;
   float pallu=(part<1.5)?1.-smoothstep(.665,.669,w.x):0.;
   float end=1.-smoothstep(.048,.051,w.x);
   float reel=texture2D(brocade,vec2(w.x/.198,w.y/.257)).r;
   float field=band(w.x,.103,.605,.002);
   float jacquard=abs(fract(31.*w.y+42.*w.x)-.5)+abs(fract(31.*w.y-42.*w.x)-.5);
   float lozenge=(1.-smoothstep(.23,.44,jacquard))*(1.-smoothstep(.002,.007,pixel));
   float rich=mix(.66+.21*lozenge,.235+.76*reel,field);
   rich=mix(rich,.09+.65*reel,end);
   rich+=.33*(band(w.x,.063,.077,.002)+band(w.x,.633,.649,.002));
   mask=mix(mask,rich,pallu);
   // Broad bands are woven metal, filigree has negative space between threads.
   float trimRepeat=clamp(scale*1.62,.095,.208);
   float woven=texture2D(trim,vec2(w.x/trimRepeat,ed)).r;
   float panel=band(ed,.176,.718,aa);
   float lip=band(ed,.015,.095,aa)+band(ed,.805,.917,aa);
   float face=mix(.095+.86*woven,.32+.68*woven-.16*lozenge,panel);
   face=mix(face,.875+.125*woven,lip);
   mask=mix(mask,face,border);
   float piping=band(edge,0.,.0028,max(.00012,pixel*.6));
   base*=1.-.52*border-.22*pallu;
   if(part>=4.)base*=.86;
   if(part==6.)mask=1.;
   if(part==7.){base=hue*(.16+.33*key);mask=0.;}
   float glint=strip(silkKey,T,B,vec2(76.,8.))*shadowing;
   float flash=strip(softbox,T,B,vec2(12.,123.));
   float reflection=.106+.46*key+.064*N.y+.17*fres+.16*window+.4*tall+.41*rim;
   float wires=1.+speck*1.87+.17*(stripe-.5)*(1.-smoothstep(.00035,.0015,pixel));
   vec3 zari=metal*(reflection+1.12*glint+.91*flash)*wires+vec3(.30,.27,.226)*(glint+flash+.35*tall);
   float thread=clamp(fwidth(mask)*.52,0.,.25);
   vec3 c=mix(base*(1.-thread),zari,clamp(mask,0.,1.));
   c*=.14+.86*ambient;
   c+=vec3(.016,.012,.009)*piping;
   // Gentle shoulder on highlights, retaining the selected dye in middle tones.
   vec3 excess=max(vec3(0.),c-.8);
   c=min(c,vec3(.8))+excess/(1.+5.*excess);
   float alpha=1.;
   if(textile.y>1.25&&part<4.){
    float coverage=max(max(mask,border),pallu);
    float veil=textile.y>1.4?.29:.095;
    alpha=1.-veil*(1.-coverage)*(1.-fres)*(part==2.?.50:1.);
   }
   gl_FragColor=vec4(c,alpha);
   #include <colorspace_fragment>
 }`

