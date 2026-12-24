"""Temporary UV diagnostics only. Does not save a material or change lights."""
import bpy,sys
from pathlib import Path
from math import pi,cos,sin
from mathutils import Vector
sc=bpy.context.scene
sari=bpy.data.objects['Saree']
m=bpy.data.materials.new('Temporary | 50 mm registration check')
m.use_nodes=True
nodes=m.node_tree.nodes
link=m.node_tree.links.new
coords=nodes.new('ShaderNodeTexCoord')
scale=nodes.new('ShaderNodeVectorMath');scale.operation='MULTIPLY'
scale.inputs[1].default_value=(110.,23.,1.)
check=nodes.new('ShaderNodeTexChecker')
check.inputs['Scale'].default_value=1.
check.inputs['Color1'].default_value=(.52,.52,.52,1)
check.inputs['Color2'].default_value=(.080,.080,.080,1)
link(coords.outputs['UV'],scale.inputs[0])
link(scale.outputs[0],check.inputs[0])
bsdf=nodes.get('Principled BSDF')
link(check.outputs['Color'],bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value=.83
sari.data.materials[0]=m
dest=Path(bpy.data.filepath).parent/'review'
dest.mkdir(exist_ok=True)
height=int(sys.argv[-1])
sc.render.resolution_y=height;sc.render.resolution_x=int(.63*height)
sc.cycles.samples=18 if height>900 else 6
cam=sc.camera;cam.data.ortho_scale=1.69
for name,a in [('check-front',0),('check-back',pi)]:
 center=Vector((.087,0,.731))
 cam.location=center+Vector((4*sin(a),-4*cos(a),.31))
 cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler()
 sc.render.filepath=str(dest/(name+'.png'))
 bpy.ops.render.render(write_still=True)
