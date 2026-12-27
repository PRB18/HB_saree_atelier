"""Length error on visible and occluded triangles across the review cameras."""
import bpy,math,os,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
root=Path(os.environ['FIG'])
def measure(obs,outfile):
    points=[]
    faces=[]
    count=0
    for o in sorted(obs,key=lambda o:o.name!='Saree'):
        m=o.data
        p=np.array([o.matrix_world@v.co for v in m.vertices])
        f=np.array([t.vertices[:] for t in m.loop_triangles])
        if o.name=='Saree':
            xyz=p[f]
            idx=np.array([t.loops[:] for t in m.loop_triangles])
            uv=np.array([a.uv[:] for a in m.uv_layers[0].data])[idx]
            slots=np.array([t.material_index for t in m.loop_triangles])
        points.extend(p.tolist())
        faces.extend((f+count).tolist())
        count+=len(p)
    bvh=BVHTree.FromPolygons(points,faces,all_triangles=True)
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
