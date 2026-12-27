"""50 mm studio elevations using the original HBFall lights."""
import os,sys,bpy,math
from pathlib import Path
from mathutils import Vector
root=Path(os.environ['FIG'])
sc=bpy.context.scene
cam=sc.camera
cam.data.type='PERSP'
cam.data.lens=50
cam.data.sensor_fit='VERTICAL'
cam.data.sensor_height=24
cam.data.dof.use_dof=False
size=int(os.getenv('SIZE','750'))
sc.render.resolution_percentage=100
sc.render.resolution_x=round(size*.60)
sc.render.resolution_y=size
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGB'
sc.render.image_settings.color_depth='8'
sc.render.film_transparent=False
sc.render.engine='CYCLES'
sc.cycles.samples=48 if size>900 else 5
sc.cycles.use_adaptive_sampling=True
sc.cycles.use_denoising=True
sc.cycles.denoiser='OPENIMAGEDENOISE'
sc.cycles.max_bounces=5
pref=bpy.context.preferences.addons['cycles'].preferences
pref.compute_device_type='OPTIX'
pref.get_devices()
sc.cycles.device='CPU'
for dev in pref.devices:
    dev.use=dev.type=='OPTIX'
    if dev.use:sc.cycles.device='GPU'
def shot(label,deg):
    a=math.radians(deg)
    focus=Vector((.151,.058,.858))
    cam.location=focus+Vector((4.23*math.sin(a),-4.23*math.cos(a),.366))
    if label.endswith('Detail'):
        focus=Vector((.114,-.025,1.572))
        cam.location=focus+Vector((.574,-.632,.287))
        sc.render.resolution_x=round(size*.98)
        sc.render.resolution_y=round(size*.77)
    else:
        sc.render.resolution_x=round(size*.60)
        sc.render.resolution_y=size
    cam.rotation_euler=(focus-cam.location).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=str(root/(label+'.png'))
    bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    for a in os.getenv('VIEWS','0 45 180').split():
        shot('test'+a,int(a))
