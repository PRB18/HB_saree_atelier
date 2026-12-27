"""Pack the rebaked AO, export both GLBs and audit the decoded garment."""
import os, sys, subprocess, json
from pathlib import Path

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

root = Path(os.environ['FIG'])
tools = Path(__file__).resolve().parent
sys.path.insert(0,str(tools))
from exposure import check_tuck

scene = bpy.context.scene
bpy.context.preferences.filepaths.file_preview_type = 'NONE'
bpy.context.preferences.filepaths.save_version = 0
ao = bpy.data.images.load(str(root/'CleanAO.png'))
ao.colorspace_settings.name = 'Non-Color'
ao.pack()
old = bpy.data.images['AO.png']
old.user_remap(ao)
bpy.data.images.remove(old)
ao.name = 'AO.png'
for im in (ao,bpy.data.images['Relief.png']):
    im.filepath_raw = '//'+im.name
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Nivi.blend'),compress=True,relative_remap=False)
for name,compressed in [('Nivi-uncompressed.glb',False),('geometry.glb',True)]:
    result = bpy.ops.export_scene.gltf(
        filepath=str(root/name), export_format='GLB', use_selection=True,
        export_texcoords=True, export_normals=True, export_yup=True, export_animations=False,
        export_extras=True, export_cameras=False, export_lights=False, export_image_format='AUTO',
        export_draco_mesh_compression_enable=compressed, export_draco_mesh_compression_level=10,
        export_draco_position_quantization=21, export_draco_texcoord_quantization=20,
        export_draco_normal_quantization=14)
    assert 'FINISHED' in result
dest = root/'Nivi.glb'
subprocess.run([os.getenv('PYTHON_BIN','python'),'-I',str(tools/'webp.py'),
                str(root/'geometry.glb'),str(dest)],check=True)


waist_only = '--waist-only' in sys.argv


def draco(path):
    data = path.read_bytes()
    size = int.from_bytes(data[12:16],'little')
    g = json.loads(data[20:20+size])
    assert {'KHR_draco_mesh_compression','EXT_texture_webp'}<=set(g['extensionsRequired'])
    assert len(g['materials'])==(8 if path==dest or waist_only else 6) and len(g['images'])==2
    def buffer(prim):
        idx = prim['extensions']['KHR_draco_mesh_compression']['bufferView']
        v = g['bufferViews'][idx]
        start = 28+size+v.get('byteOffset',0)
        return data[start:start+v['byteLength']]
    return {m['name']:[buffer(p) for p in m['primitives']] for m in g['meshes']
            if (m['name']=='Saree') != waist_only}


protected = draco(root/'Before.glb')
assert len(protected)==(5 if waist_only else 1) and protected==draco(dest), 'Protected geometry changed'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(dest))
objects = bpy.context.scene.objects
assert len(objects)==6 and not bpy.data.actions
source = np.load(root/'Saree.npz')['p']
np.save(root/'fitted.npy',source)
points,faces = [],[]
for ob in objects:
    assert len(ob.data.uv_layers)==2
    p = np.array([ob.matrix_world@v.co for v in ob.data.vertices])
    t = np.array([f.vertices[:] for f in ob.data.loop_triangles])
    print(ob.name,len(t),p.min(0).round(5),p.max(0).round(5))
    if ob.name=='Saree':
        cloth = p
        assert abs(p[:,2].min())<1e-5
    if ob.name=='Porcelain form':
        # Re-unite the split vertices on the UV seams before checking edges.
        _,v = np.unique(p,axis=0,return_inverse=True)
        tri = v.reshape(-1)[t]
        edges = np.column_stack([tri.ravel(),np.roll(tri,-1,axis=1).ravel()])
        _,count = np.unique(np.sort(edges,axis=1),axis=0,return_counts=True)
        print('Porcelain edge incidence',np.unique(count,return_counts=True))
        assert np.all(count==2)
    faces.extend((t+len(points)).tolist())
    points.extend(p.tolist())
assert len(faces)<150000
assert len(bpy.data.images)==2 and all(tuple(im.size)==(2048,2048) for im in bpy.data.images)
print('Decoded bounds (m)', np.min(points,0), np.max(points,0))
print('Meshes',len(objects),'triangles',len(faces),'bytes',dest.stat().st_size)
check_tuck(BVHTree.FromPolygons(points,faces,all_triangles=True),cloth)
for name in ['Nivi.blend','Nivi.glb','Nivi-uncompressed.glb']:
    (tools.parents[1]/'studies/hbfall'/name).write_bytes((root/name).read_bytes())
