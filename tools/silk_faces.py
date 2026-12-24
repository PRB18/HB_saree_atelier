"""Pair front and reverse triangles with a common, bounded offset field."""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
import numpy as np

def normal_field(v,t):
 # For a tight return a simple averaged normal can point behind one of
 # its incident triangles. Constrain the offset to their positive halfspaces.
 n=len(v)
 a,b,c=t.T
 normals=np.cross(v[b]-v[a],v[c]-v[a])
 normals/=np.linalg.norm(normals,axis=1)[:,None]
 dirs=np.zeros_like(v)
 for q in t.T:np.add.at(dirs,q,normals)
 dirs/=np.linalg.norm(dirs,axis=1)[:,None]
 idx=t.ravel()
 faces=np.repeat(normals,3,axis=0)
 for step in range(24):
  need=.075-np.einsum('ij,ij->i',dirs[idx],faces)
  adjust=need>1e-5
  if not adjust.any():break
  ids=idx[adjust]
  correction=np.zeros_like(dirs)
  np.add.at(correction,ids,faces[adjust]*need[adjust,None])
  ids,counts=np.unique(ids,return_counts=True)
  d=dirs[ids]+correction[ids]*(1.44/counts[:,None])
  dirs[ids]=d/np.maximum(1,np.linalg.norm(d,axis=1)[:,None])
 quality=np.einsum('ij,ij->i',dirs[idx],faces)
 print('Incidence',quality.min(),'inverted',sum(quality<0),'near',sum(quality<.015))
 return dirs,np.unique(idx[quality<.018])

def seat_folds(v,t):
 # Find the least change of the crease positions allowing both sides
 # to share one bisector at every turn. Only contact apices can move.
 from scipy.optimize import minimize
 dirs,ids=normal_field(v,t)
 if not len(ids):return v,dirs
 faces=t[np.isin(t,ids).any(axis=1)]
 ring=np.unique(faces)
 faces=t[np.isin(t,ring).any(axis=1)]
 area_ids=np.unique(faces)
 lut=np.zeros(len(v),int);lut[area_ids]=np.arange(len(area_ids))
 start=v[area_ids]*1000;dv=dirs[area_ids]
 mutable=np.isin(area_ids,ring)
 points=start.copy();ng=dv.copy()
 a,b,c=lut[faces].T
 def cost(param):
  m=param.reshape(-1,6)
  points[mutable]=start[mutable]+m[:,:3]
  ng[mutable]=dv[mutable]+m[:,3:]
  e=points[b]-points[a];f=points[c]-points[a]
  area=np.cross(e,f)
  length=np.linalg.norm(area,axis=1)
  n=area/length[:,None]
  align=np.zeros_like(n);grad=np.zeros_like(points);dg=np.zeros_like(points)
  val=0.
  for i in [a,b,c]:
   r=np.minimum(np.sum(n*ng[i],axis=1)-.049,0)
   val+=.5*r@r
   np.add.at(dg,i,n*r[:,None]);align+=r[:,None]*ng[i]
  deriv=(align-n*(align*n).sum(axis=1)[:,None])/length[:,None]
  g1=np.cross(f,deriv);g2=np.cross(deriv,e)
  np.add.at(grad,b,g1);np.add.at(grad,c,g2);np.add.at(grad,a,-g1-g2)
  norm=(ng**2).sum(axis=1)-.99
  val+=.002*(norm@norm)
  dg+=.008*ng*norm[:,None]
  reg=m*np.array([.0003]*3+[.00002]*3)
  val+=.5*np.sum(m*reg)
  return val,(np.column_stack([grad[mutable],dg[mutable]])+reg).ravel()
 r=minimize(cost,np.zeros(mutable.sum()*6),method='L-BFGS-B',jac=True,options={'maxiter':600,'ftol':1e-13,'gtol':1e-10})
 cost(r.x)
 v=v.copy();v[area_ids]=points/1000;dirs[area_ids]=ng
 dirs/=np.linalg.norm(dirs,axis=1)[:,None]
 print('Max apex change mm',np.linalg.norm(points-start,axis=1).max())
 return v,dirs

def paired(v,t,dirs):
 n=len(v)
 # Return the selvedges and short ends.
 d=.000076*dirs
 e=t[:,[0,1,1,2,2,0]].reshape(-1,2)
 _,start,count=np.unique(np.sort(e,axis=1),axis=0,return_index=True,return_counts=True)
 a,b=e[start[count==1]].T
 f=np.column_stack((b,a,a+n))
 h=np.column_stack((b,a+n,b+n))
 return np.vstack([v+d,v-d]),np.vstack((t,t[:,::-1]+n,f,h))

if __name__=='__main__':
 import sys
 from pathlib import Path
 root=Path('qa-output')/sys.argv[1]
 source=np.load(root/'surface.npz')
 v,t=source['v'],source['t']
 center,dirs=seat_folds(v,t)
 q,faces=paired(center,t,dirs)
 np.savez(root/'shell.npz',v=q,t=faces,center=center)
