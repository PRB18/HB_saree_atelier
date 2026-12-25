"""Settle the two-corner Blender Cloth sample at higher warp stiffness.
Minimize the incremental energy of a woven grid under gravity and air load.
Lengths in metres, forces in newtons. No geometric target, except the grips.
"""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['MKL_NUM_THREADS']='1'
import numpy as np,sys
from pathlib import Path
from scipy.optimize import minimize
from scipy.ndimage import gaussian_filter
from scipy import sparse
from scipy.interpolate import RectBivariateSpline
args=sys.argv[1:]
folder=Path('qa-output')/args[0]
p=np.load(folder/('f'+args[1]+'.npy')).astype('d')
key=args[2]
wind,bend,shear,dt=map(float,args[3:7])
pins=p[[0,-1],0].copy()
p=gaussian_filter(p,(.95,.95,0))
p[[0,-1],0]=pins
def solve(p,warp,bend,shear,dt,iters):
 n,m=p.shape[:2]
 h=5.5/(n-1);w=1.15/(m-1)
 ids=np.arange(n*m).reshape(n,m)
 def diff(pairs,coeff):
  a=np.stack([q.ravel() for q in pairs],axis=1)
  return sparse.csr_matrix((np.tile(coeff,len(a)),a.ravel(),np.arange(len(a)+1)*len(pairs)),shape=(len(a),n*m))
 rows=[];weights=[];lens=[];curvature=[]
 pattern=np.stack([h*np.indices((n,m))[0],w*np.indices((n,m))[1]],axis=-1)
 for arr,k in [(ids,warp),(ids.T,warp),(ids[:,:-1],shear),(ids[:,::-1][:,:-1],shear)]:
  if k==shear:
   other=ids[:,1:] if arr[0,0]==0 else ids[:,::-1][:,1:]
   mat=diff([arr[:-1],other[1:]],[-1,1])
  else:
   mat=diff([arr[:-1],arr[1:]],[-1,1])
   curvature.append(diff([arr[:-2],arr[1:-1],arr[2:]],[1,-2,1]))
  rows.append(mat);weights.append(np.full(mat.shape[0],k))
  lens.append(np.linalg.norm(mat@pattern.reshape(-1,2),axis=1))
 D=sparse.vstack(rows).tocsr();B=sparse.vstack(curvature).tocsr()
 k=np.concatenate(weights)
 rest=np.concatenate(lens)
 mass=np.ones((n,m));mass[[0,-1],:]*=.5;mass[:,[0,-1]]*=.5
 # Pallu/end panel and selvedges contain additional thread.
 mass[:round(.8/h)]*=1.23;mass[:,[0,-1]]*=1.12
 mass*=.84/mass.sum()
 mass=mass.reshape(-1,1)
 start=p.reshape(-1,3)
 # Backward Euler from the released configuration with dissipative drag.
 grav=np.array([0,wind,-9.81])
 stiffness=mass/dt**2
 K=(B.T@B)*(bend/(w*h))
 fixed=[0,(n-1)*m]
 def energy(q):
  a=q.reshape(-1,3)
  r=D@a
  length=np.sqrt(np.einsum('ij,ij->i',r,r))
  diff=length-rest
  forces=k*diff
  curv=K@a
  elastic=.5*(forces@diff+np.sum(curv*a))
  grad=D.T@(r*(forces/length)[:,None])+curv
  delta=a-start
  e=elastic+np.sum(delta*(.5*stiffness*delta-mass*grav))
  grad+=stiffness*delta-mass*grav
  grad[fixed]=0
  return e,grad.ravel()
 result=minimize(energy,start.ravel(),jac=True,method='L-BFGS-B',options={'maxiter':iters,'ftol':1e-13,'maxcor':10})
 q=result.x.reshape(n,m,3)
 assert np.allclose(q[[0,-1],0],pins)
 strain=np.linalg.norm(D@result.x.reshape(-1,3),axis=1)/rest
 cut=sum(len(a) for a in weights[:2])
 print(key,warp,result.nit,result.fun,'bounds',np.round(np.ptp(q,axis=(0,1)),4),'strain',np.quantile(strain[:cut],[0,.5,1]),'bias',np.quantile(strain[cut:],[0,.5,1]),flush=True)
 return q
p=solve(p,450,bend,shear,dt,680)
p=solve(p,2400,bend,shear*2,.12,540)
np.save(folder/(key+'.npy'),p)
if len(args)>7:
 n,m=p.shape[:2]
 a,b=np.arange(n),np.arange(m)
 p=np.stack([RectBivariateSpline(a,b,q)(np.arange(2*n-1)/2,np.arange(2*m-1)/2) for q in p.transpose(2,0,1)],-1)
 p=solve(p,6200,bend,shear*3,.056,430)
 np.save(folder/(key+'Hi.npy'),p)
