"""Check the flat loom chart on the finished control cage. Run on Clay.blend."""
import bpy,numpy as np
fabric=bpy.data.objects['Saree'].data
assert len(fabric.vertices)==331*61
p=np.array([v.co[:] for v in fabric.vertices]).reshape(331,61,3)
indices=np.array([loop.vertex_index for loop in fabric.loops])
coords=np.array([loop.uv[:] for loop in fabric.uv_layers.active.data])
uv=np.empty((len(fabric.vertices),2))
uv[indices]=coords
assert np.allclose(uv[indices],coords),'Unexpected UV split at a material vertex'
q=(1-uv.reshape(331,61,2))*[5.5,1.15]
for axis,extent in enumerate((5.5,1.15)):
 plane=np.moveaxis(q[:,:,axis],axis,0)
 assert np.allclose(plane[0],0) and np.allclose(plane[-1],extent)
a,b=np.diff(q,axis=0),np.diff(q,axis=1)
det=min(np.min(u[:,:,0]*v[:,:,1]-u[:,:,1]*v[:,:,0]) for u in [a[:,1:],a[:,:-1]] for v in [b[1:],b[:-1]])
assert det>0, 'UV inversion'
print('One continuous 5.50 x 1.15 m chart. Minimum signed corner determinant',det)
for title,lo,hi in [('Inner wrap',0,66),('Pleats',66,132),('Hips',132,180),('Chest',180,234),('Pallu',234,330)]:
 for axis,name in enumerate(['warp','weft']):
  lengths=lambda a:np.linalg.norm(np.diff(a[lo:hi+1],axis=axis),axis=-1)
  ratios=lengths(p)/lengths(q)
  print(title,name,'length ratios, 5/50/95 percentiles',np.round(np.percentile(ratios,[5,50,95]),3))
