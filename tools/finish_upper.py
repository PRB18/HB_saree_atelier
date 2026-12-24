"""Transfer Blender Cloth motion across the stacked folds and enforce contact."""
import sys,bpy,numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from tailored_shell import shell
args=sys.argv[sys.argv.index('--')+1:]
folder=Path(bpy.data.filepath).parent.parent
dest=folder/args[0]
dest.mkdir(exist_ok=True)
source=folder/args[1]
sc=bpy.context.scene;objects=bpy.data.objects
sari=objects['Saree']
top,collar=shell()
bpy.context.view_layer.update()
def ease(t):
 t=np.clip(t,0,1)
 return t*t*(3-2*t)
def g(t):return np.exp(-t*t)
def fair(a,n):
 a=a.copy()
 for _ in range(n):
  a[1:-1]+=.24*(a[2:]+a[:-2]-2*a[1:-1])
  a[:,1:-1]+=.24*(a[:,2:]+a[:,:-2]-2*a[:,1:-1])
 return a
def field(samples,offsets,sigma):
 # Smooth displacement in rest space, rather than smoothing the garment.
 # Very close layers get matched velocities, even across distant UVs.
 shape=samples.shape
 ps=samples.reshape(-1,3);dv=offsets.reshape(-1,3)
 tree=KDTree(len(ps))
 for k,p in enumerate(ps):tree.insert(p,k)
 tree.balance()
 out=np.zeros_like(ps)
 for v,pt in enumerate(ps):
  near=tree.find_range(pt,2.45*sigma)
  indices=np.fromiter((l for _,l,d in near),np.int32)
  d2=np.fromiter((d*d for _,l,d in near),float)
  weight=np.exp(-.5*d2/sigma**2)
  out[v]=weight@dv[indices]/np.sum(weight)
 return out.reshape(shape)
rest=np.array([v.co[:] for v in sari.data.vertices]).reshape(331,61,3)
p=rest.copy();x,y,z=p.transpose(2,0,1)
I,J=np.indices(p.shape[:2])
sim=np.load(source/('frame'+args[2]+'.npy'))
sl=slice(135,295)
motion=sim-rest[sl]
# Use smaller spatial support over the bust to retain the natural silk
# buckles that form as the unpinned front panel settles.
coarse=field(rest[sl],motion,.019)
fine=field(rest[sl],motion,.010)
chest=ease((I-183)/19)*(1-ease((I-223)/10))
d=coarse+(.35*chest[sl])[:,:,None]*(fine-coarse)
weight=ease((I-137)/14)*(1-ease((I-279)/13))
weight*=.20+.80*ease((I-184)/15)
weight*=1-.72*g((I-212)/6)*ease((J-28)/30)
weight*=1-.86*g((I-234)/5)
weight*=1-.75*g((I-224)/7)
weight*=1-.62*g((I-245)/10)
weight*=1-.54*g((I-266)/9)
p[sl]+=d*weight[sl,:,None]
# A gravity tuck at the hip. Use the simulated turn for the fold line
# without perturbing the earlier front and floor dressing.
p[138:177]+=.4*fair(motion[3:42],4)*g(J[138:177]/7)[:,:,None]
# Use a single shear across all rear layers to approach the blade. Only
# the layer nearest the blouse sets the clearance for the whole stack.
rear=ease((I-236)/9)*(1-ease((I-255)/14))
x-=.009*rear
y+=.006*rear-.008*g((I-248)/4.4)
# Preserve the underlap and the direction of the crossing in the pinned
# waist. The turned edge is on the outside of the complete pleat stack.
y-=.006*g((I-205)/4)*g((J-31)/11)
x-=.003*g((I-140)/4)*g(J/6)
y+=.003*g((I-140)/4)*g(J/6)
# Bias contact through the stiff shoulder bundle rather than projecting
# a single return across the others.
z+=.001*g((I-235)/6)
x+=.002*g((I-233)/9)*ease((x-.125)/.06)
bias=ease((I-201)/9)*(1-ease((I-226)/9))
y-=.009*g((z-1.194)/.11)*g((x-.115)/.11)*bias
x+=.008*g((z-1.23)/.082)*ease((x-.059)/.081)*bias
y+=.006*g((z-1.013)/.039)*g((x-.07)/.046)*g((I-214)/4)
# Let out some of the length lost where the shoulder stack opens.
# Follow the five returns and carry their extra depth down to the pool.
# The centre of the falling pallu has to retain the excess weft, too.
# Carry the gathered return through its opening until the floor takes
# its weight. Overlapping layers keep the same phase as at the shoulder.
v=J/60
envelope=ease((I-252)/19)*(1-ease((I-302)/16))
shift=ease((I-271)/19)*(.065*np.sin(13*v+.096*I)+.06*np.sin(23*v-.033*I))
phase=np.interp(J,[0,6,11,17,22,28,33,39,44,50,55,60],np.arange(12)*.5)+shift
crest=.5-.5*np.cos(phase*2*np.pi)
depth=.068+.012*np.cos(11*v+.03*I)+.012*g((I-272)/13)
y+=envelope*depth*(crest-.49*ease((J-11)/10)*ease((I-268)/17))
def tree(o):return BVHTree.FromObject(o,bpy.context.evaluated_depsgraph_get())
# The outside of a lined garment is a one-sided contact surface.
bvh=tree(top);neck=tree(collar);hands=tree(objects['Neck cap and hands'])
def clear():
 delta=np.zeros_like(p)
 for i in list(range(0,65))+list(range(151,210)):
  for j,q in enumerate(p[i]):
   if q[2]<.94:continue
   point=Vector(q)
   for obj in [bvh,neck,hands]:
    if obj==neck and q[2]<1.365:continue
    hit,n,_,d=obj.find_nearest(point,.022)
    if hit is None:continue
    if obj==bvh and hit.z<.977 and q[2]<.978:continue
    # Pick the outward direction explicitly on thin lined surfaces.
    direction=Vector((point.x-.004,point.y+.024,0))
    if obj==hands:direction=Vector((0,1,0)) if q[2]<1.32 else direction
    if obj==bvh and q[1]<-.19: direction=Vector((0,1,0))
    if n.dot(direction)<0:n=-n
    outside=(point-hit).dot(n)
    if outside<.0027:point+=n*min(.009,.0027-outside)
   delta[i,j]=np.array(point)-q
 p[:]+=.61*fair(delta,2)+.43*delta
