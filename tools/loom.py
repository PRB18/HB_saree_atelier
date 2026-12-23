"""Build the HB display cloth and fitted Nivi ensemble. Run with Blender -b --factory-startup -P tools/loom.py."""
import bpy, os, math
from math import sin, cos, exp, pi, sqrt
from pathlib import Path
from mathutils import Vector
OUT=Path(__file__).resolve().parents[1]/'assets'
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
sc.unit_settings.scale_length=1
sc.render.engine='CYCLES'
sc.world=bpy.data.worlds.new('Warm studio')
sc.world.color=(.36,.32,.29)
def group(n):
 c=bpy.data.collections.new(n);sc.collection.children.link(c);return c
air=group("01  •  Suspended silk")
dress=group("02  •  Draped dress form")
rig=group("03  •  Studio")
def material(name,col,metal=0,rough=.42):
 m=bpy.data.materials.new(name);m.use_nodes=True
 b=m.node_tree.nodes.get("Principled BSDF")
 b.inputs["Base Color"].default_value=(*col,1);b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=rough
 m.diffuse_color=(*col,1)
 return m
silk=material('Silk',(.012,.20,.17),.23,.36)
gold=material('Gilt',(.8,.44,.12),.7,.28)
linen=material('Porcelain',(.84,.71,.57),0,.66)
seam=material('Trim',(.39,.15,.024),.35,.35)
def sat(v):return max(0,min(1,v))
def smooth(a,b,x):
 t=sat((x-a)/(b-a));return t*t*(3-2*t)
def val(t,pts):
 if t<=pts[0][0]: return pts[0][1:]
 if t>=pts[-1][0]:return pts[-1][1:]
 j=1
 while pts[j][0]<t:j+=1
 a,b,c,d=pts[max(0,j-2)],pts[j-1],pts[j],pts[min(j+1,len(pts)-1)]
 h=c[0]-b[0];f=(t-b[0])/h;w=f*f*(3-2*f)
 return tuple(b[i]*(1-w)+c[i]*w+h*f*(1-f)*((1-f)*(c[i]-a[i])/(c[0]-a[0])-f*(d[i]-b[i])/(d[0]-b[0])) for i in range(1,len(b)))
def make(name,verts,faces,uv,mat,grp):
 m=bpy.data.meshes.new(name)
 m.from_pydata([(x,-z,y) for x,y,z in verts],[],faces);m.update()
 lay=m.uv_layers.new(name='Loom')
 coords=[v for lp in m.loops for v in (uv[lp.vertex_index][0],1-uv[lp.vertex_index][1])]
 lay.data.foreach_set('uv',coords)
 m.polygons.foreach_set('use_smooth',[True]*len(faces))
 obj=bpy.data.objects.new(name,m);grp.objects.link(obj);obj.data.materials.append(mat)
 return obj
