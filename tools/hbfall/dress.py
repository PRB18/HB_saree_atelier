import bpy, numpy as np, os, sys
from pathlib import Path
from mathutils.bvhtree import BVHTree
root=Path(os.environ['FIG'])
sc=bpy.context.scene
bpy.context.preferences.filepaths.file_preview_type='NONE'
d=np.load(root/'pattern.npz')
def mesh(name,v,f):
    m=bpy.data.meshes.new(name)
    m.from_pydata(v.reshape(-1,3).tolist(),[],f.tolist())
    m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    m.update()
    o=bpy.data.objects.new(name,m)
    sc.collection.objects.link(o)
    return o

def collider(o):
    o.modifiers.new('Contact','COLLISION')
    o.collision.thickness_outer=.002
    o.collision.thickness_inner=.002
    o.collision.cloth_friction=12

def place(o,p):
    o.data.vertices.foreach_set('co',np.ascontiguousarray(p,dtype='f').ravel())
    o.data.update()

mat=bpy.data.materials.new('Dressing silk')
mat.diffuse_color=(.65,.63,.60,1)
cloth=mesh('Saree',d['flat'],d['quad'])
cloth.data.materials.append(mat)
uv=cloth.data.uv_layers.new(name='Loom')
uv.uv.foreach_set('vector',d['uv'].reshape(-1,2)[d['quad']].astype('f').ravel())
shape=d['xyz'].shape
p=d['xyz'].reshape(-1,3)
place(cloth,p)
for k,label in enumerate(('saree_body','saree_border','saree_pallu')):
    if k:
        cloth.data.materials.append(mat.copy())
    cloth.data.materials[k].name=label
cloth.data.polygons.foreach_set('material_index',d['slot'].astype('i'))
lining=d['lining']
ids=np.arange(np.prod(lining.shape[:2])).reshape(lining.shape[:2])
ids=np.vstack([ids,ids[:1]])
quads=np.stack([ids[:-1,:-1],ids[1:,:-1],ids[1:,1:],ids[:-1,1:]],axis=-1)
skirt=mesh('Petticoat',lining,quads.reshape(-1,4))
skirt.hide_render=True
skirt.display_type='WIRE'
for name in ('Petticoat','Fitted high collar blouse','Mandarin stand','Neck cap and hands'):
    collider(sc.objects[name])
vg=cloth.vertex_groups.new(name='Graded waist and shoulder pins')
for idx,value in enumerate(d['pin'].ravel()):
    if value>0:
        vg.add([idx],float(value),'REPLACE')
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Dressed.blend'),compress=True)
