"""Make a static fitting with a dedicated bake channel and six white PBR slots."""
import bpy,bmesh,numpy as np,os,sys
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import Vector
root=Path(os.environ['FIG'])
sc=bpy.context.scene
bpy.context.preferences.filepaths.file_preview_type='NONE'
silk=sc.objects['Saree']
top=sc.objects['Fitted high collar blouse']
hands=sc.objects['Neck cap and hands']
stand=sc.objects['Mandarin stand']
parts=[top,hands,stand]+[o for o in sc.objects if 'panel seam' in o.name]
def select(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active=o

def bvh(o):
    return BVHTree.FromObject(o,bpy.context.evaluated_depsgraph_get())

def add_seam(name,pts,radius):
    curve=bpy.data.curves.new(name,'CURVE')
    curve.dimensions='3D'
    curve.bevel_depth=radius
    curve.bevel_resolution=0
    poly=curve.splines.new('POLY')
    poly.points.add(len(pts)-1)
    for p,v in zip(poly.points,pts):p.co=(*v,1.)
    ob=bpy.data.objects.new(name,curve)
    sc.collection.objects.link(ob)
    select(ob)
    bpy.ops.object.convert(target='MESH')
    parts.append(ob)

# True horizontal neck cut with a small turned edge.
bm=bmesh.new()
bm.from_mesh(hands.data)
cut=bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),
    plane_co=(0,0,1.731),plane_no=(0,0,1),clear_outer=True,dist=1e-6)
ring=[e for e in cut['geom_cut'] if isinstance(e,bmesh.types.BMEdge) and e.is_boundary]
assert ring
cap=bmesh.ops.holes_fill(bm,edges=ring)
for f in cap['faces']:f.smooth=False
bmesh.ops.bevel(bm,geom=ring,offset=.0015,segments=3,affect='EDGES',clamp_overlap=True)
bm.to_mesh(hands.data)
bm.free()
hands.data.update()
# Stay stitch from collar to sleeve head on the actual blouse surface.
shell=bvh(top)
for sign in (-1,1):
    pts=[]
    for x in np.linspace(.075,.181,32):
        y=-.016-.015*(x-.075)/.106
        pos,normal,index,dist=shell.ray_cast((x*sign,y,1.77),(0,0,-1))
        if pos and pos.z>1.47:pts.append(pos-normal*.00035)
    if sign<0:add_seam('Shoulder seam',pts,.00148)
# Exclude all internal construction data, keep the 57,408 silk triangles.
for ob,limit in [(hands,26500),(top,44800),(stand,5550)]:
    select(ob)
    mod=ob.modifiers.new('Preserve fitted contours','DECIMATE')
    mod.ratio=limit/len(ob.data.loop_triangles)
    mod.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    ob.data.validate()
    ob.data.update()
    print(ob.name,len(ob.data.loop_triangles),flush=True)
print('hand-to-sleeve',len(bvh(hands).overlap(bvh(top))))
print('hand-to-stand',len(bvh(hands).overlap(bvh(stand))))
for ob in parts:
    print('contacts',ob.name,len(bvh(silk).overlap(bvh(ob))))
# A true transverse cut makes each cuff independent of triangulation.
select(top)
bm=bmesh.new()
bm.from_mesh(top.data)
for wrist,axis in [((-.242,-.12,1.101),(.08,.39,.92)),
                   ((.087,-.25,1.264),(.75,.62,.18))]:
    w=Vector(wrist)
    n=Vector(axis).normalized()
    center=w+.041*n
    verts={v for v in bm.verts if (v.co-center).length<.083}
    geom=list(verts)+[e for e in bm.edges if set(e.verts)<=verts]+[f for f in bm.faces if set(f.verts)<=verts]
    bmesh.ops.bisect_plane(bm,geom=geom,plane_co=center,plane_no=n,dist=.00001)
    for f in bm.faces:
        p=f.calc_center_median()-center
        if p.length<.092 and p.dot(n)<0:f.material_index=1
