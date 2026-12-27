import {panelMM} from './edge'
import {swingShader} from './suspension'
// Contact is a second glTF channel. X holds local ambient visibility.
// Y packs the side of the sheet and the artist-defined release weight.
export const grainVertex=swingShader+`
attribute vec2 contact;
#ifdef HB_SAREE
 attribute vec2 loomUV;
 varying vec2 fittedMetres;
#endif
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
 #ifdef HB_SAREE
  fittedMetres=loomUV*vec2(5.5,2.2);
 #elif defined(HB_BLOUSE)
  // The fitted blouse has packed UV islands, not a metre-wide panel.
  hbMetres*=2.65;
 #endif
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
#ifdef HB_SAREE
 varying vec2 fittedMetres;
#endif
#ifdef HB_FLIGHT
 varying vec3 studioPoint;
#endif
#if defined(HB_SAREE) || defined(HB_FLIGHT)
 // Small, non-repeating yarn variations in the material chart.
 float fibreNoise(vec2 p){
  vec3 q=fract(vec3(floor(p).xyx)*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z)-.5;
 }
#endif
varying float hbAO,hbReverse;
varying vec2 hbMetres;
uniform sampler2D jacquard,selvedge,brocade,yarnMap,endpiece;
uniform float rowHeight,silkEnds;
uniform vec3 knotDye;
const float endWidth=${panelMM/1000};
uniform vec3 metalDye,finish;
uniform vec4 loom;
float alloy,wire,reverseFace,roughMap,spark,hbOcclusion;
vec2 relief;
float clothRoughness(float base){
 #if defined(HB_FLIGHT) || defined(HB_SAREE)
  return clamp(mix(base,.345+.064*finish.z,wire)+.12*reverseFace+.25*(roughMap-.52),.22,.85);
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
  // All four layouts share the same cut and texel density on both meshes.
  // A pick may start a fraction of a millimetre early. It cannot move a rail.
  vec2 fp=fwidth(p);
  float resolve=1.-smoothstep(.00036,.00155,max(fp.x,fp.y));
  vec2 drift=vec2(fibreNoise(p.yx*vec2(890.,31.)),fibreNoise(p*vec2(730.,53.)));
  vec2 q=p+drift*.00078*resolve;
  vec2 usable=vec2(5.5-endWidth,1.15-2.*loom.x);
  vec2 repeatCount=max(vec2(1.),floor(usable*2./loom.y+.5))*.5;
  #ifdef HB_SAREE
   vec4 body=texture2D(jacquard,(fittedMetres+drift*.00078*resolve)/loom.y);
  #else
   vec4 body=texture2D(jacquard,(q-vec2(endWidth,loom.x))*repeatCount/usable);
  #endif
  float repeats=floor(5.5/(1.5*loom.x)+.5);
  vec4 border=texture2D(selvedge,vec2(q.x*repeats/5.5,min(q.y,1.15-q.y)/loom.x));
  border.g=mix(border.g,1.-border.g,step(.575,p.y));
  float width=max(.001,fw/loom.x);
  float rail=stripBand(pick,.018,.103,width)+stripBand(pick,.765,.865,width);
  border.b=clamp(max(.91*rail,.055+.945*border.b),0.,1.);

  // Long borders own the corners. The end frame terminates on their
  // continuous inner cord, with a whole number of rows between the two.
  float fx=clamp(.58*fwidth(p.x),.00016,.012);
  float pallu=1.-smoothstep(endWidth-fx,endWidth+fx,p.x);
  vec2 uvEnd=(q-vec2(0.,loom.x))/vec2(endWidth,rowHeight);
  vec2 dx=vec2(.00086/endWidth,0.),dy=vec2(0.,.00086/rowHeight);
  // Derivatives stay outside divergent flow. Skip all six endpiece taps
  // on the body, which covers most of the cloth in a full-length shot.
  vec2 gx=dFdx(uvEnd),gy=dFdy(uvEnd);
  float castShade=0.;
  if(pallu>0.&&rim<1.){
   float face=textureGrad(endpiece,uvEnd,gx,gy).r;
   float l=textureGrad(endpiece,uvEnd-dx,gx,gy).r,rt=textureGrad(endpiece,uvEnd+dx,gx,gy).r;
   float low=textureGrad(endpiece,uvEnd-dy,gx,gy).r,high=textureGrad(endpiece,uvEnd+dy,gx,gy).r;
   // The raised ends of the foil rolls shelter the silk on their far side.
   float shade=textureGrad(endpiece,uvEnd-1.42*(dx+dy),gx,gy).r;
   castShade=max(0.,shade-face)*pallu*(1.-rim)*resolve;
   vec2 bevel=vec2(l-rt,low-high)*.43;
   body=mix(body,vec4(.502+bevel,face,.62-.31*face),pallu);
  }
  stamp=mix(body,border,rim);
  base*=1.-.25*rim-.18*pallu*(1.-rim);
  line=1.-smoothstep(.001-fw,.0025+fw,edge);
  float sheer=loom.w*(1.-rim)*(1.-pallu*.72)*(1.-stamp.b);
  #ifdef HB_SAREE
   sheer*=.7*(1.-smoothstep(.86,1.32,p.x));
  #endif
  dye.a=1.-sheer;
 #elif defined(HB_BLOUSE) || defined(HB_COLLAR)
  vec4 embroidery=texture2D(jacquard,p/(loom.y*.72));
  vec4 band=texture2D(selvedge,vec2(p.x/.087,p.y/.053));
  // Nivi supplies the cuffs and stand together in the blouse_trim slot.
  float cuff=0.;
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
 #if defined(HB_SAREE) || defined(HB_FLIGHT)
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
  // A wrapped weft follows the over-under pattern. Raised sections have
  // cylindrical crowns, dark grooves and sporadic bright foil facets.
  float metalDetail=1.-smoothstep(.00042,.0013,footprint.y);
  float row=floor(p.y*820.);
  float foil=fibreNoise(vec2(p.x*260.,row));
  float lane=fibreNoise(vec2(row,p.x*24.));
  float phase=5152.212*p.y+.52*lane+.29*warpWave;
  float crown=cos(phase)*metalDetail;
  float tuck=sin(phase)*metalDetail;
  float ties=sin(2080.*p.x+3.14159*mod(row,2.)+.45*foil);
  float strand=mix(1.,.55,reverseFace);
  float bind=smoothstep(.59,1.,ties)*metalDetail;
  float flank=length(stamp.rg-.502);
  relief+=wire*strand*vec2(.28*foil*resolve+.22*bind,.44*tuck*(1.-.53*bind));
  roughMap+=wire*strand*(.24*bind-.19*crown-.55*foil*resolve);
  float gleam=smoothstep(.23,.52,foil+.21*crown-.07*bind);
  spark=gleam*resolve*(.76+.65*crown)*(1.-.41*finish.z);
  float patina=fibreNoise(p*vec2(38.,144.))*(1.-smoothstep(.001,.003,footprint.y));
  zari*=max(.13,.88+.31*crown-.34*bind+(.45*foil+.45*lane)*metalDetail+
       (.2+.53*finish.z)*patina);
  float shoulder=dot(stamp.rg-.502,vec2(-.69,-.72))*resolve*strand;
  float shadeRoll=clamp(.76+1.5*shoulder+.31*crown-.24*bind+.3*lane*metalDetail,.14,1.34);
  hbOcclusion=mix(1.,shadeRoll,wire*resolve)*(1.-.55*castShade);
  fibre*=max(.28,1.-.97*flank-.16*wire);
  // The return floats on the back catch a broader, more subdued reflection.
  wire*=mix(1.,.88+.12*floats,reverseFace);
  alloy=wire*finish.x;
 #elif defined(HB_FRINGE) || defined(HB_TRAIN)
  zari=knotDye;
  wire*=1.-.86*silkEnds;
  alloy=wire*finish.x;
 #endif
 dye.rgb=mix(fibre,zari,wire)*(1.+slub);
}
`

