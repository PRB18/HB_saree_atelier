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
 return make(name,vs,fs,ts,mat,grp)
# The two selvedges follow different catenaries. The pallu is nearer the lens.
# Control values: along cloth, upper x/y/z, lower x/y/z.
path=[
 (0,-1.74,.12,.60,-1.18,-.85,.86),
 (.10,-1.49,.45,.31,-.89,-.54,.64),
 (.23,-1.20,.70,-.08,-.54,-.20,.35),
 (.34,-.98,.58,-.36,-.29,-.30,.04),
 (.445,-.58,.24,-.46,-.07,-.62,-.08),
 (.56,-.04,.17,-.28,.46,-.64,.05),
 (.665,.49,.48,-.01,.95,-.35,.27),
 (.765,.96,.91,.18,1.31,-.06,.48),
 (.85,1.30,.83,.02,1.59,-.12,.16),
 (.92,1.37,.60,-.40,1.57,-.40,-.36),
 (1,1.10,.13,-.79,1.25,-.82,-.71)]
def floating(u,v):
 a,b,c,d,e,f=val(u,path)
 phi=v*2*pi
 r=phi*(4.1+u*.4)+3*sin(u*5-.3)+u*3+.45*sin(phi+u*9)
 broad=sin(phi*1.62+u*9)
 folds=.061*sin(r)+.017*sin(1.92*r+1.3)+.009*sin(r*3.3+u*5)
 g=(.43+.57*(1-smooth(.08,.45,u))+.34*smooth(.55,.87,u))
 edge=(.009*sin(41*u+v*3)+.004*sin(79*u))*(abs(v-.5)*2)**5
 x=a+(d-a)*v+.09*sin(v*pi)*cos(u*8)+g*folds*(.42*cos(5*u))+.03*sin(u*13+v*4)
 y=b+(e-b)*v+.032*broad+.043*sin(pi*v)*cos(11*u)+folds*.30*g+edge
 z=c+(f-c)*v+.114*broad+folds*g+.135*sin(pi*v)+.07*cos(15*u+v*6)
 return x,y,z
grid('Flight',216,124,floating,lambda u,v:(u*5.5,v),silk,air,True)
# Body measurements in metres. Radii include garment ease where relevant.
profile=[(.70,.174,.123),(.81,.184,.132),(.875,.183,.131),(.952,.151,.115),(1.035,.126,.094),(1.11,.134,.102),(1.18,.15,.112),(1.236,.158,.126),(1.285,.158,.119),(1.328,.169,.088),(1.368,.186,.072),(1.4,.161,.061),(1.426,.074,.056),(1.449,.055,.050),(1.51,.052,.049),(1.518,.051,.048)]
def torso(y,t,margin=0):
 rx,rz=val(y,profile)
 x=(rx+margin)*sin(t);z=(rz+margin)*cos(t)
 z+=.021*exp(-((abs(x)-.069)/.058)**2-((y-1.233)/.067)**2)*max(0,cos(t))-.01*exp(-((y-.826)/.1)**2)
 return x,y,z
grid('Form',128,94,lambda u,v:torso(.70+.818*v,2*pi*u),lambda u,v:(u,v),linen)
def blouse(u,v):
 t=u*2*pi
 bottom=1.103+.009*cos(t*2)
 neck=1.391-.119*max(0,cos(t))**4-.092*max(0,-cos(t))**4
 return torso(bottom+(neck-bottom)*v,t,.005)
