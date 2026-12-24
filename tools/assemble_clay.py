"""Assemble both sides of the relaxed textile. No checker material is saved."""
from pathlib import Path
import bpy,numpy as np,sys
sys.path.insert(0,str(Path(__file__).parent))
from measure_silk import stats
args=sys.argv[sys.argv.index('--')+1:]
out=Path(bpy.data.filepath).parent.parent/args[0]
out.mkdir(exist_ok=True)
source=out.parent/args[1]
surface=np.load(source/'surface.npz')
shell=np.load(source/'shell.npz')
mapped=np.load(source/'loom.npy')
v,t=shell['v'],shell['t']
front=surface['t']
stats(shell['center'],front,mapped)
assert np.allclose(mapped.min(axis=0),0) and np.allclose(mapped.max(axis=0),[5.5,1.15])
a,b,c=mapped[front].transpose(1,0,2)
u,w=b-a,c-a
assert np.max(u[:,0]*w[:,1]-u[:,1]*w[:,0])<0
old=bpy.data.objects['Saree']
old.name='Silk | editable cage';old.hide_render=True;old.hide_set(True)
data=bpy.data.meshes.new('Heavy silk | paired layers')
data.from_pydata(v.tolist(),[],t.tolist())
data.update()
data.polygons.foreach_set('use_smooth',[True]*len(t))
data.materials.append(old.data.materials[0])
li=t.ravel()%len(mapped)
uv=data.uv_layers.new(name='Loom')
uv.data.foreach_set('uv',(mapped[li]/[5.5,1.15]).astype('f').ravel())
data.update()
model=bpy.data.objects.new('Saree',data)
model['Cloth width m']=1.15;model['Cloth length m']=5.5
bpy.context.scene.collection.objects.link(model)
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=model
model.select_set(True)
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Clay.blend'),compress=True)
