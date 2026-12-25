"""Pack a copy of the approved drape. Only occlusion and deformation data are baked."""
import bpy,sys,math,time
import numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
folder=Path(bpy.data.filepath).parent.parent/sys.argv[-1]
folder.mkdir(exist_ok=True)
S=bpy.context.scene;S.unit_settings.system='METRIC'
O=bpy.data.objects
rig=O['Human.rig']
arms=[]
for side in 'lr':
 fore=rig.pose.bones['lowerarm_'+side]
 shoulder=rig.pose.bones['upperarm_'+side]
 a,b,c=[rig.matrix_world@pt for pt in (fore.tail,fore.head,shoulder.head)]
 print('ARM',a,b,c)
 arms.append((a,b,c))
bpy.ops.object.select_all(action='DESELECT')
for o in S.objects:
 if o.type in {'MESH','CURVE'} and o.name!='Floor' and not o.hide_render:
  o.select_set(True)
  if o.type=='CURVE':o.data.bevel_resolution=0
# Keep the fitted surfaces and reduce the excess subdivision on the display form.
O['Neck cap and hands'].modifiers[0].levels=1
O['Neck cap and hands'].modifiers[0].render_levels=1
bpy.context.view_layer.objects.active=O['Saree']
bpy.ops.object.convert(target='MESH')
visible=list(bpy.context.selected_objects)
for ob in visible:
 if ob.name!='Saree':
  ob.name=('Seam' if 'seam' in ob.name else 'Collar' if 'Mandarin' in ob.name else 'Porcelain' if 'hands' in ob.name else 'Blouse')
 assert ob.matrix_world.is_identity
 print(ob.name,len(ob.data.vertices),len(ob.data.polygons),[k.name for k in ob.data.uv_layers])
def smooth(t):
 t=np.clip(t,0,1)
 return t*t*(3-2*t)
def points(m):
 p=np.empty(len(m.vertices)*3,'f');m.vertices.foreach_get('co',p)
 return p.reshape(-1,3).astype('d')
def uv_indices(m):
 a=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',a)
 return a
def coords(m):
 src=m.uv_layers.active
 data=np.empty(len(m.loops)*2,'f')
 src.data.foreach_get('uv',data)
 v=np.zeros((len(m.vertices),2));v[uv_indices(m)]=data.reshape(-1,2)
 return v
def layer(m,name,attr):
 uv=m.uv_layers.get(name) or m.uv_layers.new(name=name)
 uv.data.foreach_set('uv',attr[uv_indices(m)].astype('f').ravel())
def garment_uv(o,p):
 x,y,z=p.T
 # Cylindrical metres on the bodice and the two grainlines of each sleeve.
 radius=.146 if o.name=='Blouse' else .064
 u=radius*np.arctan2(x-.01,-y+.003)
 v=z-.973
 if o.name=='Collar':v=z-1.405
 if o.name=='Blouse':
  for a,b,c in arms:
   for l,r,start,rad in [(b,c,(b-a).length,.047),(a,b,0,.036)]:
    e=np.array((r-l).normalized())
    ref=np.cross(e,[0.,-1.,0.]);ref/=np.linalg.norm(ref)
    q=p-np.array(l);d=q@e;dist=q-d[:,None]*e
    test=(d>-.014)&(d<(r-l).length+.01)&(np.linalg.norm(dist,axis=1)<(.053 if start==0 else .066))
    u[test]=rad*np.arctan2(dist[test]@ref,dist[test]@np.cross(e,ref))
    v[test]=d[test]+start+.004
 return np.column_stack((u,1-v))
# Cosine-weighted local AO sampled on each side independently.
def bvh(o):
 return BVHTree.FromObject(o,bpy.context.evaluated_depsgraph_get())
def test():
 hand=bvh(O['Porcelain'])
 for o in bpy.context.scene.objects:
  if o.type=='MESH' and not o.hide_render and o.name.startswith(('Seam','Collar','Blouse')):
   hits=hand.overlap(bvh(o))
   print('Plaster vs',o.name,len(hits),flush=True)
   assert not hits, 'Mannequin contact through '+o.name
test()
pts=[];faces=[]
for o in visible:
 m=o.data; m.calc_loop_triangles()
 f=np.empty(len(m.loop_triangles)*3,'i');m.loop_triangles.foreach_get('vertices',f)
 faces.extend((f.reshape(-1,3)+len(pts)).tolist());pts.extend(points(m).tolist())
tree=BVHTree.FromPolygons(pts,faces,all_triangles=True)
rays=[]
for j in range(24):
 a=j*2.399963;r=math.sqrt((j+.5)/24)
 rays.append(Vector((r*math.cos(a),r*math.sin(a),math.sqrt(1-r*r))))
def bake(v):
 n=v.normal
 if n.length_squared<.25:return 1.
 q=n.to_track_quat('Z','Y')
 src=v.co+n*.00023
 val=0.
 for ray in rays:
  d=tree.ray_cast(src,q@ray,.078)[3]
  if d is not None:val+=(1-d/.078)**1.25
 return max(.115,1-val/len(rays))
for o in visible:
 m=o.data;p=points(m)
 print('Bake',o.name,time.time(),flush=True)
 ao=np.array([bake(v) for v in m.vertices])
 for _ in range(2):
  indices=np.empty(len(m.edges)*2,'i');m.edges.foreach_get('vertices',indices)
  a,b=indices.reshape(-1,2).T
  means=(np.bincount(a,ao[b],minlength=len(p))+np.bincount(b,ao[a],minlength=len(p)))/np.maximum(1,np.bincount(indices,minlength=len(p)))
  ao=.55*ao+.45*means
 if o.name=='Saree':
  # Weight is spatially continuous through folds. The floor and the upper
  # turn remain pinned vertically. The train moves outwards away from the wrap.
  u,v=coords(m).T
  x,y,z=p.T
  tail=1-smooth((u-.18)/.046)
  weight=np.maximum(tail*smooth((1.12-z)/.56)*smooth((y-.095)/.155),.43*smooth((.398-z)/.34))
  side=np.arange(len(p))>=len(p)//2
  packed=.36*weight+.64*side
  assert weight[z>1.12].max()==0
 else:
  packed=np.zeros(len(p))
  if o.name in ('Blouse','Collar'):
   for old in list(m.uv_layers):m.uv_layers.remove(old)
   layer(m,'Tailoring',garment_uv(o,p))
 if not len(m.uv_layers):layer(m,'Anchor',np.zeros((len(p),2)))
 layer(m,'Contact',np.column_stack((ao,1-packed)))
 m.update()
 print(o.name,'ao',ao.min(),ao.mean(),flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(folder/'Atelier.blend'),compress=True,copy=True)
file=folder/'atelier.glb'
bpy.ops.export_scene.gltf(filepath=str(file),export_format='GLB',use_selection=True,export_apply=True,export_animations=False,export_yup=True,export_texcoords=True,export_normals=True,export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=7,export_draco_position_quantization=20,export_draco_texcoord_quantization=20)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(file))
O=bpy.data.objects
for o in bpy.context.scene.objects:
 print(o.name,len(o.data.vertices),len(o.data.uv_layers),o.dimensions[:])
 assert len(o.data.uv_layers)==2
test()
exec((Path(__file__).parent/'inspect_clay.py').read_text())
print('Exported bytes',file.stat().st_size)
