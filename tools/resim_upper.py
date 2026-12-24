"""Re-dress and simulate the upper turn of the existing continuous sari."""
import sys,time,bpy
import numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0,str(Path(__file__).parent))
from tailored_shell import shell
args=sys.argv[sys.argv.index('--')+1:]
out=Path(bpy.data.filepath).parent.parent/args[0]
out.mkdir(exist_ok=True)
frames=int(args[1]) if len(args)>1 else 30
sc=bpy.context.scene
objs=bpy.data.objects
sari=objs['Saree']
sc.frame_set(1)
# Keep the original hidden solver intact, without evaluating it again.
for mod in objs['Nivi | continuous silk'].modifiers:
 mod.show_viewport=False;mod.show_render=False
top,stand=shell()
bpy.context.view_layer.update()
old=np.array([v.co[:] for v in sari.data.vertices]).reshape(331,61,3)
p=old.copy()
i,j=np.indices(p.shape[:2])
def ease(t):
 t=np.clip(t,0,1)
 return t*t*(3-2*t)
def gauss(t):return np.exp(-t*t)
def fair(v,n):
 v=v.copy()
 for _ in range(n):
  v[1:-1]+=.21*(v[2:]+v[:-2]-2*v[1:-1])
  v[:,1:-1]+=.21*(v[:,2:]+v[:,:-2]-2*v[:,1:-1])
 return v
x,y,z=p.transpose(2,0,1)
# Pin the inner edge on the trapezius, opening the lay diagonally toward
# the elbow. The spread of the free cloth below the hip is unchanged.
rear=ease((i-232)/12)*(1-ease((i-253)/29))
x-=rear*(.050-.014*ease((x-.09)/.11))
y-=rear*(.028+.042*ease((i-243)/15))
# Shift pressure away from the tips of the bundle and toward the shoulder.
z-=.011*gauss((i-233)/5.4)
y+=.010*gauss((i-219)/7)*ease((z-1.10)/.16)
# Bias the initial crease lines so the fold mouths do not all point at a
# common geometric focus. Transport neighbouring layers together.
front=ease((i-178)/23)*(1-ease((i-219)/14))
z-=front*(.014+.007*np.sin(23*z+8*x)+.005*np.cos(35*z-4*x))
x+=front*.011*np.sin(14*z+9*x)
y+=front*.005*np.cos(43*z+21*x)
# Hip edge slack is local to the upper turn. No lower cutting or rewrap.
hip=gauss((i-160)/16)*gauss(j/8)
z-=hip*(.009+.005*np.sin(.45*i+j*.38))
y+=hip*(.005+.004*np.cos(.48*i+.66*j))
# Pull the innermost contact layer against the back as a unit. Never
# independently shrinkwrap pleats, which would flatten the underside.
def tree(o):return BVHTree.FromObject(o,bpy.context.evaluated_depsgraph_get())
bl=tree(top);neck=tree(stand);hands=tree(objs['Neck cap and hands'])
for row in range(239,267):
 w=float(ease((row-237)/5)*(1-ease((row-254)/13)))
 for k in range(61):
  q=p[row,k]
  h=bl.ray_cast((q[0],.24,q[2]),(0,-1,0))[0]
  if h is not None and h.y>-.02:
   y[row,k]+=w*(h.y+.017+.056*(q[0]-.11)-q[1])*.76
# Press the folded sheet onto the new collision surface with a soft
# unilateral correction before releasing the basting.
def contact(passes):
 for _ in range(passes):
  dv=np.zeros_like(p)
  for row in range(168,266):
   for k in range(61):
    q=Vector(p[row,k])
    if q.z<.95:continue
    for b in (bl,neck,hands):
     h,n,_,dist=b.find_nearest(q,.030)
     if h is None:continue
     if b==neck and q.z<1.385:continue
     if b==bl and h.z<.978 and q.z<.981:continue
     d=(q-h).dot(n)
     if d<.0024:q+=n*(.0024-d)
    dv[row,k]=np.array(q)-p[row,k]
  p[:]+=.82*fair(dv,5)+.31*dv
contact(4)
# The patch is a working copy of consecutive rows, with guard rows fully
# pinned. Only the resulting coordinates go back onto the original chart.
lo,hi=135,295
pts=p[lo:hi].reshape(-1,3)
faces=[(v,v+1,v+62,v+61) for v in range((hi-lo-1)*61) if v%61<60]
mesh=bpy.data.meshes.new('Shoulder solve')
mesh.from_pydata(pts.tolist(),[],faces);mesh.update()
panel=bpy.data.objects.new('Pinned upper silk study',mesh)
sc.collection.objects.link(panel)
group=panel.vertex_groups.new(name='Tuck and shoulder tack')
freedom=ease((i-138)/25)*(1-ease((i-272)/19))
freedom*=np.where(i<180,ease((i-156)/24)+.26*gauss(j/11),1.)
freedom*=1-.95*gauss((i-233)/2.1)
freedom*=1-.85*gauss((i-211)/8)*ease((j-28)/23)
freedom*=1-.84*gauss((i-246)/8)*gauss(j/26)
pin=1-np.clip(freedom,0,1)
for k,w in enumerate(pin[lo:hi].ravel()):
 if w>.001:group.add([k],float(w),'REPLACE')
mod=panel.modifiers.new('Heavy handloom | upper fall','CLOTH')
s=mod.settings
s.quality=15;s.time_scale=.6
s.mass=.84/len(sari.data.vertices)
s.air_damping=.12
s.tension_stiffness=12;s.compression_stiffness=10;s.shear_stiffness=5.5
s.tension_damping=.16;s.compression_damping=.16;s.shear_damping=.17
s.bending_model='ANGULAR';s.bending_stiffness=.0015;s.bending_damping=.008
s.vertex_group_mass=group.name;s.pin_stiffness=1.
cc=mod.collision_settings
cc.collision_quality=7;cc.use_self_collision=True;cc.use_collision=True
cc.distance_min=.00125;cc.self_distance_min=.001;cc.self_friction=5.5
sc.gravity=(0,0,-9.81);sc.use_gravity=True
mod.point_cache.frame_start=1;mod.point_cache.frame_end=frames
sc.frame_start=1;sc.frame_end=frames
print('Settings',s.mass,s.quality,s.bending_stiffness,cc.self_distance_min,flush=True)
np.save(out/'pressed.npy',p)
start=time.time()
for f in range(1,frames+1):
 sc.frame_set(f)
 dg=bpy.context.evaluated_depsgraph_get()
 ob=panel.evaluated_get(dg)
 result=np.array([v.co[:] for v in ob.data.vertices]).reshape(hi-lo,61,3)
 diff=np.linalg.norm(result-p[lo:hi],axis=2)
 print(f,round(time.time()-start,1),np.round(np.quantile(diff,[.5,.85,.98,1])*1000,3),flush=True)
 if not np.isfinite(result).all() or diff.max()>.21:raise ValueError('Unstable solve')
 if f%4==0 or f==frames:np.save(out/f'frame{f}.npy',result)
panel.hide_set(True);panel.hide_render=True
mod.show_viewport=False;mod.show_render=False
sari['simulation frames']=frames
p[lo:hi]=result
sari.data.vertices.foreach_set('co',p.astype('f').ravel())
sari.data.update()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Clay.blend'),compress=True)
