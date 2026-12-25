"""One loose horizontal length. Metres, Z up, front faces -Y."""
import bpy,math,sys,numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
out=Path(__file__).resolve().parents[1]/'qa-output'/sys.argv[-1]
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
sc.render.engine='CYCLES'
sc.world=bpy.data.worlds.new('Loft')
sc.world.color=(.11,)*3
nx,ny=176,38
i,j=np.indices((nx+1,ny+1))
u,v=i/nx,j/ny
# A shallow lift on one side, a single dip and a rising free end.
# The tangential shortening accommodates the front/back movement.
z=.575-v*1.15+.151*np.sin(2*np.pi*(u+.025))+.092*(u-.5)
depth=.118*np.sin(2*np.pi*(u-.093))+.039*np.sin(4*np.pi*(u+.073))*v+.017*np.sin(13*u+4*v)*v
x=5.428*(u-.5)+(.5-v)*1.15*(-.067*np.cos(2*np.pi*u))
p=np.stack((x,depth,z),axis=-1).reshape(-1,3)
f=[(a,a+1,a+ny+2,a+ny+1) for a in range(nx*(ny+1)) if a%(ny+1)<ny]
# Original shallow study used the reverse at the front.
f=[a[::-1] for a in f]
m=bpy.data.meshes.new('Loom | full width')
m.from_pydata(p.tolist(),[],f);m.update()
o=bpy.data.objects.new('Flight',m)
sc.collection.objects.link(o)
bpy.context.view_layer.objects.active=o;o.select_set(True)
tex=m.uv_layers.new(name='Loom')
coords=np.stack([u,1-v],axis=-1).reshape(-1,2)
tex.data.foreach_set('uv',np.array([coords[l.vertex_index] for l in m.loops],'f').ravel())
pin=o.vertex_groups.new(name='Soft support')
for k,(a,b) in enumerate(coords):
 w=max(math.exp(-((1-b)/.065)**2),.71*math.exp(-(min(a,1-a)/.06)**2),.064)
 pin.add([k],w,'REPLACE')
cloth=o.modifiers.new('Handloom settling','CLOTH')
s=cloth.settings;s.quality=10;s.time_scale=.55;s.mass=.84/len(p)
s.tension_stiffness=19;s.compression_stiffness=16;s.shear_stiffness=9
s.bending_stiffness=.003;s.air_damping=.36;s.vertex_group_mass=pin.name
cloth.collision_settings.use_self_collision=True
cloth.collision_settings.self_distance_min=.0012
cloth.point_cache.frame_end=15
sc.gravity=(0,.43,-1.35)
for frame in range(1,16):
 sc.frame_set(frame)
 solved=o.evaluated_get(bpy.context.evaluated_depsgraph_get())
 print(frame,solved.dimensions[:],flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Flight.blend'),compress=True,copy=True)
bpy.ops.object.modifier_apply(modifier=cloth.name)
# Limit residual strain using the flat warp, weft and diagonal rest lengths.
p=np.array([v.co[:] for v in m.vertices]) if o.data==m else np.array([v.co[:] for v in o.data.vertices])
grid=np.arange(len(p)).reshape(nx+1,ny+1)
pairs=[(grid[1:],grid[:-1]),(grid[:,1:],grid[:,:-1]),(grid[1:,1:],grid[:-1,:-1]),(grid[1:,:-1],grid[:-1,1:])]
a,b=np.concatenate([np.stack([q.ravel(),r.ravel()]) for q,r in pairs],axis=1)
length=lambda p:np.linalg.norm(p[a]-p[b],axis=1)
rest=length(coords*[5.5,1.15])
# Distribute stress from the temporary support pins across adjacent threads.
# Only filter the high-frequency depth component before correcting edge lengths.
surface=p.reshape(nx+1,ny+1,3)
for _ in range(14):
 surface[1:-1,:,1]+=.24*np.diff(surface[:,:,1],2,axis=0)
 surface[:,1:-1,1]+=.24*np.diff(surface[:,:,1],2,axis=1)
for k in range(560):
 grad=(1-rest/length(p))[:,None]*(p[a]-p[b]);grad[:,1]*=.34
 np.add.at(p,a,-.155*grad);np.add.at(p,b,.155*grad)
print('Warp + weft + bias min/mean/max',min(length(p)/rest),np.mean(length(p)/rest),max(length(p)/rest))
assert np.min(np.diff(p[:,0].reshape(grid.shape),axis=0))>0
assert np.max(np.diff(p[:,2].reshape(grid.shape),axis=1))<0
m=o.data
m.vertices.foreach_set('co',p.astype('f').ravel());m.update()
m.polygons.foreach_set('use_smooth',[True]*len(f))
finish=o.modifiers.new('Filament edge','SOLIDIFY');finish.thickness=.00042;finish.offset=0
bpy.ops.object.modifier_apply(modifier=finish.name)
m=o.data
support=m.uv_layers.new(name='Contact')
weight=.38+.62*abs(2*coords[:,0]-1)**1.5
channels=np.column_stack((np.ones(2*len(p)),1-np.r_[.36*weight,.64+.36*weight]))
support.data.foreach_set('uv',np.array([channels[l.vertex_index] for l in m.loops],'f').ravel())
m.update()
bpy.ops.object.select_all(action='DESELECT');o.select_set(True)
file=out/'flight.glb'
bpy.ops.export_scene.gltf(filepath=str(file),export_format='GLB',use_selection=True,export_apply=True,export_animations=False,export_yup=True,export_texcoords=True,export_normals=True,export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=7,export_draco_position_quantization=19,export_draco_texcoord_quantization=17)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(file))
o=bpy.data.objects['Flight']
assert len(o.data.uv_layers)==2
tree=BVHTree.FromObject(o,bpy.context.evaluated_depsgraph_get())
assert not any(not set(o.data.polygons[a].vertices).intersection(o.data.polygons[b].vertices) for a,b in tree.overlap(tree))
print('Compressed',file.stat().st_size,o.dimensions[:],len(o.data.vertices))
sc=bpy.context.scene
sc.world=bpy.data.worlds.new('Preview');sc.world.color=(.135,)*3
lamp=bpy.data.lights.new('Softbox','AREA');lamp.energy=300;lamp.size=2
light=bpy.data.objects.new('Key',lamp);sc.collection.objects.link(light);light.location=(-2,-2,2)
light.rotation_euler=(-light.location).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.objects.new('Preview',bpy.data.cameras.new('Full length'))
sc.collection.objects.link(cam);sc.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=6.
cam.location=(0,-7,0);cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler()
sc.render.engine='CYCLES';sc.cycles.samples=6
sc.render.resolution_x=1120;sc.render.resolution_y=365
sc.render.filepath=str(out/'study.png');bpy.ops.render.render(write_still=True)
