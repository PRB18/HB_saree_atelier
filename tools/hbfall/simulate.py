"""Single gravity settle with graded pinning. Save each candidate for inspection."""
import os, bpy, time, numpy as np
from pathlib import Path
from mathutils.bvhtree import BVHTree
root=Path(os.environ['FIG'])
sc=bpy.context.scene
silk=sc.objects['Saree']
bpy.context.preferences.filepaths.file_preview_type='NONE'
cloth=silk.modifiers.new('Heavy handloom | settle','CLOTH')
settings=cloth.settings
settings.quality=12
settings.mass=.29
settings.air_damping=6.
settings.time_scale=.58
settings.tension_stiffness=68
settings.compression_stiffness=49
settings.shear_stiffness=31
settings.bending_model='ANGULAR'
settings.bending_stiffness=.31
settings.bending_damping=1.
settings.vertex_group_mass=silk.vertex_groups[0].name
settings.pin_stiffness=1.
contact=cloth.collision_settings
contact.use_collision=True
contact.use_self_collision=True
contact.collision_quality=5
contact.distance_min=.0027
contact.self_distance_min=.002
contact.self_friction=6.
cloth.point_cache.frame_start=1
cloth.point_cache.frame_end=12
sc.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Construction.blend'),compress=True)
deps=bpy.context.evaluated_depsgraph_get()
obstacles=[(o.name,BVHTree.FromObject(o,deps)) for o in sc.objects if o.type=='MESH' and not o.hide_render and o.name not in ['Floor','Saree']]
q=np.load(root/'pattern.npz')['quad']
for frame in range(1,13):
    tm=time.monotonic()
    sc.frame_set(frame)
    bpy.context.view_layer.update()
    ob=silk.evaluated_get(deps)
    mesh=ob.to_mesh()
    p=np.empty((len(mesh.vertices),3),'f')
    mesh.vertices.foreach_get('co',p.ravel())
    ob.to_mesh_clear()
    np.save(root/f'frame-{frame:02d}.npy',p)
    tree=BVHTree.FromPolygons(p.tolist(),q.tolist())
    touches=[(name,len(tree.overlap(other))) for name,other in obstacles]
    overlap=sum(1 for i,j in tree.overlap(tree) if i<j and not set(q[i])&set(q[j]))
    print('frame',frame,round(time.monotonic()-tm,2),'s',p.min(0),p.max(0),'self',overlap,'contacts',touches,flush=True)
