"""Verify GLB in an empty Blender scene. Run at the project root."""
import bpy, numpy as np
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
file=Path('studies/hbfall/Couture.glb').resolve()
bpy.ops.import_scene.gltf(filepath=str(file))
meshes=[obj for obj in bpy.context.scene.objects if obj.type=='MESH']
assert len(meshes)==6 and len(bpy.data.images)==2
assert not bpy.data.actions
tris=0
for obj in meshes:
    m=obj.data
    assert len(m.uv_layers)==2
    assert min(obj.dimensions)>0
    assert len(m.materials)
    normal=np.array([v.normal[:] for v in m.vertices])
    assert np.isfinite(normal).all()
    if m.shape_keys:
        for key in m.shape_keys.key_blocks:
            v=np.array([p.co[:] for p in key.data])
            assert np.isfinite(v).all()
            if obj.name=='Saree':assert v[:,2].min()>=-.002 and v[:,2].max()<1.7
    print(obj.name,len(m.polygons),tuple(round(x,4) for x in obj.dimensions))
    tris+=sum(len(f.vertices)-2 for f in m.polygons)
assert tuple(k.name for k in bpy.data.objects['Saree'].data.shape_keys.key_blocks)[1:]==('Banarasi','Kanjivaram','Chanderi','Organza')
assert len(bpy.data.objects['Scoop blouse'].data.shape_keys.key_blocks)==7
print('OK',tris,'triangles,',len(bpy.data.images),'textures,',file.stat().st_size,'bytes')
