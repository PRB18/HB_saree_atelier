"""Render the frozen study, independent of cloth cache or frame re-evaluation."""
from pathlib import Path
import bpy,sys
from math import sin,cos,pi
from mathutils import Vector
dest=Path(bpy.data.filepath).parent/'review'
dest.mkdir(exist_ok=True)
sc=bpy.context.scene
sc.render.engine='CYCLES'
args=sys.argv[sys.argv.index('--')+1:]
height=int(args[1]) if len(args)>1 else 1152
sc.cycles.samples=24 if height>800 else 7
sc.cycles.use_denoising=True
sc.render.resolution_y=height
sc.render.resolution_x=int(height*.63)
cam=sc.camera
cam.data.ortho_scale=1.69
for name,a in [('front',0),('angle',pi/4),('left',pi/2),('right',-pi/2),('back',pi)]:
 if len(args)>2 and name not in args[2:]:continue
 center=Vector((.1,.048,.731)) if name=='angle' else Vector((.087*cos(a)**2,-.02*sin(a)**2,.731))
 cam.location=center+Vector((4*sin(a),-4*cos(a),.31))
 cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler()
 sc.render.filepath=str(dest/(name+'.png'))
 bpy.ops.render.render(write_still=True)