bm.to_mesh(top.data)
bm.free()
top.data.update()
labels=['mannequin_body','blouse_body','blouse_trim','saree_body','saree_border','saree_pallu']
for mat in bpy.data.materials: mat.name='Source '+mat.name
def material(label):
    mat=bpy.data.materials.new(label)
    mat.use_nodes=True
    mat.use_backface_culling=False
    bs=mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(1,1,1,1)
    trim=label in ['saree_pallu','saree_border','blouse_trim']
    porcelain=label=='mannequin_body'
    bs.inputs['Roughness'].default_value=.53 if porcelain else (.37 if trim else (.50 if label=='blouse_body' else .44))
    bs.inputs['Metallic'].default_value=(.68 if label!='saree_pallu' else .39) if trim else 0.
    bs.inputs['Sheen Weight'].default_value=0 if porcelain else (.18 if trim else .30)
    bs.inputs['Sheen Roughness'].default_value=.47
    return mat
mats=[material(name) for name in labels]
for ob in parts+[silk]:
    data=ob.data
    # Set the top of the turned porcelain cap 43 mm above the band.
    p=np.array([v.co[:] for v in data.vertices])
    x,y,z=p.T
    def step(t):
        t=np.clip(t,0,1)
        return t*t*(3-2*t)
    if ob==hands:
        y-=.255*(y+.104)*step((1.036-z)/.066)*(x<-.14)
        y+=.0067*((x>-.14)&(z<1.33))
    if ob==top:
        y+=.0067*step((.182-x)/.064)*step((-y-.206)/.019)*step((1.369-z)/.054)
        y+=.0035*np.exp(-((z-1.45)/.033)**2)*step((-y-.11)/.043)*step((.143-abs(x))/.033)
    t=np.clip((z-1.244)/.414,0,1)
    if ob==hands:
        u=np.clip((z-1.679)/.052,0,1)
        z+=.04*u
    z-=.021*t*t*(3-2*t)
    data.vertices.foreach_set('co',p.astype('f').ravel())
    data.update()
    slots=[p.material_index for p in data.polygons]
    data.materials.clear()
    choices=mats[3:] if ob==silk else mats[:1] if ob==hands else mats[1:3] if ob==top else mats[2:3]
    for mat in choices:data.materials.append(mat)
    if len(choices)>1:
        data.polygons.foreach_set('material_index',slots)
    if ob!=silk:
        select(ob)
        tri=ob.modifiers.new('Stable normals','TRIANGULATE')
        bpy.ops.object.modifier_apply(modifier=tri.name)
        while data.uv_layers:data.uv_layers.remove(data.uv_layers[0])
        data.uv_layers.new(name='Loom')
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=.81,island_margin=.005,area_weight=.25,scale_to_bounds=True)
        bpy.ops.object.mode_set(mode='OBJECT')
    data.uv_layers.active_index=0
    data.uv_layers[0].active_render=True
    coord=np.array([t.uv[:] for t in data.uv_layers[0].data])
    if ob==silk:
        # The same rectangular loom is retained on UV0. Four consecutive
        # quarters receive equal area in the AO atlas on UV1.
        group=np.clip(np.floor(coord[:,0].reshape(-1,4).mean(1)*4).astype(int),0,3).repeat(4)
        packed=np.zeros_like(coord)
        for k in range(4):
            hit=group==k
            chart=coord[hit]
            packed[hit]=(chart-chart.min(0))/np.ptp(chart,axis=0)*[.984,.187]+[.008,.216+.196*k]
    else:
        if ob==top: base,size=(.006,.008),(.54,.197)
        elif ob==hands:base,size=(.555,.008),(.281,.197)
        elif ob==stand:base,size=(.847,.008),(.145,.113)
        else:base,size=(.847,.133+.019*(parts.index(ob)-3)),(.145,.015)
        packed=coord*size+base
    data.uv_layers.new(name='Bake').uv.foreach_set('vector',np.float32(packed).ravel())
    data.uv_layers.active_index=0
    assert ob.matrix_world.is_identity
    print(ob.name,len(data.loop_triangles),[sum(p.material_index==k for p in data.polygons) for k in range(len(choices))])
silk['width_m']=1.15
silk['length_m']=5.5
silk['selvedge_m']=.08
silk['pallu_panel_m']=.42
print('total',sum(len(o.data.loop_triangles) for o in parts+[silk]))
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Runtime.blend'),compress=True)
