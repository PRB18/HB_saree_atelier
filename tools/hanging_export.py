"""Finish and verify a two-corner study. No design is baked in this file."""
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import Vector
import bpy,sys,hashlib,numpy as np
args=sys.argv[sys.argv.index('--')+1:]
out=Path(__file__).resolve().parents[1]/'qa-output'/args[0]
out.mkdir(parents=True,exist_ok=True)
locked='--stage-a' in args or '--stage-a2' in args
if '--stage-a2' in args:
 source=Path(__file__).with_name('stage-a2-f126.npy')
 assert hashlib.sha256(source.read_bytes()).hexdigest()=='19e503c00af5e8f8155e9a3205088b792b7dbe1836f4e24f3c3b6310b60bf8e4', 'Stage A2 snapshot changed'
elif locked:
 source=Path(__file__).with_name('stage-a-f342.npy')
 assert hashlib.sha256(source.read_bytes()).hexdigest()=='84b34cd08004bfce28f560554098bafde7b31a1a0b79f7189c4604b4c9eed684', 'Stage A snapshot changed'
else:
 source=out.parent/args[1]/(args[2]+'.npy')
snapshot=np.load(source)
p=snapshot
nx,ny=p.shape[0]-1,p.shape[1]-1
print('Warp / weft neutral axis lengths')
for axis,length in enumerate((5.5,1.15)):
 a=np.linalg.norm(np.diff(p,axis=axis),axis=2)
 print(axis,np.round(np.quantile(a.sum(axis=axis),[0,.5,1]),6),'edge ratios',np.quantile(a*(p.shape[axis]-1)/length,[0,.01,.99,1]))
# Turnbacks at the bound edges. Keep the yarn centre and the rectangular chart.
def expand(p,d):
 k=.0035*(len(p)-1)/d
 return np.concatenate([p[:1],p[:1]*(1-k)+p[1:2]*k,p[1:-1],p[-1:]*(1-k)+p[-2:-1]*k,p[-1:]])
x,y=np.indices((nx+1,ny+1))
q=np.concatenate((p,np.stack([x/nx,y/ny],-1)),axis=2)
if not locked:
 q=expand(expand(q,5.5).swapaxes(0,1),1.15).swapaxes(0,1)
p=q[:,:,:3].copy();uv=q[:,:,3:].copy()
p-=.5*(p.max((0,1))+p.min((0,1)))
print('centred grips',p[[0,-1],0],flush=True)
nx,ny=p.shape[0]-1,p.shape[1]-1
normals=np.cross(np.gradient(p,axis=1),np.gradient(p,axis=0))
normals/=np.linalg.norm(normals,axis=2)[:,:,None]
distance=np.minimum.reduce([5.5*uv[:,:,0],5.5*(1-uv[:,:,0]),1.15*uv[:,:,1],1.15*(1-uv[:,:,1])])
# 0.32 mm body, 0.72 mm doubled selvedge and edge thread.
half=.00016+(0 if locked else .00020)*np.clip(1-distance/.004,0,1)
half=half[:,:,None]
n=(nx+1)*(ny+1);p=p.reshape(n,3)
verts=np.vstack([p+(half*normals).reshape(n,3),p-(half*normals).reshape(n,3)])
a=np.arange(n).reshape(nx+1,ny+1)
b=a[:-1,:-1].ravel()
face=np.column_stack((b,b+1,b+ny+2,b+ny+1))
wall=np.concatenate([a[0,:-1],a[:-1,-1],a[-1,:0:-1],a[:0:-1,0]])
nextv=np.roll(wall,-1)
bound=np.column_stack((nextv,wall,wall+n,nextv+n))
# Matching diagonals on both skins are critical for sub-mm silk. Opposite
# diagonals can cross in a saddle even when the four corners are separated.
def split(quads):
 return np.vstack((quads[:,[0,1,2]],quads[:,[0,2,3]]))
if locked:
 # Mirror the exact grid and tessellation used for the five Stage A cameras.
 grid=bpy.data.meshes.new('Approved neutral surface')
 grid.from_pydata(snapshot.reshape(-1,3).tolist(),[],face.tolist())
 grid.update()
 grid.calc_loop_triangles()
 face=np.array([t.vertices[:] for t in grid.loop_triangles])
 normals=np.array([v.normal[:] for v in grid.vertices]).reshape(nx+1,ny+1,3)
 verts=np.vstack([p+(half*normals).reshape(n,3),p-(half*normals).reshape(n,3)])
else:
 face=split(face)
