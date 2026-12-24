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
sys.path.insert(0,str(root/'tools'))
from form import display
top,body=display(root,out,china,blouse,collider,thread,sub)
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
# Dresser landmarks in the posed rig's coordinate system. Only used to
# initialize the textile, never to construct the body or the blouse.
hip=[(0,.268,.204,-.019,.02),(.09,.212,.17,-.016,.012),(.29,.166,.143,-.012,.008),(.48,.15,.133,.002,.015),(.64,.166,.138,.014,.003),(.81,.189,.132,.025,-.002),(.88,.191,.127,.026,.001),(.96,.171,.117,.024,.019),(1.035,.132,.092,.012,.036),(1.09,.12,.085,0,.04),(1.18,.147,.122,-.005,.055),(1.226,.163,.143,-.004,.043),(1.29,.17,.115,.004,.027),(1.38,.176,.082,.006,0)]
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
 height=1.064+.004*cos(6*u)-v*1.063
 c=.014-.17*f+.086*sin(5*v)*v
 extent=.43+1.01*f+.21*v**5
 left=c-.5*extent
 right=c+.5*extent
 if u<1.1:
  a=u/1.1
  t=left-(tau+.38)*(1-a)
  height+=.004*v*cos(6*t)
  extra=-.012*(1-smooth(a/.07))+.007*smooth((a-.82)/.18)+(.001+.006*f+.007*v**6)*(sin(7*t+v)+.42*sin(12*t-2*v))
 elif u<2.2:
  a=(u-1.1)/1.1
  q=fold(6*a+.031*sin(a*4*pi)+.093*sin(9*a+3*v)*v)
  t=left+a*extent+(.158+.049*smooth(v/.24)+.098*f)*q
  height+=v*(.004*sin(14*a)+.007*q-.007)-.011*(1-v)*sin(pi*a)
  extra=.013+.007*a+(.012+.012*smooth(v/.2)+.024*v+.014*v**5)*q*(1+.17*sin(15*a-v))
 else:
  a=(u-2.2)/.80
  t=right+(tau-1.60-right)*a+.35*(v-.7)*sin(pi*a)
  gather=smooth(a/.67)
  lift=smooth((a-.34)/.68)
  height=1.071-.011*sin(5*a)+.081*smooth((a-.57)/.43)
  height=height*(1-v)+v*(.006+.46*lift)
  extra=.015+.013*v**4+.003*(1-gather)*sin(34*a+8*v)+.003*sin(27*v-12*a+.5)*gather+.006*v*sin(8*t-2*v)
  extra+=.009*sin(55*v-16*a+.45)*exp(-((v-.055-.51*a)/.126)**2)*smooth(a/.048)*(1-smooth((a-.21)/.18))
  extra+=.004*smooth((a-.43)/.24)
 x,y,z=rad(t,height,extra)
 return x+.032*exp(-((z-1.157)/.086)**2-((t-4.7)/.54)**2),y,z
# Fan the upper edge under the right arm, then press the folds together
# across the shoulder. The same outer edge climbs across the thigh.
rail=[
 (0,-1.60,-1.60,1.150,.464),(.13,-1.19,-1.47,1.223,.491),
 (.28,-.86,-1.16,1.274,.57),(.43,-.58,-.72,1.318,.68),
 (.59,-.20,-.19,1.355,.86),(.71,.055,.27,1.360,1.014),
 (.835,.27,.72,1.387,1.188),(.94,.52,1.13,1.439,1.346),(1,.77,1.45,1.449,1.408)]
def shoulder(v):
 q=fold(v*5)
 return (.076+.118*v+.006*q,.006*sin(v*5),1.406-.036*v+.007*q+.004*sin(5*v))
def rise(u,v):
 t=(u-3)/.90
 ai,ao,hi,lo=section(t,rail)
 q=fold(5*v+.087*sin(t*5)*sin(pi*v))
 a=ai+(ao-ai)*v+.22*sin(pi*t)*sin(pi*v)
 h=hi+(lo-hi)*v-.027*sin(4.5*t)*sin(pi*v)
 x,y,h=rad(a,h,.009+.014*q+.005*sin(9*v+t*5))
 x+=.031*exp(-((h-1.155)/.086)**2-((a+1.52)/.42)**2)
 y+=smooth(t/.29)*(.018*max(0,1-smooth((h-.947)/.295))+.001)+.011*exp(-((h-1.03)/.068)**2-((a-.227)/.43)**2)+.021*exp(-((a+.18)/.47)**2-((h-.84)/.152)**2)
 s=shoulder(v)
 w=smooth((t-.705)/.205)
 angle=max(0,(t-.707)/.293)*pi/2
 yy=(.082+.007*v+.01*q)*cos(angle)+s[1]
 hh=s[2]-(.073+.178*v)*(1-sin(angle))
 return x*(1-w)+w*s[0],y*(1-w)+yy*w,h*(1-w)+hh*w
def train(u,v):
 t=(u-3.9)/1.60
 x,y,h=shoulder(v)
 free=smooth(t/.175)
 open=smooth(t/.975)
 phase=5*v+.18*sin(t*6.1)*sin(pi*v)+.072*sin(10*v)*t
 fan=fold(phase)
 # Gradually rotate shoulder creases to point away from the back.
 x+=.015*(fan-fold(5*v))*(1-free)-.015*fold(5*v)*free
 x+=.008*free+open*(.359*(v-.34)+.103)+.009*sin(t*6)+.018*open*sin(v*11+t*2)
 h-=1.532*t**1.21-.027*v*t*t
 y-=.085*(1-exp(-t*11))+.076*t+.064*exp(-(v/.285)**2)*smooth(t/.33)
 y-=(.079*(fan-.34)+.031*sin(v*7-3*t)+.033*exp(-((t-.47)/.18)**2))*smooth(t/.31)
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
  if u<2.64 and h<.09:
   flare=smooth((.09-h)/.09)
   x+=flare*.007*sin(22*u+v*3)
   y+=flare*.008*cos(21*u)
   h=max(.006,h+flare*.014*sin(27*u))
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
   pin=max(pin,.18*smooth((u-4.05)/.18),smooth((u-5.29)/.21))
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
s=cloth.settings;s.quality=6;s.mass=.215;s.air_damping=6.5
s.tension_stiffness=55;s.compression_stiffness=35;s.shear_stiffness=22
s.bending_model='ANGULAR';s.bending_stiffness=.101;s.bending_damping=.8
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
for name,angle in [('front',0),('angle',pi/4),('right',-pi/2),('back',pi),('left',pi/2)]:
 camera.location=(4*sin(angle)+.04,-4*cos(angle),1.065);face(camera,(.04,0,.762))
 sc.render.filepath=str(out/(name+'.png'))
 if name=='front':bpy.ops.wm.save_as_mainfile(filepath=str(out/'Clay.blend'),compress=True)
 bpy.ops.render.render(write_still=True)
