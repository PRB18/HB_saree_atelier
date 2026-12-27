"""Metric, grid-aligned textile parameterization. All distances in metres."""
from pathlib import Path
import numpy as np
import os
from scipy.sparse import coo_matrix,diags
from scipy.sparse.linalg import splu
root=Path(os.environ['FIG'])
cut=np.load(root/'cut.npz')
points=cut['p'].reshape(-1,3)
slots=cut['mats']
tri=np.load(root/'faces.npy')
i,j=np.indices(slots.shape)
def edges(a):
    return a[:,1:]-a[:,:1]
def norm(a):return np.linalg.norm(a,axis=-1)
def triangle_operator(p,f):
    # Intrinsic derivatives. The first basis follows increasing warp, the
    # second runs across the weft. The Blender loop order runs down first.
    dx=edges(p[f])
    grid=np.stack((f//79,f%79),axis=2).astype(float)
    tangent=np.linalg.solve(edges(grid),dx)
    u=tangent[:,0]/norm(tangent[:,0])[:,None]
    n=np.cross(tangent[:,0],tangent[:,1])
    area=norm(n)*.5
    v=np.cross(n/(2*area[:,None]),u)
    basis=np.stack([u,v],axis=-1)
    D=np.linalg.inv(dx@basis)@np.array([[-1.,1,0],[-1.,0,1]])
    return D,area
def matrix(D,f,n):
    row=np.repeat(np.arange(2*len(f)),3)
    return coo_matrix((D.ravel(),(row,np.repeat(f,2,axis=0).ravel())),shape=(len(f)*2,n)).tocsr()

def develop(mask,rect=False,loops=65):
    t=np.repeat(mask.ravel(),2)
    ids,f=np.unique(tri[t],return_inverse=True)
    f=f.reshape(-1,3)
    p=points[ids]
    u,v=ids//79,ids%79
    D,A=triangle_operator(points,tri[t])
    W=matrix(D,f,len(ids))
    weight=np.repeat(A,2)
    # Metric width of a strip normal to its running direction, not the
    # distance between its ends in world space.
    E=np.linalg.solve(edges(np.stack([u,v],axis=1)[f].astype(float)),edges(p[f]))
    length=norm(E[:,0]).sum()*.5/np.ptp(v)
    width=A.sum()/length
    on_u=(u==u.min())|(u==u.max())
    on_v=(v==v.min())|(v==v.max())
    # Anchor the origin only on the unconstrained body charts.
    fixed=[on_u,on_v] if rect else [np.arange(len(ids))==0]*2
    uv=np.zeros((len(ids),2))
    if rect:
        uv[u==u.max(),0]=length
        uv[v==v.max(),1]=width
    G=W.T@diags(weight)
    B=G@W
    systems=[]
    for k in (0,1):
        free=~fixed[k]
        lhs=B[free][:,free]
        systems.append((free,splu(lhs.tocsc()).solve,(B@uv[:,k])[free]))
    R=np.broadcast_to(np.eye(2),(len(f),2,2)).copy()
    for step in range(loops):
        # Reweight the high-strain tail after the first local/global solve.
        # Keep enough influence on neighbouring cells to avoid ripples.
        if step in [45,60,75,90]:
            stretch=1/np.linalg.svd(jac,compute_uv=False)
            error=np.max(abs(stretch-1),axis=1)
            wgt=(1+np.minimum(7,(error/.117)**2))**.65
            weight=.42*weight+.58*np.repeat(A*wgt,2)
            G=W.T@diags(weight)
            B=G@W
            for k,(free,_,_) in enumerate(systems):
                off=B[:,~free]@uv[~free,k]
                systems[k]=(free,splu(B[free][:,free].tocsc()).solve,off[free])
        rhs=G@R.reshape(-1,2)
        for k,(free,solve,off) in enumerate(systems):
            uv[free,k]=solve(rhs[free,k]-off)
        jac=(W@uv).reshape(-1,2,2)
        c=jac[:,0,0]+jac[:,1,1]
        s=jac[:,0,1]-jac[:,1,0]
        dist=np.hypot(c,s)
        R[:,0,0]=R[:,1,1]=c/dist
        R[:,0,1]=s/dist
        R[:,1,0]=-s/dist
    sv=np.linalg.svd(jac,compute_uv=False)
    det=np.linalg.det(jac)
    print('chart',u.min(),u.max(),v.min(),v.max(),'span',np.round(np.ptp(uv,axis=0),3),'neg',sum(det<=0),
        'scales',np.percentile(sv,[1,50,99],axis=0).T.round(2).ravel(),flush=True)
    if (det<=0).any():
        print('negative',np.stack((u[f].min(1),v[f].min(1)),axis=1)[det<=0][:7].tolist())
    return ids,uv-uv.min(0),det
def region(a,b,c=0,d=78):return (i>=a)&(i<b)&(j>=c)&(j<d)
# Two relief seams at hidden returns, rectangular weft-aligned trims. The seams
# separate the loom directions, never the 3D surface.
def layout():
    scale=np.array([5.5,2.2])
    arr=np.zeros((*i.shape,4,2))
    filled=np.zeros(i.shape,bool)
    atlas=[]
    def chart(mask,label,x,y,rect=True):
        ids,uv,det=develop(mask,rect,110 if not rect else 60)
        assert det.min()>0 and not np.any(mask&filled)
        uv+=np.array([x,y])
        lo,hi=uv.min(0),uv.max(0)
        print(label,'bounds',lo,hi)
        assert np.all(lo>=0) and np.all(hi<=scale)
        for _,a,b in atlas:
            assert np.any(lo>b+.008) or np.any(hi<a-.008)
        atlas.append((label,lo,hi))
        # Positive local winding plus a simple perimeter rules out UV overlaps.
        f=tri[np.repeat(mask.ravel(),2)]
        edges=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]])
        e,n=np.unique(np.sort(edges,axis=1),return_counts=True,axis=0)
        seg=uv[np.searchsorted(ids,e[n==1])]
        def side(q):
            d=seg[:,1,None,:]-seg[:,0,None,:]
            r=q[None,:,:]-seg[:,0,None,:]
            return d[...,0]*r[...,1]-d[...,1]*r[...,0]
        cross=side(seg[:,0])*side(seg[:,1])< -1e-18
        assert not (cross & cross.T).any()
        z=79*i[mask]+j[mask]
        arr[mask]=uv[np.searchsorted(ids,z[:,None]+[0,1,80,79])]
        filled[mask]=True
    chart((slots==0)&region(0,62),'under',.02,.02,False)
    chart((slots==0)&region(62,125),'fan',1.11,.02,False)
    chart((slots==0)&region(125,340),'ground',2.23,.02,False)
    chart(slots==2,'panel',.10,1.38)
    chart(region(0,184,73),'hem',.025,1.99)
    chart(region(184,270,73),'bias',.025,2.129)
    chart(region(270,368,73),'drop',1.91,2.129)
    chart(region(190,270,0,5),'sweep',3.87,1.99)
    chart(region(270,368,0,5),'inner',3.63,1.875)
    assert filled.all()
    arr/=scale
    arr[...,1]=1-arr[...,1]
    np.save(root/'loom.npy',arr)
    np.savez(root/'rails.npz',**{k:np.stack([lo,hi]) for k,lo,hi in atlas})
if __name__=='__main__':layout()
