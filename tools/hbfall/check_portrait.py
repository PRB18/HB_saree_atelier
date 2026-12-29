"""Reimport the deliverable, verify the tucked lip and render a clay proof."""
from pathlib import Path
import json, os, sys
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root=Path(os.environ['FIG'])
sys.path.insert(0,str(Path(__file__).parent))
from exposure import check_tuck

path=Path('studies/hbfall/Nivi.glb').resolve()
raw=path.read_bytes()
data=json.loads(raw[20:20+int.from_bytes(raw[12:16],'little')])
assert not data.get('animations')
assert len(data['images'])==2 and all(i['mimeType']=='image/webp' for i in data['images'])
assert 'KHR_draco_mesh_compression' in data['extensionsRequired']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(path))
sc=bpy.context.scene
meshes=[o for o in sc.objects if o.type=='MESH']
assert len(meshes)==6
assert all(tuple(i.size)==(2048,2048) for i in bpy.data.images if i.type=='IMAGE')
verts,faces=[],[]
for ob in meshes:
    m=ob.data
    pts=np.array([ob.matrix_world@v.co for v in m.vertices])
    assert len(m.uv_layers)==2 and np.isfinite(pts).all()
    assert min(v.normal.length for v in m.vertices)>.96
    tri=np.array([t.vertices[:] for t in m.loop_triangles])
    if ob.name=='Saree':cloth=pts
    print('Checked',ob.name,len(tri),'bounds',pts.min(0).round(4),pts.max(0).round(4))
    faces.extend((tri+len(verts)).tolist())
    verts.extend(pts.tolist())
height=np.ptp(np.array(verts),axis=0)[2]
assert 1.74<height<1.77 and abs(np.min(verts,axis=0)[2])<.0001
assert len(faces)==147778
check_tuck(BVHTree.FromPolygons(verts,faces,all_triangles=True),cloth)
print('Verified',path.stat().st_size,'bytes',len(faces),'triangles',len(meshes),'meshes, two 2048px maps and zero clips',flush=True)
# Check the form without the WebGL shaders. The production textile and
# customisable hardware finishes are applied by the interactive renderer.
def aim(ob):
    ob.rotation_euler=(Vector((.06,0,.87))-ob.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(.18,-5.5,1.48))
sc.camera=bpy.context.object
sc.camera.data.type='ORTHO'
sc.camera.data.ortho_scale=2.04
aim(sc.camera)
for pos,strength,side in [((-2.3,-2.5,3.4),165,2.),((2.9,1.,2.6),190,1.3),((1.1,-2.1,1.5),55,2.)]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    ob=bpy.context.object
    ob.data.energy=strength
    ob.data.shape='DISK'
    ob.data.size=side
    aim(ob)
sc.world=bpy.data.worlds.new('Check')
sc.world.color=(.095,.095,.095)
sc.render.engine='CYCLES'
sc.cycles.device='CPU'
sc.cycles.samples=4
sc.cycles.use_denoising=True
sc.render.resolution_x=576
sc.render.resolution_y=800
sc.render.resolution_percentage=100
sc.render.filepath=str(root/'clay.png')
bpy.ops.render.render(write_still=True)