grid('Bodice',124,52,blouse,lambda u,v:(u,.46*(1-v)+.54))
# Sleeve caps, tapered around an outward-sloping axis.
for sign,label in [(-1,'R'),(1,'L')]:
 def sleeve(u,v):
  t=2*pi*u
  x,y,r=val(v,[(0,.117,1.343,.026),(.15,.156,1.354,.057),(.32,.18,1.312,.061),(.66,.204,1.231,.051),(1,.221,1.155,.047)])
  return sign*(x+cos(t)*r*.959),y+cos(t)*r*(.65-.40*smooth(.12,.48,v)),sin(t)*r*.98
 grid('Sleeve'+label,60,32,sleeve,lambda u,v:(.34*u,.74+.26*v),reverse=sign<0)
 grid('SleeveEnd'+label,60,4,lambda u,v:tuple(a*(1-v)+b*v for a,b in zip(sleeve(u,1),[sign*.221,1.16,0])),lambda u,v:(u,v),seam)
# Underskirt, hip wrap and a separate fan of pressed front pleats.
def lower(a,v,panel=False):
 y=1.051-.992*v
 hem=smooth(.23,1,v)
 baseX,baseZ=val(v,[(0,.136,.103),(.09,.163,.128),(.19,.195,.147),(.28,.195,.146),(.45,.189,.148),(.72,.196,.151),(1,.254,.198)])
 t=a
 fold=(.010*sin(12*t+1.65*v)+.005*sin(21*t-.7*v)+.004*cos(30*t+2*v)+.002*sin(39*t))*(.14+.7*hem)
 if panel:
  fan=(a-.5)
  t=-.125+fan*(.61+.56*v)+.05*sin(4*v)*v
  wave=2*pi*(a*7+.035*sin(v*6)+.2)
  fold=.015+.018*v
  y-=.012*(1-v)**8
  # The WebGL drape adjusts this fan to the available yardage.
  fold+=(.008+.013*v)*(sin(wave)+.19*sin(2*wave+.4))
  t+=.016*cos(wave)
 x=(baseX+fold)*sin(t)
 z=(baseZ+fold)*cos(t)
 return x,y+(.009*sin(9*t+1)+.003*sin(20*t))*v**4+.005*cos(t*3)*(1-v)**4,z
grid('Wrap',240,90,lambda u,v:lower((u-.5)*2*pi,v),lambda u,v:(.46+u*1.54,v),reverse=True)
grid('Pleats',180,66,lambda u,v:lower(u,v,True),lambda u,v:(.4+u*.395,v),reverse=True)
# Pallu sweeps from the right hip to the opposite shoulder and falls behind.
def cross(u,v):
 # Interpolate across the surface of the bust so the inner edge follows the body.
 theta,yy=val(u,[(0,-4.55,.957),(.19,-2.90,.978),(.33,-1.69,.98),(.43,-.88,1.015),(.54,-.37,1.086),(.66,.08,1.181),(.76,.47,1.27),(.89,.85,1.371),(1,1.14,1.417)])
 width=val(u,[(0,.085),(.25,.092),(.43,.134),(.60,.139),(.73,.097),(.92,.055),(1,.052)])[0]
 y=yy+(1-2*v)*width
 t=theta+(v-.5)*(.07+.97*smooth(.38,.79,u))
 x,_,z=torso(min(y,1.39),t,.022+.004*smooth(.36,.58,u))
 x+=.018*v*smooth(.41,.75,u)
 r=2*pi*(v*4.55+.041*cos(u*11)+.09*u)
 pleat=(.008*sin(r)+.003*sin(2*r-1.2)+.005*sin(v*10+u*7))*(.38+.62*smooth(.22,.5,u))
 x+=pleat*sin(t);z+=pleat*cos(t)
 z+=.042*smooth(.38,.51,u)*(1-smooth(.67,.82,u))*(1-smooth(1.03,1.25,y))
 h=smooth(.685,.931,u)
 x=x*(1-h)+(.067+.141*v)*h
 top=1.438-.041*v+pleat*.59
 over=sat((u-.83)/.17)
 y=y*(1-h)+(top-.055*(1-sin(over*1.570796)))*h
 z=z*(1-h)+(.097*cos(over*1.570796)-.008)*h+.030*smooth(.65,.77,u)*(1-h)
 
 return x,y,z