for _ in range(3):clear()
# Keep the bundle together at the point of load. Blend towards the pin
# over 5 cm either side of the shoulder rather than stretching one turn.
hold=g((I-235)/5.7)*.88+g((I-228)/4.6)*.48
p[:]+=(rest-p)*np.clip(hold,0,.92)[:,:,None]
y+=.0045*g((I-239)/3.8)
z+=.0022*g((I-237)/3.6)
# Spread the diagonal load into the blouse-side tuck in world space.
# Every overlapping return receives the same displacement at contact.
tension=ease((I-182)/16)*(1-ease((I-219)/10))*ease((z-.90)/.19)
travel=(x+.86*(1.3-z))
wave=g((x+.018)/.081)
sag=tension*wave
z-=sag*(.014+.008*np.sin(44*travel+.93)+.004*np.sin(79*travel-.34))
y-=sag*(.0025+.0038*np.cos(69*travel))
# Tail weight pulls the projecting side towards vertical at mid-calf.
y-=.019*ease((J-18)/16)*g((I-289)/18)*ease((I-268)/14)
# Open the inner knife return by a millimetre where it doubles back.
y+=.0016*g((I-226)/2.7)*g((J-52)/2.05)
# Within the tack the closely spaced layers share the local motion.
# The resulting cross section is held by the blouse, not individually pinned.
tack=ease((I-228)/5)*(1-ease((I-238)/5))
d0=p-rest
offset=np.mean(d0,axis=1,keepdims=True)
p[:]+=(offset-d0)*tack[:,:,None]
# Distribute the pressure of the shoulder tack over the convex sleeve.
# The free edge of the stack can pivot around the tack. Use one displacement
# field on all layers so an inside fold cannot pass through an outer one.
cap=ease((I-224)/5)*(1-ease((I-243)/7))
reach=ease((x-.108)/.088)
load=cap*(.002+.006*reach**2)
z-=load*g((I-234)/5.1)
y-=load*.9*np.tanh((I-234)/2.7)
x-=cap*reach*.0015
# Stagger the selvedge returns along the tangent. The inner pleats carry
# the load first while the top flap releases a little extra fabric.
edge=np.interp(J,[0,6,11,17,22,28,33,39,44,50,55,60],
               [0,1,.05,.28,0,.73,.02,.33,0,-.09,0,0])
roll=edge*cap*(.005+.0025*np.cos(.66*I+.117*J))
x+=roll
z-=roll*.22*g((I-232)/6)
y-=roll*.09*np.tanh((I-234)/3)
# Carry the asymmetric draw from the bust to the pin and over the back.
draw=.7*ease((I-211)/6)*(1-ease((I-226)/5))*ease((z-1.1)/.14)
fall=.57*ease((I-238)/5)*(1-ease((I-257)/9))
line=(x-.4*z)
y-=draw*(.0032+.003*np.sin(85*line+12*z)+.0024*np.sin(48*line-11*z))
z-=draw*(.0036+.0055*np.cos(45*line+2*z))
x+=draw*(.005*np.cos(53*line+6*z)-.0033)
x+=fall*(.006*np.cos(32*z+.6)+.0035*np.sin(59*z-6*x))
y+=fall*reach*(.0045*np.cos(30*z-21*x)+.003*np.sin(56*z+11*x))
sari.modifiers[-1].thickness=.000135
sari['upper gravity solve']=args[1]+' frame '+args[2]
p[66:132]=rest[66:132]
p[318:]=rest[318:]
assert np.array_equal(p[66:132],rest[66:132]) and np.array_equal(p[318:],rest[318:])
sari.data.vertices.foreach_set('co',p.astype('f').ravel())
sari.data.update()
np.save(dest/'coords.npy',p)
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'Clay.blend'),compress=True)
