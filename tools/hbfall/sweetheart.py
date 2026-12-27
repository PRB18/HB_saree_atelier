"""Cut the approved Nivi shell along four new edges. Dimensions here are mm."""
import os
from pathlib import Path

import numpy as np
from scipy.sparse import coo_matrix, csgraph
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d

root = Path(os.environ['FIG'])


def unit(v):
    return v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))


def smooth(t):
    t = np.clip(t, 0, 1)
    return t*t*(3-2*t)


def compact(p, faces):
    ids, rev = np.unique(faces, return_inverse=True)
    return p[ids], rev.reshape(-1, 3)


def adjacency(p, t):
    a, b = t.ravel(), np.roll(t, -1, axis=1).ravel()
    return coo_matrix((np.ones(len(a)), (a,b)), shape=(len(p),)*2).tocsr()


def pieces(p, t):
    n, group = csgraph.connected_components(adjacency(p,t), directed=False)
    return [compact(p,t[group[t[:,0]]==k]) for k in range(n)]


def normals(p, t):
    u,v,w = p[t].transpose(1,0,2)
    face = np.cross(v-u,w-u)
    n = np.zeros_like(p)
    for i in t.T:
        np.add.at(n, i, face)
    return unit(n)


def cut(p, t, distance):
    """Linear edge crossings shared by adjacent triangles."""
    keep = distance >= 0
    counts = keep[t].sum(1)
    pts, cache = p.tolist(), {}
    faces = t[counts==3].tolist()
    for tri in t[(counts>0)&(counts<3)]:
        f = []
        for a,b in zip(tri,np.roll(tri,-1)):
            if keep[a]:
                f.append(a)
            if keep[a]!=keep[b]:
                key = min(a,b),max(a,b)
                if key not in cache:
                    h = distance[a]/(distance[a]-distance[b])
                    cache[key] = len(pts)
                    pts.append(p[a]+h*(p[b]-p[a]))
                f.append(cache[key])
        for j in range(2,len(f)):
            faces.append([f[0],f[j-1],f[j]])
    return compact(np.array(pts),np.array(faces))


def rings(t):
    e = np.column_stack([t.ravel(),np.roll(t,-1,axis=1).ravel()])
    _,idx,count = np.unique(np.sort(e,axis=1),axis=0,return_index=True,return_counts=True)
    assert count.max()==2
    edges = e[idx[count==1]]
    nxt = dict(edges)
    assert len(nxt)==len(edges)
    loops = []
    while nxt:
        loop = [next(iter(nxt))]
        while (v:=nxt.pop(loop[-1]))!=loop[0]:
            loop.append(v)
        loops.append(np.array(loop))
    return sorted(loops,key=len,reverse=True)


def level(p, origin, axis, radius):
    d = p-origin
    a = d@unit(np.array(axis))
    radial = np.linalg.norm(d-a[:,None]*unit(np.array(axis)),axis=1)
    return np.where((radial<radius)&(a>-300),a,500.)


def shell(skin):
    p,t = model('Fitted high collar blouse')
    x,y,z = p.T
    trunk = (abs(x)<158)&(y>-147)
    if skin:
        cuts = [z-1318,
                level(p,[-238,-88,1160],[.10,.43,1],79),
                level(p,[139,-208,1305],[.80,.54,.30],72),
                1645-z]
    else:
        # A shallow centre dip between two curved lobes, blending to the
        # higher back via the shoulder. Leave the pallu on its original pin.
        r = abs(x-3)
        front = 1577 - 34*np.exp(-(r/24)**2) - 23*(r/69)**2 + 117*(r/105)**6
        back = 1611 + 52*(abs(x-3)/101)**3
        opening = front + (back-front)*smooth((y+63)/96)
        cuts = [z-1318,
                level(p,[-218,-23,1311],[.24,.22,1],74),
                level(p,[226,-84,1370],[-.34,.41,.92],76),
                opening-z]
    cuts[0] = np.where(trunk,cuts[0],500.)
    # Limit the wrist plane to the arm on its own side.
    cuts[1][x>-153] = 500.
    cuts[2][(x<52)|(y>-25)] = 500.
    q,f = cut(p,t,np.min(cuts,axis=0))
    segments = pieces(q,f)
    def vol(part):
        a,b,c = part[0][part[1]].transpose(1,0,2)
        return (np.cross(b-a,c-a)*a).sum()/6
    q,f = max(segments,key=vol)
    loops = sorted(rings(f),key=lambda r:q[r,0].mean())
    print('skin' if skin else 'cloth',len(segments),len(q),len(f),vol((q,f)))
    for r in loops:
        print(len(r),q[r].min(0).round(1),q[r].max(0).round(1),q[r].mean(0).round(1))
    # Separate the two folded underarms where the original lining doubles
    # back across the side panel. Keep this correction below the sleeve cap.
    x,y,z = q.T
    pit = smooth((64-abs(abs(x)-153))/29)*smooth((85-abs(z-1473))/38)
    soften(q,f,.51*pit,24)
    # Moving the sleeve and the side apart along this direction preserves
    # the original silhouette, while leaving clearance between the layers.
    normal = normals(q,f)
    soften(normal,f,np.full(len(q),.48),6)
    weight = smooth((36-abs(abs(x)-153))/20)*smooth((71-abs(z-1470))/31)
    x -= 8*weight*normal[:,0]
    soften(q,f,.46*weight,22)
    return q,f,loops


