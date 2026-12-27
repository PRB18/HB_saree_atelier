"""Finish the pressed fitting and refine only the front hem topology."""
import os
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(os.environ['FIG'])
objects = bpy.context.scene.objects
cloth = objects['Saree']
blouse = objects['Fitted high collar blouse']
collar = objects['Mandarin stand']
seams = [o for o in objects if o.name.startswith('Back panel seam')]

def coords(ob):
    return np.array([v.co[:] for v in ob.data.vertices])

def set_coords(ob, p):
    ob.data.vertices.foreach_set('co', p.astype('f').ravel())
    ob.data.update()

def smooth(t):
    t = np.clip(t, 0, 1)
    return t*t*(3-2*t)

def blur(p, passes):
    for _ in range(passes):
        p = np.concatenate([p[:1], .25*(p[2:]+2*p[1:-1]+p[:-2]), p[-1:]])
    return p

def tree(ob):
    return BVHTree.FromObject(ob, bpy.context.evaluated_depsgraph_get())

# 1. Ease the bodice out a little at the small of the back. Carry its
# three existing darts with it, keeping their stitching on the same surface.
for part in [blouse, *seams]:
    xyz = coords(part)
    x, y, z = xyz.T
    mask = smooth((1.302-z)/.071)*smooth((.16-abs(x))/.026)*smooth((y+.155)/.031)
    x += .006*mask*(x-.006)/.12
    y += mask*(.014*smooth((y+.024)/.051)-.004*smooth((-y-.024)/.055))
    set_coords(part, xyz)
# The solidified lining crosses the outer bodice near the lower side
# darts. Identify the inside by connectivity, independent of vertex order.
q = coords(blouse)
x, y, z = q.T
torso = (z>1.174)&(z<1.375)&(abs(x)<.16)&(y>-.15)
edges = [[] for _ in q]
for e in blouse.data.edges:
    a,b = e.vertices
    if torso[a] and torso[b]:
        edges[a].append(b)
        edges[b].append(a)
parts = []
unused = set(np.flatnonzero(torso))
while unused:
    group = [unused.pop()]
    for k in group:
        for b in edges[k]:
            if b in unused:
                group.append(b)
                unused.remove(b)
    if len(group)>100:
        parts.append(group)
assert len(parts)==2
inside = min(parts,key=lambda g: y[g].max())
ease = smooth((z-1.174)/.023)*smooth((1.344-z)/.067)
q[inside,:2] -= (q[inside,:2]-[.006,-.023])*(.065*ease[inside,None])
set_coords(blouse,q)
bpy.context.view_layer.update()
shell = tree(blouse)

p = coords(cloth).reshape(369,79,3)
original = p.copy()
i, j = np.indices(p.shape[:2])
# Turn the inside wrap down below the outer waist before fitting the rim.
p[:,:,2] -= .063*smooth((71-i)/12)*smooth((11-j)/11)
# Maintain the natural fall from the tuck. At each station cast against
# the actual torso at the rim height, clear of both sleeves.
def clearance(q):
    d = Vector((q[0]-.006,q[1]+.023,0)).normalized()
    origin = Vector((.006,-.023,q[2]))
    pt = shell.ray_cast(origin+.163*d,-d)[0]
    assert pt and (pt-origin).dot(d)>.04
    return np.array(d), (Vector(q)-pt).dot(d)

for n in range(207):
    d, gap = clearance(original[n,0])
    if n < 69:
        # Hidden lining below the turn. Preserve clearance to the facing.
        shift = gap - .011
        weight = smooth((9-j[n])/9)*smooth((69-n)/7)
    elif n < 142:
        continue
    else:
        shift = gap + .0013
        weight = smooth((10-j[n])/10)*smooth((n-141)/4)*smooth((205-n)/16)
    p[n] -= d*shift*weight[:,None]
    if n >= 142:
        p[n] += .004*d*np.exp(-((j[n][:,None]-1.45)/1.15)**2)*weight[:,None]*smooth(j[n][:,None])

# Ease the top of the gathered front into the bodice as well. Preserve
# the order of the pleats by compressing their depth along one axis.
for n in range(60,146):
    w = smooth((n-60)/10)*smooth((146-n)/3)
    for col in range(6):
        x,y,z = p[n,col]
        pt = shell.ray_cast((x,-.167,z),(0,1,0))[0]
        if pt and pt.y<-.04:
            blend = w*smooth((6-col)/6)
            target = pt.y+.005 + .195*(y+.15) - .014*smooth(col)
            p[n,col,1] += blend*(target-y)
