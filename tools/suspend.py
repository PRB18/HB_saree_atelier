"""Release the flat 5.5 m sari under gravity in Blender. Only the far
ends of the upper selvedge are attached to the support shape key.
blender -b --factory-startup -t 10 --python-exit-code 1 -P tools/suspend.py -- Folder span pitch frames nx
"""
import bpy,math,sys,time
import numpy as np
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:]
stage_a='--stage-a' in args
if stage_a:
 import argparse
 parser=argparse.ArgumentParser()
 parser.add_argument('--stage-a',action='store_true')
 parser.add_argument('--stagger',type=float,default=.28)
 parser.add_argument('--wind',type=float,default=.15)
 parser.add_argument('--compression',type=float,default=10)
 parser.add_argument('--close',type=int,default=60)
 parser.add_argument('--crossflow',action='store_true')
 parser.add_argument('--yaw',type=float,default=0)
 parser.add_argument('--gust',type=float,default=0.)
 parser.add_argument('--float-field',nargs=4,type=float,metavar=('LIFT','DEPTH','GRAVITY','TIME'))
 parser.add_argument('--return-flow',type=float,default=0.)
 parser.add_argument('--updraft',type=float,default=0.)
 parser.add_argument('--crest',type=float,default=0.)
 k=args.index('--stage-a')
 study=parser.parse_args(args[k:])
 args=args[:k]
out=Path(__file__).resolve().parents[1]/'qa-output'/args[0]
out.mkdir(exist_ok=True,parents=True)
span=float(args[1]);angle=math.radians(float(args[2]));frames=int(args[3])
nx=int(args[4]);ny=round(nx*1.15/5.5)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
sc.render.fps=30;sc.frame_start=1;sc.frame_end=frames
sc.gravity=(0.,0.,-9.81)
collection=bpy.data.collections.new('Gravity study | two pins')
sc.collection.children.link(collection)
i,j=np.indices((nx+1,ny+1))
u,v=i/nx,j/ny
p=np.stack((5.5*(u-.5),-1.15*v*math.sin(angle),1.15*(1-v*math.cos(angle))),axis=-1).reshape(-1,3)
if stage_a:
 # Rigid orientation of the entire planar cut at release.
 c,s=math.cos(math.radians(study.yaw)),math.sin(math.radians(study.yaw))
 p[:,:2]=p[:,:2]@np.array([[c,s],[-s,c]])
f=[(a,a+1,a+ny+2,a+ny+1) for a in range(nx*(ny+1)) if a%(ny+1)<ny]
m=bpy.data.meshes.new('Handloom | flat cloth')
m.from_pydata(p.tolist(),[],f);m.update()
m.polygons.foreach_set('use_smooth',[True]*len(f))
o=bpy.data.objects.new('Flight',m);collection.objects.link(o)
bpy.context.view_layer.objects.active=o;o.select_set(True)
tex=m.uv_layers.new(name='Loom')
coords=np.stack([u,1-v],axis=-1).reshape(-1,2)
tex.data.foreach_set('uv',np.array([coords[l.vertex_index] for l in m.loops],'f').ravel())
corners=[0,nx*(ny+1)]
pin=o.vertex_groups.new(name='Two corner grips')
pin.add(corners,1.,'REPLACE')
o.shape_key_add(name='Cut length')
draw=o.shape_key_add(name='Close the grips')
for a,sign in zip(corners,[-1,1]):
 draw.data[a].co.x=sign*span/2
 draw.data[a].co.z+=sign*(float(args[9]) if len(args)>9 else .058)
 if stage_a:
  # Blender Z is up. The viewer's depth axis is -Y in this file.
  draw.data[a].co.y=-sign*study.stagger/2
