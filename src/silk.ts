import {swingShader} from './suspension'
// Contact is a second glTF channel. X holds local ambient visibility.
// Y packs the side of the sheet and the artist-defined release weight.
export const grainVertex=swingShader+`
attribute vec2 contact;
varying vec2 hbMetres;
varying float hbAO,hbReverse;
#ifdef HB_FLIGHT
 varying vec3 studioPoint;
#endif
uniform float silkTime,mobility;
uniform vec2 dragLag;
void settle(vec3 p,inout vec3 n,out vec3 offset){
 offset=vec3(0.);
 hbAO=contact.x;
 hbReverse=step(.5,contact.y);
 float freePart=clamp((contact.y-.64*hbReverse)/.36,0.,1.);
 hbMetres=uv;
 #if defined(HB_FLIGHT) || defined(HB_SAREE)
  hbMetres*=vec2(5.5,1.15);
 #endif
 #if defined(HB_FLIGHT) || defined(HB_FRINGE)
  offset=suspensionOffset(p,n);
  #ifdef HB_FLIGHT
   studioPoint=mat3(modelViewMatrix)*(p+offset);
  #endif
 #elif defined(HB_SAREE) || defined(HB_TRAIN)
  if(freePart<.0001)return;
  float t=silkTime;
   vec3 k1=vec3(15.4,6.8,2.8);
   vec3 k2=vec3(-21.6,9.2,6.);
   vec3 k3=vec3(7.,-5.3,4.5);
   vec3 dir=vec3(.74,0.,-.63);
   float scale=.010;
   float pull=dragLag.x*.043+dragLag.y*.019;
   vec3 torque=vec3(0.);
  float a=dot(p,k1)-t*1.26+.27*sin(.63*t);
  float b=dot(p,k2)-t*1.73;
  float c=dot(p,k3)+t*.75;
  float envelope=.72+.26*sin(t*.71);
  float amp=freePart*mobility;
  float d=scale*envelope*(.62*sin(a)+.23*sin(b)+.46*sin(c));
  vec3 grad=scale*envelope*(.62*cos(a)*k1+.23*cos(b)*k2+.46*cos(c)*k3);
  offset=dir*amp*(d+pull);
  n=normalize(n-amp*dot(n,dir)*(grad+torque));
  #ifdef HB_TRAIN
   offset.x+=uv.x*(.0018*sin(2.*t+uv.y*6.)+.009*dragLag.x);
  #endif
 #endif
}
`
export const silkPixel=`
#ifdef HB_FLIGHT
 varying vec3 studioPoint;
 // Small, non-repeating yarn variations in the material chart.
 float fibreNoise(vec2 p){
  vec3 q=fract(vec3(floor(p).xyx)*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z)-.5;
 }
#endif
varying float hbAO,hbReverse;
varying vec2 hbMetres;
uniform sampler2D jacquard,selvedge,brocade,yarnMap;
uniform vec3 metalDye,finish;
uniform vec4 loom;
float alloy,wire,reverseFace,roughMap;
vec2 relief;
float clothRoughness(float base){
 #if defined(HB_FLIGHT) || defined(HB_FRINGE)
  return clamp(mix(base,.36,wire)+.12*reverseFace+.21*(roughMap-.52),.29,.85);
 #endif
 return clamp(mix(base,.326,wire)+.12*reverseFace+.175*(roughMap-.52),.23,.84);
}
float stripBand(float t,float l,float r,float feather){
 return smoothstep(l-feather,l+feather,t)*(1.-smoothstep(r-feather,r+feather,t));
}
void surface(inout vec4 dye){
 vec2 p=hbMetres;
 vec4 yarn=texture2D(yarnMap,p/.032);
 vec4 stamp=vec4(.5,.5,0.,.62);
 float base=1.;
 reverseFace=hbReverse;
 float line=0.;
 #if defined(HB_SAREE) || defined(HB_FLIGHT)
  float edge=min(p.y,1.15-p.y);
  float fw=clamp(.58*fwidth(edge),.00016,.012);
  float rim=1.-smoothstep(loom.x-fw,loom.x+fw,edge);
  float pick=edge/loom.x;
  // Register the first and last complete repeat against the two woven rails.
  vec2 usable=vec2(5.5-.796,1.15-2.*loom.x);
  vec2 repeatCount=max(vec2(1.),floor(usable*2./loom.y+.5))*.5;
  vec4 body=texture2D(jacquard,(p-vec2(.796,loom.x))*repeatCount/usable);
  vec4 border=texture2D(selvedge,vec2(p.x/(1.5*loom.x),pick));
  border.g=mix(border.g,1.-border.g,step(.575,p.y));
  float width=max(.001,fw/loom.x);
  float rail=stripBand(pick,.018,.103,width)+stripBand(pick,.765,.865,width);
  float seed=stripBand(pick,.205,.685,width);
  border.b=clamp(max(.92*rail,.08+seed*.063+.94*border.b),0.,1.);
  // The knot line is U=0 on both the open cloth and the train.
  float pallu=1.-smoothstep(.796-fw,.796+fw,p.x);
  float field=stripBand(p.x,.057,.738,fw);
  vec4 endPanel=texture2D(brocade,vec2((p.x-.057)/.227,p.y/.306));
  float ribs=stripBand(p.x,.008,.031,fw)+stripBand(p.x,.764,.785,fw);
  float grain=.5+.5*cos(p.x*355.)*cos(p.y*352.)*(1.-smoothstep(.003,.009,fwidth(p.y)));
  endPanel.b=clamp(mix(.41+.22*grain+.42*ribs,.098+.91*endPanel.b,field),0.,1.);
  #ifdef HB_FLIGHT
   // Register a full cross-border at the knotted end, mitre into the
   // long edges. The opposite cut has a plain silk turnback.
   float crossPick=p.x/loom.x;
   vec4 crossRail=texture2D(selvedge,vec2(p.y/(1.5*loom.x),crossPick));
   crossRail.rg=crossRail.gr;
   float cord=stripBand(crossPick,.018,.103,width)+stripBand(crossPick,.765,.865,width);
   crossRail.b=clamp(max(.92*cord,.08+.94*crossRail.b),0.,1.);
   vec4 panel=texture2D(brocade,vec2(3.*(p.x-loom.x)/(.738-loom.x),p.y/.306));
   panel.b=.098+.902*panel.b;
   endPanel=mix(endPanel,panel,stripBand(p.x,loom.x,.738,fw));
   endPanel=mix(endPanel,crossRail,1.-smoothstep(loom.x-fw,loom.x+fw,p.x));
   rim*=smoothstep(edge-fw,edge+fw,p.x);
   body=mix(body,vec4(.5,.5,0.,.64),smoothstep(5.492-fw,5.492+fw,p.x));
  #endif
  stamp=mix(mix(body,endPanel,pallu),border,rim);
  base*=1.-.28*rim-.23*pallu;
  line=1.-smoothstep(.001-fw,.0025+fw,edge);
  float sheer=loom.w*(1.-rim)*(1.-pallu*.72)*(1.-stamp.b);
  #ifdef HB_SAREE
   sheer*=.7*(1.-smoothstep(.86,1.32,p.x));
  #endif
  dye.a=1.-sheer;
 #elif defined(HB_BLOUSE) || defined(HB_COLLAR)
  vec4 embroidery=texture2D(jacquard,p/(loom.y*.72));
  vec4 band=texture2D(selvedge,vec2(p.x/.087,p.y/.053));
  float cuff=1.-smoothstep(.043,.045,p.y);
  #ifdef HB_COLLAR
   cuff=1.;
   band=texture2D(selvedge,vec2(p.x/.078,(p.y+.022)/.055));
  #endif
  stamp=embroidery;
  stamp.b*=finish.y<.5?.63:finish.y<1.5?0.:.91;
  if(finish.y>1.5){
   vec4 dense=texture2D(brocade,p/vec2(.127,.182));
   stamp=mix(dense,stamp,.38);
  }
  line=stripBand(p.y,.001,.004,.001);
  if(finish.y<.5)band.b*=.61;
  if(finish.y>.5&&finish.y<1.5)band.b*=.08;
  stamp=mix(stamp,band,cuff);
  base=.80-.21*cuff;
 #elif defined(HB_SEAM)
  stamp.b=.27;base=.45;
 #elif defined(HB_FRINGE)
  float binding=stripBand(p.x,.255,.365,.012);
  float bead=stripBand(p.x,.167,.251,.008);
  stamp.b=.19+.78*binding+.58*bead+.16*step(.68,fract(179.*p.y));
  base=1.05+.33*cos(2712.*p.y);
 #elif defined(HB_TRAIN)
  stamp.b=.15+.78*stripBand(p.x,.19,.46,.02)+.14*step(.62,fract(9.*p.y));
  base=.72;
 #endif
 float mask=clamp(max(stamp.b,line*.96),0.,1.);
 wire=mask*(1.-.39*reverseFace);
 alloy=wire*finish.x;
 roughMap=.64*stamp.a+.36*yarn.a;
 relief=(stamp.rg-.502)*(.51+.44*mask)*mix(1.,-.5,reverseFace)
        +(yarn.rg-.5)*loom.z*(1.+wire);
 // A second, longer scale picks up spun slubs before individual
 // crossings are resolved. Keep this registered to the moving cloth.
 vec4 fibreMap=texture2D(yarnMap,p*vec2(2.1,9.7));
 float slub=(yarn.b-.5)*(.56+.73*wire)+(fibreMap.a-.5)*(.105+.24*wire);
 float pickLight=texture2D(yarnMap,p.yx*vec2(6.2,.86)).b-.5;
 relief+=vec2(fibreMap.g-.5,pickLight)*(.054+wire*.16);
 roughMap+=pickLight*(.16+wire*.42);
 slub+=pickLight*(.22+wire*.36);

 vec3 fibre=dye.rgb*.78*base*(1.-.095*reverseFace);
 vec3 zari=metalDye*(1.+(yarn.a-.5)*.52);
 #ifdef HB_FLIGHT
  // Vary the lengthwise filaments and the shorter weft independently.
  // Filter the fine picks away when the cloth no longer resolves them.
  vec2 footprint=fwidth(p);
  float spun=fibreNoise(p*vec2(31.,920.))*(1.-smoothstep(.0006,.002,footprint.y));
  float crossYarn=fibreNoise(p*vec2(810.,93.))*(1.-smoothstep(.0006,.002,footprint.x));
  float pickWave=sin(3141.593*p.y+.52*spun)*(1.-smoothstep(.00045,.0018,footprint.y));
  float warpWave=cos(3926.991*p.x)*(1.-smoothstep(.00035,.0014,footprint.x));
  slub=slub*.57+.19*spun+.12*crossYarn+.034*warpWave+.025*pickWave;
  // Longer, duller return floats break up the gold on the back.
  float floats=cos(1478.4*p.y+1.7*crossYarn)*(1.-smoothstep(.001,.004,footprint.y));
  wire=mask*mix(1.,.52+.21*floats+.10*spun,reverseFace);
  // Fine ridges of the wound thread cross the base yarn. The underside
  // exposes more weft and the returns have a broader, dimmer reflection.
  float wrap=pickWave*(.73+.27*warpWave);
  alloy=wire*finish.x;
  roughMap+=wire*(.32*wrap-.41*spun)+.17*crossYarn+.13*pickWave-.16*spun;
  relief=relief*.74+vec2(.041*warpWave+.019*crossYarn,.054*pickWave+.05*reverseFace*floats)
    +wire*vec2(.064*crossYarn,.103*wrap+.056*spun);
  zari*=.86+.19*wrap+.37*spun-.13*reverseFace;
  fibre*=1.+reverseFace*(.06*floats+.04*crossYarn);
 #endif
 dye.rgb=mix(fibre,zari,wire)*(1.+slub);
}
`

