"""Finish the frozen Blender solve with unilateral layer and contact constraints.
Run on the solved study. Everything is in metres, Z up, wearer facing -Y.
"""
from pathlib import Path
import bpy,sys,numpy as np
from math import sin,cos,pi,exp
from mathutils.bvhtree import BVHTree
from mathutils import Vector
path=Path(bpy.data.filepath).parent.parent/sys.argv[-1]
path.mkdir(exist_ok=True)
K,N=60,330
ob=bpy.data.objects
garment=ob['Saree']
mesh=garment.data
grid=np.array([v.co[:] for v in mesh.vertices]).reshape(N+1,K+1,3)
I,J=np.indices(grid.shape[:2])
def smooth(t):
 t=np.clip(t,0,1)
 return t*t*(3-2*t)
def diffuse(a,r=2):
 for _ in range(r):
  a[1:-1] += .23*(a[2:]+a[:-2]-2*a[1:-1])
  a[:,1:-1] += .23*(a[:,2:]+a[:,:-2]-2*a[:,1:-1])
 return a
def tree(o):
 return BVHTree.FromObject(o,bpy.context.evaluated_depsgraph_get())
blouse=ob['Fitted high collar blouse']
lining=next(m for m in blouse.modifiers if m.type=='SOLIDIFY')
lining.show_viewport=False
bpy.context.view_layer.update()
bl=tree(blouse)
body=tree(ob['MPFB display form'])
hands=tree(ob['Neck cap and hands'])
lining.show_viewport=True
# Trailing edge turns under and then spreads onto the floor.
x,y,z=grid.transpose(2,0,1)
# The fabric skims the floor along the first turn and front panel.
h=grid[:153,-1,2].copy()
grid[:153,:,2]-=(h-.0017-.0013*np.cos(np.arange(153)*.52))[:,None]*smooth((J[:153]-45)/15)*smooth((153-I[:153])/7)
# Spread excess fabric more gradually from the ankle.
grid[:146,:,:2]*=1+.045*smooth((.15-z[:146])/.16)[:,:,None]
x+=.014*smooth((I-257)/54)*np.sin(J*.24+.7)*smooth((.24-z)/.21)
y+=.011*smooth((I-255)/38)*np.sin(.18*J+3*z)
# Smooth the compression above the navel in the pleat stack.
for j in range(4):
 grid[66:133,j,:2]=grid[66:133,4,:2]*(1-(4-j)*.018)
 grid[66:133,j,2]=grid[66:133,4,2]+(4-j)*.016
# The unseen return folds inside the first turn.
for i in range(7):
 grid[i,:,:2]*=1-(1-i/7)*.095
# Ease out sharp points at the collar and press fabric towards the back
# until it meets the shoulder. Always respect the actual posed blouse.
sm=diffuse(grid.copy(),7)
grid+=(sm-grid)*(.88*smooth((I-176)/17)*(1-smooth((I-256)/18)))[:,:,None]
y-=.009*np.exp(-((I-247)/10)**2)*np.exp(-(J/42)**2)
# Contact against both the posed form and the outside of the blouse.
# A fold underneath the arm turns out from the last pressed pleat.
grid[132:137,:9,:]=diffuse(grid[130:139,:10,:].copy(),3)[2:-2,:9]
def project(first=0,last=N+1):
 push=np.zeros_like(grid)
 for i in range(first,last):
  for j,co in enumerate(grid[i]):
   h=co[2]
   if h<.03:continue
   pos=Vector(co)
   for bvh,offset in ((body,.005),(bl,.0043),(hands,.0035)):
    if bvh!=body and h<.7:continue
    if bvh==bl and h<.971:continue
    p,n,f,d=bvh.find_nearest(pos,.06)
    if not p:continue
    if bvh==bl and p.z<.975 and h<.986:continue
    if bvh==hands and h<1.4 and p.z>1.3:continue
    g=(pos-p).dot(n)
    if g<offset:pos+=n*(offset-g)
   push[i,j]=np.array(pos)-co
 grid[:]+=diffuse(push.copy(),4)*.67+push*.42
# Unilateral constraints between successive turns. Ray tests are along
# known dressing directions, never relative to the camera.
def sheet(start,stop):
 pts=grid[start:stop+1].reshape(-1,3)
 faces=[(v,v+1,v+62,v+61) for v in range((stop-start)*61) if v%61<60]
 return BVHTree.FromPolygons(pts,faces)
def layers():
 delta=np.zeros_like(grid)
 def stack(under,outer,dist,train=False):
  bvh=sheet(*under)
  for i in range(*outer):
   for j,co in enumerate(grid[i]):
    if train and (co[0]>.302 or co[1]<.031):continue
    p=Vector(co)
    n=Vector((0,1,0)) if train else Vector((p.x-.016,p.y+.02,0)).normalized()
    q,_,_,d=bvh.ray_cast(p+.075*n,-n,.09)
    if q is None:continue
    if d<.075+dist:delta[i,j]+=np.array(n)*(.075+dist-d)
 stack((0,65),(134,218),.0075)
 stack((1,28),(68,115),.0055)
 stack((6,165),(244,331),.009,True)
 stack((0,7),(56,69),.007)
 stack((65,132),(188,216),.009)
 grid[:]+=delta*.53+diffuse(delta.copy(),3)*.68
