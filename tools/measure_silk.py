"""Measure the one-sided, subdivided, triangulated silk in physical units."""
import bpy,sys,numpy as np
from pathlib import Path

def extract(obj):
 # Evaluate exactly the surface exported before the reverse is added.
 disabled=[]
 for mod in obj.modifiers:
  if mod.type=='SOLIDIFY' and mod.show_viewport:
   mod.show_viewport=False;disabled.append(mod)
 tri=obj.modifiers.new('Metric triangulation','TRIANGULATE')
 bpy.context.view_layer.update()
 evaluated=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
 mesh=evaluated.to_mesh()
 v=np.array([a.co[:] for a in mesh.vertices])
 indices=np.array([a.vertex_index for a in mesh.loops])
 t=indices.reshape(-1,3)
 data=np.array([a.uv[:] for a in mesh.uv_layers.active.data])
 u=np.zeros((len(v),2));u[indices]=data
 assert np.allclose(data,u[indices])
 evaluated.to_mesh_clear()
 obj.modifiers.remove(tri)
 for mod in disabled:mod.show_viewport=True
 return v,t,u*[5.5,1.15]

def stats(v,t,uv):
 edges=np.unique(np.sort(t[:,[0,1,1,2,2,0]].reshape(-1,2),axis=1),axis=0)
 a,b=edges.T
 ratio=np.linalg.norm(v[a]-v[b],axis=1)/np.linalg.norm(uv[a]-uv[b],axis=1)
 lo,hi=np.min(uv,axis=0),np.max(uv,axis=0)
 print('Bounds',lo,hi)
 i,j,k=t.T
 ab=uv[j]-uv[i];ac=uv[k]-uv[i]
 det=ab[:,0]*ac[:,1]-ab[:,1]*ac[:,0]
 ar=np.linalg.norm(np.cross(v[j]-v[i],v[k]-v[i]),axis=1)
 print('Area: UV, draped, flipped',abs(det.sum())*.5,ar.sum()*.5,min((det<=0).sum(),(det>=0).sum()))
 print('All unique triangle edges',len(ratio),'min/max/avg',ratio.min(),ratio.max(),ratio.mean(),'avg absolute deviation',np.abs(ratio-1).mean())
 for name,left,right in [('All',0,5.5),('Front pleats',1.10,2.20),('Chest',3,3.70),('Shoulder',3.70,4.23),('Pallu',4.23,5.50)]:
  s=5.5-(uv[a,0]+uv[b,0])/2
  r=ratio[(s>=left)&(s<=right)]
  print(name,'p05/p50/p95',np.round(np.quantile(r,[.05,.5,.95]),4),'MAD',round(np.abs(r-1).mean(),4))
 return ratio

if __name__=='__main__':
 dest=Path(bpy.data.filepath).parent.parent/sys.argv[-1]
 dest.mkdir(exist_ok=True)
 obj=bpy.data.objects['Saree']
 if 'Cloth width m' in obj:
  # Count each physical edge once, omitting the parallel reverse and rim.
  mesh=obj.data
  coords=np.array([p.co[:] for p in mesh.vertices])
  v=np.mean(np.split(coords,2),axis=0)
  t=np.array([p.vertices[:] for p in mesh.polygons])
  t=t[t.max(axis=1)<len(v)]
  ids=np.array([l.vertex_index for l in mesh.loops])
  full=np.zeros((len(coords),2))
  full[ids]=np.array([a.uv[:] for a in mesh.uv_layers.active.data])
  u=full[:len(v)]*[5.5,1.15]
 else:
  v,t,u=extract(obj)
 stats(v,t,u)
 np.savez(dest/'surface.npz',v=v,t=t,uv=u)
