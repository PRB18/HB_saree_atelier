"""Fair the two sleeve bends on the approved, triangulated blouse only."""
import os
from pathlib import Path
import numpy as np

root=Path(os.environ['FIG'])
if __name__=='__main__':
    try:
        import bpy
    except ImportError:
        bpy=None

def fair(p,f):
    from scipy.sparse import coo_matrix,diags
    from scipy.sparse.linalg import spsolve
    def fade(t):
        t=np.clip(t,0,1)
        return t*t*(3-2*t)
    x,y,z=p.T
    right=np.linalg.norm(p-[-.222,-.028,1.311],axis=1)
    left=np.linalg.norm(p-[.227,-.1,1.344],axis=1)
    weight=np.maximum(fade((.142-right)/.066),fade((.145-left)/.069))
    weight*=fade((1.43-z)/.058)*fade((abs(x)-.151)/.024)
    # A screened bi-Laplacian removes the short sleeve ridges along
    # the connected fabric, without combining inner and outer surfaces.
    # Lumped area compensates for irregular triangle sizes on the elbow.
    active=weight>1e-4
    index=np.flatnonzero(active)
    mesh=f[np.any(active[f],axis=1)]
    verts,inverse=np.unique(mesh,return_inverse=True)
    F=inverse.reshape(-1,3)
    q=p[verts]
    M=np.zeros(len(verts))
    L=0
    for a,b,c in (F.T,np.roll(F.T,1,axis=0),np.roll(F.T,2,axis=0)):
        A=q[a]-q[c]
        B=q[b]-q[c]
        area2=np.linalg.norm(np.cross(A,B),axis=1).clip(1e-12)
        np.add.at(M,c,area2/6)
        cot=.5*(A*B).sum(1)/area2
        W=coo_matrix((cot,(a,b)),shape=(len(q),len(q))).tocsr()
        L=L+W+W.T
    L=diags(np.asarray(L.sum(axis=1)).ravel())-L
    use=active[verts]
    A=L[:,use]
    width=np.where(x[index]<0,.0105,.0095)
    stay=M[use]/(width**4*weight[index]**2)
    K=A.T@diags(1/M)
    delta=spsolve((K@A+diags(stay)).tocsc(),-K@(L@q))
    result=p.copy()
    result[index]+=delta
    print('Sleeve vertices',len(index),'maximum displacement mm',np.linalg.norm(delta,axis=1).max()*1000)
    return result

if __name__=='__main__':
    if bpy is None:
        m=np.load(root/'blouse.npz')
        np.save(root/'smooth.npy',fair(m['p'],m['f']))
    else:
        blouse=bpy.data.objects['Fitted high collar blouse']
        m=blouse.data
        if os.getenv('PREPARE_SLEEVES'):
            np.savez(root/'blouse.npz',p=np.array([v.co[:] for v in m.vertices]),
                     f=np.array([f.vertices[:] for f in m.loop_triangles]))
        else:
            original=np.load(root/'blouse.npz')['p']
            assert np.array_equal(original,np.array([v.co[:] for v in m.vertices]))
            pos=np.load(root/'smooth.npy')
            from mathutils.bvhtree import BVHTree
            dep=bpy.context.evaluated_depsgraph_get()
            tree=BVHTree.FromObject(blouse,dep)
            old=set(tree.overlap(tree))
            at_neck=set(tree.overlap(BVHTree.FromObject(bpy.data.objects['Neck cap and hands'],dep)))
            m.vertices.foreach_set('co',pos.astype('f').ravel())
            m.update()
            bpy.context.view_layer.update()
            tree=BVHTree.FromObject(blouse,dep)
            for label in ('Saree','Neck cap and hands'):
                pairs=tree.overlap(BVHTree.FromObject(bpy.data.objects[label],dep))
                print('Sleeves vs',label,len(pairs))
                if label=='Saree':assert not pairs
                else:assert set(pairs)==at_neck
            faces=[set(t.vertices[:]) for t in m.loop_triangles]
            bad=[(i,j) for i,j in tree.overlap(tree) if i<j and not faces[i]&faces[j]
                 and any(np.linalg.norm(pos[k]-original[k])>1e-9 for k in faces[i]|faces[j])]
            print('Self-contacts at sleeve bends',len(bad))
            # Protect both faces at near-touching areas of the lining.
            # Ease the adjustment back smoothly over a 15 mm neighbourhood.
            print('New contacts before protection',len(set(bad)-old))
            for _ in range(12):
                fresh=set(bad)-old
                if not fresh: break
                touched=set().union(*(faces[k] for pair in fresh for k in pair))
                nearest=np.full(len(pos),np.inf)
                for k in touched:
                    nearest=np.minimum(nearest,np.sum((original-original[k])**2,axis=1))
                pos-=(pos-original)*(.32*np.exp(-nearest/.015**2))[:,None]
                m.vertices.foreach_set('co',pos.astype('f').ravel())
                m.update()
                bpy.context.view_layer.update()
                tree=BVHTree.FromObject(blouse,dep)
                bad=[(i,j) for i,j in tree.overlap(tree) if i<j and not faces[i]&faces[j]]
            print('New self contacts',len(set(bad)-old))
            assert not set(bad)-old
            assert not tree.overlap(BVHTree.FromObject(bpy.data.objects['Saree'],dep))
            bpy.context.preferences.filepaths.save_version=0
            bpy.ops.wm.save_as_mainfile(filepath=str(root/'Pressed.blend'),compress=True)
