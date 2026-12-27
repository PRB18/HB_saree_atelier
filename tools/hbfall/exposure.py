"""Length error on visible and occluded triangles across the review cameras."""
import bpy,math,os,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
root=Path(os.environ['FIG'])
def check_tuck(bvh, points):
    """Probe the hidden lip of the decoded waist from 72 azimuths and five heights."""
    from mathutils.kdtree import KDTree
    source=np.load(root/'fitted.npy').reshape(-1,3)
    kd=KDTree(len(source))
    for k,v in enumerate(source):
        kd.insert(v,k)
    kd.balance()
    grid=np.full_like(source,np.nan)
    grid[[kd.find(pt)[1] for pt in points]]=points
    assert np.isfinite(grid).all()
    # Inset by 0.2% of one row, then sample each segment near both ends
    # and the midpoint. Stop ten micrometres short of the fabric itself.
    q=grid[:369*79].reshape(369,79,3)
    edge=.998*q[:191,0]+.002*q[:191,1]
    samples=np.concatenate([(1-t)*edge[:-1]+t*edge[1:] for t in (.05,.5,.95)])
    for deg in range(0,360,5):
        a=math.radians(deg)
        for z in (.60,1.20,1.75,2.60,4.):
            eye=Vector((1.66*math.sin(a),-1.66*math.cos(a),z))
            for k,pt in enumerate(samples):
                ray=Vector(pt)-eye
                assert bvh.ray_cast(eye,ray,ray.length-1e-5)[0] is not None, (deg,z,k%190)
    print('360 waist viewpoints, no exposed top samples')

def measure(obs,outfile):
    points=[]
    faces=[]
    count=0
    for o in sorted(obs,key=lambda o:o.name!='Saree'):
        m=o.data
        p=np.array([o.matrix_world@v.co for v in m.vertices])
        f=np.array([t.vertices[:] for t in m.loop_triangles])
        if o.name=='Saree':
            cloth_points=p
            xyz=p[f]
            idx=np.array([t.loops[:] for t in m.loop_triangles])
            uv=np.array([a.uv[:] for a in m.uv_layers[0].data])[idx]
            slots=np.array([t.material_index for t in m.loop_triangles])
        points.extend(p.tolist())
        faces.extend((f+count).tolist())
        count+=len(p)
    bvh=BVHTree.FromPolygons(points,faces,all_triangles=True)
    if outfile=='decoded.npz':
        check_tuck(bvh,cloth_points)
    seen=np.zeros(len(xyz),bool)
    samples=[xyz.mean(axis=1)]+[.6*xyz[:,i]+.4*xyz.mean(axis=1) for i in range(3)]
    for deg in [0,45,90,-90,180,30]:
        a=math.radians(deg)
        eye=Vector((.151+4.23*math.sin(a),.058-4.23*math.cos(a),1.224))
        for q in samples:
            for k in np.flatnonzero(~seen):
                ray=Vector(q[k])-eye
                if bvh.ray_cast(eye,ray)[2]==k:seen[k]=True
    print('exposed faces',seen.sum(),flush=True)
    np.savez(root/outfile,xyz=xyz,uv=uv,seen=seen,slots=slots)
if __name__=='__main__':
    measure([o for o in bpy.context.scene.objects if o.type=='MESH' and o.name!='Floor'],'reference.npz')
