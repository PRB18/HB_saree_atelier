"""Re-fit the two shoulder caps and pin the existing pallu without changing its UVs."""
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree


def smooth(x):
    t = np.clip(x, 0, 1)
    return t*t*(3-2*t)


def blur(p, passes, axis=0):
    a = p.swapaxes(axis, 0)
    for _ in range(passes):
        a = np.concatenate([a[:1], .25*(a[:-2]+2*a[1:-1]+a[2:]), a[-1:]])
    return a.swapaxes(axis, 0)


def vertices(ob):
    # The drafting dimensions below are in millimetres.
    return np.array([v.co[:] for v in ob.data.vertices])*1000


def update(ob, q):
    ob.data.vertices.foreach_set('co', (q*.001).astype('f').ravel())
    ob.data.update()


def surface(ob):
    return BVHTree.FromPolygons(vertices(ob), [t.vertices[:] for t in ob.data.loop_triangles],
                                all_triangles=True)


def contour(shell, sign, stations):
    # A diagonal section sees both the falling shoulder and the sleeve head.
    heights = []
    for u in stations:
        hits = (shell.ray_cast((sign*(u+150), y, 1790), (-sign, 0, -1))[0]
                for y in range(-72, 81, 2))
        heights.append(max(hit.z for hit in hits if hit))
    return np.array(heights)


def shoulders(top, seam):
    # Parametrise the common outline by u = |x| + 1640 - z. Work normal
    # to the outline in this chart so even the near-vertical cap is smooth.
    arc = np.array([[68,1659], [90,1644], [103,1637], [123,1630],
                    [145,1623], [162,1616], [176,1607], [186,1596],
                    [194,1581], [200,1562], [206,1536], [213,1500],
                    [218,1465], [228,1430], [239,1400]])
    stations = np.arange(60, 450, 2)
    target = blur(np.interp(stations, arc[:,0]+1640-arc[:,1], arc[:,1]), 18)
    shell = surface(top)
    offsets = [blur(target-contour(shell, sign, stations), 4) for sign in (-1, 1)]
    for ob in [top, seam]:
        q = vertices(ob)
        x,y,z = q.T
        u = abs(x)+1640-z
        for sign, offset in zip((-1,1), offsets):
            w = smooth((sign*x-89)/28)*smooth((z-1398)/109)
            # Leave the original inner sleeve and underarm joins in place.
            sleeve = smooth((sign*x + .6*(z-1480)-169)/68)
            crown = smooth((sign*x+z-1656)/79)
            w *= sleeve + smooth((z-1505)/54)*(crown-sleeve)
            shift = np.interp(np.minimum(u,363), stations, offset)*w
            x += sign*shift
            z += shift
        update(ob, q)
    shell = surface(top)
    sample = stations[(stations>=116)&(stations<340)]
    error = np.abs(contour(shell, 1, sample)-contour(shell, -1, sample)).max()
    print('Maximum shoulder difference (mm)', error)
    assert error < 1
    return shell


