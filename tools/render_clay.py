"""Render the frozen study, independent of cloth cache or frame re-evaluation."""
from pathlib import Path
import bpy,sys
from math import sin,cos,pi
from mathutils import Vector
dest=Path(bpy.data.filepath).parent/'review'
dest.mkdir(exist_ok=True)
sc=bpy.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=20
sc.cycles.use_denoising=True
sc.render.resolution_y=1152
sc.render.resolution_x=716
cam=sc.camera
for name,a in [('front',0),('right',-pi/2),('back',pi),('left',pi/2)]:
 center=Vector((.104*cos(a)**2,-.038*sin(a)**2,.762))
 cam.location=center+Vector((4*sin(a),-4*cos(a),.31))
 cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler()
 sc.render.filepath=str(dest/(name+'.png'))
 bpy.ops.render.render(write_still=True)
