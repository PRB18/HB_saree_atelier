"""Export a separate editable four-slot cream sample from the packed Nivi file."""
from pathlib import Path
import os,subprocess
import bpy

root = Path(os.environ['FIG'])
bpy.ops.object.select_all(action='DESELECT')
parts = {'Scoop blouse','Raised paisleys','Tailoring seams','Dori and latkans'}
for name in parts:
    bpy.data.objects[name].select_set(True)
for name,colour in [('blouse_body',(.913,.737,.473)),('blouse_trim',(.823,.485,.13)),
                    ('blouse_embroidery',(.25,.028,.048)),('blouse_tassels',(.284,.022,.044))]:
    bs = bpy.data.materials[name].node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*colour,1.)
    if name=='blouse_trim':
        bs.inputs['Metallic'].default_value = .95
        bs.inputs['Roughness'].default_value = .38
bpy.ops.export_scene.gltf(
    filepath=str(root/'Blouse-raw.glb'),export_format='GLB',use_selection=True,
    export_animations=False,export_extras=True,export_yup=True,export_image_format='AUTO',
    export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=10,
    export_draco_position_quantization=21,export_draco_texcoord_quantization=20,
    export_draco_normal_quantization=14)
target = root/'Blouse.glb'
subprocess.run([os.getenv('PYTHON_BIN','python'),'-I',str(Path(__file__).with_name('webp.py')),
                str(root/'Blouse-raw.glb'),str(target)],check=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(target))
scene = bpy.context.scene
assert {o.name for o in scene.objects}==parts and not bpy.data.actions
assert len(bpy.data.images)==2 and len(bpy.data.materials)==4
assert all(len(o.data.uv_layers)==2 for o in scene.objects)
print('Blouse only',len(parts),'meshes',sum(len(o.data.loop_triangles) for o in scene.objects),
      'triangles',target.stat().st_size,'bytes')