faces=np.vstack((face,face[:,::-1]+n,split(bound)))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
col=bpy.data.collections.new('Selvedges | pinned silk');sc.collection.children.link(col)
m=bpy.data.meshes.new('5.50 m x 1.15 m | warp and weft')
m.from_pydata(verts.tolist(),[],faces.tolist());m.update()
m.polygons.foreach_set('use_smooth',np.arange(len(faces))<len(face)*2)
o=bpy.data.objects.new('Flight',m);col.objects.link(o)
bpy.context.view_layer.objects.active=o;o.select_set(True)
# Thin physical rim, shading normals continuous on each cloth face only.
m.normals_split_custom_set_from_vertices(np.vstack((normals.reshape(n,3),-normals.reshape(n,3))).tolist())
uv=uv.reshape(n,2);u,v=uv.T
top=np.minimum(u,1-u)*5.5
release=np.clip(np.hypot(top,1.15*v)/1.1,0,1)
release=release*release*(3-2*release)
o.vertex_groups.new(name='Corner pins').add([0,n-1-ny,n,n*2-1-ny],1,'REPLACE')
def map_uv(name,data):
 layer=m.uv_layers.new(name=name)
 layer.data.foreach_set('uv',data[faces.ravel()].astype('f').ravel())
map_uv('Loom',np.tile(np.stack((u,1-v),axis=1),(2,1)))
tree=BVHTree.FromPolygons(verts.tolist(),faces.tolist())
rays=[]
for i in range(20):
 a=i*2.399963;r=np.sqrt((i+.5)/20)
 rays.append(Vector((r*np.cos(a),r*np.sin(a),np.sqrt(1-r*r))))
def visibility(q,n):
 spin=Vector(n).to_track_quat('Z','Y')
 origin=Vector(q)+Vector(n)*.00035
 total=0.
 for ray in rays:
  t=tree.ray_cast(origin,spin@ray,.24)[3]
  if t is not None:total+=1-t/.24
 return 1-.82*total/len(rays)
ns=normals.reshape(n,3)
ao=np.array([visibility(q,d) for q,d in zip(verts,np.vstack([ns,-ns]))])
map_uv('Contact',np.column_stack([ao,1-np.r_[.36*release,.64+.36*release]]))
m.update()
print('AO',ao.min(),ao.mean())
file=out/'flight.glb'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Flight.blend'),compress=True,copy=True)
bpy.ops.export_scene.gltf(filepath=str(file),export_format='GLB',use_selection=True,export_apply=True,export_animations=False,export_yup=True,export_texcoords=True,export_normals=True,export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=7,export_draco_position_quantization=20,export_draco_texcoord_quantization=18)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(file))
o=bpy.data.objects['Flight']
assert len(bpy.context.scene.objects)==1 and len(o.data.uv_layers)==2 and len(bpy.data.actions)==0
assert not any(m.use_nodes and any(n.type=='TEX_IMAGE' for n in m.node_tree.nodes) for m in bpy.data.materials)
tags=o.data.uv_layers[1]
a=np.array([k.uv[:] for k in o.data.uv_layers[0].data])
assert np.allclose(a.min(axis=0),0,atol=.00001) and np.allclose(a.max(axis=0),1,atol=.00001)
fv=[poly.normal.y for poly in o.data.polygons if tags.data[poly.loop_start].uv.y>.5]
print('Obverse mean normal Y',np.mean(fv))
assert np.mean(fv)<-.35

# glTF splits the sharp seam at the rim. Test adjacency in physical space.
coords=[v.co[:] for v in o.data.vertices]
assert len(set(coords))==2*n, 'Lost a vertex during compression'
if locked:
 # Match the two skins by their original loom coordinates, independent of Draco order.
 skins=np.full((2,n,3),np.nan)
 for loop,tex,tag in zip(o.data.loops,a,tags.data):
  i=round(tex[0]*nx)*(ny+1)+round((1-tex[1])*ny)
  skins[int(tag.uv.y<.5),i]=coords[loop.vertex_index]
 delta=np.linalg.norm(skins.mean(axis=0)-p,axis=1)
 print('Neutral points',n,'maximum error in micrometres',delta.max()*1e6)
 assert delta.max()<.00001
tree=BVHTree.FromPolygons([(x*1000,y*1000,z*1000) for x,y,z in coords],[poly.vertices[:] for poly in o.data.polygons],all_triangles=True)
points=[{coords[j] for j in poly.vertices} for poly in o.data.polygons]
hits=[(a,b) for a,b in tree.overlap(tree) if a<b and points[a].isdisjoint(points[b])]
for a,b in hits[:2]:print(a,b,points[a],points[b])
print('Compressed',file.stat().st_size,o.dimensions[:],len(o.data.vertices),'intersections',len(hits))
sc=bpy.context.scene
sc.world=bpy.data.worlds.new('Preview');sc.world.color=(.17,)*3
for i,(xyz,power) in enumerate([((-3,-2,2),370),((2,2,3),230)]):
 lamp=bpy.data.lights.new('Softbox','AREA');lamp.energy=power;lamp.size=2.5
 light=bpy.data.objects.new('Panel',lamp);sc.collection.objects.link(light);light.location=xyz
 light.rotation_euler=(-light.location).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.objects.new('Preview',bpy.data.cameras.new('Full length'))
sc.collection.objects.link(cam);sc.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=5.88
cam.location=(0,-7,0);cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler()
sc.render.engine='CYCLES';sc.cycles.samples=8;sc.cycles.use_denoising=True
sc.render.resolution_x=1120;sc.render.resolution_y=440
sc.render.filepath=str(out/'study.png');bpy.ops.render.render(write_still=True)
assert not hits
