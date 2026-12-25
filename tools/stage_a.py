"""Measure and photograph a raw Blender cloth sample, without altering its coordinates.
blender -b --factory-startup --python-exit-code 1 -P tools/stage_a.py -- Study frame output [--a2] [preview]
"""
import sys
from pathlib import Path
import bpy
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import numpy as np

folder, number, dest, *opts = sys.argv[sys.argv.index('--')+1:]
a2='--a2' in opts
preview='preview' in opts
root = Path(__file__).resolve().parents[1]/'qa-output'/folder
out = Path(dest).resolve()
out.mkdir(parents=True, exist_ok=True)
frame = int(number)
p = np.load(root / f'f{frame}.npy')
x,y = p.shape[:2]
for axis, size in enumerate((5.50, 1.15)):
    d = np.linalg.norm(np.diff(p, axis=axis), axis=-1)
    print('Lengths', axis, np.quantile(d.sum(axis=axis), [0,.5,1]),
          'segment ratios', np.quantile(d*(p.shape[axis]-1)/size,[0,.5,1]))
print('Grips',p[[0,-1],0], 'sag', p[0,0,2]-p[:,0,2].min())
for gap in (3,15,30):
    before = root / f'f{frame-gap}.npy'
    if before.exists():
        step = np.linalg.norm(p-np.load(before),axis=-1)
        print('Motion over',gap,'frames in mm',round(step.mean()*1000,3), round(step.max()*1000,3))

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.unit_settings.system='METRIC'
col = bpy.data.collections.new('Stage A | raw cloth and five cameras')
sc.collection.children.link(col)
def link(name,data):
    item=bpy.data.objects.new(name,data)
    col.objects.link(item)
    return item

a=np.arange(x*y).reshape(x,y)[:-1,:-1].ravel()
faces=np.stack([a,a+1,a+y+1,a+y],1)
verts=p.reshape(-1,3)
m=bpy.data.meshes.new('Original cloth grid | metres')
m.from_pydata(verts.tolist(), [], faces.tolist())
m.update()
# Same interpolated surface normals as the source. No vertex filtering.
m.polygons.foreach_set('use_smooth',[True]*len(faces))
obj=link('Frame '+number,m)
obj.vertex_groups.new(name='Two pins').add([0,(x-1)*y],1.,'REPLACE')
assert np.array_equal(np.array([v.co[:] for v in m.vertices]),verts)
m.calc_loop_triangles()
tris=[t.vertices[:] for t in m.loop_triangles]
tree=BVHTree.FromPolygons(verts.tolist(),tris,all_triangles=True)
hits=[(a,b) for a,b in tree.overlap(tree) if a<b and set(tris[a]).isdisjoint(tris[b])]
print('Grid',x,y,'intersections',len(hits),'mean normal',np.mean([v.normal[:] for v in m.vertices],0))
if a2:
    assert not hits, 'Cloth intersects itself'
    assert np.all(np.diff(p[:,:,0],axis=0)>0), 'Length folds back'
    assert np.all(np.diff(p[:,:,2],axis=1)<0), 'Hem rolls over'
    assert max(v.normal.y for v in m.vertices)<0, 'Front reverses'
    assert all(t.normal.y<0 and t.normal.x+t.normal.y<0 for t in m.loop_triangles), 'Front or oblique view reverses'
    assert np.linalg.norm(np.diff(p,axis=0),axis=-1).max() < 1.01*5.5/(x-1)
# Physical thickness for the silhouette only, centred on the original grid.
rim=obj.modifiers.new('Silk thickness | 0.32 mm','SOLIDIFY')
rim.thickness=.00032
rim.offset=0
mat=bpy.data.materials.new('Ivory | plain inspection cloth')
mat.use_nodes=True
bs=mat.node_tree.nodes.get('Principled BSDF')
bs.inputs['Base Color'].default_value=(.78,.73,.63,1)
bs.inputs['Roughness'].default_value=.79
bs.inputs['Specular IOR Level'].default_value=.14
m.materials.append(mat)
sc.world=bpy.data.worlds.new('Grey surround')
sc.world.color=(.127,.135,.143)
sc.render.engine='CYCLES'
sc.cycles.samples=4 if preview else 28 if a2 else 18
sc.cycles.use_denoising=True
sc.cycles.max_bounces=3
sc.render.resolution_percentage=50 if preview else 100
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGB'
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
lamps=[
    ('Raking softbox',(-4.4,-2.3,3.6),600,2.8),('Front bounce',(3,-4.8,.6),160,4.),
    ('Reverse strip',(3.4,2.8,2.1),480,2.3),('Lower return',(-2,1,-2.7),125,3.)]
if a2:
    # Plain inspection material. Light across the face to reveal changes in slope.
    lamps=[('Left strip',(-5.1,-1.3,2.3),495,2.1),('Soft fill',(0,-5,.8),115,4.),
           ('Rear strip',(3.4,2.8,2.1),355,2.3),('Hem bounce',(3.7,-.9,-1.8),118,1.8)]
    sc.world.color=(.075,.085,.092)
    bs.inputs['Roughness'].default_value=.58
    bs.inputs['Specular IOR Level'].default_value=.24
    col.name='Stage A2 | raw cloth and five cameras'
for name,pos,power,size in lamps:
    lamp=bpy.data.lights.new(name,'AREA')
    lamp.energy=power
    lamp.size=size
    light=link(name,lamp)
    light.location=pos
    light.rotation_euler=(Vector((0,0,.45))-light.location).to_track_quat('-Z','Y').to_euler()

for name,view,up in [
    ('Front',(0,-1,0),(0,0,1)),('45',(-1,-1,0),(0,0,1)),
    ('Edge',(-1,0,0),(0,0,1)),('Top',(0,0,1),(0,1,0)),
    ('Underside',(0,0,-1),(0,-1,0))]:
    cam=link(name,bpy.data.cameras.new(name))
    sc.camera=cam
    back=Vector(view).normalized()
    right=Vector(up).cross(back)
    rot=Matrix((right,up,back)).transposed()
    projected=verts@np.array(rot)
    span=np.ptp(projected,axis=0)
    center=rot@Vector((projected.max(0)+projected.min(0))*.5)
    cam.location=center+back*9
    cam.rotation_euler=rot.to_euler()
    cam.data.type='ORTHO'
    width,height={'Front':(1920,600),'45':(1600,680),'Edge':(820,1120)}.get(name,(1920,440))
    if a2 and name in ('Top','Underside'):
        height=500
    sc.render.resolution_x=width
    sc.render.resolution_y=height
    cam.data.ortho_scale=max(width,height)*max(span[0]/width,span[1]/height)*1.095
    sc.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)
if not preview:
    sc.camera=bpy.data.objects['Front']
    sc.render.resolution_x=1920
    sc.render.resolution_y=600
    sc.render.filepath='//Front.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Drape.blend'),compress=True)
