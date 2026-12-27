"""Level the tucked outer turn on the scoop blouse fitting from b5af544."""
import os
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(os.environ['FIG'])
sys.path.insert(0, str(Path(__file__).resolve().parent))
from exposure import check_tuck

scene = bpy.context.scene
cloth = scene.objects['Saree']
shell = BVHTree.FromObject(scene.objects['Porcelain form'], bpy.context.evaluated_depsgraph_get())
points = np.array([v.co[:] for v in cloth.data.vertices])
grid = points[:369*79].reshape(369,79,3)
original = grid.copy()
assert abs(grid[155,0,2]-1.2191)<.0002 and abs(grid[184,0,2]-1.2704)<.0002


def smooth(x):
    t = np.clip(x,0,1)
    return t*t*(3-2*t)


def clearance(point):
    centre = Vector((.006,-.023,point[2]))
    ray = (Vector(point)-centre).normalized()
    hit = shell.ray_cast(centre,ray)[0]
    assert hit is not None
    return np.array(ray), (Vector(point)-hit).dot(ray)


# The inner turn and the gathers end before station 142. Ease out again
# under the arm, where the free border rises diagonally to the shoulder.
for i in range(142,199):
    strength = smooth((i-142)/8)*smooth((198-i)/14)
    target = 1.240 + .0022*np.sin((i-149)*.22) + .001*np.cos((i-154)*.48)
    lift = (target-grid[i,0,2])*strength
    grid[i,:15,2] += lift*smooth((14-np.arange(15))/13)
    # Fit the underside to the original form. Roll the first exposed row
    # over it, blending the correction into the existing hip folds.
    if i<=190:
        direction, gap = clearance(grid[i,0])
        roll = smooth((i-142)/4)
        grid[i,0] += direction*(-.0032-gap)*roll
        _, outer = clearance(grid[i,1])
        ease = (.0055-outer)*strength
        grid[i,1:6] += ease*direction*smooth((6-np.arange(1,6))/5)[:,None]
        grid[i,1,2] += strength*(grid[i,0,2]-.002-grid[i,1,2])

assert np.array_equal(grid[:142],original[:142])
assert np.array_equal(grid[:,15:],original[:,15:])
assert np.array_equal(grid[198:],original[198:])
gap = 1000*(1.318-grid[150:185,:2,2])
print('Side and back return, mm below blouse',gap.min(),gap.max())
assert 70<gap.min() and gap.max()<90
cloth.data.vertices.foreach_set('co',points.astype('f').ravel())
cloth.data.update()
verts, faces = [], []
for ob in scene.objects:
    export = ob.type=='MESH' and ob.name!='Floor'
    ob.select_set(export)
    if not export:
        continue
    tri = np.array([f.vertices[:] for f in ob.data.loop_triangles])
    faces.extend((tri+len(verts)).tolist())
    verts.extend([ob.matrix_world@v.co for v in ob.data.vertices])
np.save(root/'fitted.npy',points)
check_tuck(BVHTree.FromPolygons(verts,faces,all_triangles=True),points)
np.savez(root/'Saree.npz',p=points)
bpy.context.view_layer.objects.active = cloth
bpy.context.preferences.filepaths.file_preview_type = 'NONE'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Fitting.blend'),compress=True,relative_remap=False)
