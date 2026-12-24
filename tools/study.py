"""Clay approval stage for HB. Run via Blender in background. No live assets overwritten.
blender -b --factory-startup -P tools/study.py -- review 20 440
Values after -- are a fresh output folder, end frame and review height.
"""
import bpy, bmesh, sys, math, os, time
from math import sin,cos,pi,exp,sqrt
from mathutils import Vector
import numpy as np
from pathlib import Path
root=Path(__file__).resolve().parents[1]
args=sys.argv[sys.argv.index('--')+1:]
out=root/'qa-output'/args[0]
out.mkdir(parents=True,exist_ok=True)
frames=int(args[1]); pixels=int(args[2])
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
sc.render.engine='CYCLES'
sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGB'
sc.cycles.samples=8 if pixels<800 else 16
sc.cycles.use_denoising=True
sc.cycles.max_bounces=3
sc.world=bpy.data.worlds.new('Studio')
sc.world.color=(.053,)*3
sc.view_settings.view_transform='AgX'
tau=2*pi
def clay(name,tone):
 mat=bpy.data.materials.new(name)
 mat.diffuse_color=(tone,tone,tone,1)
 mat.roughness=.73
 return mat
silk=clay('Drape | untextured',.41)
blouse=clay('Blouse | untextured',.31)
china=clay('Display form | untextured',.60)
back=clay('Ground',.29)
def obj(name,vs,fs,mat=silk,closed=False):
 data=bpy.data.meshes.new(name)
 data.from_pydata([(x,-y,z) for x,y,z in vs],[],fs)
 if closed:
  bm=bmesh.new();bm.from_mesh(data)
  bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
  bm.to_mesh(data);bm.free()
 data.update()
 data.polygons.foreach_set('use_smooth',[True]*len(data.polygons))
 ob=bpy.data.objects.new(name,data)
 sc.collection.objects.link(ob)
 data.materials.append(mat)
 return ob
def sub(ob,n=1):
 mod=ob.modifiers.new('Finish','SUBSURF');mod.levels=n;mod.render_levels=n
 return mod
def at(pts,t):
 u=min(t,.999999)* (len(pts)-1);i=int(u);a,b,c,d=pts[max(i-1,0)],pts[i],pts[i+1],pts[min(i+2,len(pts)-1)]
 f=u-i
 return [q+.5*f*((r-p)+f*(2*p-5*q+4*r-s+f*(3*q-3*r+s-p))) for p,q,r,s in zip(a,b,c,d)]
def shell(name,n,k,sample,mat=blouse,cap=True):
 vs=[sample(tau*j/n,i/k) for i in range(k+1) for j in range(n)]
 fs=[(a,b,b+n,a+n) for i in range(k) for j in range(n) for a,b in [(i*n+j,i*n+(j+1)%n)]]
 if cap:fs.extend([tuple(range(n)),tuple(range(n*k,n*k+n))])
 return obj(name,vs,fs,mat,True)
def thread(name,pts,r=.0009,mat=blouse,loop=False):
 data=bpy.data.curves.new(name,'CURVE');data.dimensions='3D'
 data.bevel_depth=r;data.bevel_resolution=1;data.resolution_u=1
 line=data.splines.new('POLY');line.points.add(len(pts)-1)
 for (x,y,h),v in zip(pts,line.points):v.co=(x,-y,h,1)
 line.use_cyclic_u=loop
 ob=bpy.data.objects.new(name,data);sc.collection.objects.link(ob)
 data.materials.append(mat)
 return ob
def collider(ob,gap=.003):
 ob.modifiers.new('Cloth contact','COLLISION')
 ob.collision.thickness_outer=gap
 ob.collision.thickness_inner=.002
 ob.collision.cloth_friction=9
def smooth(t):
 t=max(0,min(1,t));return t*t*(3-2*t)
def torso(a,v):
 h,r,d,front,off=at([
  (.924,.158,.119,.002,.014),(.974,.139,.103,.001,.009),
  (1.022,.121,.092,.002,.006),(1.074,.123,.095,0,0),
  (1.141,.137,.099,0,-.004),(1.201,.157,.119,.014,-.005),
  (1.246,.165,.126,.015,-.007),(1.284,.163,.119,.009,-.007),
  (1.334,.172,.096,.004,-.006),(1.38,.186,.076,.002,-.006),
  (1.401,.154,.068,.002,-.006),(1.421,.085,.054,.002,-.006),(1.435,.057,.051,0,-.006)],v)
 x=r*sin(a)
 y=d*cos(a)+front+.018*max(0,cos(a))*exp(-((abs(x)-.072)/.056)**2-((h-1.232)/.062)**2)
 return (x+off,y,h-.026*abs(x)*smooth((h-1.27)/.14))
