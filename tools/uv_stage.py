"""Blender's stretch minimizer, in physical aspect, on the evaluated cloth.
This is an intermediate proposal only. metric_uv.py constrains the rectangle
and rejects inversions before assemble_clay.py writes the final file.
"""
import sys,bpy,numpy as np
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from measure_silk import extract,stats
args=sys.argv[sys.argv.index('--')+1:]
dest=Path(bpy.data.filepath).parent.parent/args[0]
dest.mkdir(exist_ok=True)
o=bpy.data.objects['Saree']
v,t,u=extract(o)
dims=np.array([5.5,1.15])
u=np.clip(u,0,dims)
u[np.abs(u)<.000002]=0
u=np.where(abs(u-dims)<.000002,dims,u)
# Re-use the exact diagonals of the one-sided export.
data=bpy.data.meshes.new('Subdivided silk | one rectangular chart')
data.from_pydata(v.tolist(),[],t.tolist())
data.update()
data.polygons.foreach_set('use_smooth',[True]*len(t))
data.materials.append(o.data.materials[0])
review=bpy.data.objects.new('Flat metric study',data)
bpy.context.scene.collection.objects.link(review)
uv=data.uv_layers.new(name='Loom')
li=t.ravel()
uv.data.foreach_set('uv',(u[li]/5.5).astype('f').ravel())
edge=((u==0)|(u==dims)).any(axis=1)
uv.data.foreach_set('pin_uv',edge[li].copy())
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=review;review.select_set(True)
bpy.context.scene.tool_settings.use_uv_select_sync=True
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
print('Blender stretch relaxation',bpy.ops.uv.minimize_stretch(iterations=18,fill_holes=True,blend=0.))
bpy.ops.object.mode_set(mode='OBJECT')
coords=np.empty((len(li),2),'f')
uv=data.uv_layers.active
uv.data.foreach_get('uv',coords.ravel())
relaxed=np.zeros_like(u);relaxed[li]=5.5*coords
relaxed[edge]=u[edge]
print('Max displacement',abs(relaxed-u).max())
stats(v,t,relaxed)
np.savez(dest/'surface.npz',v=v,t=t,uv=u,relaxed=relaxed)
