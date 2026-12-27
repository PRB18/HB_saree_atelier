"""Apply local fitting, keep all other objects and original AO chart cuts."""
import bpy,os
from pathlib import Path
import numpy as np
from mathutils.bvhtree import BVHTree
from collections import Counter
root=Path(os.environ['FIG'])
sc=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
bpy.context.preferences.filepaths.file_preview_type='NONE'
m=sc.objects['Saree'].data
d=np.load(root/'cut.npz')
p=d['p'].reshape(-1,3)
m.vertices.foreach_set('co',p.astype('f').ravel())
m.polygons.foreach_set('material_index',d['mats'].astype('i').ravel())
m.update()
m.calc_loop_triangles()
idx=np.array([t.vertices[:] for t in m.loop_triangles])
np.save(root/'faces.npy',idx)
if (root/'loom.npy').exists():
    uv=np.load(root/'loom.npy')
    m.uv_layers['Loom'].uv.foreach_set('vector',uv.astype('f').ravel())
mesh=BVHTree.FromPolygons(p,idx,all_triangles=True)
def report(hits,label):
    if not hits:return 0
    ids=sorted(set(a for a,b in hits))
    edges=idx[ids].min(1)
    print(label,len(hits),[(int(e//79),int(e%79)) for e in edges[:20]], Counter((e//79//5)*5 for e in edges).most_common(5))
    return len(hits)
count=report([(a,b) for a,b in mesh.overlap(mesh) if a<b and not set(idx[a]) & set(idx[b])],'self')
deps=bpy.context.evaluated_depsgraph_get()
for ob in sc.objects:
    if ob.type!='MESH' or ob.name in ['Floor','Saree']:continue
    count+=report(mesh.overlap(BVHTree.FromObject(ob,deps)),ob.name)
print('Contacts',count,'minimum z',p[:,2].min())
assert count==0 and p[:,2].min()==0.
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Runtime.blend'),compress=True)