def model(name):
    a = np.load(root/(name+'.npz'))
    return a['p']*1000,a['t']





def arc(q):
    lengths = np.linalg.norm(np.roll(q,-1,axis=0)-q,axis=1)
    return np.r_[0,np.cumsum(lengths)]/lengths.sum()


def resample(q, u):
    return np.column_stack([np.interp(u,arc(q),np.r_[a,a[0]]) for a in q.T])


def stitch(a, b, p):
    # Both lists advance in the direction of the first boundary.
    i = j = 0
    u,v = arc(p[a]),arc(p[b])
    faces = []
    while i<len(a) or j<len(b):
        x,y = a[i%len(a)],b[j%len(b)]
        if j==len(b) or (i<len(a) and u[i+1]<=v[j+1]):
            faces.append([a[(i+1)%len(a)],x,y])
            i+=1
        else:
            faces.append([x,y,b[(j+1)%len(b)]])
            j+=1
    return faces


def loft(p,t,loop,rows,end=None):
    strips = []
    for q in rows:
        nxt = np.arange(len(q))+len(p)
        p = np.vstack([p,q])
        if len(nxt)==len(loop):
            a,b = loop,nxt
            for c in ([np.roll(a,-1),a,b],[b,np.roll(b,-1),np.roll(a,-1)]):
                strips.extend(np.column_stack(c))
        else:
            strips.extend(stitch(loop,nxt,p))
        loop = nxt
    if end is not None:
        strips.extend(stitch(loop,end,p))
    return p,np.vstack([t,strips]),loop


def soften(p,t,amt,steps):
    g = adjacency(p,t)
    g = g+g.T
    w = np.array(g.sum(1))
    for _ in range(steps):
        p += amt[:,None]*(g@p/w-p)


def porcelain():
    p,t,(left,waist,neck,right) = shell(True)
    # Make a single closed form. Keep the fingers, cap and wrist placement
    # and fair the new transitions into them on the connected surface.
    x,y,z = p.T
    inset = 4.8 + 2.8*smooth((1390-z)/80)*smooth((abs(x)-150)/40)
    n = normals(p,t)
    soften(n,t,np.full(len(p),.54),5)
    p -= unit(n)*inset[:,None]
    soften(p,t,np.full(len(p),.36),3)
    elbow = smooth((87-np.abs(z-1325))/42)*smooth((x-138)/45)
    soften(p,t,.36*elbow,7)
    parts = sorted(pieces(*model('Neck cap and hands')),key=lambda s:s[0][:,0].mean())
    for loop,(q,f) in zip((left,neck,right),parts):
        if loop is neck:
            q,f = cut(q,f,q[:,2]-1672.3)
        elif loop is left:
            # Remove the old cuff registration groove above the hand.
            q,f = cut(q,f,1092-q[:,2])
            # The captured hand has a 4 mm step where the original
            # cuff stopped. Fair it locally without moving the fingers.
            weight = smooth((23-abs(q[:,2]-1060))/15)
            soften(q,f,.45*weight,24)
        edge, = rings(f)
        b = edge[::-1]+len(p)
        t = np.vstack([t,f+len(p)])
        p = np.vstack([p,q])
        u = np.arange(72)/72
        start = resample(p[loop],u)
        # Minimise twist by phase matching the two contours.
        shift = min(range(len(b)),key=lambda i:np.square(resample(p[np.roll(b,i)],u)-start).sum())
        b = np.roll(b,shift)
        end = resample(p[b],u)
        rows = []
        for h in np.arange(1,6)/6:
            w = 1-(1-h)**1.65 if loop is neck else h
            r = start+(end-start)*w
            if loop is neck:
                r[:,2] = start[:,2]*(1-h)+end[:,2]*h
            rows.append(r)
        p,t,_ = loft(p,t,loop,rows,b)
        dist = cKDTree(np.vstack([start,end,*rows])).query(p)[0]
        soften(p,t,.43*smooth((24-dist)/15),11)
    p,t = midsection(p,t,waist,True)
    assert not rings(t)
    return p,t