for iteration in range(5):
 if iteration>0:
  sm=diffuse(grid.copy(),1)
  hold=.28+smooth((I-150)/40)*.31
  hold[(I>=66)&(I<=132)]=.04
  grid+=(sm-grid)*hold[:,:,None]
 project()
 layers()
# Extend the layer separation just beyond under-panel boundaries.
for _ in range(2):
 layers()
# A raised hem is relaxed onto the floor without trapping it in the turn.
# Recover the weft in the shoulder bundle. The collision solve gives the
# envelope of the pinned section; resolve its folded returns before export.
# Even the warp across the hidden inner turn and eliminate any inverted
# contact cells remaining in the petticoat area.
for j in range(61):
 z[:66,j]=1.062*(1-j/60)+.0017
for _ in range(6):
 grid[0:65]=diffuse(grid[0:65].copy(),1)
# Remove the slack at the floor from the very last 6 cm of the train.
for j in range(61):
 for i in range(320,331):
  grid[i,j,1]=max(grid[i,j,1],grid[i-1,j,1]+.009)
  grid[i,j,2]=max(.001,min(grid[i,j,2],grid[i-1,j,2]-.005))
grid[310:]=diffuse(grid[310:].copy(),3)
y[310:]+= .019*np.exp(-((I[310:]-321)/6)**2-(J[310:]/20)**2)
def unit(a):
 return a/np.maximum(np.linalg.norm(a,axis=2,keepdims=True),1e-8)
def press():
 lo,hi=166,332
 flat=diffuse(grid[lo:hi].copy(),12)
 # The back is a contact surface. Keep the returning pleats ordered
 # along a single, gently curved shoulder section until they fan out.
 t=np.linspace(0,1,61)[None,:,None]
 projected=flat[:,0:1]*(1-t)+flat[:,-1:] * t
 backweight=(smooth((I[lo:]-226)/12)*(1-smooth((I[lo:]-268)/20)))[:,:,None]
 flat+=(projected-flat)*backweight*.94
 flat[:,:,1]+=.018*backweight[:,:,0]*np.exp(-((I[lo:]-248)/18)**2)
 along=np.gradient(flat,axis=0)
 across=np.gradient(flat,axis=1)
 normal=unit(diffuse(unit(np.cross(across,along)),18))
 for ii,row in enumerate(flat):
  i=ii+lo
  if i<173:continue
  dist=np.r_[0,np.cumsum(np.linalg.norm(np.diff(row,axis=0),axis=-1))]
  B=dist[-1]
  weight=smooth((i-190)/24)*(1-smooth((i-249)/30))
  if i<182 or i>296:continue
  # Six outward faces with five reverse knife returns. As each section
  # opens up, the horizontal return shortens and depth grows.
  depth=np.interp(i,[173,190,208,222,234,247,264,290],[.008,.017,.022,.017,.010,.016,.032,.041])
  length=min(1.15,max(B+.015,B+.44+(.6*exp(-((i-235)/25)**2))))
  length-=.105*exp(-((i-226)/8)**2)
  a=0.;b=min(.11,B*.85)
  for _ in range(14):
   r=.5*(a+b)
   f=(B+5*r)/6
   if 6*np.hypot(f,depth)+5*np.hypot(r,depth)>length:b=r
   else:a=r
  step=.0029
  s=[0];alt=[.001+5*step]
  # Curved, laid-over knife returns, anchored at both selvedges.
  for k in range(6):
   start=k*(f-r)
   count=5 if k==5 else 6
   for j in range(1,count+1):
    t=j/count
    s.append(start+t*f)
    alt.append(.001+depth*t+step*(5-k))
   if k<5:
    for j in range(1,6):
     t=j/5
     s.append(start+f-t*r)
     alt.append(.001+depth*(1-t)+step*(5-k-t))
  def interp(pts):
   return np.stack([np.interp(s,dist,q) for q in pts.T],axis=1)
  s=np.array(s)*weight+dist*(1-weight)
  surface=interp(row)
  ns=interp(normal[ii])
  resolved=surface+(np.array(alt)*weight)[:,None]*ns
  resolved[:,1]-=.012*exp(-((i-220)/6)**2)
  resolved[:,2]+=.007*exp(-((i-235)/6)**2)
  resolved[:,1]+=.015*exp(-((i-206)/4)**2)
  envelope=smooth((i-182)/13)*(1-smooth((i-280)/16))
  grid[i]+=(resolved-grid[i])*envelope
