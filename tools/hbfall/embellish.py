"""Small embroidered sleeve appliqués and a tied shoulder cord in millimetres."""
import numpy as np
from mathutils.bvhtree import BVHTree


def bezier(q, count):
    t = np.linspace(0,1,count,endpoint=False)[:,None]
    return (1-t)**3*q[0]+3*t*(1-t)**2*q[1]+3*t*t*(1-t)*q[2]+t**3*q[3]


def unit(x):
    return x/np.maximum(1e-9,np.linalg.norm(x,axis=-1,keepdims=True))


def join(f,a,b,n):
    for i in range(n):
        j = (i+1)%n
        f.extend([(a+i,a+j,b+i),(b+i,a+j,b+j)])


def paisleys(p,t,add):
    # Wrap each curled leaf over the actual sleeve, sampling the folded
    # surface at each stitch. UV carries radius and phase for the gilt line.
    tree = BVHTree.FromPolygons(p*1000,t,all_triangles=True)
    pts,tri,uv = [],[],[]
    outline = np.vstack([bezier(np.array(piece),6) for piece in [
        [[-11,0],[-12,-16],[11,-16],[11,0]],
        [[11,0],[11,8],[1,15],[8,23]],
        [[8,23],[0,22],[-2,17],[-6,12]],
        [[-6,12],[-9,8],[-11,6],[-11,0]]]])
    n = len(outline)
    for s in [-1,1]:
        origin = np.array([-218,-23,1311] if s<0 else [226,-84,1370])
        axis = unit(np.array([.24,.22,1] if s<0 else [-.34,.41,.92]))
        front = unit(np.cross([s,0,0],axis))*s
        side = np.cross(axis,front)*s
        for h,angle in [(59,-.25),(59,.82),(59,1.89),(59,2.88),
                        (108,.29),(108,1.36),(108,2.43)]:
            start = len(pts)
            for j,(scale,relief) in enumerate([(1.,.42),(.87,1.16),(.71,.79),(.36,1.03),(.035,1.15)]):
                for i,(u,v) in enumerate(outline*scale):
                    a = angle+u/40
                    d = np.cos(a)*front+np.sin(a)*side
                    pt = origin+axis*(h+v)
                    hit = tree.ray_cast(pt,d,81)[0]
                    assert hit, (s,angle,pt)
                    pts.append(np.array(hit)+d*relief)
                    uv.append([i/n,scale])
                if j:
                    join(tri,start+(j-1)*n,start+j*n,n)
            inner = start+4*n
            tri.extend([(inner,inner+i,inner+i+1) for i in range(1,n-1)])
            if s<0:
                for i in range(len(tri)-(9*n-2),len(tri)):
                    tri[i] = tri[i][::-1]
    faces = np.array(tri)
    chart = np.array(uv)[faces]
    u = chart[:,:,0]
    u += (np.ptp(u,axis=1)[:,None]>.5)&(u<.5)
    add('Raised paisleys',np.array(pts)*.001,faces,['blouse_embroidery'],
        ((.478,.008),(.245,.019)),np.ones(len(tri),bool),chart)


def dori(p,t,body,add):
    cloth = BVHTree.FromPolygons(p*1000,t,all_triangles=True)
    skin = BVHTree.FromPolygons(body['p']*1000,body['t'],all_triangles=True)
    pts,tri,labels = [],[],[]
    def surface(x,z):
        return skin.ray_cast((x,0,z),(0,1,0))[0].y
    def cord(q,radii,slot=0,n=6,flute=0.):
        q = np.array(q)
        tangents = unit(np.gradient(q,axis=0))
        u = unit(np.cross(tangents,[0,1,0]))
        v = np.cross(tangents,u)
        base = len(pts)
        for i,(pt,a,b) in enumerate(zip(q,u,v)):
            for j in range(n):
                theta = 2*np.pi*j/n
                rad = radii if np.isscalar(radii) else radii[i]
                pts.append(pt+rad*(1.+flute*(-1)**j)*(a*np.cos(theta)+b*np.sin(theta)))
            if i:
                join(tri,base+(i-1)*n,base+i*n,n)
        for i in range(1,n-1):
            k = base+(len(q)-1)*n
            tri.extend([(base,base+i+1,base+i),(k,k+i,k+i+1)])
        labels.extend([slot]*(len(tri)-len(labels)))
    z0 = 1591
    y0 = 75
    for sign in [-1,1]:
        x0 = 2+sign*104
        hit = cloth.ray_cast((x0,140,z0),(0,-1,0))[0]
        assert hit
        # The anchors enter the neckline binding. The cord follows the
        # shoulder blade and meets at a tied knot above the centre back.
        bar = []
        for h in np.linspace(0,1,22):
            x = 2+(x0-2)*(1-h)
            z = z0-2.5*np.sin(h*np.pi)
            y = hit.y*(1-h)+y0*h+3.8*np.sin(h*np.pi)
            bar.append([x,max(y,surface(x,z)+1.85),z])
        cord(bar,1.48)
        loop = np.vstack([bezier(np.array(q),19) for q in [
            [[0,0],[26,-4],[65,-72],[38,-71]],
            [[38,-71],[13,-72],[13,-16],[0,0]]]])
        path = []
        for i,(x,z) in enumerate(loop):
            z = z0+z*(.93 if sign==1 else 1.03)
            x = 2+sign*x
            y = max(y0,surface(x,z)+4)+4*np.sin(i*np.pi/len(loop))
            path.append([x,y,z])
        cord(path+[[2,y0,z0]],1.52)
        # Stagger the suspended ends so the two tiered tassels never meet.
        x = 2+sign*14
        z = 1493+sign*11
        line = []
        for h in np.linspace(0,1,18):
            u = 2+sign*14*(1-(1-h)**3)
            v = z0+(z-z0)*h
            line.append([u,max(y0+10*h,surface(u,v)+3),v])
        cord(line,1.40)
        def turn(profile,slot,n=10,ribs=0.):
            cord([[x,85,z-d] for d,r in profile],[r for d,r in profile],slot,n,ribs)
        turn([(-3,1),(0,3.4),(3,2),(5,4),(8,4.3),(11,2)],0)
        turn([(10,1.6),(13,4.7),(17,5.1),(20,2.1)],1)
        turn([(19,2),(22,5),(24,6.5),(26,5)],0)
        turn([(25,4),(29,6),(38,8),(40,8.6)],1,20,.11)
        turn([(39,8.7),(41,9.1),(43,7)],0,16)
        # Let small, irregular silk hanks splay out from the gold caps.
        turn([(42,6),(52,7.7),(61,8.9)],1,16,.12)
        for j in range(16):
            angle = 2*np.pi*j/16
            end = 67+1.3*np.sin(5*angle)+.7*np.sin(3*angle)
            thread = [[x+r*np.cos(angle),85+r*np.sin(angle),z-d]
                      for r,d in [(5,41),(7.6,49),(9.7,59),(10.8,end-1),(10.9,end)]]
            cord(thread,[1.25,1.8,1.97,1.92,1.35],1,5)
            if j%2==0:
                u,v,_ = thread[2]
                cord([[u,v,z-54-d] for d in [-2,0,2]],[.95,2.15,.95],0,5)
    cord([[2,77,z0+i] for i in [-5,-3,0,3,5]],[2.5,4.6,5.1,4.6,2.5],0,10)
    add('Dori and latkans',np.array(pts)*.001,np.array(tri),['blouse_trim','blouse_tassels'],
        ((.734,.008),(.257,.019)),np.array(labels))