grid('Sash',170,94,cross,lambda u,v:(1.67-1.16*u,v),reverse=True)
def drop(u,v):
 x,y,z=cross(1,v)
 r=2*pi*(v*5.3+.18+.125*u)
 wave=sin(r)*.023+sin(2*r+.9)*.006+.023*sin(v*7+u*4.7)
 return (x+(.165*(v-.50)+.061)*smooth(.05,.85,u)+.02*sin(u*5.1),y-.934*u**1.42+.022*sin(11*v)*u**5,z-.164*(1-exp(-5.3*u))-.049*u+wave*smooth(0,.3,u))
grid('Train',98,100,drop,lambda u,v:(.51*(1-u),v),reverse=True)
def lathe(label,profile,mat):
 def lat(u,v):
  j=min(len(profile)-2,int(v*(len(profile)-1)));t=v*(len(profile)-1)-j
  (r0,y0),(r1,y1)=profile[j:j+2];r=r0+(r1-r0)*t
  return r*sin(u*2*pi),y0+(y1-y0)*t,r*cos(u*2*pi)
 grid(label,80,len(profile)-1,lat,lambda u,v:(u,v),mat)
lathe('Collar',[(.051,1.506),(.054,1.511),(.054,1.518),(.049,1.523),(.0002,1.524)],gold)
lathe('Finial',[(.022,1.524),(.022,1.53),(.012,1.537),(.014,1.544),(.019,1.553),(.017,1.563),(.01,1.568),(.0001,1.57)],gold)
lathe('Base',[(.001,.001),(.218,.001),(.222,.005),(.222,.013),(.217,.017),(.18,.02),(.048,.022),(.024,.032),(.014,.043),(.014,.768)],gold)
# Fine paired tassels along the free pallu edge, individual twisted stems.
def fringe(label,fn,number,length,grp,flight):
 verts=[];faces=[];tex=[]
 for i in range(number):
  v=(i+.5)/number
  p=Vector(fn(0 if flight else 1,v))
  d=Vector((-.034 if flight else .003,-length*(1+.11*sin(i*3.)),-.003))
  for l in range(3):
   start=len(verts)
   for j,(t,r) in enumerate([(0,.0015),(.27,.0019),(.37,.0054),(.44,.0045),(.48,.0025),(.78,.003),(1,.0015)]):
    for k in range(6):
     a=k*pi/3
     move=Vector((r*cos(a)+(.004*(l-1))*smooth(.45,1,t),r*sin(a)*.12,r*sin(a)+.005*sin(6*v+t*7)*t))
     verts.append(p+d*t+move);tex.append((i/number,v))
     if j:
      b=start+6*(j-1);a=b+k;c=b+(k+1)%6
      faces.append((a,c,c+6,a+6))
 make(label,verts,faces,tex,gold,grp)
fringe('Fringe',floating,34,.114,air,True)
fringe('Tassels',drop,23,.068,dress,False)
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
  if ob.name in ['Tassels','Fringe','Base','Finial','Collar','Form']:continue
  m=ob.data;color=m.color_attributes.new(name="Shade",type='FLOAT_COLOR',domain='POINT')
  rgba=[]
  for v in m.vertices:
   normal=v.normal.copy();pt=v.co+normal*reach*.012
   accum=0
   for d in rays:
    ray=d if d.dot(normal)>0 else -d
    distance=tree.ray_cast(pt,ray,reach)[3]
    if distance is not None:accum+=(1-distance/reach)*abs(ray.dot(normal))
   ao=max(.20,1-.106*accum)
   rgba.extend((ao,ao,ao,1.0))
  color.data.foreach_set('color',rgba)
occlusion(air,.38)
occlusion(dress,.088)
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
  print(ob.name,len(ob.data.vertices),[round(v,3) for v in ob.dimensions],len(ob.data.uv_layers));assert len(ob.data.uv_layers)==1