def drape(cloth, shell, collar):
    q = vertices(cloth)
    cloth_grid = q[:369*79].reshape(369,79,3)
    # The two selvedges and a central thread follow the shoulder over its
    # crown. Ease the original bias back in on the chest and behind the arm.
    r = np.arange(251, 286)
    j = np.arange(79)
    original = cloth_grid[r]
    guides = [251,255,258,261,263,265,267,269,270,271,272,273,275,277,280,283,285]
    def path(points):
        return blur(np.column_stack([np.interp(r, guides, col) for col in np.array(points).T]), 2)
    inside = path([
        [50,-76,1604],[60,-65,1615],[71,-54,1619],[81,-44,1625],
        [88,-36,1629],[94,-26,1633],[100,-13,1637],[104,4,1639],
        [105,15,1640],[106,29,1638],[106,43,1634],[106,56,1627],
        [105,78,1609],[104,96,1586],[106,103,1546],[111,99,1493],[111,95,1457]])
    middle = path([
        [122,-199,1451],[137,-166,1494],[139,-137,1528],[137,-100,1563],
        [140,-75,1584],[143,-55,1602],[145,-33,1616],[147,-7,1625],
        [148,9,1627],[149,25,1626],[150,41,1622],[151,55,1614],
        [152,78,1594],[157,91,1560],[169,94,1508],[178,88,1456],[180,83,1423]])
    outside = path([
        [133,-109,1275],[160,-115,1352],[171,-120,1413],[177,-111,1476],
        [181,-97,1515],[184,-78,1550],[185,-48,1579],[186,-14,1596],
        [187,4,1599],[188,22,1597],[189,38,1591],[191,50,1580],
        [196,66,1552],[205,71,1519],[226,66,1465],[252,51,1414],[261,41,1381]])
    t = np.interp(j, [0,5,73,78], [0,.174,.82,1])[None,:,None]
    pin = ((1-t)*inside[:,None] + t*outside[:,None] +
           4*t*(1-t)*(middle-.5*(inside+outside))[:,None])
    # Ease the inner border into the pin before the outer edge arrives.
    w = smooth((r-254)/9)*smooth((285-r)/10)
    edge = smooth((r-251)/8)*smooth((285-r)/10)
    weight = w[:,None]+(edge-w)[:,None]*smooth((8-j)/8)
    weight *= smooth((original[:,:,2]-1420)/86)
    pin[:,:,1] += np.interp(r,[251,255,259,263,267,271,285],[0,24,21,10,3,0,0])[:,None]*np.interp(j,[0,5,19,39,78],[0,1,.47,0,0])
    panel = original + weight[:,:,None]*(pin-original)
    ease = smooth((r-253)/6)*smooth((267-r)/6)
    panel += (ease[:,None]*smooth((original[:,:,2]-1430)/80))[:,:,None]*(blur(blur(panel,6,1),4)-panel)
    # Match both end tangents along the front of the inner border.
    a = (r[:19]-251)[:,None]/18
    edge_curve = ((1-a)**3*original[0,0]+3*(1-a)**2*a*[63,-56,1631]+
                  3*(1-a)*a**2*[95,-40,1636]+a**3*panel[18,0])
    panel[:19] += (edge_curve-panel[:19,0])[:,None]*smooth((7-j)/7)[None,:,None]
    panel += (smooth((r-251)/6)*smooth((271-r)/5))[:,None,None]*smooth((15-j)/11)[None,:,None]*(blur(panel,4)-panel)
    panel[:,:,2] -= np.interp(r,[251,258,264,267,270,273,277,285],[0,0,3,4,2,3,2,0])[:,None]*w[:,None]*np.sin(np.pi*t[0,:,0])
    seat = np.exp(-((r-270)/3)**2)[:,None]*smooth(j/5)*smooth((52-j)/19)
    panel[:,:,2] -= 2.3*seat
    # Lift smoothly where the loft meets the fitted cap or collar stand.
    along = np.gradient(panel,axis=0)
    across = np.gradient(panel,axis=1)
    normal = np.cross(across,along)
    normal /= np.linalg.norm(normal,axis=2,keepdims=True)
    normal = blur(blur(normal,4,1),1)
    lift = np.zeros(panel.shape[:2])
    for i,k in np.ndindex(lift.shape):
        if 256 <= r[i] <= 280:
            n = normal[i,k]
            for bvh in (shell,collar):
                pt = bvh.ray_cast(panel[i,k]+30*n,-n,40)[0]
                if pt:
                    lift[i,k] = max(lift[i,k], np.dot(np.array(pt)-panel[i,k],n)+1.5)
    for _ in range(5):
        lift = np.maximum(lift,blur(blur(lift,4,1),2))
    panel += normal*blur(blur(lift,2,1),1)[:,:,None]
    # Five pressed pleats between the borders. Each broad face has a low,
    # rounded return. Keep the two woven border strips out of the folds.
    phase = np.interp(j,[5,19,33,47,60,73],np.arange(6))
    height = np.interp(phase%1, [0,.07,.18,.38,.59,.74,.83,.91,1],
                      [0,.08,.4,.74,.91,.98,.81,.31,0])
    depth = np.interp(r,[251,258,263,269,272,278,285],[0,4.25,3.4,.77,.87,3.55,0])
    panel += normal*(height[None,:]*depth[:,None]*weight)[:,:,None]
    panel += (smooth((r-265)/4)*smooth((275-r)/4))[:,None,None]*(blur(panel,2,1)-panel)
    cloth_grid[r] = panel
    update(cloth,q)


def intersections(ob):
    mesh = surface(ob)
    tri = np.array([t.vertices[:] for t in ob.data.loop_triangles])
    return {(i,j) for i,j in mesh.overlap(mesh) if i<j and not set(tri[i])&set(tri[j])}


def glb_signature(path):
    raw = path.read_bytes()
    n = int.from_bytes(raw[12:16], 'little')
    spec = json.loads(raw[20:20+n])
    assert {'KHR_draco_mesh_compression', 'EXT_texture_webp'} <= set(spec['extensionsRequired'])
    images = []
    for im in spec['images']:
        v = spec['bufferViews'][im['bufferView']]
        start = 28+n+v.get('byteOffset', 0)
        images.append(raw[start:start+v['byteLength']])
    return images, spec['materials'], spec['textures'], spec['nodes']


