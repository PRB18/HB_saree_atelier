"""Read the shipped Draco GLB and integrate strips over the mesh, in mm.
blender -b --factory-startup --python-exit-code 1 -P tools/measure-borders.py
"""
from pathlib import Path
import bpy
import numpy as np

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(__file__).resolve().parents[1]/'assets'/'flight.glb'))
obj=bpy.data.objects['Flight']
mesh=obj.data
uv=np.array([loop.uv[:] for loop in mesh.uv_layers[0].data]).reshape(-1,3,2)*[5500,1150]
xyz=np.array([(obj.matrix_world@mesh.vertices[loop.vertex_index].co)[:] for loop in mesh.loops]).reshape(-1,3,3)*1000
face=np.array([loop.uv.y for loop in mesh.uv_layers[1].data]).reshape(-1,3)>.5
assert abs(uv.min())<.01 and np.allclose(uv.max((0,1)),[5500,1150],atol=.01)

def distances(axis,station):
    # Clip every crossing triangle by a constant U or V line. Its affine
    # transform gives a constant ratio of surface mm to chart mm along it.
    u=uv[:,:,axis]
    seen=(u.min(1)<=station)&(station<u.max(1))
    i,j=np.nonzero((u[seen]<=station)!=(np.roll(u[seen],-1,axis=1)<=station))
    i=np.flatnonzero(seen)[i]
    k=(j+1)%3
    t=(station-u[i,j])/(u[i,k]-u[i,j])
    v=uv[:,:,1-axis]
    hit=(v[i,j]+t*(v[i,k]-v[i,j])).reshape(-1,2)
    a=hit.min(1)
    b=hit.max(1)
    point=(xyz[i,j]+t[:,None]*(xyz[i,k]-xyz[i,j])).reshape(-1,2,3)
    mm=np.linalg.norm(point[:,0]-point[:,1],axis=1)
    side=face[i[::2]].all(1)
    def measure(lo,hi):
        widths=np.maximum(0,np.minimum(b,hi)-np.maximum(a,lo))
        ratios=np.divide(mm,b-a,out=np.zeros_like(mm),where=b-a>1e-7)
        for active in (side,~side):
            assert abs(widths[active].sum()-(hi-lo))<.02
            yield widths[active]@ratios[active]
    return measure

def report(name,nominal,points):
    a=np.asarray(points)
    print(name,nominal,'mm',a.size,'samples | min mean max',np.round([a.min(),a.mean(),a.max()],5),
          'max error',round(float(abs(a-nominal).max()),5))
    assert abs(a-nominal).max()<.25

long=[distances(0,5500*(i+.5)/108) for i in range(108)]
end=[distances(1,166+818*(i+.5)/46) for i in range(46)]
for w in [47,106,166]:
    report('long',w,[d for sample in long for lo in (0,1150-w) for d in sample(lo,lo+w)])
for w in [24,40,68,86,120,140]:
    report('end frame',w,[d for sample in end for d in sample(0,w)])
report('transition',52,[d for sample in end for d in sample(744,796)])
report('pallu',796,[d for sample in end for d in sample(0,796)])