def grid(name,n,k,fn,tex,mat=silk,grp=dress,reverse=False):
 vs=[];ts=[];fs=[]
 for i in range(n+1):
  for j in range(k+1):
   u,v=i/n,j/k;vs.append(fn(u,v));ts.append(tex(u,v))
   if i*j:
    t=i*(k+1)+j;face=(t-k-2,t-1,t,t-k-1)
    fs.append(face[::-1] if reverse else face)
 ob=make(name,vs,fs,ts,mat,grp)
 if name not in ['Flight','Wrap','Pleats','Train','Sash','Bodice','SleeveL','SleeveR']: return ob
 # A second UV set holds lengths along the loom in metres. Use the median
 # length across the panel with a local correction for curvature near the edge.
 def distance(i,j):
  return sqrt(sum((a-b)**2 for a,b in zip(vs[i],vs[j])))
 step=k+1
 run=[0.]*len(vs);crosswise=[0.]*len(vs)
 for i in range(n+1):
  for j in range(k+1):
   h=i*step+j
   if i:run[h]=run[h-step]+distance(h,h-step)
   if j:crosswise[h]=crosswise[h-1]+distance(h,h-1)
 samples=[sum(run[i*step+j] for j in range(step))/step for i in range(n+1)]
 coords=[]
 for i in range(n+1):
  for j in range(k+1):
   h=i*step+j
   weight=.18 if name in ['Wrap','Pleats'] else .34
   warp=samples[i]*(1-weight)+run[h]*weight
   weft=crosswise[i*step+k]-crosswise[h]
   if name=='Flight':weft=(.82*j/k+.18*crosswise[h]/crosswise[i*step+k])*1.14
   if name=='Train':warp=samples[n]-samples[i]
   if name in ['Pleats','Wrap']:weft=(1-j/k)*1.015
   if name=='Sash':warp=samples[n]-samples[i]+.98
   if name=='Pleats':warp+=.545
   coords.append((warp,1-weft))
 # Roll the exposed edge around a small hem. Give its underside a
 # short return, so an edge-on border has a real silhouette in all views.
 if name in ['Train','Flight','Wrap','Pleats','Sash','SleeveL','SleeveR','Bodice']:
  edges=[([i*step+k for i in range(n+1)],-1)]
  if name in ['Flight','Sash','Train','Bodice']: edges.append(([i*step for i in range(n+1)],1))
  if name=='Flight':edges.extend([(list(range(step)),step),([n*step+j for j in range(step)],-step)])
  if name=='Train':edges.append(([n*step+j for j in range(step)],-step))
  for edge,along in edges:
   start=len(vs)
   for h,idx in enumerate(edge):
    P=Vector(vs[idx]);I=Vector(vs[idx+along])-P
    V=Vector(vs[edge[min(h+1,len(edge)-1)]])-Vector(vs[edge[max(0,h-1)]])
    outward=I.cross(V).normalized()
    if along<0:outward=-outward
    if name in ['Wrap','Pleats','Bodice','SleeveL','SleeveR']:
     if outward.x*P.x+outward.z*P.z<0:outward=-outward
    elif name=='Train' and outward.z>0:outward=-outward
    elif name=='Sash' and outward.x*P.x+outward.z*P.z<0:outward=-outward
    r=.00085 if name not in ['Bodice','SleeveL','SleeveR'] else .00055
    for l,(a,b) in enumerate([(0,0),(-1,1),(0,2),(3,2.2)]):
     vs.append(tuple(P+I.normalized()*a*r-outward*b*r))
     ts.append(ts[idx])
     coords.append(coords[idx])
     if h*l:
      f=start+4*h+l
      fs.append((f-5,f-1,f,f-4))
  m=ob.data
  bpy.data.objects.remove(ob,do_unlink=True)
  bpy.data.meshes.remove(m)
  ob=make(name,vs,fs,ts,mat,grp)
 layer=ob.data.uv_layers.new(name='Cut')
 layer.data.foreach_set('uv',[c for lp in ob.data.loops for c in coords[lp.vertex_index]])
 ob.data.uv_layers.active_index=0
 return ob
# Suspended on two offset points along the upper selvedge. The unsupported
# brocade end hangs towards the camera. The two edges have different slack.
import numpy as np
nu,nv=248,100
rails=[
 (0.,-1.76,-.295,.76,-.79,-.827,.68),
 (.09,-1.66,.052,.48,-.65,-.53,.59),
 (.19,-1.475,.535,.146,-.565,-.15,.51),
 (.242,-1.28,.689,-.018,-.485,-.069,.355),
 (.30,-1.05,.604,-.255,-.501,-.189,.18),
 (.41,-.754,.348,-.574,-.489,-.585,-.04),
 (.515,-.348,.210,-.663,-.32,-.83,-.37),
 (.62,.122,.293,-.477,-.065,-.808,-.688),
 (.74,.62,.62,-.161,.34,-.445,-.57),
 (.844,1.079,.90,.234,.81,-.129,-.17),
 (.913,1.312,.756,.46,1.189,-.176,.158),
 (1.,1.74,.241,.214,1.58,-.649,-.019)]
