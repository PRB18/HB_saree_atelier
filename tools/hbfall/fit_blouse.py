"""Replace only Nivi's upper fitting, using the original compressed-release source."""
from pathlib import Path
import os, sys, subprocess, hashlib

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

root = Path(os.environ['FIG'])
tools = Path(__file__).resolve().parent
scene = bpy.context.scene
skirt = scene.objects['Saree']
bpy.context.preferences.filepaths.file_preview_type = 'NONE'
bpy.context.preferences.filepaths.save_version = 0


def select(ob):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)


def add(name, points, tris, slots, chart, labels=None, woven=None):
    m = bpy.data.meshes.new(name)
    m.from_pydata(points.tolist(),[],tris.tolist())
    assert not m.validate()
    m.update()
    o = bpy.data.objects.new(name,m)
    scene.collection.objects.link(o)
    for slot in slots:
        m.materials.append(bpy.data.materials[slot])
    if labels is not None and len(slots)>1:
        m.polygons.foreach_set('material_index',labels.astype('i'))
    m.polygons.foreach_set('use_smooth',np.ones(len(tris),dtype=bool))
    select(o)
    m.uv_layers.new(name='Loom')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=.84,island_margin=.007,area_weight=.28,scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    loom = m.uv_layers['Loom']
    uv = np.array([d.uv[:] for d in loom.data])
    bake = m.uv_layers.new(name='Bake')
    lo,size = chart
    bake.uv.foreach_set('vector',(lo+uv*size).astype('f').ravel())
    if woven is not None:
        # A periodic binding with a whole number of repeats around each cut.
        # glTF flips V during export.
        data = uv.reshape(-1,3,2)
        sel = labels[:len(woven)]
        data[:len(sel)][sel] = woven[sel]
        m.uv_layers['Loom'].uv.foreach_set('vector',uv.astype('f').ravel())
    m.uv_layers.active_index = 0
    m.uv_layers[0].active_render = True
    return o


def stitches(p,faces,hem):
    b = BVHTree.FromPolygons(p,faces,all_triangles=True)
    pts,tri = [],[]
    def cord(path,radius,closed=False):
        q = np.array(path)
        if len(q)<3:
            return
        tangent = np.gradient(q,axis=0)
        normal = np.array([b.find_nearest(v)[1][:] for v in q])
        cross = np.cross(normal,tangent)
        cross /= np.maximum(1.e-8,np.linalg.norm(cross,axis=1,keepdims=True))
        count = 4
        for j,(v,n,u) in enumerate(zip(q,normal,cross)):
            r = radius if closed else radius*min(1,.18+j/4,.18+(len(q)-1-j)/4)
            a = len(pts)
            for k in range(count):
                theta = k*2*np.pi/count
                pts.append(v+r*(n*(.70*np.cos(theta)-.06)+u*np.sin(theta)))
                if j>0 or closed:
                    prev = a-count if j else a+(len(q)-1)*count
                    h = (k+1)%count
                    tri.extend([(prev+k,prev+h,a+k),(a+k,prev+h,a+h)])
            if not closed and j in (0,len(q)-1):
                for k in range(1,count-1):
                    f = (a,a+k,a+k+1)
                    tri.append(f[::-1] if j==0 else f)
    def trace(seq,direction,r):
        line = []
        for pt in seq:
            hit = b.ray_cast(pt,direction)[0]
            if hit and (not line or np.linalg.norm(np.array(hit)-line[-1])<.012):
                line.append(np.array(hit))
        cord(line,r)
    for sign in [-1,1]:
        # Continuous princess lines from the armscye, over the bust apex,
        # through the waist. Stop short of the folded lower edge.
        trace([(sign*(.068+.016*np.sin(h*2.7)+.055*h**5),-.22,1.321+.226*h)
               for h in np.linspace(0,1,76)],(0,1,0),.00133)
        trace([(sign*(.081+.032*h**.8),.19,1.321+.215*h)
               for h in np.linspace(0,1,56)],(0,-1,0),.00105)
        trace([(sign*x,-.021-.012*(x-.10)/.08,1.75)
               for x in np.linspace(.111,.18,25)],(0,0,-1),.001)
        trace([(sign*.158,-.020-.005*h,1.32+.123*h)
               for h in np.linspace(0,1,30)],(-sign,0,0),.00115)
    cord(p[hem],.0015,True)
    hemline = [b.find_nearest(pt+[0,0,.005])[0][:] for pt in p[hem]]
    cord(hemline,.00079,True)
    return add('Tailoring seams',np.array(pts),np.array(tri),['blouse_body'],((.007,.008),(.46,.019)))


def prepare():
    source = Path(bpy.data.filepath).read_bytes()
    expected = subprocess.check_output(['git','rev-parse','b9b58bb:studies/hbfall/Nivi.blend'],cwd=tools).decode().strip()
    assert hashlib.sha1(f'blob {len(source)}\0'.encode()+source).hexdigest()==expected
    for ob in list(scene.objects):
        if ob.type!='MESH' or ob.name=='Floor':
            continue
        tri = np.array([f.vertices[:] for f in ob.data.loop_triangles])
        p = np.array([v.co[:] for v in ob.data.vertices])
        np.savez(root/(ob.name+'.npz'),p=p,t=tri)
        if ob!=skirt:
            bpy.data.objects.remove(ob,do_unlink=True)
    subprocess.run([os.getenv('PYTHON_BIN','python'),'-I',str(tools/'blouse.py')],check=True)
    s = np.load(root/'porcelain.npz')
    a = np.load(root/'blouse.npz')
    add('Porcelain form',s['p'],s['t'],['mannequin_body'],((.547,.034),(.445,.171)))
    add('Scoop blouse',a['p'],a['t'],['blouse_body','blouse_trim'],
        ((.007,.034),(.532,.171)),a['m'],a['uv'])
    stitches(a['p'],a['t'][:int(a['outer'])],a['hem'])
    sys.path.insert(0,str(tools))
    from embellish import paisleys,dori
    for slot,base in [('blouse_embroidery','blouse_trim'),('blouse_tassels','blouse_body')]:
        mat = bpy.data.materials[base].copy()
        mat.name = slot
    front = a['t'][:int(a['outer'])]
    paisleys(a['p'],front,add)
    dori(a['p'],front,s,add)
    print('Triangle totals',[(o.name,len(o.data.loop_triangles)) for o in scene.objects if o.type=='MESH'])
    bpy.context.view_layer.objects.active = skirt
    for o in scene.objects:
        o.select_set(o.type=='MESH' and o.name!='Floor')
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'Fitting.blend'),compress=True,relative_remap=False)


if __name__=='__main__':
    prepare()
