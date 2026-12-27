"""Pack the editable static asset and a neutral, binary glTF 2.0 model."""
import bpy,os,json,sys,subprocess,numpy as np
from pathlib import Path
from mathutils.bvhtree import BVHTree
root=Path(os.environ['FIG'])
out=Path(__file__).resolve().parents[2]/'studies/hbfall'
out.mkdir(exist_ok=True,parents=True)
bpy.context.preferences.filepaths.file_preview_type='NONE'
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
def load(name):
    im=bpy.data.images.load(str(root/name))
    im.colorspace_settings.name='Non-Color'
    im.pack()
    return im
ao=load('CleanAO.png')
ao.name='AO.png'
relief=load('Relief.png')
# Preserve the existing controls. The back darts are self-coloured.
for obj in scene.objects:
    if obj.name.startswith('Back panel seam'):
        obj.data.materials[0]=bpy.data.materials['blouse_body']
scene.objects['Saree']['finish']='nivi-silk'
group=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree')
group.interface.new_socket(name='Occlusion',in_out='INPUT',socket_type='NodeSocketFloat')
group.nodes.new('NodeGroupInput')
group.nodes.new('NodeGroupOutput')
bpy.ops.object.select_all(action='DESELECT')
mats=set()
for o in scene.objects:
    if o.type!='MESH' or o.name=='Floor': continue
    o.select_set(True)
    mats.update(o.data.materials)
    o.data.uv_layers.active_index=0
    o.data.uv_layers[0].active_render=True
for mat in mats:
    tree=mat.node_tree
    bs=tree.nodes.get('Principled BSDF')
    link=tree.links.new
    # The glTF exporter writes tint independently of the Blender weight.
    # Scale the neutral retroreflection so dark swatches stay dark.
    if mat.name!='mannequin_body':
        trim=mat.name in ('saree_border','saree_pallu','blouse_trim')
        bs.inputs['Roughness'].default_value=.63 if trim else .76
        bs.inputs['Metallic'].default_value=.34 if trim else 0.
        bs.inputs['Sheen Weight'].default_value=.18 if trim else .23
        bs.inputs['Sheen Roughness'].default_value=.78
        bs.inputs['Sheen Tint'].default_value=(.115,.103,.094,1.)
    def tex(im,channel,y):
        src=tree.nodes.new('ShaderNodeUVMap')
        src.uv_map=channel
        src.location=(-1020,y)
        img=tree.nodes.new('ShaderNodeTexImage')
        img.image=im
        img.location=(-765,y)
        link(src.outputs[0],img.inputs[0])
        return img.outputs[0]
    slot=tree.nodes.new('ShaderNodeGroup')
    slot.node_tree=group
    slot.location=(-384,400)
    link(tex(ao,'Bake',400),slot.inputs['Occlusion'])
    if mat.name!='mannequin_body':
        norm=tree.nodes.new('ShaderNodeNormalMap')
        norm.uv_map='Loom'
        norm.location=(-425,-45)
        norm.inputs['Strength'].default_value=.46 if trim else .32
        link(tex(relief,'Loom',-45),norm.inputs['Color'])
        link(norm.outputs[0],bs.inputs['Normal'])
bpy.context.view_layer.objects.active=scene.objects['Saree']
scene.camera.data.type='PERSP'
scene.camera.data.lens=50
scene.camera.data.sensor_fit='VERTICAL'
scene.camera.data.sensor_height=24.
from mathutils import Vector
c=Vector((.151,.058,.858))
scene.camera.location=c+Vector((1.12,-4.04,.31))
scene.camera.rotation_euler=(c-scene.camera.location).to_track_quat('-Z','Y').to_euler()
scene.render.resolution_x=1100
scene.objects['Saree']['loom_repeat_50mm']=[110,44]
scene.render.resolution_y=1780
scene.render.resolution_percentage=100
scene.cycles.samples=64
scene.cycles.use_denoising=True
scene.cycles.denoiser='OPENIMAGEDENOISE'
scene.render.filepath='//Nivi.png'
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            r=a.spaces.active.region_3d
            r.view_distance=2.55
            r.view_location=(.055,0,.865)
            r.view_rotation=scene.camera.rotation_euler.to_quaternion()
            r.view_perspective='ORTHO'
for collection in (bpy.data.materials,bpy.data.images):
    for item in list(collection):
        if item.users==0:collection.remove(item)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Nivi.blend'),compress=True)
dest=out/'Nivi.glb'
backup=out/'Nivi-uncompressed.glb'
intermediate=root/'geometry.glb'
settings=dict(export_format='GLB',use_selection=True,
    export_texcoords=True,export_normals=True,export_yup=True,export_animations=False,
    export_extras=True,export_cameras=False,export_lights=False,export_image_format='AUTO',
    export_draco_mesh_compression_level=10,
    export_draco_position_quantization=21,export_draco_texcoord_quantization=20,
    export_draco_normal_quantization=14)