def midsection(p,t,loop,skin):
    # Sample the rolled edge from the pinned stations, not a horizontal
    # cylinder. Continue the porcelain under the turn of the inner wrap.
    skirt = model('Saree')[0][:369*79:79]
    origin = np.array([6.,-23.])
    def polar(q):
        x,y = (q[:,:2]-origin).T
        return np.arctan2(y,x),np.hypot(x,y)
    samples = 104 if skin else 124
    q = resample(p[loop],np.arange(samples)/samples)
    a,r = polar(q)
    theta = np.where(a<-2.89,a+2*np.pi,a)
    b,s = polar(skirt[141:190])
    b = np.unwrap(b)
    radius = np.interp(theta,b,s)+2.94
    z = np.interp(theta,b,skirt[141:190,2])
    # The front pleats feed back into the tuck beneath the crossing pallu.
    front = theta<b[0]
    radius[front] = 84 / np.hypot(np.cos(theta[front])*.66,np.sin(theta[front]))
    z[front] = 1218
    radius = gaussian_filter1d(radius,1.35,mode='wrap')
    radius -= 1.35*np.exp(-((theta-3.20)/.125)**2)
    z = gaussian_filter1d(z,2.2,mode='wrap')
    delta = np.column_stack([np.cos(a),np.sin(a)])
    rows = []
    stop = z-2 if skin else np.minimum(1306,z+40)
    for h in np.arange(1,8)/7:
        level = q[:,2]+h*(stop-q[:,2])
        w = np.clip((q[:,2]-level)/(q[:,2]-z),0,1)
        target = radius + (0 if skin else 5.8)
        radial = r + (target-r)*smooth(w) - 1.2*np.sin(np.pi*w)
        if not skin:
            radial += 2.25*np.exp(-((a+2.76)/.2)**2)*smooth(h)
        if skin:
            # Continue beneath the rising left return until the blouse
            # takes over, including the small section behind the pleats.
            radial += 3.22*np.exp(-((a+2.76)/.17)**2)*smooth((level-1252)/36)*smooth((1319-level)/19)
        rows.append(np.column_stack([origin+delta*radial[:,None],level]))
    if skin:
        for h in np.arange(1,4)/3:
            rows.append(np.column_stack([origin+delta*(radius*(1-.13*h))[:,None],stop+(1120-stop)*h]))
    p,t,b = loft(p,t,loop,rows)
    if skin:
        t = np.vstack([t,np.column_stack([np.roll(b,-1),b,np.full(len(b),len(p))])])
        p = np.vstack([p,[*origin,1120]])
    return p,t


def blouse():
    p,t,(left,waist,neck,right) = shell(False)
    p,t = midsection(p,t,waist,False)
    # Ease very short cut edges along their own outlines.
    for r in [left,neck,right]:
        for _ in range(4):
            p[r] = .54*p[r]+.23*(np.roll(p[r],1,axis=0)+np.roll(p[r],-1,axis=0))
    # Make independent metric charts on the three bias bindings. Split
    # triangles exactly on the woven border, retaining common vertices.
    outlines = []
    for loop,width in [(neck,12.),(left,29.),(right,29.)]:
        q = p[loop]
        length = np.linalg.norm(q-np.roll(q,1,axis=0),axis=1).sum()
        samples = np.arange(2048)/2048
        outline = resample(q,samples)
        outlines.append((outline,width,round(length/(1.5*width))))
    def coords(q):
        distance = []
        for outline,width,repeats in outlines:
            d,k = cKDTree(outline).query(q)
            distance.append(np.column_stack([d-width,k/len(outline),d/width,np.full(len(q),repeats)]))
        v = np.stack(distance)
        return v[v[:,:,0].argmin(0),np.arange(len(q))]
    d = coords(p)[:,0]
    # Clip the two sides with a common set of crossing points.
    n = normals(p,t)
    soften(n,t,np.full(len(p),.45),4)
    # Interpolate the facing offset on the original triangles too, so
    # narrow slivers near the trim cannot invert the inside surface.
    p = np.column_stack([p,unit(n)])
    outside,fo = cut(p,t,d)
    band,fb = cut(p,t,-d)
    pts,indices = np.unique(np.vstack([outside,band]).round(6),axis=0,return_inverse=True)
    t = indices[np.vstack([fo,fb+len(outside)])]
    p,n = pts[:,:3],pts[:,3:]
    uv = coords(p)[t]
    u = uv[:,:,1].copy()
    u += (np.ptp(u,axis=1)[:,None]>.5)&(u<.5)
    uv = np.stack([u*uv[:,:,3],1-uv[:,:,2]],axis=2)
    m = np.arange(len(t))>=len(fo)
    # A 1.65 mm turned facing closes all four edges.
    outside = p.copy()
    inside = p-1.65*n
    walls = []
    for r in rings(t):
        a,b = r,r+len(p)
        walls.extend(np.column_stack([np.roll(a,-1),a,b]))
        walls.extend(np.column_stack([b,np.roll(b,-1),np.roll(a,-1)]))
    print('blouse',len(p),len(t),len(walls))
    both = np.vstack([t,len(p)+t[:,::-1],walls])
    assert not rings(both)
    hem = min(rings(t),key=lambda r:p[r,2].mean())
    np.savez(root/'blouse.npz',hem=hem,p=np.vstack([outside,inside])*.001,t=both,
             m=np.r_[m,np.zeros(len(both)-len(t),bool)],uv=uv,outer=len(t))


if __name__=='__main__':
    p,t = porcelain()
    print('porcelain',len(p),len(t))
    np.savez(root/'porcelain.npz',p=p*.001,t=t)
    blouse()
