"""Test non-adjacent pairs and physical contact against the fitted ensemble."""
import bpy, numpy as np, os
from mathutils.bvhtree import BVHTree
from pathlib import Path
from collections import Counter
root=Path(os.environ['FIG'])
scene=bpy.context.scene
deps=bpy.context.evaluated_depsgraph_get()
silk=scene.objects['Saree']
m=silk.data
tree=BVHTree.FromObject(silk,deps)
v=np.array([v.co[:] for v in m.vertices])
q=np.array([f.vertices[:] for f in m.polygons])
def group(u):
    return np.searchsorted([72,156,207,263],u,side='right')
def check(pairs,name):
    if not pairs:return
    ix=np.array(pairs)
    i=ix[:,0]
    p=v[q[i,0]]
    if name=='self':
        print('self',len(pairs),Counter(zip(group(i//78),group(ix[:,1]//78))))
    else:
        print(name,len(i),'bounds',p.min(0).round(3),p.max(0).round(3),Counter(i//(78*10)).most_common(8))
    np.save(root/(name+'.npy'),ix)
for ob in scene.objects:
    if ob.type!='MESH' or ob==silk or ob.name=='Floor':continue
    check(tree.overlap(BVHTree.FromObject(ob,deps)),ob.name)
check([(i,j) for i,j in tree.overlap(tree) if i<j and not set(q[i])&set(q[j])],'self')
print('silk',v.min(0),v.max(0))
