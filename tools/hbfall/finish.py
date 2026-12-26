"""Freeze the settled grid and retain the pin pose at contact sites only."""
import bpy,os,sys
from pathlib import Path
import numpy as np
from mathutils.bvhtree import BVHTree
sys.path.insert(0,str(Path(__file__).parent))
from shape import smooth,bell
root=Path(os.environ['FIG'])
scene=bpy.context.scene
bpy.context.preferences.filepaths.file_preview_type='NONE'
scene.frame_set(1)
silk=scene.objects['Saree']
m=silk.data
d=np.load(root/'pattern.npz')
q=d['quad']
guide=d['xyz'].reshape(-1,3)
settled=np.load(root/'frame-12.npy')
i,j=np.indices(d['pin'].shape).reshape(2,-1)
deps=bpy.context.evaluated_depsgraph_get()
# Seat the angled palm. The forearm adjustment dies out before the elbow.
for name in ['Neck cap and hands','Fitted high collar blouse']:
    obj=scene.objects[name]
    v=np.array([a.co[:] for a in obj.data.vertices])
    x,y,z=v.T
    if name=='Neck cap and hands':
        mask=(x>-.135)&(z<1.33)
        # Gentle adduction of the relaxed right fingers.
        y[:]+=mask*(.0165+.015*smooth((1.245-z)/.085)-.011*smooth((z-1.229)/.033)*smooth((y+.267)/.034))
        y[:]-=.065*(y+.107)*((x<-.14)&(z<1.06))
    else:
        y[:]+=.0165*(1-smooth((x-.109)/.085))*(1-smooth((y+.236)/.018))*smooth((z-1.18)/.035)
        # A softer curved dart under the bust apex.
        y[:]+=.008*bell(z-1.434,.057)*smooth((-y-.098)/.055)*smooth((z-1.346)/.075)
    obj.data.vertices.foreach_set('co',v.astype('f').ravel())
    obj.data.update()