for path,draco in [(backup,False),(intermediate,True)]:
    result=bpy.ops.export_scene.gltf(filepath=str(path),export_draco_mesh_compression_enable=draco,**settings)
    assert 'FINISHED' in result
    print('Geometry export',path.name,path.stat().st_size,flush=True)
subprocess.run([os.getenv('PYTHON_BIN','python'),'-I',str(Path(__file__).with_name('webp.py')),
                str(intermediate),str(dest)],check=True)
raw=dest.read_bytes()
n=int.from_bytes(raw[12:16],'little')
spec=json.loads(raw[20:20+n])
print('images',spec.get('images'),flush=True)
print('extensions',spec.get('extensionsUsed'),flush=True)
assert {'KHR_draco_mesh_compression','EXT_texture_webp'}<=set(spec['extensionsRequired'])
assert all(im['mimeType']=='image/webp' for im in spec['images'])
for m in spec['materials']:
    print(m['name'],m.get('doubleSided'),m.get('occlusionTexture'),m.get('normalTexture'),m.get('extensions'),flush=True)
    assert m['pbrMetallicRoughness'].get('baseColorFactor',[1]*4)==[1]*4
    assert m['occlusionTexture']['texCoord']==1
    assert 'baseColorTexture' not in m['pbrMetallicRoughness']
    if m['name'].startswith('saree_'):
        assert m['doubleSided'] and 'KHR_materials_sheen' in m['extensions']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(dest))
obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
assert len(obs)==8 and not bpy.data.actions
total=0
trees={}
for obj in obs:
    data=obj.data
    assert len(data.uv_layers)==2
    pts=np.array([obj.matrix_world@v.co for v in data.vertices])
    triangles=np.array([f.vertices[:] for f in data.polygons])
    total+=len(triangles)
    trees[obj.name]=BVHTree.FromPolygons(pts.tolist(),triangles.tolist(),all_triangles=True)
    if obj.name=='Saree':
        assert len(triangles)==57408+80*51
        uv=np.array([u.uv[:] for u in data.uv_layers[0].data]).reshape(-1,3,2)
        flat=(uv[:,1:]-uv[:,:1])*[5.5,2.2]
        xyz=pts[triangles]
        jac=np.linalg.solve(flat,xyz[:,1:]-xyz[:,:1])
        stretch=np.linalg.svd(jac,compute_uv=False)
        print('Principal scale median, p95, peak',np.percentile(stretch[:,0],[50,95,100]))
        print('Minor scale min, p5, median',np.percentile(stretch[:,1],[0,5,50]))
        det=np.linalg.det(uv[:,1:]-uv[:,:1])
        print('uv0 area, inverted, floor',det.sum()/2,(det<=0).sum(),pts[:,2].min())
        assert np.all(det>0) and abs(pts[:,2].min())<.00001
        # UV islands must not affect welding. Match unique spatial vertices
        # to the original unduplicated grid at submicron Draco precision.
        from mathutils.kdtree import KDTree
        source=np.load(root/'fitted.npy').reshape(-1,3)
        kd=KDTree(len(source))
        for k,v in enumerate(source):kd.insert(v,k)
        kd.balance()
        matches=[kd.find(pt) for pt in pts]
        assert max(hit[2] for hit in matches)<2e-6
        weld=np.array([hit[1] for hit in matches])
        print('Welded',len(np.unique(weld)),flush=True)
        faces=weld[triangles]
        grid=np.load(root/'grid.npy')[faces]
        u,v=grid.min(axis=1).astype(int).T
        base=u*79+v
        du=grid[:,:,0]-u[:,None]
        dv=grid[:,:,1]-v[:,None]
        weights=np.stack([(1-du)*(1-dv),(1-du)*dv,du*dv,du*(1-dv)],axis=-1)
        target=np.einsum('ijk,ikl->ijl',weights,np.load(root/'loom.npy').reshape(-1,4,2)[u*78+v])
        print('Export UV error',np.abs(target-uv).max())
        assert np.abs(target-uv).max()<2e-6
        tree=trees[obj.name]
        crossing=[(i,j) for i,j in tree.overlap(tree) if i<j and not set(faces[i])&set(faces[j])]
        print('Self intersections',len(crossing),crossing[:4])
        assert len(np.unique(weld))==len(source) and not crossing
assert total==138617+80*51
for name,b in trees.items():
    if name!='Saree':
        print('Cloth vs',name,len(b.overlap(trees['Saree'])))
        hits=b.overlap(trees['Saree'])
        # The upper lip turns into the bodice. Fail any contact outside it.
        if hits:
            assert name.startswith('Back panel seam') or name=='Fitted high collar blouse'
            ids=base[[j for _,j in hits]]
            assert np.all((ids%79==0)&(ids//79>=64)&(ids//79<=194))
            if name=='Fitted high collar blouse':
                assert set(range(66,191))<=set(ids//79)
sys.path.insert(0,str(Path(__file__).parent))
from exposure import measure
measure(obs,'decoded.npz')
print('Total',total,'size',dest.stat().st_size,'meshes',len(obs),flush=True)