U,V=np.meshgrid(np.linspace(0,1,nu+1),np.linspace(0,1,nv+1),indexing='ij')
top=np.array([val(i/nu,rails) for i in range(nu+1)])[:,None,:]
guide=top[:,:,:3]*(1-V[:,:,None])+top[:,:,3:]*V[:,:,None]
# Ridges start at each support and diverge diagonally. Extra slack near
# the pallu creates softer transverse folds than at the pulled selvedge.
s=np.sin
q=V+(.16*s(6*U+2*V)+.052*s(15*U-2*V))*(.33+.67*V)
d=.105*s(13*q+7*U)+.065*s(21*q-2*U+.78*s(11*U))+.019*s(38*q+3*U)
d+=.025*s(57*U-8*V)*np.exp(-((U-.75)/.15)**2)
d+=.068*s(46*U+2*V)*np.exp(-((U-.12)/.14)**2)
guide[:,:,2]+=d+.144*s(3.14*V)*s(11*U)
guide[:,:,1]+=.32*d-.044*s(3.14*V)+.008*s(64*U)*V**5
guide[:,:,0]+=.46*d*s(8*U)
# Damped projected edge, shear and bending constraints, settled at export.
pos=guide.copy()
constraints=[]
for a,b,rest,k in [(1,0,5.5/nu,.91),(0,1,1.14/nv,.97),(1,1,math.hypot(5.5/nu,1.14/nv),.38),(1,-1,math.hypot(5.5/nu,1.14/nv),.38),(3,0,16.5/nu,.20),(0,3,3.42/nv,.22)]:
 f=np.s_[:nu+1-a,max(0,-b):nv+1-max(0,b)]
 l=np.s_[a:,max(0,b):nv+1-max(0,-b)]
 constraints.append((f,l,rest,k))
pin=(.0013+.28*np.exp(-((U-.242)/.032)**2-(V/.09)**2)+.19*np.exp(-((U-.855)/.05)**2-(V/.11)**2))[:,:,None]
velocity=np.zeros_like(pos)
for iteration in range(145):
 diff=np.zeros_like(pos)
 for f,l,rest,k in constraints:
  edge=pos[l]-pos[f]
  stretch=1-rest/np.maximum(1e-6,np.sqrt(np.sum(edge*edge,axis=2)))
  force=edge*(k*np.maximum(stretch,-.052))[:,:,None]
  diff[f]+=force;diff[l]-=force
 velocity=.70*velocity+.125*diff+pin*(guide-pos)
 velocity[:,:,1]-=.000037*(1+V**4)
 pos+=velocity
# Remove sub-grid compression while retaining the large pressure folds.
for _ in range(14):
 pos[1:-1,1:-1]=.32*pos[1:-1,1:-1]+.17*(pos[2:,1:-1]+pos[:-2,1:-1]+pos[1:-1,:-2]+pos[1:-1,2:])
 pos[1:-1,[0,-1]]=.5*pos[1:-1,[0,-1]]+.25*(pos[2:,[0,-1]]+pos[:-2,[0,-1]])
pos=.68*pos+.32*guide
def floating(u,v):
 r=u*nu;c=v*nv
 i=min(nu-1,int(r));j=min(nv-1,int(c))
 return tuple((1-r+i)*(pos[i,j]*(1-c+j)+pos[i,j+1]*(c-j))+(r-i)*(pos[i+1,j]*(1-c+j)+pos[i+1,j+1]*(c-j)))
grid('Flight',nu,nv,floating,lambda u,v:(u*5.5,v),silk,air,True)
# Body measurements in metres. Radii include garment ease where relevant.
profile=[(.70,.145,.106),(.81,.171,.117),(.875,.174,.12),(.952,.151,.115),(1.035,.126,.094),(1.11,.134,.099),(1.18,.148,.106),(1.236,.158,.126),(1.285,.157,.112),(1.328,.169,.088),(1.368,.181,.068),(1.4,.161,.061),(1.426,.066,.053),(1.449,.048,.047),(1.51,.052,.049),(1.518,.051,.048)]
def torso(y,t,margin=0):
 rx,rz=val(y,profile)
 x=(rx+margin)*sin(t);z=(rz+margin)*cos(t)
 z+=.021*exp(-((abs(x)-.069)/.058)**2-((y-1.233)/.067)**2)*max(0,cos(t))-.01*exp(-((y-.826)/.1)**2)
 # The shoulder blades flatten into the small of the back.
 z+=.029*max(0,-cos(t))**2*exp(-((y-1.239)/.070)**2)
 # Indent the clavicle and softly round the bust above the underband.
 z+=max(0,cos(t))*(.004*exp(-((y-1.39+.19*abs(x))/.009)**2)-.005*exp(-(x/.028)**2-((y-1.39)/.026)**2))
 return x,y,z