bpy.context.view_layer.update()
obstacles=[(o.name,BVHTree.FromObject(o,deps)) for o in scene.objects if o.type=='MESH' and not o.hide_render and o.name not in ['Saree','Floor']]
def intersect(p):
    b=BVHTree.FromPolygons(p.tolist(),q.tolist())
    hits=[]
    for name,tree in obstacles:
        overlaps=b.overlap(tree)
        if overlaps:
            ids=np.unique([a for a,_ in overlaps])
            hits.extend(ids)
            print(name,len(ids),np.min(ids//78),np.max(ids//78),np.min(ids%78),np.max(ids%78))
    for a,c in b.overlap(b):
        if a<c and not set(q[a])&set(q[c]):
            hits.extend([a,c])
    return np.unique(hits).astype(int)

def fit(ratio):
    p=guide+(settled-guide)*ratio[:,None]
    x,y,z=p.T
    # Raise the diagonal and ease the deep return closest to the waist.
    chest=bell(i-223,14)*bell(j,18)*smooth((259-i)/12)
    z+=.068*chest
    y-=.012*chest
    y-=.009*bell(i-233,12)*bell(j-15,12)*smooth((259-i)/12)
    # Let the inner rail lie flatter across the clavicle and fan the two
    # folded selvedges out as the pallu clears the shoulder.
    sweep=smooth((i-226)/21)*(1-smooth((i-265)/14))
    rim=sweep*(1-smooth(j/9))
    x-=rim*(.037-.018*smooth((i-252)/9))
    x-=.028*bell(i-241,6.8)*(1-smooth(j/12))
    y-=.013*bell(i-238,7)*(1-smooth(j/12))
    y-=rim*(.040*(1-smooth((i-251)/11))-.007*smooth((i-263)/7))
    z+=rim*(.016+.006*smooth((i-246)/9))
    outer=smooth((j-68)/10)*smooth((i-213)/20)*(1-smooth((i-246)/8))
    x+=.012*outer
    y-=.013*outer
    z-=.008*outer
    # Close waist, eased thigh, a deeper hem break and a heavier trailing end.
    knee=bell(z-.52,.203)
    leg=1-smooth((i-258)/7)
    x+=(x-.005)*leg*(-.093*knee+.085*bell(z,.16))
    y+=(y+.013)*leg*(-.048*knee+.054*bell(z,.14))
    unroll=smooth((i-264)/19)
    fan=smooth((i-273)/82)
    x+=unroll*((.023+.039*fan)*(2*j/78-1)+.023+.023*fan)
    y+=.013*unroll+.018*fan
    # Dress the diagonal to the convex hull of the blouse. Leave ease
    # under each return instead of collapsing individual pleats onto it.
    stations=np.array([
        [207,0,0,0,0,0],[211,9,13,8,3,0],[215,28,44,32,22,10],
        [219,15,48,54,37,16],[221,12,33,58,53,23],
        [225,34,29,61,64,32],[231,63,52,60,56,40],
        [235,62,50,42,39,24],[239,57,40,19,18,14],
        [243,57,42,15,1,4],[246,60,47,20,3,1],
        [250,59,57,44,31,14],[254,44,48,40,33,19],
        [258,21,24,21,18,14],[262,0,0,0,0,0]])
    take=np.array([np.interp(j[:79],[0,4,9,16,23,32],[*row,0]) for row in stations[:,1:]])
    taper=np.array([np.interp(i[::79],stations[:,0],line) for line in take.T]).T
    for _ in range(4):
        taper[1:-1]+=.22*(taper[:-2]+taper[2:]-2*taper[1:-1])
        taper[:,1:-1]+=.16*(taper[:,:-2]+taper[:,2:]-2*taper[:,1:-1])
    y+=taper.ravel()*.001
    # Break the broad flats on the outer wrap with fine radiating drag lines.
    side=smooth((x+.062)/.148)*smooth((y+.16)/.111)
    slope=z-.35*y+.031*x
    ease=side*bell(z-.92,.176)*smooth((1.204-z)/.105)*smooth((.079-y)/.054)
    turn=(.0026*np.sin(69*slope+.63*np.sin(19*z))+.0015*np.sin(108*slope))*ease
    angle=np.arctan2(x-.018,-y)
    x+=turn*np.sin(angle)
    y-=turn*np.cos(angle)
    # Smooth high-curvature weft returns where the two possible diagonals
    # of a quad would otherwise disagree in the exported triangle mesh.
    patch=p.reshape(-1,79,3)
    rail=(bell(i-241,16)*(1-smooth(j/13))).reshape(-1,79)
    for _ in range(12):
        delta=patch[:-2]+patch[2:]-2*patch[1:-1]
        patch[1:-1]+=.31*rail[1:-1,:,None]*delta
    influence=(smooth((i-265)/10)*smooth((359-i)/10)).reshape(-1,79)
    for _ in range(3):
        delta=patch[:,:-2]+patch[:,2:]-2*patch[:,1:-1]
        patch[:,1:-1]+=.195*influence[:,1:-1,None]*delta
    # Press the small rolled hem down to the floor and seat the train.
    z=p[:,2]
    hem=(i<207)&(j==78)
    end=i>340
    z-=smooth((.091-z)/.086)*.004
    ground=np.zeros_like(z)
    ground[hem]=np.maximum(z[hem]-.00055*(1+np.sin(i[hem]*.43)),0)
    correction=ground.reshape(-1,79)[:,-1]
    z-=correction[i]*smooth((j-69)/9)
    z[end]-=smooth((.056-z[end])/.052)*.00055
    # Spread the last handspan of the train across the floor and gather
    # the upper wrap into the hollow above the hip.
    toe=smooth((i-354)/14)
    y+=.073*toe
    x+=.058*toe
    z*=(1-smooth((i-362)/6))
    waist=bell(z-1.225,.127)*(1-smooth((i-226)/18))
    x-=.087*(x-.003)*waist
    x+=.021*bell(z-1.201,.149)*smooth((-x-.065)/.078)*smooth((i-206)/9)*(1-smooth((i-237)/7))
    # Smooth the side silhouette between the shallow diagonal gathers.
    side=smooth((x-.115)/.069)*bell(z-.94,.236)*smooth((i-152)/10)*(1-smooth((i-187)/9))
    for _ in range(5):
        delta=patch[:,:-2]+patch[:,2:]-2*patch[:,1:-1]
        patch[:,1:-1]+=.21*side.reshape(-1,79)[:,1:-1,None]*delta
    p[z<.00035,2]=0
    return p
def distribute(p):
    # Slide the existing vertices along the settled warp to ease the load
    # on the bias. No UV coordinates, faces or border rows are changed.
    patch=p.reshape(-1,79,3)
    pts=np.empty_like(patch)
    for a,b,r,s in [(0,72,0,72),(72,156,72,138),(156,207,138,185),
                    (207,263,185,270),(263,368,270,368)]:
        arc=np.linalg.norm(np.diff(patch[a:b+1],axis=0),axis=2).cumsum(axis=0)
        arc=np.vstack([np.zeros_like(arc[:1]),arc/arc[-1]])
        for _ in range(27):
            arc[:,1:-1]+=.32*(arc[:,:-2]+arc[:,2:]-2*arc[:,1:-1])
            arc[:,0]+=.32*(arc[:,1]-arc[:,0])
            arc[:,-1]+=.32*(arc[:,-2]-arc[:,-1])
        knots=r+(s-r)*(.80*arc+.20*np.linspace(0,1,b-a+1)[:,None])
        for col in range(79):
            for dim in range(3):
                pts[r:s+1,col,dim]=np.interp(np.arange(r,s+1),knots[:,col],patch[a:b+1,col,dim])
    return pts.reshape(-1,3)
ratio=np.ones(len(i))
for step in range(15):
    p=fit(ratio)
    hits=intersect(p)
    if not len(hits):break
    r=ratio.reshape(-1,79)
    ratio[q[hits].ravel()]*=.48
    for _ in range(10):
        for axis in [0,1]:
            a=np.swapaxes(r,0,axis)
            a[:-1]=np.minimum(a[:-1],a[1:]+.118)
            a[1:]=np.minimum(a[1:],a[:-1]+.118)
p=distribute(p)
hits=intersect(p)
if len(hits):print('adjust',[(int(h//78),int(h%78)) for h in hits[:20]])
print('contacts',len(hits),'retained',ratio.mean(),flush=True)
m.vertices.foreach_set('co',p.astype('f').ravel())
m.update()
for o in list(scene.objects):
    if o.name=='Petticoat':
        bpy.data.objects.remove(o,do_unlink=True)
        continue
    for mod in list(o.modifiers):
        if mod.type=='COLLISION':o.modifiers.remove(mod)
bpy.context.view_layer.update()
np.save(root/'settled.npy',p)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Static.blend'),compress=True)