def bodice(a,t):
 x,y,h=torso(a,.23+.77*t)
 crease=.0015*cos(59*t+6*cos(3*a))*exp(-((t-.085)/.11)**2)
 return x+(.004+crease)*sin(a),y+(.004+crease)*cos(a),h
body=shell('Form',64,48,torso,china)
top=shell('Princess blouse',80,60,bodice)
for sign in [-1,1]:
 thread('Princess seam', [bodice(sign*(.54+.32*t**3),t) for t in np.linspace(0,.85,64)],.00085)
thread('Blouse hem',[bodice(i*tau/120,.016) for i in range(120)],.0013,loop=True)
collider(top)
def neck(a,t):
 h,r=at([(1.389,.057),(1.45,.047),(1.51,.046),(1.535,.046),(1.537,.044)],t)
 return -.006+r*sin(a),r*.95*cos(a),h
shell('Matte display neck',72,24,neck,china)
def collar(a,t):
 r=.058-.007*t
 alpha=a+(.016+.122*t*t)*(1-a/pi)
 return -.006+r*sin(alpha),.95*r*cos(alpha),1.416+.061*t-.013*exp(-((alpha-pi*round(alpha/pi))/.12)**2)*max(0,cos(a))
coll=shell('Standing collar',80,16,collar,cap=False)
coll.modifiers.new('Facing','SOLIDIFY').thickness=.002
thread('Collar welting',[collar(i*tau/80,.97) for i in range(81)],.00125)
thread('Placket',[bodice(0,t) for t in np.linspace(.62,1,40)],.0015)
# Sculpt the hands in a local palm frame. The fingers curve at separate
# knuckles and have individual, rounded pads. Normal points out from the palm.
def hand(anchor,axis,normal,label):
 axis=axis.normalized(); side=axis.cross(normal).normalized(); normal=side.cross(axis).normalized()
 def loc(t,w,h):
  return anchor+axis*t+side*w+normal*h
 def palm(a,t):
  d,r,b=at([(-.024,.022,.021),(.003,.024,.017),(.034,.034,.016),(.066,.036,.014),(.083,.031,.011),(.09,.012,.006)],t)
  return loc(d,r*cos(a),b*sin(a)-.003*t+.002*cos(2*a))
 bits=[shell(label,28,22,palm,china)]
 for finger in range(4):
  def digit(a,t):
   u=(finger-1.5)
   dist=[.082,.090,.083,.066][finger]
   r=[.0089,.009,.0085,.0074][finger]*(1-.23*t+.06*cos(4*pi*t))*sqrt(max(.003,1-(max(0,t-.90)*10)**2))
   return loc(.071+dist*t,.016*u+.0027*u*t+.004*t*t+r*cos(a),-.003-.002*u*u-(.014+.004*finger)*t*t+.91*r*sin(a))
  bits.append(shell('Digit',12,20,digit,china))
 def thumb(a,t):
  d,w,h,r=at([(.015,.014,0,.015),(.044,.028,-.008,.015),(.073,.04,-.014,.012),(.097,.042,-.021,.009),(.104,.04,-.024,.002)],t)
  return loc(d,w+r*cos(a),h+r*sin(a))
 bits.append(shell('Thumb',14,18,thumb,china))
 bpy.ops.object.select_all(action='DESELECT')
 for o in bits:o.select_set(True)
 bpy.context.view_layer.objects.active=bits[0]
 bpy.ops.object.join()
 mesh=bits[0]
 mesh.data.remesh_voxel_size=.00165
 bpy.ops.object.voxel_remesh()
 smoothmod=mesh.modifiers.new('Porcelain','SMOOTH');smoothmod.factor=.78;smoothmod.iterations=5
 mesh.data.polygons.foreach_set('use_smooth',[True]*len(mesh.data.polygons))
 return mesh
