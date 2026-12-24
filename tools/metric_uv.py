"""Constrain a Blender stretch-relaxed chart to the real loom rectangle.

Run in system Python with NumPy and SciPy. Per triangle we alternate a
singular-value projection of the UV derivative with a sparse least-squares
integration. The endpoints and the boundary normals are exact constraints.
"""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['OMP_NUM_THREADS']='1'
import sys,numpy as np
from scipy import sparse
from scipy.sparse.linalg import factorized
from pathlib import Path
directory=Path('qa-output')/sys.argv[1]
source=np.load(directory/'surface.npz')
v,t,uv,free=[source[k] for k in ('v','t','uv','relaxed')]
# Use the neutral fibre of the final two-sided shell after crease seating.
v=np.load(directory/'shell.npz')['center']
n=len(v);m=len(t)
dims=np.array([5.5,1.15])
p=uv.copy()
fixed=(p==0)|(p==dims)
t=t[:,[0,2,1]]  # Winding is clockwise in the reference chart.
a,b,c=t.T
ab=v[b]-v[a];ac=v[c]-v[a]
norm=lambda d:np.linalg.norm(d,axis=1)
area=norm(np.cross(ab,ac))
l=norm(ab);h=area/l;q=np.sum(ab*ac,axis=1)/l**2
assert h.min()>1e-9
gx=np.column_stack([-1/l,1/l,np.zeros(m)])
gy=np.column_stack([(q-1)/h,-q/h,1/h])
# Differential of the piecewise affine chart, in orthonormal fabric axes.
D=sparse.csr_matrix((np.concatenate([gx,gy]).ravel(),np.tile(t.ravel(),2),np.arange(0,6*m+1,3)),shape=(2*m,n))
weight=np.maximum(area,1.5e-6)
# Weight acute triangles by their longest edge to avoid losing tucked tips.
weight=np.maximum(weight,.115*np.maximum(l*l,np.maximum(norm(ac)**2,norm(ab-ac)**2)))
# The inner, hidden turn can absorb more ease than the exposed face,
# but it remains continuous with the front fan and uses the same bounds.
distance=5.5-uv[t,0].mean(axis=1)
weight*=np.interp(distance,[0,.8,1.1,1.5,2.1,2.4,3.1,3.8,4.25,5.5],[.52,.58,.95,1.34,1.34,.98,.98,1.97,1.94,1.66])
B=D.T.multiply(np.tile(weight,2)).tocsr()
K=(B@D).tocsc()
# Anchor weakly near the old fabric coordinates to avoid bias drift.
k=.000002
L=K+k*sparse.eye(n,format='csc')
solvers=[]
for i in range(2):
 ix=~fixed[:,i]
 solvers.append(factorized(L[ix,:][:,ix].tocsc()))
prior=.86*uv+.14*free
rhs=k*prior-L@(p*fixed)
def project(u,low,high,penalty):
 # Express a 2D affine derivative as z -> alpha*z + beta*conj(z).
 j=u[:m];l=u[m:]
 a=(j[:,0]+l[:,1])*.5;b=(j[:,1]-l[:,0])*.5
 c=(j[:,0]-l[:,1])*.5;d=(j[:,1]+l[:,0])*.5
 x=np.sqrt(a*a+b*b);y=np.sqrt(c*c+d*d)
 largest=x+y;smallest=x-y
 def prox(r):
  # Smooth strain near unit scale and take increasingly strong steps
  # back inside the allowed range near a pleat tip or a collapsed hem.
  return 1+penalty*(np.clip(r,low,high)-r)
 s1=prox(largest);s2=prox(smallest)
 r=(s1+s2)*.5/np.maximum(x,1e-12);s=(s1-s2)*.5/np.maximum(y,1e-12)
 a*=r;b*=r;c*=s;d*=s
 return np.column_stack((np.r_[a+c,d-b],np.r_[b+d,a-c])),smallest,largest