def blouse(u,v):
 t=u*2*pi
 bottom=1.103+.009*cos(t*2)
 neck=1.402-.123*max(0,cos(t))**3.1-.141*max(0,-cos(t))**2.65
 y=bottom+(neck-bottom)*v
 gathers=.0019*sin(57*v+4*cos(t*3))*exp(-((v-.14)/.13)**2)+.00095*sin(35*v+4*t)*sin(t)**6
 return torso(y,t,.006+gathers)
grid('Bodice',124,52,blouse,lambda u,v:(u,.46*(1-v)+.54))
# Sleeve caps, tapered around an outward-sloping axis.
for sign,label in [(-1,'R'),(1,'L')]:
 def sleeve(u,v):
  t=2*pi*u
  x,y,r=val(v,[(0,.117,1.343,.026),(.13,.147,1.369,.052),(.23,.170,1.347,.058),(.34,.182,1.305,.058),(.66,.204,1.231,.049),(1,.221,1.155,.043)])
  r+=.0013*sin(v*28+4*sin(t))*(.3+.7*sin(t)**2)+.0011*cos(9*t+v*3)
  return sign*(x+cos(t)*r*.959),y+cos(t)*r*(.48-.23*smooth(.12,.48,v)),sin(t)*r*.98
 grid('Sleeve'+label,60,32,sleeve,lambda u,v:(.34*u,.74+.26*v),reverse=sign<0)
# A lightly turned, unpainted atelier mannequin. All measurements are metres.
def head(u,v):
 t=u*2*pi
 y,rx,rz,front=val(v,[(0,1.464,.046,.043,0),(.14,1.5,.038,.040,-.005),(.215,1.526,.037,.043,.001),(.286,1.539,.039,.060,.014),(.37,1.565,.060,.078,.006),(.49,1.597,.070,.091,.001),(.625,1.633,.072,.097,-.003),(.735,1.664,.070,.093,-.007),(.85,1.697,.058,.072,-.006),(.94,1.717,.035,.045,-.004),(1,1.725,.0003,.0004,0)])
 x=rx*sin(t);z=rz*cos(t)+front
 y-=.011*smooth(1.51,1.544,y)*(1-smooth(1.544,1.59,y))*max(0,cos(t))**3
 z+=.009*exp(-((y-1.534)/.018)**2)*max(0,cos(t))**4
 # Softly sculpted brow and cheek planes of the porcelain face.
 face=max(0,cos(t))**4
 g=lambda a,b,c,d:exp(-((abs(x)-a)/b)**2-((y-c)/d)**2)
 z+=face*(.006*g(0,.016,1.596,.024)+.004*g(0,.014,1.583,.009)-.002*g(.030,.024,1.61,.016)+.004*g(.045,.023,1.589,.02)+.002*g(0,.018,1.56,.009))
 x+=.006*sin(t)**11*exp(-((y-1.583)/.022)**2)
 a=-.43*smooth(1.461,1.555,y)
 y-=.13*z*smooth(1.478,1.545,y)
 return x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)
def figure(u,v):
 y=.70+v*1.026
 if y<1.445:return torso(y,u*2*pi)
 p=head(u,sat((y-1.445)/.281))
 body=torso(y,2*pi*u)
 w=smooth(1.445,1.499,y)
 return tuple(a*(1-w)+b*w for a,b in zip(body,p))
grid('Form',118,198,figure,lambda u,v:(u,v),linen)
# Chignon, cast in the same ceramic as the display form.
def knot(u,v):
 t=u*pi*2;p=(v-.5)*pi
 r=.054*cos(p)*(1+.021*cos(7*t+v*3))
 return .039+r*cos(t),1.581+.046*sin(p),-.092+r*.82*sin(t)
