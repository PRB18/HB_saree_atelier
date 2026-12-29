"""Cycles AO-only bake on the non-colour second channel."""
import os,sys,bpy
from pathlib import Path
root=Path(os.environ['FIG'])
sc=bpy.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=5
sc.cycles.use_denoising=False
sc.cycles.device='CPU'
if os.getenv('HB_BAKE_DEVICE','OPTIX')=='OPTIX':
    pref=bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type='OPTIX'
    pref.get_devices()
    for dev in pref.devices:
        dev.use=dev.type=='OPTIX'
        if dev.use:sc.cycles.device='GPU'
bpy.ops.object.select_all(action='DESELECT')
for ob in sc.objects:
    if ob.type!='MESH' or ob.name=='Floor': continue
    ob.select_set(True)
    ob.data.uv_layers.active_index=1
    ob.data.uv_layers[1].active_render=True
bpy.context.view_layer.objects.active=sc.objects['Saree']
bpy.ops.object.join()
ob=bpy.context.object
ao=bpy.data.images.new('Atelier AO',2048,2048,alpha=False)
ao.colorspace_settings.name='Non-Color'
ao.generated_color=(1.,1.,1.,1.)
ao.filepath_raw=str(root/'AO.png')
ao.file_format='PNG'
for mat in set(ob.data.materials):
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    target=nodes.new('ShaderNodeTexImage')
    target.image=ao
    nodes.active=target
    occ=nodes.new('ShaderNodeAmbientOcclusion')
    occ.samples=4
    occ.inputs['Distance'].default_value=.080
    out=nodes.get('Material Output')
    em=nodes.new('ShaderNodeEmission')
    link(occ.outputs['AO'],em.inputs[0])
    link(em.outputs[0],out.inputs['Surface'])
sc.render.bake.margin=6
sc.render.bake.margin_type='EXTEND'
sc.render.bake.use_clear=False
print('Baking',sc.cycles.device,flush=True)
bpy.ops.object.bake(type='EMIT',uv_layer='Bake',use_clear=False,margin=6)
ao.save()
print('Finished',ao.filepath_raw,flush=True)