for sign,label in [(-1,'Right'),(1,'Left')]:
 # Shoulder, elbow, wrist landmarks in metres. The left forearm rests
 # just above the gathered pleats. The right hangs clear of the drape.
 path=[(.127,.002,1.345,.047),(.161,.004,1.354,.054),(.185,.008,1.32,.056),(.196,.009,1.249,.049)]
 if sign<0:
  path+=[(.211,.016,1.152,.039),(.226,.023,1.085,.033),(.235,.052,1.016,.035),(.24,.085,.932,.029),(.24,.109,.865,.024),(.239,.115,.839,.024)]
 else:
  path+=[(.218,.056,1.185,.043),(.238,.098,1.132,.036),(.234,.132,1.106,.037),(.211,.158,1.08,.036),(.164,.169,1.055,.032),(.117,.191,1.036,.026),(.094,.196,1.027,.024)]
 def sleeve(a,t):
  x,y,h,r=at(path,t)
  axis=(Vector(at(path,min(1,t+.002))[:3])-Vector(at(path,max(0,t-.002))[:3])).normalized()
  normal=Vector((.24,1,0)).cross(axis).normalized()
  across=axis.cross(normal).normalized()
  wrinkle=.0015*sin(84*t+3*sin(a)+.4)*exp(-((t-.59)/.12)**2)+.0013*cos(33*t+2*a)
  cuff=.0014*smooth((t-.85)*50)
  p=Vector((x,y,h))+float(r+wrinkle+cuff)*(cos(a)*normal+sin(a)*across)
  return p.x*sign,p.y,p.z
 sl=shell('Sleeve '+label,40,88,sleeve)
 for t in [.86,.98]:thread('Cuff seam',[sleeve(i*tau/64,t) for i in range(64)],.0012,loop=True)
 thread('Underarm seam',[sleeve(.19,t) for t in np.linspace(.21,1,84)],.0008)
 collider(sl,.002)
 x,y,z,r=path[-1]
 hand(Vector((sign*x,y,z)),Vector((-.06,.24,-1) if sign<0 else (-.83,.342,-.60)),Vector((-.89,.35,.06) if sign<0 else (0,1,0)),label+' hand')
# The collision proxy follows the hip and slightly offset standing legs.
def support(a,t):
 z,x,y,ox,oy=at([(0,.137,.113,-.019,.004),(.22,.144,.107,-.012,.0),(.51,.144,.119,.012,.01),(.68,.156,.125,.021,0),(.818,.175,.135,.021,-.012),(.875,.176,.134,.02,-.009),(.95,.147,.107,.01,0),(1.036,.124,.093,.006,0)],t)
 return x*sin(a)+ox,y*cos(a)+oy,z
lining=shell('Underskirt',56,48,support,blouse)
collider(lining)
floor=obj('Floor',[(-50,-50,0),(50,-50,0),(50,50,0),(-50,50,0)],[(3,2,1,0)],back)
collider(floor,.0025)
# Put one uncut sheet on the form before releasing it to Cloth. Coordinates
# are measured from the hidden end in metres, v=0 at the upper selvedge.
# The initial condition follows the sequence a dresser uses at the waist.
def section(z,pts):
 for i,(h,*_) in enumerate(pts[1:]):
  if z<=h:break
 t=max(0,min(1,(z-pts[i][0])/(h-pts[i][0])))
 return at(pts,(i+t)/(len(pts)-1))[1:]
hip=[(0,.21,.17,-.023,0),(.20,.187,.157,-.014,0),(.48,.169,.143,.008,.007),(.64,.176,.142,.018,.003),(.81,.189,.152,.021,-.008),(.88,.19,.148,.019,-.003),(.96,.156,.124,.009,.003),(1.035,.134,.105,.005,0),(1.095,.133,.102,.002,0),(1.18,.167,.137,-.005,.008),(1.24,.179,.166,-.005,.008),(1.29,.18,.146,-.006,.004),(1.38,.198,.101,-.006,0)]
def rad(t,h,extra):
 x,y,dx,dy=section(h,hip)
 return dx+(x+extra)*sin(t),dy+(y+extra)*cos(t),h
def fold(t):
 # Rounded knife return with a long outer face and a shorter underfold.
 f=t%1
 u=f/.61 if f<.61 else (1-f)/.39
 return .72*u+.28*smooth(u)