grid('Chignon',56,38,knot,lambda u,v:(u,v),linen,reverse=True)
# The inset arm continues into the sleeve. The elbows have unequal flexion.
for sign,label in [(-1,'R'),(1,'L')]:
 def limb(u,v):
  a=2*pi*u
  x,y,z,rx,rz=val(v,[(0,.166,1.339,0,.032,.032),(.15,.202,1.24,0,.043,.043),(.31,.222,1.156,0,.040,.040),(.46,.244,1.062,-.011,.031,.036),(.55,.251,1.011,0,.033,.036),(.8,.253,.861,.078,.018,.022),(.84,.251,.841,.088,.015,.022),(.93,.249,.787,.105,.014,.033),(.98,.248,.76,.107,.011,.029),(1,.248,.747,.108,.007,.025)])
  bend=smooth(.44,.96,v)
  return (x+rx*cos(a))*sign,y+.01*cos(a)*(1-bend),z+rz*sin(a)+(.055 if sign<0 else -.024)*bend
 grid('Arm'+label,40,60,limb,lambda u,v:(u,v),linen,reverse=sign<0)
 for f in range(5):
  def digit(u,v):
   a=u*2*pi
   if f<4:
    r=(.0092-.002*v)*sqrt(max(.001,1-max(0,(v-.84)/.16)**2))
    x=.249-(.017+.005*(3-f))*v*v+.002*sin(pi*v)
    y=.779-v*[.084,.098,.104,.094][f]
    z=.107+(f-1.5)*(.014+.003*v)+.008*v
   else:
    r=.012*sqrt(max(.001,1-max(0,(v-.8)/.2)**2))
    x=.246-.020*v
    y=.808-.063*v
    z=.118+.036*v
   return sign*(x+r*cos(a)),y,z+r*sin(a)+(.055 if sign<0 else -.024)
  grid('Finger'+label+str(f),12,13,digit,lambda u,v:(u,v),linen,reverse=sign<0)
 def shoe(u,v):
  t=2*pi*u
  y,x,z,centre=val(v,[(0,.011,.0001,.0001,.03),(.08,.012,.039,.096,.036),(.16,.018,.043,.115,.042),(.29,.031,.042,.114,.042),(.44,.049,.04,.085,.022),(.72,.077,.029,.044,-.026),(1,.149,.032,.039,-.039)])
  return sign*(.073+x*sin(t)+z*cos(t)*.13),y,z*cos(t)+centre+(.024 if sign<0 else -.025)
 grid('Foot'+label,44,26,shoe,lambda u,v:(u,v),linen,reverse=sign<0)
# A close-cut inner skirt sits below the wrap. A raised waistband receives the tucks.
def lining(u,v):
 t=(u-.5)*2*pi
 x,z=val(v,[(0,.133,.102),(.08,.151,.117),(.21,.18,.131),(.32,.163,.116),(.61,.153,.126),(1,.157,.125)])
 return (x+.002*cos(14*t))*sin(t),1.044-v*.974,(z+.003*sin(12*t))*cos(t)-.008*exp(-((v-.21)/.085)**2)
grid('Petticoat',96,44,lining,lambda u,v:(u,v),silk,reverse=True)
def lower(a,v,panel=False):
 y=1.053-1.014*v
 baseX,baseZ=val(v,[(0,.138,.106),(.09,.164,.13),(.19,.193,.151),(.28,.198,.156),(.45,.197,.154),(.72,.202,.155),(1,.243,.18)])
 t=a
 fold=(.007*sin(10*t+1.15*v)+.003*sin(17*t-.7*v)+.002*cos(27*t+2*v))*(.09+.80*v)
 if panel:
  t=.061+(a-.5)*(.49+.83*v)
  wave=2*pi*a*7
  fold=.015+.018*v+(.008+.013*v)*sin(wave)
  y-=.004*(1-v)**8
  t+=.012*cos(wave)
 x=(baseX+fold)*sin(t)
 z=(baseZ+fold)*cos(t)
 return x,y+(.004*sin(8*t+1)+.002*sin(13*t))*v**4+.003*cos(t*3)*(1-v)**4,z