draw.value=0;draw.keyframe_insert(data_path='value',frame=1)
draw.value=1;draw.keyframe_insert(data_path='value',frame=study.close if stage_a else 38)
cloth=o.modifiers.new('Gravity release','CLOTH')
s=cloth.settings;s.quality=12;s.time_scale=.8;s.mass=.84/len(p)
s.tension_stiffness=120;s.compression_stiffness=105;s.shear_stiffness=float(args[7]) if len(args)>7 else 22
# Scale the inertia and restoring forces together to avoid Blender's
# absolute damping floor for subgram vertices.
scale=float(args[8]) if len(args)>8 else 1.
s.mass*=scale;s.tension_stiffness*=scale;s.compression_stiffness*=scale;s.shear_stiffness*=scale
s.tension_damping=.25;s.compression_damping=.26;s.shear_damping=.25
s.bending_model='ANGULAR';s.bending_stiffness=float(args[6]) if len(args)>6 else .02;s.bending_stiffness*=scale;s.bending_damping=.007
s.air_damping=float(args[5]) if len(args)>5 else .00015;s.vertex_group_mass=pin.name
cc=cloth.collision_settings
cc.use_self_collision=True;cc.self_distance_min=.002;cc.collision_quality=4
if stage_a:
 s.quality=20;s.mass=.9/len(p)
 s.compression_stiffness_max=study.compression
 s.bending_stiffness_max=s.bending_stiffness
 s.compression_stiffness=study.compression
 s.tension_damping=.20;s.compression_damping=.20;s.shear_damping=.18;s.bending_damping=.003
 cc.collision_quality=8
 if study.float_field:
  import runpy
  runpy.run_path(str(Path(__file__).with_name('midfloat.py')))['apply_field'](sc,study)
 for sign in ([] if study.float_field else [1,-1] if study.crossflow else [1]):
  pos=(-1.45*sign,-1.2*sign,.62) if study.crossflow else (-1.7,-2,.45)
  bpy.ops.object.effector_add(type='WIND',location=pos)
  wind=bpy.context.object;wind.name='Soft cross draft | release only'
  wind.rotation_euler=(math.radians(-90*sign),0,0 if study.crossflow else math.radians(-13))
  if study.crossflow:
   wind.field.shape='POINT'
   wind.field.falloff_power=2.
  for t,amount in [(1,0),(24,1),(47,.6),(72,0)]:
   wind.field.strength=study.wind*amount
   wind.field.keyframe_insert(data_path='strength',frame=t)
 if study.gust:
  bpy.ops.object.effector_add(type='TURBULENCE',location=(0,0,.5))
  air=bpy.context.object;air.name='Release turbulence'
  air.field.size=1.15
  air.field.seed=23
  for t,amount in [(1,0),(35,1),(72,0)]:
   air.field.strength=study.gust*amount
   air.field.keyframe_insert(data_path='strength',frame=t)
 print('Stage A',[(k,getattr(s,k)) for k in ('quality','mass','tension_stiffness','compression_stiffness','shear_stiffness','bending_stiffness','air_damping','bending_damping')],flush=True)
 print('Cut mass',len(p)*s.mass,'kg',study,flush=True)
cloth.point_cache.frame_end=frames
sc.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Two pins.blend'),compress=True,copy=True)
start=time.time()
for frame in range(1,frames+1):
 sc.frame_set(frame)
 solved=o.evaluated_get(bpy.context.evaluated_depsgraph_get())
 if frame%3==0 or frame==frames or frame==1:
  pos=np.empty_like(p,dtype='f');solved.data.vertices.foreach_get('co',pos.ravel())
  pts=pos.reshape(nx+1,ny+1,3)
  strain=np.linalg.norm(np.diff(pts,axis=0),axis=-1)*nx/5.5
  print('frame',frame,round(time.time()-start,2),'sec',np.round(np.ptp(pos,axis=0),3),'mid',np.round(pts[nx//2,[0,-1],:].flatten(),2),'strain',np.round([strain.min(),strain.mean(),strain.max()],3),flush=True)
  np.save(out/('f%d.npy'%frame),pts)
  assert np.isfinite(pos).all()
