import {artShader,layThreads} from './inlay'
import {panelMM} from './edge'
// Seam normals in the fitted model's Y-up coordinate system.
const wristAxis='p.x<-.16?vec3(.089,1.,-.369):vec3(.76,.241,-.61)'
// Contact is a second glTF channel. X holds local ambient visibility.
// Y packs the side of the sheet and the artist-defined release weight.
export const grainVertex=`
attribute vec2 contact;
varying vec3 clothLocal;
#ifdef HB_PLASTER
 varying vec3 castPoint;
 varying vec3 jointAxis;
 varying float capSide;
#endif
#ifdef HB_SAREE
 attribute vec2 loomUV;
 varying vec2 fittedMetres;
 varying float formHeight;
#endif
varying vec2 hbMetres;
varying float hbAO,hbReverse;
#ifdef HB_FLIGHT
 varying vec3 studioPoint;
#endif
uniform float silkTime,mobility;
#if defined(HB_BLOUSE) || defined(HB_SAREE)
 varying vec3 dressPoint;
#endif
uniform vec2 dragLag;
void settle(vec3 p,inout vec3 n,out vec3 offset){
 offset=vec3(0.);
 hbAO=contact.x;
 hbReverse=step(.5,contact.y);
 float freePart=clamp((contact.y-.64*hbReverse)/.36,0.,1.);
 clothLocal=p;
 hbMetres=uv;
 #if defined(HB_BLOUSE) || defined(HB_SAREE)
  dressPoint=p;
 #endif
 #ifdef HB_PLASTER
  castPoint=p;
  capSide=1.-smoothstep(.62,.87,n.y);
  jointAxis=normalMatrix*(${wristAxis});
 #endif
 #ifdef HB_SAREE
  fittedMetres=loomUV*vec2(5.5,2.2);
  formHeight=p.y;
 #elif defined(HB_BLOUSE)
  // Keep the grain continuous across the packed AO islands. The weft
  // tilts a little on each sleeve and stays level across the torso.
  float arm=smoothstep(.142,.19,abs(p.x));
  hbMetres=vec2(p.x+.47*p.z,p.y+arm*(.22*(abs(p.x)-.16)+.16*p.z));
 #elif defined(HB_BINDING)
  // U repeats around each bias binding. V spans exactly one width.
  hbMetres*=vec2(.042,.028);
 #endif
 #if defined(HB_FLIGHT) || defined(HB_SAREE)
  hbMetres*=vec2(5.5,1.15);
 #endif
 #if defined(HB_FLIGHT) || defined(HB_FRINGE)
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
#ifdef HB_PLASTER
 varying vec3 castPoint;
 varying vec3 jointAxis;
 varying float capSide;
 // Recess and rounded joint lips on the removable hands. Evaluate in
 // model space so light and shadow stay registered during inspection.
 vec3 joint(vec3 p){
  bool hanging=p.x<-.16;
  vec3 centre=hanging?vec3(-.242,1.098,.101):vec3(.096,1.239,.237);
  vec3 axis=normalize(${wristAxis});
  vec3 v=p-centre;
  float gap=dot(v,axis);
  float aa=clamp(.48*fwidth(gap),.00003,.003);
  float enabled=1.-smoothstep(.042,.072,length(v));
  float seam=1.-smoothstep(.00073-aa,.00073+aa,abs(gap));
  float bead=1.-smoothstep(.0012-aa,.00225+aa,abs(gap));
  return vec3(seam,bead,sign(gap)*(bead-seam))*enabled;
 }
#endif
#ifdef HB_SAREE
 varying vec2 fittedMetres;
 varying float formHeight;
#endif
#ifdef HB_FLIGHT
 varying vec3 studioPoint;
#endif
#if defined(HB_SAREE) || defined(HB_FLIGHT) || defined(HB_BLOUSE)
 // Small, non-repeating yarn variations in the material chart.
 float fibreNoise(vec2 p){
  vec3 q=fract(vec3(floor(p).xyx)*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z)-.5;
 }
#endif
varying float hbAO,hbReverse;
varying vec2 hbMetres;
#if defined(HB_BLOUSE) || defined(HB_SAREE)
 varying vec3 dressPoint;
 uniform sampler2D silkGrain;
 // Soft horizontal pull lines on the fitted blouse and local diagonal
 // creases from the hip. Work in the rest pose to avoid sliding on turns.
 vec2 tension(vec3 p){
  float x=p.x,y=p.y,z=p.z;
  #ifdef HB_BLOUSE
   float underarm=smoothstep(.065,.16,abs(x));
   float pull=y+.58*abs(x)+.31*z+.007*sin(67.*x+26.*y);
   float band=sin(143.*pull+2.*sin(58.*y+35.*z))+.41*sin(294.*pull);
   float gathers=sin(105.*x+51.*z+5.*y+.85*sin(62.*z));
   float hem=exp(-abs(y-1.345)*24.);
   return vec2(.066*gathers*(.35+hem),(.022+.07*underarm)*band)*(.68+sin(53.*y+17.*x)*.32);
  #else
   float hip=smoothstep(.29,.81,y)*(1.-smoothstep(1.13,1.31,y));
   float side=smoothstep(-.04,.17,abs(x))*(1.-smoothstep(.14,.21,z));
   float pull=y+.57*x+.46*z+.012*sin(19.*y+26.*x)+.006*sin(63.*z-21.*x);
   float phase=106.*pull+2.*sin(39.*y+.53*sin(42.*x));
   float halfWave=sin(phase)-.52*sin(phase*2.+.21);
   float grip=hip*side*(.5+.5*sin(19.*x-34.*y+18.*z));
   return vec2(.155,.046)*halfWave*grip;
  #endif
 }
#endif
#ifdef HB_FLIGHT
 uniform vec3 windowLight;
 uniform sampler2D silkGrain;
#endif
uniform sampler2D jacquard,selvedge,yarnMap,endpiece;
uniform float rowHeight,silkEnds,fabricId;
uniform vec3 knotDye;
const float endWidth=${panelMM/1000};
uniform vec3 metalDye,finish,borderDye,embroideredDye;
uniform vec4 loom;
float alloy,wire,reverseFace,roughMap,spark,hbOcclusion;
vec2 relief;
${artShader}
float clothRoughness(float base){
 #if defined(HB_FLIGHT) || defined(HB_SAREE)
  return clamp(mix(base,.385+.08*finish.z,wire)+.12*reverseFace+.22*(roughMap-.52),.29,.86);
 #endif
 return clamp(mix(base,.326,wire)+.12*reverseFace+.175*(roughMap-.52),.23,.84);
}
float stripBand(float t,float l,float r,float feather){
 return smoothstep(l-feather,l+feather,t)*(1.-smoothstep(r-feather,r+feather,t));
}
void surface(inout vec4 dye){
 vec2 p=hbMetres;
 vec4 yarn=texture2D(yarnMap,p/.023);
 vec4 stamp=vec4(.5,.5,0.,.62);
 float base=1.;
 reverseFace=hbReverse;
 #ifdef HB_FLIGHT
  reverseFace=gl_FrontFacing?0.:1.;
 #endif
 float line=0.;
 #if defined(HB_SAREE) || defined(HB_FLIGHT)
  float edge=min(p.y,1.15-p.y);
  float pleating=0.;
  #ifdef HB_SAREE
   // The gathered shoulder compresses a much wider strip into the
   // same space. Use a smooth change of chart across the bias fold.
   pleating=1.-smoothstep(1.65,2.55,p.x);
   float hem=smoothstep(2.43,2.95,p.x);
   float lower=smoothstep(.51,.63,p.y);
   edge*=mix(1.,.54,pleating*(.68+.32*lower))+.34*hem;
  #endif
  float fw=clamp(.58*fwidth(edge),.00016,.012);
  float rim=1.-smoothstep(loom.x-fw,loom.x+fw,edge);
  float exposed=1.;
  #ifdef HB_SAREE
   // Station 190 on the top edge is still inside the waist. The free
   // border emerges on the diagonal, leaving the entire lower hem intact.
   exposed=1.-(1.-step(.575,p.y))*smoothstep(2.53,2.65,p.x);
   rim*=exposed;
  #endif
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
  float period=q.x*repeats/5.5;
  #ifdef HB_SAREE
   // The last metre hangs almost vertically. Equalise the spacing
   // of the gold rosettes across the draped and hanging sections.
   period+=(.69*min(q.x,1.80)+.29*max(q.x-1.80,0.))*repeats/5.5;
  #endif
  vec4 border=texture2D(selvedge,vec2(period,edge/loom.x));
  border.g=mix(border.g,1.-border.g,step(.575,p.y));
  float width=max(.001,fw/loom.x);
  float rail=stripBand(pick,.014,.045,width)+stripBand(pick,.744,.766,width);
  border.b=clamp(max(.9*rail,border.b),0.,1.);

  // Long borders own the corners. The end frame terminates on their
  // continuous inner cord, with a whole number of rows between the two.
  float fx=clamp(.58*fwidth(p.x),.00016,.012);
  float pallu=1.-smoothstep(endWidth-fx,endWidth+fx,p.x);
  vec2 uvEnd=(q-vec2(0.,loom.x))/vec2(endWidth,rowHeight);
  #ifdef HB_SAREE
   uvEnd.y=(q.y-loom.x/.54)*((1.15-2.*loom.x)/(1.15-2.*loom.x/.54))/rowHeight;
  #endif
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
  if(artLayout[1].z>0.&&pallu<.5)body=vec4(.502,.502,0.,.62);
  if(artLayout[3].z>0.&&pallu>.5)body=vec4(.502,.502,0.,.62);
  if(artLayout[2].z>0.)border=vec4(.502,.502,rail,.62);
  stamp=mix(body,border,rim);
  base*=1.-.25*rim-.18*pallu*(1.-rim);
  line=exposed*(1.-smoothstep(.001-fw,.0025+fw,edge));
  float sheer=loom.w*(1.-rim)*(1.-pallu*.72)*(1.-stamp.b);
  #ifdef HB_SAREE
   // Allow the original layers to show through the shoulder and free
   // pallu. Keep the tucked, lined lower skirt opaque.
   float hanging=1.-smoothstep(1.05,1.60,p.x);
   float shoulderVeil=.42*smoothstep(1.30,1.53,formHeight);
   sheer*=mix(shoulderVeil,1.,hanging);
  #endif
  dye.a=1.-sheer;
 #elif defined(HB_BINDING)
  // Two gold cords flank a running line of seed stitches.
  vec2 binding=p/vec2(.042,.028);
  float v=binding.y;
  float fw=clamp(.51*fwidth(v),.01,.14);
  float pick=binding.x*3.;
  float bead=length(vec2(fract(pick)-.5,(v-.49)*1.68));
  float center=1.-smoothstep(.24-fw,.24+fw,bead);
  float tooth=1.-smoothstep(.11-fw,.11+fw,abs(v-.78)+abs(fract(2.*pick)-.5)*.28);
  float rails=stripBand(v,.04,.16,fw)+stripBand(v,.85,.94,fw);
  stamp.b=clamp(rails+tooth+stripBand(bead,.25,.40,fw)+stripBand(v,.20,.29,fw),0.,1.);
  float detail=1.-smoothstep(.025,.15,fw);
  stamp.b+=.72*detail*stripBand(bead,.11,.15,fw*.65);
  stamp.g+=.12*sin(31.42*v);
  stamp.r+=.09*sin(6.283*pick);
  dye.rgb=mix(dye.rgb,embroideredDye,center);
 #elif defined(HB_PAISLEY)
  float radial=1.-p.y;
  float flute=cos(p.x*100.531);
  float fw=clamp(.42*fwidth(radial),.012,.09);
  stamp.b=stripBand(radial,.76,.96,fw)+stripBand(radial,.28,.39,fw)+
    stripBand(radial,.46,.69,fw)*(.43+.38*flute)+1.-smoothstep(.13,.24,radial);
  stamp.r+=.15*flute;
  stamp.g+=.15*cos(radial*32.);
  base=1.12;
 #elif defined(HB_CORD)
  stamp.b=.88;
 #elif defined(HB_TASSELS)
  base=1.14;
 #elif defined(HB_BLOUSE)
  base=finish.y>1.5?.72:1.;
 #elif defined(HB_SEAM)
  base=finish.y>1.5?.42:.62;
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
 #if defined(HB_BINDING) || defined(HB_PAISLEY) || defined(HB_CORD)
  zari=borderDye*(1.08+.36*(yarn.a-.5));
 #elif defined(HB_BLOUSE)
  // Fine raw silk with short weft slubs and softer spun warp ridges.
  float scale=finish.y<.5?1.:.22;
  vec2 fp=fwidth(p);
  float split=1.-smoothstep(.0005,.002,fp.y);
  float nub=fibreNoise(p*vec2(152.,1280.))*split;
  float fleck=fibreNoise(p*vec2(445.,153.))*split;
  float slubs=fibreNoise(p*vec2(71.,632.))*(1.-smoothstep(.0009,.003,fp.y));
  float weft=sin(5230.*p.y+1.9*slubs)*split;
  float twist=cos(4970.*p.x+.56*fleck)*(1.-smoothstep(.00055,.0013,fp.x));
  slub=scale*(.105*nub+.072*slubs+.062*fleck+.024*weft+.026*twist);
  float hemEase=1.-smoothstep(.0,.112,abs(p.y-1.318));
  float pull=sin(242.*p.y+5.*sin(44.*p.x)+2.6*sin(97.*p.y+32.*p.x));
  relief=vec2(.023*twist+.036*fleck,.055*nub+.045*weft+.04*slubs)*scale
    +vec2(.021,.032)*pull*hemEase;
  roughMap=.57+scale*(.18*nub+.08*twist);
 #endif
 #if defined(HB_SAREE) || defined(HB_FLIGHT)
  // Vary the lengthwise filaments and the shorter weft independently.
  // Filter the fine picks away when the cloth no longer resolves them.
  vec2 footprint=fwidth(p);
  float spun=fibreNoise(p*vec2(31.,920.))*(1.-smoothstep(.0006,.002,footprint.y));
  float crossYarn=fibreNoise(p*vec2(810.,93.))*(1.-smoothstep(.0006,.002,footprint.x));
  float pickWave=sin(3141.593*p.y+.92*spun)*(1.-smoothstep(.00045,.0018,footprint.y));
  float warpWave=cos(3926.991*p.x)*(1.-smoothstep(.00035,.0014,footprint.x));
  slub=slub*.57+.19*spun+.12*crossYarn+.034*warpWave+.025*pickWave;
  // Dense warp floats, ribbed mulberry silk, cotton-silk slubs and
  // open plain weave. All four stay registered to the same cloth UV.
  float thread=1.-smoothstep(.0007,.00185,max(footprint.x,footprint.y));
  float slubs=fibreNoise(p*vec2(31.,385.))*(1.-smoothstep(.0015,.0045,footprint.y));
  float rib=sin(1633.63*p.y+.61*slubs)*thread;
  float grid=(cos(2380.*p.x)+cos(2380.*p.y))*thread;
  if(fabricId<.5){
   fibre*=.93+.08*slubs;
   relief.y+=.024*rib;
  }else if(fabricId<1.5){
   fibre*=.74+.064*rib+.045*crossYarn;
   relief.y+=.115*rib;
   roughMap+=.145*rib;
  }else if(fabricId<2.5){
   fibre=mix(fibre,sqrt(fibre),.13)*(.96+.22*slubs+.032*grid);
   relief+=vec2(.05*grid,.10*slubs);
   roughMap+=.23*slubs;
  }else{
   fibre=mix(fibre,sqrt(fibre),.21)*(1.+.068*grid);
   relief+=vec2(.044*grid,-.034*grid);
   roughMap-=.056*grid;
  }
  // Longer, duller return floats break up the gold on the back.
  float floats=cos(1478.4*p.y+1.7*crossYarn)*(1.-smoothstep(.001,.004,footprint.y));
  wire=mask*mix(1.,.52+.21*floats+.10*spun,reverseFace);
  #ifdef HB_SAREE
   // Keep fine gold threads visible when individual picks share a pixel.
   wire+=wire*(1.-wire)*.35*(1.-resolve);
  #endif
  // Fine ridges of the wound thread cross the base yarn. The underside
  // exposes more weft and the returns have a broader, dimmer reflection.
  float wrap=pickWave*(.73+.27*warpWave);
  alloy=wire*finish.x;
  roughMap+=wire*(.32*wrap-.41*spun)+.17*crossYarn+.13*pickWave-.16*spun;
  relief=relief*.74+vec2(.041*warpWave+.019*crossYarn,.054*pickWave+.05*reverseFace*floats)
    +wire*vec2(.064*crossYarn,.103*wrap+.056*spun);
  zari*=.98+.13*wrap+.30*spun-.13*reverseFace;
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
  relief+=wire*strand*vec2(.18*foil*resolve+.16*bind,.28*tuck*(1.-.53*bind));
  roughMap+=wire*strand*(.24*bind-.19*crown-.55*foil*resolve);
  float gleam=smoothstep(.23,.52,foil+.21*crown-.07*bind);
  spark=gleam*resolve*(.76+.65*crown)*(1.-.41*finish.z);
  float patina=fibreNoise(p*vec2(38.,144.))*(1.-smoothstep(.001,.003,footprint.y));
  zari*=max(.13,.96+.23*crown-.28*bind+(.32*foil+.32*lane)*metalDetail+
       (.2+.53*finish.z)*patina);
  float shoulder=dot(stamp.rg-.502,vec2(-.69,-.72))*resolve*strand;
  float shadeRoll=clamp(.76+1.5*shoulder+.31*crown-.24*bind+.3*lane*metalDetail,.14,1.34);
  hbOcclusion=mix(1.,shadeRoll,wire*resolve)*(1.-.55*castShade);
  fibre*=max(.28,1.-.97*flank-.16*wire);
  // The return floats on the back catch a broader, more subdued reflection.
  wire*=mix(1.,.88+.12*floats,reverseFace);
  alloy=wire*finish.x;
 #ifdef HB_FLIGHT
  // Bias creases cross several motifs. Their highlights use the warp
  // frame so they turn with the cloth and meet the selvedge continuously.
  vec4 micro=texture2D(silkGrain,p*3.12)-.5;
  vec4 flecks=texture2D(silkGrain,p*.94)-.5;
  float phaseA=51.*p.x+22.*p.y+3.*sin(p.x*5.2-p.y*3.)+sin(23.*p.y+4.*p.x);
  float phaseB=92.*p.x-37.*p.y+sin(31.*p.x+9.*p.y);
  float crimp=sin(phaseA)*(.56+.44*cos(7.*p.x+4.*p.y));
  float crossFold=sin(phaseB)*(.45+.42*sin(4.4*p.x+11.*p.y));
  relief+=vec2(.053,.025)*crimp+vec2(.033,-.017)*crossFold;
  relief+=micro.rg*.13+flecks.rg*.048;
  // Alternating over-under crowns resolve into individual yarns in
  // inspection mode, then filter back to satin below the pixel limit.
  vec2 fine=1.-smoothstep(vec2(.00014),vec2(.00048),footprint);
  float warp=sin(8270.*p.x+.51*micro.r)*fine.x;
  float weft=cos(7270.*p.y+.32*micro.g)*fine.y;
  float crossing=.5+.5*sin(4135.*p.x)*cos(3635.*p.y);
  relief+=vec2(.094*warp*crossing,.123*weft*(1.-crossing));
  slub+=.17*micro.b+.12*flecks.g+.084*(warp*crossing+weft*(1.-crossing));
  roughMap+=.26*micro.a+.15*flecks.a;
  zari*=.89+.42*micro.g+.23*flecks.a;
  hbOcclusion*=.952+.048*crimp;
 #endif
 #elif defined(HB_FRINGE) || defined(HB_TRAIN)
  zari=knotDye;
  wire*=1.-.86*silkEnds;
  alloy=wire*finish.x;
 #endif
 #if defined(HB_BLOUSE) || defined(HB_SAREE)
  // Unbleached slubs, small filament bundles and the broader grain of
  // the dyed silk stay resolved at different levels of magnification.
  vec2 uvSilk=p;
  #ifdef HB_SAREE
   uvSilk=fittedMetres;
  #endif
  vec4 silk=texture2D(silkGrain,uvSilk*3.12)-.5;
  vec4 flecks=texture2D(silkGrain,uvSilk*1.06)-.5;
  vec2 drape=tension(dressPoint);
  float bundle=silk.b*.25+flecks.b*.21+silk.r*.28;
  relief+=drape+silk.rg*.098+flecks.rg*.061;
  roughMap+=silk.a*.17+bundle*.21;
  slub+=bundle+flecks.g*(.17+.38*wire);
  fibre*=1.+silk.a*.12;
  zari*=.88+.38*silk.g+.16*flecks.a;
 #endif
 dye.rgb=mix(fibre,zari,wire)*(1.+slub);
 ${layThreads}
}
`