def verify(path, source):
    # Reimport the actual compressed product and weld the UV seams for
    # intersection checks. Draco may reorder or duplicate spatial vertices.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    objects = bpy.context.scene.objects
    assert len(objects)==8 and not bpy.data.actions
    points, faces = [], []
    for ob in sorted(objects, key=lambda o: o.name!='Saree'):
        assert len(ob.data.uv_layers)==2
        p = np.array([ob.matrix_world@v.co for v in ob.data.vertices])
        tri = np.array([t.vertices[:] for t in ob.data.loop_triangles])
        if ob.name=='Saree':
            kd = KDTree(len(source))
            for i,v in enumerate(source):
                kd.insert(v,i)
            kd.balance()
            match = [kd.find(v) for v in p]
            assert max(v[2] for v in match)<2e-6
            idx = np.array([v[1] for v in match])
            assert len(np.unique(idx))==len(source)
            assert abs(p[:,2].min())<1e-5
            grid = idx[tri]
            silk = BVHTree.FromPolygons(p,tri,all_triangles=True)
            assert all(set(grid[i])&set(grid[j]) for i,j in silk.overlap(silk) if i<j)
            uv = np.array([v.uv[:] for v in ob.data.uv_layers[0].data]).reshape(-1,3,2)
            assert np.all(np.linalg.det(uv[:,1:]-uv[:,:1])>0)
            cloth_points = p
        else:
            body = BVHTree.FromPolygons(p,tri,all_triangles=True)
            # Only the existing tucked waist edge may cross the bodice.
            for i,_ in silk.overlap(body):
                u,v = divmod(int(grid[i].min()),79)
                assert 64<=u<=194 and v==0, (ob.name,u,v)
        faces.extend((tri+len(points)).tolist())
        points.extend(p.tolist())
    assert len(faces)==142697
    print('Decoded bounds (m)', np.min(points,0), np.max(points,0))
    print('Meshes', len(objects), 'triangles', len(faces), 'bytes', path.stat().st_size)
    from exposure import check_tuck
    check_tuck(BVHTree.FromPolygons(points,faces,all_triangles=True),cloth_points)


def main():
    root = Path(os.environ['FIG'])
    out = Path(__file__).resolve().parents[2]/'studies/hbfall'
    # This is a one-time adjustment to the original pressed mesh.
    digest = hashlib.sha256(Path(bpy.data.filepath).read_bytes()).hexdigest()
    assert digest=='9ea2331033526eb4ab42dce01dcb52bb43b586a9bc50d339993eb0f33a3772e7', 'Load the 3d9c924 Nivi.blend'
    objects = bpy.context.scene.objects
    top = objects['Fitted high collar blouse']
    cloth = objects['Saree']
    before = intersections(top)
    shell = shoulders(top, objects['Shoulder seam'])
    drape(cloth, shell, surface(objects['Mandarin stand']))
    assert intersections(top)==before and not intersections(cloth)
    source = vertices(cloth)*.001
    np.save(root/'fitted.npy',source)

    bpy.context.preferences.filepaths.file_preview_type='NONE'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'Nivi.blend'),compress=True,relative_remap=False)
    for name,compressed in [('Nivi-uncompressed.glb',False), ('geometry.glb',True)]:
        result = bpy.ops.export_scene.gltf(
            filepath=str(root/name), export_format='GLB', use_selection=True,
            export_texcoords=True, export_normals=True, export_yup=True, export_animations=False,
            export_extras=True, export_cameras=False, export_lights=False, export_image_format='AUTO',
            export_draco_mesh_compression_enable=compressed, export_draco_mesh_compression_level=10,
            export_draco_position_quantization=21, export_draco_texcoord_quantization=20,
            export_draco_normal_quantization=14)
        assert 'FINISHED' in result
    tool = Path(__file__).resolve().parent
    sys.path.insert(0, str(tool))
    dest = root/'Nivi.glb'
    subprocess.run([os.getenv('PYTHON_BIN','python'),'-I',str(tool/'webp.py'),
                    str(root/'geometry.glb'),str(dest)],check=True)
    assert glb_signature(dest)==glb_signature(root/'Before.glb')
    verify(dest, source)
    for name in ['Nivi.blend','Nivi.glb','Nivi-uncompressed.glb']:
        (out/name).write_bytes((root/name).read_bytes())


if __name__ == '__main__':
    main()