grid('Wrap',240,90,lambda u,v:lower((u-.5)*2*pi,v),lambda u,v:(.46+u*1.54,v),reverse=True)
grid('Pleats',200,78,lambda u,v:lower(u,v,True),lambda u,v:(.4+u*.395,v),reverse=True)
# One continuous upper edge runs from the tucked corner around the back,
# under the right arm and over the wearer's left shoulder.
def cross(u,v):
 t,top,btm=val(u,[(0,-6.18,1.041,1.034),(.075,-5.57,1.047,.955),(.17,-4.43,1.048,.897),(.26,-3.11,1.05,.958),(.343,-1.68,1.061,.901),(.43,-.935,1.16,.863),(.53,-.41,1.235,.944),(.64,.036,1.305,1.040),(.76,.49,1.359,1.168),(.88,.81,1.412,1.304),(1,1.14,1.427,1.39)])
 y=top*(1-v)+btm*v
 t+=(v-.5)*(.035+1.13*smooth(.38,.79,u))
 # Stacked folds and a broad, much flatter outer border.
 r=2*pi*(v*4.72+.063*cos(u*10)+.10*u+.087*sin(8*v+5*u))
 pleat=(.008*sin(r)+.0028*sin(2*r-1.05)+.004*sin(v*10+u*7))*(.18+.82*smooth(.30,.51,u))*(1-.85*smooth(.65,.77,v))
 x,_,z=torso(min(y,1.39),t,.020+pleat)
 if y<1.092:
  ax,az=val(y,[(.75,.21,.169),(.86,.204,.162),(.95,.178,.142),(1.05,.144,.112),(1.092,.15,.118)])
  w=1-smooth(1.028,1.092,y)
  x=x*(1-w)+(ax+pleat)*sin(t)*w
  z=z*(1-w)+(az+pleat)*cos(t)*w
 z+=.046*smooth(.36,.49,u)*(1-smooth(.63,.79,u))*(1-smooth(.968,1.22,y))
 h=smooth(.72,.93,u)
 x=x*(1-h)+(.060+.158*v)*h
 top=1.434-.038*v+pleat*.39
 over=sat((u-.825)/.175)
 y=y*(1-h)+(top-.064*(1-sin(over*pi/2)))*h
 z=z*(1-h)+(.096*cos(over*pi/2)-.009)*h+.029*smooth(.67,.795,u)*(1-h)
 return x,y,z
grid('Sash',204,100,cross,lambda u,v:(1.67-1.16*u,v),reverse=True)
def drop(u,v):
 x,y,z=cross(1,v)
 r=2*pi*(v*4.45+.13+.06*u)
 wave=(sin(r)*.019+sin(2*r+.9)*.005+.017*sin(v*6+u*4.2))*(1-.67*smooth(.61,.85,v))
 return (x+(.188*(v-.54)+.034)*smooth(.05,.85,u)+.012*sin(u*5.1),y-1.013*u**1.4+(.017*sin(11*v)+.056*v)*u**5,z-.133*(1-exp(-6.02*u))-.053*u+wave*smooth(0,.34,u))
grid('Train',108,100,drop,lambda u,v:(.51*(1-u),v),reverse=True)
def lathe(label,profile,mat):
 def lat(u,v):
  j=min(len(profile)-2,int(v*(len(profile)-1)));t=v*(len(profile)-1)-j
  (r0,y0),(r1,y1)=profile[j:j+2];r=r0+(r1-r0)*t
  return r*sin(u*2*pi),y0+(y1-y0)*t,r*cos(u*2*pi)
 grid(label,80,len(profile)-1,lat,lambda u,v:(u,v),mat)
