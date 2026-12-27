"""Area-weighted absolute linear strain from the two principal scales."""
import numpy as np
from pathlib import Path
import os
root=Path(os.environ['FIG'])
def stats(xyz,uv,seen,slots,dimensions):
    delta=xyz[:,1:]-xyz[:,:1]
    jac=np.linalg.solve((uv[:,1:]-uv[:,:1])*dimensions,delta)
    scale=np.linalg.svd(jac,compute_uv=False)
    err=np.max(abs(scale-1),axis=1)*100
    area=np.linalg.norm(np.cross(delta[:,0],delta[:,1]),axis=1)*.5
    print('region | m2 | median / p95 / p99 / peak absolute error (%)')
    for title,hit in [('Visible',seen),('Body',seen&(slots==0)),('Borders',seen&(slots==1)),('Panel',seen&(slots==2)),('Occluded',~seen)]:
        idx=np.flatnonzero(hit)
        ids=idx[np.argsort(err[idx])]
        bins=np.cumsum(area[ids])
        percent=err[ids[np.searchsorted(bins,bins[-1]*np.array([.50,.95,.99,1.]))]]
        print(title,round(bins[-1],3),percent.round(2),'peak xyz',xyz[ids[-1]].mean(0).round(3))
    return err,area
if __name__=='__main__':
    prior=(root/'previous.npz').exists()
    ref=np.load(root/('previous.npz' if prior else 'reference.npz'))
    print('3bcb229 GLB' if prior else 'Prior grid coordinates on the same surface')
    stats(**ref,dimensions=[5.5,1.15])
    if (root/'decoded.npz').exists():
        print('Reimported GLB')
        stats(**np.load(root/'decoded.npz'),dimensions=[5.5,2.2])
    else:
        grid=np.load(root/'loom.npy').reshape(-1,4,2)
        idx=np.load(root/'faces.npy')
        b=idx-((idx//79).min(1)*79+(idx%79).min(1))[:,None]
        uv=grid[np.arange(len(b))[:,None]//2,np.array([0,1,3,2])[b//79*2+b%79]]
        data=dict(ref)
        data['uv']=uv
        print('Proposed loom')
        err,area=stats(**data,dimensions=[5.5,2.2])
        for k in range(3):
            ids=np.flatnonzero(data['seen']&(data['slots']==k))
            print(k,[(int(t//156),int(t%156//2),int(err[t])) for t in ids[np.argsort(-err[ids])[:10]]])