def lower(u,v):
 f=smooth(v)
 height=1.039+.005*cos(6*u)-v*1.022
 c=.013-.159*f
 extent=.48+1.11*f
 left=c-.5*extent
 right=c+.5*extent
 if u<1.1:
  a=u/1.1
  t=left-(tau+.38)*(1-a)
  height+=.004*v*cos(6*t)
  extra=.009*smooth((a-.82)/.18)+(.002+.012*f)*(sin(7*t+v)+.42*sin(12*t-2*v))
 elif u<2.2:
  a=(u-1.1)/1.1
  q=fold(6*a+.031*sin(a*4*pi)+.045*sin(6*a)*v)
  t=left+a*extent+(.158+.049*smooth(v/.24)+.098*f)*q
  height+=v*(.004*sin(14*a)+.007*q-.007)-.011*(1-v)*sin(pi*a)
  extra=.013+.007*a+(.018+.014*smooth(v/.16)+.022*v)*q
 else:
  a=(u-2.2)/.80
  t=right+(tau-1.60-right)*a+.35*(v-.7)*sin(pi*a)
  gather=smooth(a/.67)
  lift=smooth((a-.34)/.68)
  height=1.046-.014*sin(5*a)+.104*smooth((a-.57)/.43)
  height=height*(1-v)+v*(.006+.46*lift)
  extra=.022+.003*(1-gather)*sin(34*a+8*v)+.003*sin(27*v-12*a+.5)*gather+.006*v*sin(8*t-2*v)
  extra+=.009*sin(55*v-16*a+.45)*exp(-((v-.055-.51*a)/.126)**2)*smooth(a/.048)*(1-smooth((a-.21)/.18))
  extra+=.009*smooth((a-.43)/.24)
 x,y,z=rad(t,height,extra)
 return x+.036*exp(-((z-1.157)/.086)**2-((t-4.7)/.54)**2),y,z
# Fan the upper edge under the right arm, then press the folds together
# across the shoulder. The same outer edge climbs across the thigh.
rail=[
 (0,-1.60,-1.60,1.150,.464),(.13,-1.19,-1.47,1.223,.491),
 (.28,-.86,-1.16,1.274,.57),(.43,-.58,-.72,1.318,.68),
 (.59,-.20,-.19,1.355,.86),(.71,.055,.27,1.360,1.014),
 (.835,.27,.72,1.387,1.188),(.94,.52,1.13,1.439,1.346),(1,.77,1.45,1.449,1.408)]
def shoulder(v):
 q=fold(v*5)
 return (.057+.125*v+.028*q,0,1.438-.030*v+.007*q)
def rise(u,v):
 t=(u-3)/.90
 ai,ao,hi,lo=section(t,rail)
 q=fold(5*v+.087*sin(t*5)*sin(pi*v))
 a=ai+(ao-ai)*v+.22*sin(pi*t)*sin(pi*v)
 h=hi+(lo-hi)*v-.027*sin(4.5*t)*sin(pi*v)
 x,y,h=rad(a,h,.015+.021*q+.005*sin(9*v+t*5))
 x+=.031*exp(-((h-1.155)/.086)**2-((a+1.52)/.42)**2)
 y+=smooth(t/.29)*(.024*max(0,1-smooth((h-.947)/.295))+.003)+.011*exp(-((h-1.03)/.068)**2-((a-.227)/.43)**2)+.021*exp(-((a+.18)/.47)**2-((h-.84)/.152)**2)
 s=shoulder(v)
 w=smooth((t-.705)/.205)
 angle=max(0,(t-.707)/.293)*pi/2
 yy=(.089+.009*v+.011*q)*cos(angle)
 hh=s[2]-(.088+.197*v)*(1-sin(angle))
 return x*(1-w)+w*s[0],y*(1-w)+yy*w,h*(1-w)+hh*w
def train(u,v):
 t=(u-3.9)/1.60
 x,y,h=shoulder(v)
 free=smooth(t/.175)
 open=smooth(t/.975)
 phase=5*v+.18*sin(t*6.1)*sin(pi*v)+.072*sin(10*v)*t
 fan=fold(phase)
 # Gradually rotate shoulder creases to point away from the back.
 x+=.028*(fan-fold(5*v))*(1-free)-.028*fold(5*v)*free
 x+=.027*free+open*(.309*(v-.34)+.096)+.014*sin(t*5)+.013*open*sin(v*10+t*2)
 h-=1.573*t**1.25-.027*v*t*t
 y-=.144*(1-exp(-t*10))+.106*t
 y-=(.062*(fan-.46)+.022*sin(v*7-2*t)+.018*exp(-((t-.47)/.215)**2))*smooth(t/.31)
 extra=.01-h
 if extra>0:
  y-=extra*.87;x+=extra*.34;h=.008+.003*cos(v*11)
 return x,y,h
def place(u,v):
 if u<=3:return lower(u,v)
 if u<3.9:return rise(u,v)
 return train(u,v)