# Roll the last few millimetres of the lip inward. A short underside
# keeps the visible turn smooth over the faceted torso it tucks into.
roll = smooth((i-139)/6)*smooth((191-i)/6)
p[:,:,2] += .012*roll*np.interp(j,[0,1,2,3,5],[0,1,.56,.26,0])
# 2. Bring the blouse neckline under the stand, then lap the two fronts.
# The graded overlap follows the rounded corners and ends below the top roll.
q = coords(blouse)
x, y, z = q.T
y += .008*smooth((z-1.607)/.042)*smooth((-y-.028)/.020)*smooth((.054-abs(x-.010))/.026)
set_coords(blouse, q)
q = coords(collar)
x, y, z = q.T
dx = x-.0102
rise = np.interp(z*1000, [1610,1620,1630,1640,1650,1660,1670,1680,1686,1690,1700],
                [1,1,1.65,2.96,4.57,6.49,8.45,9.72,10.1,10.6,11.3])*.001
lap = smooth((-y-.018)/.027)*smooth((.059-abs(dx))/.042)
x -= np.sign(dx)*lap*(rise+.00046)
y -= lap*(.0009+.0011*(dx<0)) + .0017*lap*smooth((z-1.643)/.044)
set_coords(collar, q)

# 3. Refine the turned cuffs, preserving the planar material boundary.
# Use the sleeve frame at each wrist, not a horizontal slice through the arm.
q = coords(blouse)
tri = np.array([f.vertices[:] for f in blouse.data.loop_triangles])
trim = np.array([f.material_index for f in blouse.data.loop_triangles])==1
joint = np.intersect1d(tri[trim], tri[~trim])
for wrist, axis in [((-.242,-.120,1.101),(.08,.39,.92)),
                    ((.087,-.250,1.264),(.75,.62,.18))]:
    axis = np.array(axis)/np.linalg.norm(axis)
    s = q-wrist
    t = s@axis
    radial = s-t[:,None]*axis
    r = np.linalg.norm(radial,axis=1)
    inside = (r<.068)&(t<.112)&(t>-.025)
    amt = inside*smooth((.098-t)/.050)
    band = joint[inside[joint]]
    # Plane is tipped very slightly by the raised hand.
    origin = q[band].mean(0)
    normal = np.linalg.svd(q[band]-origin, full_matrices=False)[-1][-1]
    if normal@axis < 0:
        normal *= -1
    diff = (q[band]-origin)@normal
    q[band] -= diff[:,None]*normal
    ids = np.flatnonzero(inside)
    # Connected averaging rounds the compressed piping and isolated
    # triangle peaks without blurring across to the separate lining.
    a = tri.ravel()
    b = np.roll(tri,1,axis=1).ravel()
    deg = np.bincount(a,minlength=len(q)).clip(1)
    for step in range(15):
        if step == 6:
            amt *= smooth((.034-t)/.016)
        c = np.column_stack([np.bincount(a,weights=q[b,h],minlength=len(q))/deg for h in range(3)])
        delta = c-q
        delta[band] -= (delta[band]@normal)[:,None]*normal
        q[ids] += delta[ids]*(.33*amt[ids,None])
set_coords(blouse,q)

# 4. Ease the fold turns towards the ground. Use the neighbouring pleat
# samples, retaining the foot positions and the full extent of the train.
blend = smooth((i-64)/11)*smooth((148-i)/11)*smooth((j-60)/15)
p += (blur(p,3)-p)*blend[...,None]
p[:,:,2] *= 1-blend*smooth((j-76)/2)
# Soften both diagonal selvedges, including the transition into the pin.
edge = smooth((i-189)/16)*smooth((267-i)/13)
selvedge = (smooth((13-j)/12)+smooth((j-62)/15))*edge
p += (blur(p,4)-p)*selvedge[...,None]
# Release the waist tension gradually into the bias. Keep the tucked
# first row in contact and vary the rise just slightly along the back.
ease = smooth((i-142)/12)*smooth((191-i)/12)*smooth((12-j)/12)
p += (blur(p,2)-p)*(ease*smooth(j/4))[...,None]
p[:,:,2] += (.0024*np.sin((i-151)*.31)+.0012*np.cos((i-157)*.59))*ease