press()
grid[0:65,:,:2]*=1+.064*np.exp(-((z[0:65]-.985)/.061)**2)[:,:,None]
grid[61:66,:4,1]-=.004
grid[:65,:,:2]*=1+.04*np.exp(-((z[:65]-.982)/.029)**2)[:,:,None]
grid[131:158,:,:2]*=1+.08*np.exp(-((z[131:158]-.994)/.058)**2-((I[131:158]-142)/8)**2)[:,:,None]
grid[:60,:,:2]*=1+.047*np.exp(-((z[:60]-1.062)/.024)**2-((I[:60]-22)/5)**2)[:,:,None]
y[184:234]-=.019*np.exp(-((I[184:234]-201)/8)**2-((J[184:234]-10)/11)**2)
y[184:234]-=.024*np.exp(-((z[184:234]-1.193)/.078)**2-((x[184:234]-.11)/.084)**2)
y[184:234]+=.008*np.exp(-((z[184:234]-.996)/.059)**2-((x[184:234]-.047)/.055)**2)
grid[192:202]=diffuse(grid[192:202].copy(),1)
# Keep the folded-back satin edge from rolling under at the floor.
for i in range(316,331):
 a=smooth((i-316)/9)
 xs=np.linspace(x[i,0],x[i,-1],61)
 x[i]+=a*(xs-x[i])
 y[i]=np.maximum(y[i-1]+.009,y[i])
 if i>325:y[i]=y[i-1]+.013
# Press the crease at the last contact with the floor.
for i in range(84,114):
 for j in range(58,61):
  t=smooth((j-57)/3)
  grid[i,j,:2]+=t*(grid[i,57,:2]*(1+.023*(j-57))-grid[i,j,:2])
  grid[i,j,2]=grid[i,57,2]*(60-j)/3+.0017
grid[89:114,55:]=diffuse(grid[89:114,55:].copy(),1)
# Soften the turned edge and weight the upper rim of the pleat under the hand.
grid[192:216,:,1]+=.009*np.exp(-((I[192:216]-207)/5)**2-((J[192:216]-39)/12)**2)
# Settle the return at the rear edge of the train into the floor.
grid[313:]=diffuse(grid[313:].copy(),2)
grid[:,:,2]=np.maximum(.001,grid[:,:,2])
# Thickness in the fold returns is finer than the bound outer edge.
# The broad pallu continues the hip line; gather the outer return into
# a softer pool behind the standing foot.
y[260:]+=.019*np.sin(.125*J[260:]+.027*I[260:])*smooth((I[260:]-260)/32)
x[260:]+=.025*np.sin((I[260:]-275)/12)*smooth((I[260:]-260)/33)*smooth(J[260:]/35)
for i in range(322,331):
 x[i]=x[321]*(1-smooth((i-321)/5))+np.linspace(x[321,0],x[321,-1],61)*smooth((i-321)/5)
 y[i]=y[321]+(i-321)*.011
# A very shallow gathering on the outside of the hip, towards the tuck.
ease=smooth((x-.07)/.115)*smooth((.05-y)/.095)*np.exp(-((z-.866)/.099)**2)
ease*=smooth((I-132)/6)*(1-smooth((I-155)/8))
x+=ease*(.005+.005*np.cos(123*z+81*y+3*np.sin(z*24)))
garment.modifiers[-1].thickness=.00016
mesh.vertices.foreach_set('co',grid.astype('f').ravel())
mesh.update()
# Stitch lines are sectioned from the tailored shell, including centre back.
def seam(name,points,r=.0012,closed=False):
 data=bpy.data.curves.new(name,'CURVE');data.dimensions='3D'
 data.bevel_depth=r;data.bevel_resolution=1;data.resolution_u=1
 line=data.splines.new('POLY');line.points.add(len(points)-1)
 for p,v in zip(points,line.points):v.co=(*p,1)
 line.use_cyclic_u=closed
 piece=bpy.data.objects.new(name,data);bpy.context.scene.collection.objects.link(piece)
 data.materials.append(blouse.data.materials[0])
def tailoring():
 for d in (0,-.078,.078):
  path=[]
  for h in np.linspace(.995,1.39 if not d else 1.354,140):
   a=.006-.02*sin((h-1.08)*11)+d*(1.1+.2*sin(12*(h-1.16)))
   p,n,_,_=bl.ray_cast((a,.25,h),(0,-1,0))
   if p:path.append(p-.00035*n)
  seam('Centre back' if not d else 'Princess seam',path,.00164)
 for h in [1.394,1.424]:
  path=[]
  for a in np.linspace(0,2*pi,124,endpoint=False):
   v=Vector((cos(a),sin(a),0))
   p,n,_,_=bl.ray_cast(Vector((.01,0,h))+.3*v,-v)
   if p:path.append(p)
  seam('Collar piping',path,.00175,True)
 for a in [-.008,.008]:
  path=[]
  for h in np.linspace(1.351,1.427,50):
   p,n,_,_=bl.ray_cast((a+.009,-.27,h),(0,1,0))
   if p:path.append(p)
  seam('Collar placket',path,.00135)
tailoring()
bpy.ops.wm.save_as_mainfile(filepath=str(path/'Clay.blend'),compress=True)
