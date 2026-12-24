"""Export the evaluated, visible grey study only. Reimport and verify the GLB."""
from pathlib import Path
import bpy
import math
import sys
out=Path(bpy.data.filepath).parent/'Nivi-clay.glb'
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.context.scene.objects:
 if not o.hide_render and o.type in {'CURVE','MESH'} and o.name!='Floor':
  o.select_set(True)
  if o.type=='CURVE':o.data.bevel_resolution=0
bpy.context.view_layer.objects.active=bpy.data.objects['Saree']
# Resolve the same diagonal on both sides of each curved quad, before
# adding the reverse. Otherwise glTF triangulation can cross the lining.
saree=bpy.data.objects['Saree']
if any(m.type=='SOLIDIFY' for m in saree.modifiers):
 tri=saree.modifiers.new('Paired front/reverse triangles','TRIANGULATE')
 saree.modifiers.move(len(saree.modifiers)-1,len(saree.modifiers)-2)
bpy.ops.object.convert(target='MESH')
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_apply=True,
 export_animations=False,export_yup=True,export_texcoords=True,export_normals=True,
 export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=7,
 export_draco_position_quantization=20,export_draco_texcoord_quantization=20)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(out))
meshes=[ob for ob in bpy.context.scene.objects if ob.type=='MESH']
cloth=next(o for o in meshes if o.name=='Saree')
uv=cloth.data.uv_layers.active
assert uv and all(math.isfinite(x) for v in cloth.data.vertices for x in v.co)
for axis in [0,1]:
 values=[v.uv[axis] for v in uv.data]
 assert min(values)<.001 and max(values)>.999
assert len(bpy.data.actions)==0 and not any(m.use_nodes and any(n.type=='TEX_IMAGE' for n in m.node_tree.nodes) for m in bpy.data.materials)
exec((Path(__file__).resolve().parent/'inspect_clay.py').read_text())
print('GLB:',out.stat().st_size,'bytes',len(meshes),'meshes',len(cloth.data.vertices),'cloth vertices',list(cloth.dimensions),'No baked textures or animation clips.')