# Add three samples around each front turn, fading into the existing
# grid above the hem trim. Linear interpolation in both charts preserves
# the exact original UV boundaries, including the hidden island joins.
def refine_hem(m):
    old = np.array([f.vertices[:] for f in m.polygons]).reshape(368,78,4)
    assert np.array_equal(old, (79*i[:-1,:-1]+j[:-1,:-1])[:,:,None]+[0,1,80,79])
    slots = np.array([f.material_index for f in m.polygons])
    uv = np.stack([np.array([u.uv[:] for u in layer.data]) for layer in m.uv_layers],1).reshape(-1,4,2,2)
    names = [layer.name for layer in m.uv_layers]
    # Local cardinal interpolation in the horizontal plane keeps z >= 0.
    t = np.array([.25,.5,.75])[:,None]
    coords = p.reshape(-1,3).tolist()
    grid = np.column_stack([i.ravel(),j.ravel()]).tolist()
    rows = {}
    for u in range(66,146):
        for v in range(70,79):
            a,b,c,d = p[u-1:u+3,v]
            mid = (1-t)*b+t*c
            bow = .5*t*(1-t)*((1-t)*(2*b-a-c)+t*(2*c-b-d))
            mid[:,:2] += bow[:,:2]*smooth((v-70)/3)
            rows[u,v] = [u*79+v,*range(len(coords),len(coords)+3),(u+1)*79+v]
            coords.extend(mid.tolist())
            grid.extend([[u+h,v] for h in (.25,.5,.75)])
    faces, origins = [], []
    for k,quad in enumerate(old.reshape(-1,4)):
        u,v = divmod(k,78)
        if (u,v+1) not in rows:
            faces.append(quad)
            origins.append(k)
            continue
        a,b,c,d = quad
        bottom = rows[u,v+1]
        if v==69:
            faces.extend([(a,b0,b1) for b0,b1 in zip(bottom,bottom[1:])])
            faces.append((a,c,d))
            origins.extend([k]*5)
        else:
            top = rows[u,v]
            faces.extend([(top[h],bottom[h],bottom[h+1],top[h+1]) for h in range(4)])
            origins.extend([k]*4)
    m.clear_geometry()
    m.from_pydata(coords,[],faces,shade_flat=False)
    m.polygons.foreach_set('material_index',slots[origins].astype('i'))
    m.update()
    k = np.repeat(origins,[len(f) for f in faces])
    u,v = np.array(grid)[[loop.vertex_index for loop in m.loops]].T
    du,dv = u-k//78,v-k%78
    weights = np.column_stack([(1-du)*(1-dv),(1-du)*dv,du*dv,du*(1-dv)])
    both = np.einsum('ij,ijkl->ikl',weights,uv[k])
    for n,name in enumerate(names):
        layer = m.uv_layers.get(name) or m.uv_layers.new(name=name)
        layer.uv.foreach_set('vector',both[:,n].astype('f').ravel())
    m.uv_layers.active_index=0
    m.uv_layers[0].active_render=True
    m.update()
    np.save(root/'grid.npy',grid)
    return np.array(coords),np.array(grid)

points, grid = refine_hem(cloth.data)
bpy.context.view_layer.update()
faces = np.array([f.vertices[:] for f in cloth.data.loop_triangles])
mesh = BVHTree.FromPolygons(points,faces,all_triangles=True)
pairs = [(a,b) for a,b in mesh.overlap(mesh) if a<b and not set(faces[a]) & set(faces[b])]
def station(a):
    return tuple(map(int,grid[faces[a]].min(0)))
assert not pairs, pairs[:8]
# The concealed line of contact stays exclusively on the first row.
for ob in objects:
    if ob.type != 'MESH' or ob==cloth or ob.name=='Floor':
        continue
    keys = {station(a) for a, b in mesh.overlap(tree(ob))}
    if ob == blouse:
        assert set(range(66,191)) <= {u for u,v in keys}
    if keys:
        assert ob in [blouse,*seams] and all(64<=u<=194 and v==0 for u,v in keys)
        print(ob.name, len(keys), 'tucked stations')
np.save(root/'fitted.npy',points)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Fitted.blend'), compress=True)