def score(it,p,smallest,largest):
 r=np.r_[norm(ab)/norm(p[b]-p[a]),norm(ac)/norm(p[c]-p[a]),norm(v[b]-v[c])/norm(p[b]-p[c])]
 print(it,'flip',sum(smallest<=0),'J bounds',round(smallest.min(),3),round(largest.max(),3),'stretch',np.round([r.min(),r.max(),r.mean(),abs(r-1).mean()],4),flush=True)
 return abs(r-1).mean()+.018*r.max()-.125*r.min()
u=D@prior
best=1e8
for it in range(int(sys.argv[2]) if len(sys.argv)>2 else 50):
 penalty=0 if it<2 else (3 if it<12 else (12 if it<30 else 32))
 projected,small,large=project(u,.77,2.05,penalty)
 target=B@projected+rhs
 qp=p.copy()
 for i,solve in enumerate(solvers):
  ix=~fixed[:,i]
  qp[ix,i]=solve(target[ix,i])
 rate=1 if it<2 else 1.65/(1+penalty)
 p+=rate*(qp-p)
 u=D@p
 if it in [0,1,4,9] or (it+1)%10==0:
  _,small,large=project(u,.77,2.05,0)
  val=score(it,p,small,large)
  if small.min()>0 and val<best:
   best=val
   np.save(directory/'loom.npy',p)
assert best<1e8
# The least-squares step favours larger triangles. Redistribute strain
# around the smallest turnbacks too, with an orientation and area guard.
p=np.load(directory/'loom.npy')
ei,ej=np.unique(np.sort(t[:,[0,1,1,2,2,0]].reshape(-1,2),axis=1),axis=0).T
slen=norm(v[ei]-v[ej])
from scipy.optimize import minimize
# Minimize log stretch on a neighbourhood of the extremal edges with
# fixed outside values. A signed area barrier protects both windings.
base_ratio=slen/norm(p[ei]-p[ej])
bad=(base_ratio<.48)|(base_ratio>1.28)
active=np.zeros(n,bool);active[ei[bad]]=True;active[ej[bad]]=True
for _ in range(4):active[t[active[t].any(axis=1)]]=True
use=active[ei]|active[ej]
ea,eb=ei[use],ej[use]
ta,tb,tc=t[active[t].any(axis=1)].T
ids=np.unique(np.r_[ea,eb])
local=np.zeros(n,int);local[ids]=np.arange(len(ids))
ea,eb,ta,tb,tc=[local[ind] for ind in (ea,eb,ta,tb,tc)]
q=p[ids].copy()
mask=active[ids,None]&~fixed[ids]
def cross2(a,b):return a[:,0]*b[:,1]-a[:,1]*b[:,0]
ref=cross2(q[tb]-q[ta],q[tc]-q[ta])
assert ref.min()>0
def cost(y):
 q[mask]=y
 vec=q[eb]-q[ea]
 length=np.maximum(norm(vec),1e-9)
 r=slen[use]/length
 error=np.log(r/np.clip(r,.37,1.39))
 energy=(error**2+20*error**4).sum()
 grad=np.zeros_like(q)
 push=-((2*error+80*error**3)/length**2)[:,None]*vec
 np.add.at(grad,eb,push);np.add.at(grad,ea,-push)
 u,v=q[tb]-q[ta],q[tc]-q[ta]
 area_error=np.minimum(cross2(u,v)/ref-.62,0)
 energy+=16*np.sum(area_error**2)
 bgrad=(32*area_error/ref)[:,None]*np.column_stack((v[:,1],-v[:,0]))
 cgrad=(32*area_error/ref)[:,None]*np.column_stack((-u[:,1],u[:,0]))
 np.add.at(grad,tb,bgrad);np.add.at(grad,tc,cgrad);np.add.at(grad,ta,-bgrad-cgrad)
 return energy,grad[mask]
result=minimize(cost,q[mask],jac=True,method='L-BFGS-B',options={'maxiter':185,'ftol':1e-12})
q[mask]=result.x;p[ids]=q
_,small,large=project(D@p,.77,2.05,0)
val=score('guarded',p,small,large)
if small.min()>0 and val<best:
 np.save(directory/'loom.npy',p)