lathe('Base',[(.001,.001),(.227,.001),(.235,.004),(.235,.009),(.227,.012),(.0002,.012)],gold)
# Fine paired tassels along the free pallu edge, individual twisted stems.
def fringe(label,fn,number,length,grp,flight):
 verts=[];faces=[];tex=[]
 for i in range(number):
  v=(i+.5)/number
  p=Vector(fn(0 if flight else 1,v))
  d=Vector((-.008+.010*sin(v*9) if flight else .003,-length*(1+.07*sin(i*3.)),-.003+.007*cos(i*1.53)))
  for l in range(3):
   start=len(verts)
   for j,(t,r) in enumerate([(0,.0015),(.27,.0019),(.37,.0054),(.44,.0045),(.48,.0025),(.78,.003),(1,.0015)]):
    for k in range(6):
     a=k*pi/3
     move=Vector((r*cos(a)+(.004*(l-1))*smooth(.45,1,t),r*sin(a)*.12,r*sin(a)+.005*sin(6*v+t*7)*t))
     verts.append(p+d*t+move);tex.append((t if flight else i/number,v))
     if j:
      b=start+6*(j-1);a=b+k;c=b+(k+1)%6
      faces.append((a,c,c+6,a+6))
 make(label,verts,faces,tex,gold,grp)
fringe('Fringe',floating,42,.088,air,True)
fringe('Tassels',drop,27,.054,dress,False)
# Bake local ambient visibility to vertices for stable self shadowing during orbit.
from mathutils.bvhtree import BVHTree
def occlusion(group,reach):
 points=[];triangles=[]
 for ob in group.objects:
  mesh=ob.data;start=len(points)
  points.extend([v.co.copy() for v in mesh.vertices])
  triangles.extend([tuple(start+i for i in p.vertices) for p in mesh.polygons])
 tree=BVHTree.FromPolygons(points,triangles)
 rays=[Vector((cos(k*2.39996)*sqrt(1-(k/16)**2),sin(k*2.39996)*sqrt(1-(k/16)**2),k/16)) for k in range(1,17)]
 for ob in group.objects:
  if ob.name in ['Tassels','Fringe','Base','Finial','Collar']:continue
  m=ob.data;color=m.color_attributes.new(name="Shade",type='FLOAT_COLOR',domain='POINT')
  rgba=[]
  for v in m.vertices:
   normal=v.normal.copy();pt=v.co+normal*reach*.012
   accum=0
   for d in rays:
    ray=d if d.dot(normal)>0 else -d
    distance=tree.ray_cast(pt,ray,reach)[3]
    if distance is not None:accum+=(1-distance/reach)*abs(ray.dot(normal))
   ao=max(.16,1-.132*accum)
   rgba.extend((ao,ao,ao,1.0))
  color.data.foreach_set('color',rgba)
occlusion(air,.67)
occlusion(dress,.137)
for o in air.objects:o.location.x=-2.5
for ob in list(air.objects)+list(dress.objects):
 assert ob.data.validate(verbose=False)==False
 assert ob.scale[:]==(1.,1.,1.)
def light(loc,power):
 data=bpy.data.lights.new('Softbox','AREA');data.energy=power;data.shape='DISK';data.size=3
 o=bpy.data.objects.new('Softbox',data);rig.objects.link(o);o.location=loc
 o.rotation_euler=(Vector((-1.5,0,.6))-o.location).to_track_quat('-Z','Y').to_euler()
light((-3,-3,4),350);light((2,1,3),180)
cam=bpy.data.cameras.new('Studio');cam.type='ORTHO';cam.ortho_scale=5.6
c=bpy.data.objects.new('Studio',cam);rig.objects.link(c);sc.camera=c;c.location=(-2,-6,.8)
c.rotation_euler=(Vector((-2,0,.3))-c.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Atelier.blend'))
for o in air.objects:o.location.x=0
for collection,filename in [(air,'silk'),(dress,'fitting')]:
 bpy.ops.object.select_all(action='DESELECT')
 for obj in collection.objects:obj.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(OUT/(filename+'.glb')),export_format='GLB',use_selection=True,export_animations=False,export_yup=True,export_texcoords=True,export_normals=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
for n in ['silk','fitting']:bpy.ops.import_scene.gltf(filepath=str(OUT/(n+'.glb')))
for ob in bpy.context.scene.objects:
 if ob.type=='MESH':
  print(ob.name,len(ob.data.vertices),[round(v,3) for v in ob.dimensions],len(ob.data.uv_layers));assert len(ob.data.uv_layers)==(2 if ob.name in ['Flight','Wrap','Pleats','Train','Sash','Bodice','SleeveL','SleeveR'] else 1)