N,K=330,60
vertices=[];pressure=[];tex=[]
for i in range(N+1):
 u=5.5*i/N
 for j in range(K+1):
  v=j/K
  x,y,h=place(u,v)
  vertices.append((x,y,h))
  tex.append((1-u/5.5,1-v))
  # Secure tucked upper edge and shoulder. Soft basting holds set creases
  # while allowing the majority of the sheet to move under gravity.
  pin=0.
  if u<2.70:pin=max(pin,1-smooth((v-.024)/.088))
  if abs(u-3.9)<.133:pin=max(pin,1-smooth((abs(u-3.9)-.039)/.094))
  if 1.1<=u<=2.2:pin=max(pin,.75*(1-smooth((v-.13)/.53)))
  if 2.16<=u<3.84:pin=max(pin,.56*exp(-((h-.97)/.17)**2))
  if 2.84<u<3.8:pin=max(pin,.72*(1-smooth(v/.31)))
  if u>4.05:
   pin=max(pin,.38*smooth((u-4.05)/.18),smooth((u-5.26)/.17))
  if u<2.6 and v>.94:pin=max(pin,.40*smooth((v-.94)/.06))
  pressure.append(pin)
faces=[(k,k+1,k+K+2,k+K+1) for i in range(N) for j in range(K) for k in [i*(K+1)+j]]
sari=obj('Nivi | continuous silk',vertices,faces)
uv=sari.data.uv_layers.new(name='Loom')
uv.data.foreach_set('uv',[a for lp in sari.data.loops for a in tex[lp.vertex_index]])
vg=sari.vertex_groups.new(name='Dressing pins')
for i,w in enumerate(pressure):
 if w:vg.add([i],w,'REPLACE')
cloth=sari.modifiers.new('Silk | gravity and contact','CLOTH')
s=cloth.settings;s.quality=6;s.mass=.155;s.air_damping=6
s.tension_stiffness=55;s.compression_stiffness=35;s.shear_stiffness=22
s.bending_model='ANGULAR';s.bending_stiffness=.4;s.bending_damping=.8
s.vertex_group_mass=vg.name;s.pin_stiffness=1.
c=cloth.collision_settings;c.use_collision=True;c.distance_min=.003
c.collision_quality=4;c.use_self_collision=True;c.self_distance_min=.002;c.self_friction=4
cloth.point_cache.frame_start=1;cloth.point_cache.frame_end=frames
sc.frame_start=1;sc.frame_end=frames
start=time.time()
for frame in range(1,frames+1):
 sc.frame_set(frame)
 deps=bpy.context.evaluated_depsgraph_get()
 result=sari.evaluated_get(deps)
 print('Sim',frame,round(time.time()-start,1),tuple(round(i,4) for i in result.dimensions),flush=True)
# Freeze only evaluated vertices. Keep the solver setup separately in the script.
shape=bpy.data.meshes.new_from_object(result,preserve_all_data_layers=True,depsgraph=deps)
# Compress the residual solver clearance at the floor for the static preview.
for vert in shape.vertices:
 h=vert.co.z
 if h<.08:
  vert.co.z=.001+max(0,h-.003)*(.32+.68*smooth((h-.01)/.07))+.002*smooth(h/.08)
garment=bpy.data.objects.new('Saree',shape);sc.collection.objects.link(garment)
sari.hide_render=True;sari.hide_set(True)
sub(garment,1)
thick=garment.modifiers.new('Silk thickness','SOLIDIFY');thick.thickness=.00056;thick.offset=0
def face(o,target=(0,0,.81)):
 o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
for name,position,energy,size in [('Key',(-2.2,-2.2,3.1),106,1.18),('Fill',(2.6,-2,1.68),18,1.8),('Rim',(1.5,1.33,2.62),95,1.3)]:
 lamp=bpy.data.lights.new(name,'AREA');lamp.energy=energy;lamp.size=size
 light=bpy.data.objects.new(name,lamp);sc.collection.objects.link(light);light.location=position;face(light)
data=bpy.data.cameras.new('Clay review');data.type='ORTHO';data.ortho_scale=1.72
camera=bpy.data.objects.new('Review',data);sc.collection.objects.link(camera);sc.camera=camera
sc.render.resolution_y=pixels;sc.render.resolution_x=int(pixels*.635)
for name,angle in [('front',0),('right',-pi/2),('back',pi),('left',pi/2)]:
 camera.location=(4*sin(angle)+.04,-4*cos(angle),1.065);face(camera,(.04,0,.762))
 sc.render.filepath=str(out/(name+'.png'))
 if name=='front':bpy.ops.wm.save_as_mainfile(filepath=str(out/'Clay.blend'),compress=True)
 bpy.ops.render.render(write_still=True)
