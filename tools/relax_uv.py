"""Relax the rectangular loom coordinates on a *fixed* settled cloth.
The four selvedges are pinned to the 5.50 by 1.15 m rectangle. Vertices
are free to slide along their edge. The inner map is relaxed by the real
edge lengths, including both diagonals. Reject changes that invert UVs.
"""
from pathlib import Path
import bpy,numpy as np,sys
dest=Path(bpy.data.filepath).parent.parent/sys.argv[-1]
dest.mkdir(exist_ok=True)
saree=bpy.data.objects['Saree']
mesh=saree.data
p=np.array([v.co[:] for v in mesh.vertices]).reshape(331,61,3)
W,H=5.5,1.15
dims=np.array([W,H])
base=np.moveaxis(np.indices((331,61)),0,-1)*dims/[330,60]
edges=[(np.s_[:-1,:],np.s_[1:,:]),(np.s_[:,:-1],np.s_[:,1:]),
       (np.s_[:-1,:-1],np.s_[1:,1:]),(np.s_[1:,:-1],np.s_[:-1,1:])]
def length(v):
 return np.sqrt(np.einsum('ijk,ijk->ij',v,v))
target=[length(p[b]-p[a]) for a,b in edges]
def report(uv):
 for (a,b),t in zip(edges[:2],target):
  ratio=t/length(uv[b]-uv[a])
  print('Length ratio 5/50/95 percentiles',np.round(np.percentile(ratio,[5,50,95]),3))
def oriented(uv):
 # Every choice of diagonal in a quad must give two positive triangles.
 x,y=np.diff(uv,axis=0),np.diff(uv,axis=1)
 return min(np.min(u[:,:,0]*v[:,:,1]-u[:,:,1]*v[:,:,0]) for u in (x[:,1:],x[:,:-1]) for v in (y[1:],y[:-1]))
report(base)
uv=base.copy()
speed=np.zeros_like(base)
for i in range(140):
 grad=.004*(uv-base)
 for n,((a,b),t) in enumerate(zip(edges,target)):
  d=uv[b]-uv[a]
  diff=d*(1-t/np.maximum(length(d),1e-8))[:,:,None]
  diff*=1 if n<2 else .34
  grad[b]+=diff;grad[a]-=diff
 speed=.78*speed-.1*grad
 speed[[0,-1],:,0]=0;speed[:,[0,-1],1]=0
 uv+=speed
 # Keep the grid ordered along both directions. Nearby collapsed turns
 # absorb any strain rather than allowing a motif to be mirrored.
 for axis in (0,1):
  line=np.moveaxis(uv[:,:,axis],axis,0)
  h=dims[axis]/(len(line)-1)
  residual=h*.39-np.diff(line,axis=0)
  correction=.51*np.maximum(0,residual)
  line[1:-1]+=correction[:-1]-correction[1:]
# Locally back off at singular pleat tips only.
for i in range(20):
 if oriented(uv)>.00003:break
 a,b=np.diff(uv,axis=0),np.diff(uv,axis=1)
 flag=np.minimum.reduce([u[:,:,0]*v[:,:,1]-u[:,:,1]*v[:,:,0] for u in (a[:,1:],a[:,:-1]) for v in (b[1:],b[:-1])])<.000038
 mask=np.zeros(uv.shape[:2])
 for di in [0,1]:
  for dj in [0,1]:mask[di:di+330,dj:dj+60]+=flag
 for _ in range(6):
  mask[1:-1]+=.23*(mask[2:]+mask[:-2]-2*mask[1:-1])
  mask[:,1:-1]+=.23*(mask[:,2:]+mask[:,:-2]-2*mask[:,1:-1])
 uv+=(base-uv)*np.clip(mask,0,.38)[:,:,None]
while oriented(uv)<.00003:uv+=.08*(base-uv)
report(uv)
assert np.allclose(uv.min(axis=(0,1)),0) and np.allclose(uv.max(axis=(0,1)),dims)
print('UV area in metres squared, minimum signed cell determinant',W*H,oriented(uv))
uv=1-uv.reshape(-1,2)/dims
mesh.uv_layers.active.data.foreach_set('uv',uv[[l.vertex_index for l in mesh.loops]].astype('f').ravel())
mesh.update()
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'Clay.blend'),compress=True)
