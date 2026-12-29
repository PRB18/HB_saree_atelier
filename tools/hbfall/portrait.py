"""Refit the 6a7494b display form in Blender. Units below are millimetres.
Run from the project root on a copy of that revision's Nivi.blend.
"""
from pathlib import Path
import bpy, os, numpy as np
from mathutils.bvhtree import BVHTree
from numpy import sin, cos, exp

output=Path(os.getenv('FIG','qa-output/portrait')).resolve()
output.mkdir(exist_ok=True,parents=True)
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
sc.unit_settings.scale_length=1
garments=[o for o in sc.objects if o.type=='MESH' and o.name!='Floor']
form=sc.objects['Porcelain form']
silk=sc.objects['Saree']
assert not form.get('portrait') and all(o.matrix_world.is_identity for o in garments)

def step(a,b,x):
    u=np.clip((x-a)/(b-a),0,1)
    return u*u*(3-2*u)

def bell(x,w):
    return exp(-(x/w)**2)

def clusters(mesh,keep):
    adj={}
    for e in mesh.edges:
        i,j=e.vertices[:]
        if keep[i] and keep[j]:
            adj.setdefault(i,[]).append(j)
            adj.setdefault(j,[]).append(i)
    while adj:
        key,todo=adj.popitem()
        group=[key]
        while todo:
            i=todo.pop()
            if i in adj:
                todo.extend(adj.pop(i))
                group.append(i)
        if len(group)>80:
            yield np.array(group)

def fingers(mesh,coords,cut,mask,targets,stretch):
    # Work along each distal phalanx separately. Keep the webs and knuckle
    # spacing while giving the mould a rounder pad and a relaxed curl.
    u,v,w=coords.T
    groups=sorted(clusters(mesh,mask&(u>cut)),key=lambda g: w[g].mean())
    assert len(groups)==4
    for finger,(g,(target,bend)) in enumerate(zip(groups,targets)):
        d=u[g]
        t=(d-cut)/(d.max()-cut)
        weight=step(0,.64,t)
        # Section perpendicular to each finger axis, including its pad.
        # Taking slices along the wrist axis instead pinches the ends.
        axis=np.array([1.,np.polyfit(d,v[g],1)[0],np.polyfit(d,w[g],1)[0]])
        axis/=np.linalg.norm(axis)
        right=np.cross([0.,0.,1.],axis)
        right/=np.linalg.norm(right)
        frame=np.array([axis,right,np.cross(axis,right)])
        station,depth,width=(coords[g]@frame.T).T
        end=station.max()
        for vals,gain in ((depth,.24),(width,stretch)):
            bins=end-np.arange(72,0,-6)
            centre=[]
            for h in bins:
                section=vals[abs(station-h)<4.8]
                if not len(section):section=vals
                centre.append((section.min()+section.max())/2)
            vals+=weight*(vals-np.interp(station,bins,centre))*(gain+.13*step(18,4,end-station))
        fitted=np.column_stack((station,depth,width))@frame
        shift=target-w[g[t>.69]].mean()
        fitted[:,2]+=shift*step(0,.54,t)
        fitted[:,1]+=bend*t*t
        fitted[:,0]-=step(.13,1,t)*min(6.,.115*(d.max()-cut))
        if cut<0:
            fitted[:,0]-=step(.58,1,t)*3.
            fitted[:,1]+=step(.58,1,t)*1.8
        coords[g]=fitted
    return coords

def align_arms(points,edges):
    """Straighten the forearm shafts in their own frames, leaving the
    elbows seated in the cuffs. All dimensions are in millimetres."""
    out=points.copy()
    x,y,z=points.T
    # The relaxed arm. Ease the distal shaft into the hand, rotating
    # the fingers together so the curl and joint spacing are preserved.
    down=(x<-176)&(z<1280)
    blend=step(1260,1060,z)
    pivot=np.array([-242.,-119.,1064.])
    _,dy,dz=(points-pivot).T
    angle=-.455*step(1155,990,z)
    hand=step(1115,993,z)
    out[:,0]+=down*(-2*blend-7*hand)
    out[:,1]+=down*((cos(angle)-1)*dy-sin(angle)*dz+9*blend)
    out[:,2]+=down*(sin(angle)*dy+(cos(angle)-1)*dz)
    # Centre the wrist between the display seam and the metacarpals.
    # The broadening is across the hand, not a change in bone angle.
    h=out[:,2]
    zone=down*step(1260,1185,h)*step(1000,1080,h)
    stations=[1000,1020,1040,1060,1080,1100,1120,1140,1160,1180,1200,1220,1240,1260]
    old_x=np.interp(h,stations,[-245,-246,-244,-245,-245,-244,-243,-242,-240,-236,-233,-230,-227,-226])
    old_y=np.interp(h,stations,[-133,-127,-124,-117,-103,-94,-88,-83,-76,-69,-62,-55,-47,-40])
    width0=np.interp(h,stations,[29,27,27,25,24,25,26,27,29,31,32,34,35,35])
    depth0=np.interp(h,stations,[40,41,37,32,28,27,26,27,28,29,31,33,34,35])
    u=(out[:,0]-old_x)/width0
    v=(out[:,1]-old_y)/depth0
    roundness=.22+.78/np.maximum(.25,np.hypot(u,v))
    taper=step(1084,1265,h)
    xline=-241.6+.089*(h-1100)
    yline=-100+.369*(h-1100)
    out[:,0]+=zone*(xline+(23.2+12.5*taper)*u*roundness-out[:,0])
    out[:,1]+=zone*(yline+(25.4+8.6*taper+9*step(1090,1020,h))*v*roundness-out[:,1])

    # The forearm across the waist. Measure along the elbow-to-wrist
    # axis, with two perpendicular directions in each cross-section.
    elbow=np.array([235.,-104.,1284.])
    along=np.array([-161.,-142.,-54.])
    along/=np.linalg.norm(along)
    side=np.cross(along,[0.,0.,1.])
    side/=np.linalg.norm(side)
    lower=np.cross(along,side)
    s,a,b=((points-elbow)@np.array([along,side,lower]).T).T
    arm=((x>168)&(y<-48)&(z<1375))|((y<-153)&(x>-110)&(z<1370))
    # Offset of the old mould, measured on transverse slices.
    at=[0,20,30,50,70,90,110,120,140,160,180,200,210,220]
    a0=np.interp(s,at,[0,-4,-7.5,-14.3,-20.9,-26.3,-30.2,-30.8,-27.6,-21.8,-16,-11.4,-8.6,-4.5])
    b0=np.interp(s,at,[-3,-3,-1.6,-1.3,-4.4,-8,-8.5,-8.9,-9.8,-10,-9.6,-8.3,-6.3,0])
    # Soft elliptical sections taper from the flexor mass at the elbow
    # to the flat wrist. The centre travels along a single straight line.
    taper=step(62,210,s)
    width=30.5-12.5*taper
    height=34.-8.8*taper
    side0=30-14.6*step(100,214,s)
    low0=34-7.4*step(82,210,s)
    u=(a-a0)/side0
    v=(b-b0)/low0
    radius=np.maximum(.15,np.hypot(u,v))
    gain=.93/radius+.07
    da=-13.5+.044*s+width*u*gain-a
    db=-1.75-.016*s+height*v*gain-b
    # The hand turns gradually beyond the wrist to rest over the silk.
    # Fade to the existing palm outside the last forearm section.
    turn=(.325-.16*step(49,-47,x))*step(155,238,s)
    px=x-84.
    py=y+246.
    pz=z-1231.
    # Extend from the wrist toward the knuckles, then let the fingers
    # turn inwards. Rotate transverse sections together with the palm.
    lift=.108*step(171,262,s)
    palm_x=cos(lift)*px+sin(lift)*pz
    palm=np.column_stack((cos(turn)*palm_x-sin(turn)*py-px,
                          sin(turn)*palm_x+(cos(turn)-1)*py+5.5*step(143,220,s),
                          (cos(lift)-1)*pz-sin(lift)*px+3.7*step(165,230,s)))
    shaft=step(-2,48,s)*step(240,176,s)*step(2.,1.35,radius)
    change=shaft[:,None]*(da[:,None]*side+db[:,None]*lower)+(1-shaft[:,None])*palm
    out+=arm[:,None]*change
    out[:,2]-=arm*4.5*step(1232,1260,z)*bell(x-49,36)
    # Ease the web on the inside of the elbow and both joint transitions.
    # Keep the finger pads outside this operation.
    weights=np.maximum(arm*(bell(s-25,31)*.65+bell(s-218,36)*.62),
                       down*step(1250,1160,z)*step(984,1030,z)*.55)
    i,j=np.vstack([edges,edges[:,::-1]]).T
    degrees=np.maximum(1,np.bincount(i))
    for _ in range(6):
        delta=np.stack([np.bincount(i,c[j])/degrees for c in out.T],axis=1)-out
        out+=.43*weights[:,None]*delta
    return out

def sculpt(mesh,p):
    # Relax a sliver on the inside of the wrist before bending it. Its
    # shortest edge is well below a millimetre.
    p=p.copy()
    edges=np.array([e.vertices[:] for e in mesh.edges])
    a,b=np.vstack([edges,edges[:,::-1]]).T
    wrist=bell(p[:,2]-1098,12)*bell(p[:,0]+256,12)
    for _ in range(4):
        avg=np.stack([np.bincount(a,c[b])/np.maximum(1,np.bincount(a)) for c in p.T],axis=1)
        p+=.48*wrist[:,None]*(avg-p)
    x,y,z=p.T
    out=p.copy()
    X,Y,Z=out.T
    # Right hand at rest. Bring fingertips into the palm, soften the
    # thumb angle and carry the wrist into the ulna without a pinch.
    low=(x<-155)&(z<1150)
    hand=np.column_stack((-z,x,y))
    d,a,b=fingers(mesh,hand,-990,low,[(-127,4),(-110,8),(-94,7),(-79,4)],.13).T
    thumb=step(-134,-150,y)*step(1080,1010,z)
    a+=thumb*(-3+.20*(a+210))
    d+=thumb*7
    b+=thumb*9
    X[low]=a[low]
    Y[low]=b[low]
    Z[low]=-d[low]
    arm=(x<-155)*step(1340,1292,z)
    shaft=step(970,1090,z)
    centre=np.interp(z,[930,1010,1080,1110,1170,1240,1320],[-241,-244,-237,-238,-237,-227,-217])
    X+=arm*((X-centre)*(.14+.12*bell(z-1105,78))*(.42+.58*shaft)-4+
            5*step(1008,942,z)+2.8*bell(z-1245,68))
    # Tuck the distal joints towards the little finger side.
    Y+=arm*(step(1130,1000,z)*(5+4*step(990,942,z))+
            (y-np.interp(z,[1080,1110,1200,1320],[-125,-114,-68,-23]))*.065*shaft)
    Z-=arm*(13+18*step(1240,1070,z))
    # Left forearm crosses the waist. Its local x axis follows the
    # metacarpals rather than the global vertical.
    wrist=np.array([83,-230,1264])
    axes=np.array([[-.76,0,-.65],[0,1,0],[.65,0,-.76]])
    local=(p-wrist)@axes.T
    palm=(y<-190)&(x<165)&(z<1350)
    u,v,w=fingers(mesh,local.copy(),104,palm,[(-9,-7),(6,-3),(21,1),(37,3)],.44).T
    free=step(-36,65,u)
    w+=step(-24,-44,w)*step(34,102,u)*17
    w-=.135*(w-7)*step(58,110,u)
    w*=1+.07*bell(u,47)
    # Relax the hand to a shallower angle, and curl the heel of the palm.
    angle=.128*step(-70,42,u)
    shaped=np.column_stack((u*cos(angle)+w*sin(angle),v,-u*sin(angle)+w*cos(angle)))@np.linalg.inv(axes.T)+wrist
    elbow=np.maximum(step(146,189,x)*step(1510,1360,z),step(-153,-194,y)*step(1400,1340,z)*step(-120,-65,x))
    change=elbow*step(-172,-62,local[:,0])
    out+=change[:,None]*(shaped-p)
    forearm=step(66,216,x)
    X+=elbow*(-6+10*forearm+5*step(28,128,u))
    Z+=elbow*(-32-14*forearm)
    Y+=elbow*(-6+1.8*free)
    # Clavicles and the shallow central dip, visible in the scoop neck.
    front=step(-18,-50,y)*step(1540,1575,z)*step(91,61,abs(x))
    s=abs(x-3)
    Y-=front*(4.0*bell(z-1591-.16*s,12)*step(4,29,s)
             +2.5*bell(s-17-.21*(z-1590),10)*bell(z-1624,43)
             -1.5*bell(x-3,14)*bell(z-1604,18))
    back=step(19,53,y)*bell(z-1533,88)*step(85,62,s)*step(1420,1460,z)
    Y+=back*(2.3*bell(s-50,29)-2.4*bell(s,13))
    # Turn the moulded neck into a slightly inclined oval with a crisp
    # top face. The incline is independent of the viewing angle.
    t=step(1640,1712,z)
    angle=np.arctan2((y+8)/.96,x-8)
    rad=51.5+2.8*step(1720,1670,z)-.85*step(1746,1750,z)
    X+=t*(6+rad*cos(angle)-X)
    Y+=t*(-8+.95*rad*sin(angle)-Y)-.245*np.maximum(0,z-1648)*step(1644,1685,z)
    Z+=.187*t*(.95*rad*sin(angle))-.07*np.maximum(z-1682,0)
    # A moulded display hand needs a small amount of material around
    # each nail and fingertip. Offset along the new surface normals.
    mesh.vertices.foreach_set('co',(out*.001).astype('f').ravel())
    mesh.update()
    n=np.array([v.normal[:] for v in mesh.vertices])
    n[low,1]*=.14
    pad=low*(1.98*step(982,947,z)+.50*step(1030,982,z))
    pad+=palm*(.85*step(119,158,u)+.40*step(93,119,u)+1.2*step(-27,-42,w))
    out+=n*pad[:,None]
    # Smooth the junctions at the finger webs and the elbow.
    i,j=np.vstack([edges,edges[:,::-1]]).T
    smooth=np.maximum(low*step(1060,985,z),palm*step(74,127,u))
    smooth=np.maximum(smooth,elbow*bell(x-180,52)*.63)
    for _ in range(6):
        delta=np.stack([np.bincount(i,c[j])/np.maximum(1,np.bincount(i)) for c in out.T],axis=1)-out
        out+=.38*smooth[:,None]*delta
    return align_arms(out,edges)

def drape(p):
    out=p.copy()
    g=out[:369*79].reshape(369,79,3)
    i,j=np.mgrid[:369,:79]
    x,y,z=g.transpose(2,0,1).copy()
    X,Y,Z=g.transpose(2,0,1)
    # Alternate peaks and troughs along the hanging warp. The amplitudes
    # open below the elbow, release under gravity, then pool at the foot.
    release=step(315,338,i)
    s=j/78
    phase=s*31.416+.35*sin(8*s+.0022*z)+.4*sin(.004*z)
    flutes=(.8*sin(phase)+.23*sin(phase*2+.38)+.11*cos(phase*3-.6))
    gather=(.72+.28*sin(12*s+.75))*flutes*release
    train=step(302,335,i)
    edge=step(348,368,i)
    Y+=gather*(35+10*edge)+train*(26-48*s)+edge*(52-124*s)
    X+=gather*(14+7*edge)+train*(22*s-11)+edge*(75*s-11)
    sweep=step(316,362,i)
    Y-=sweep*(s**1.35)*198.
    X+=sweep*(s**1.25)*16.
    Z+=release*(3.8*sin(11*s)+1.8*sin(24*s))*step(2,100,z)
    # Draw the broad side panels into shallow bias folds beneath the
    # waist and behind the free diagonal edge. Keep the hidden tuck fixed.
    # A common displacement in space keeps the inner turn and its outer
    # wrap together, even where they were fitted just a few mm apart.
    flank=step(1185,1070,z)*step(335,715,z)*step(-204,-105,y)
    ease=z+.64*x-.56*y+16*sin(.014*x+.004*z)+9*sin(.011*z+.018*y)
    phase=.069*ease+.44*sin(.013*ease+.033*x)
    folds=(sin(phase)-.37*sin(2*phase+.43)+.15*sin(3*phase-.83))
    depth=3.75*flank*(.64+.36*sin(.012*z+.026*x))
    wave=depth*folds
    r=np.maximum(50,np.hypot(x-8,y+23))
    X+=wave*(x-8)/r*.59
    Y+=wave*(y+23)/r
    Z+=.39*wave
    return out

def blouse(p):
    x,y,z=p.T
    out=p.copy()
    # Shallow tension and easing lines at the sleeve heads. Seams,
    # binding and raised embroidery follow the same displacement.
    right=step(146,189,x)
    weight=step(1510,1360,z)
    out[:,0]+=weight*4*right
    out[:,2]-=weight*46*right
    out[:,1]-=weight*6*right
    return out

def tree(o):
    return BVHTree.FromObject(o,bpy.context.evaluated_depsgraph_get())

for o in garments:
    mesh=o.data
    p=np.array([v.co[:] for v in mesh.vertices])*1000
    if o==form:
        pts=sculpt(mesh,p)
        o['portrait']=True
    elif o==silk:pts=drape(p)
    else:pts=blouse(p)
    mesh.vertices.foreach_set('co',(pts*.001).astype('f').ravel())
    mesh.update()
    if o==form:
        # Keep the cut surface flat. Interpolate elliptical side normals
        # analytically across the variable valence of the bevel ring.
        indices=np.array([loop.vertex_index for loop in mesh.loops])
        n=np.array([loop.vector[:] for loop in mesh.corner_normals])
        x,y,z=p[indices].T
        az=np.arctan2((y+8)/.96,x-8)
        outer=np.column_stack((cos(az),sin(az)/.95,.255*sin(az)+.015))
        k=step(1672,1716,z)[:,None]
        n=n*(1-k)+outer*k
        # Sharp edge between cap and satin shell. Vertices at the cut
        # belong to long, irregular triangles so never smooth across it.
        top=(p[np.array([f.vertices[:] for f in mesh.polygons]),2].min(1)>1749)
        n[np.repeat(top,3)]=[0,-.187,1.]
        mesh.normals_split_custom_set(n/np.linalg.norm(n,axis=1)[:,None])
        mesh.update()
    for uv in mesh.uv_layers:uv.active_render=uv.name=='Loom'
    mesh.uv_layers.active_index=0
bpy.context.view_layer.update()
body,cloth=tree(form),tree(silk)
for o in garments:
    t=tree(o)
    for target,name in [(body,form),(cloth,silk)]:
        if o==name:continue
        hits=t.overlap(target)
        if hits:
            pts=np.array([o.data.polygons[k].center[:] for k,_ in hits])
            print('Contact',o.name,name.name,len(hits),np.round(1000*pts.min(0)),np.round(1000*pts.max(0)))
            assert {o,name}=={silk,form} and pts[:,2].min()>1.17 and pts[:,2].max()<1.28, 'Unexpected contact'
for o,tree1 in [(form,body),(silk,cloth)]:
    tri=[set(f.vertices[:]) for f in o.data.polygons]
    hits=[i for i,j in tree1.overlap(tree1) if i<j and not tri[i]&tri[j]]
    if hits:
        print(o.name,'crossings',len(hits),np.round(np.array([o.data.polygons[i].center[:] for i in hits[::max(1,len(hits)//10)]])*1000))
        raise ValueError('Self-intersection on '+o.name)
if os.getenv('CHECK_ONLY'):quit()
np.save(output/'fitted.npy',np.array([v.co[:] for v in silk.data.vertices]))
bpy.context.preferences.filepaths.file_preview_type='NONE'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.object.select_all(action='DESELECT')
for o in garments:o.select_set(True)
bpy.context.view_layer.objects.active=silk
mat=bpy.data.materials['mannequin_body'].node_tree.nodes.get('Principled BSDF')
mat.inputs['Base Color'].default_value=(.014,.013,.012,1)
mat.inputs['Roughness'].default_value=.39
if (output/'CleanAO.png').is_file():
    im=bpy.data.images['AO.png']
    fresh=bpy.data.images.load(str(output/'CleanAO.png'))
    fresh.colorspace_settings.name='Non-Color'
    fresh.pack()
    im.user_remap(fresh)
    bpy.data.images.remove(im)
    fresh.name='AO.png'
bpy.ops.wm.save_as_mainfile(filepath=str(output/'Nivi.blend'),compress=True,relative_remap=False)
settings=dict(export_format='GLB',use_selection=True,export_texcoords=True,
    export_normals=True,export_yup=True,export_animations=False,
    export_extras=True,export_cameras=False,export_lights=False,
    export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=10,
    export_draco_position_quantization=21,export_draco_texcoord_quantization=20,
    export_draco_normal_quantization=14)
bpy.ops.export_scene.gltf(filepath=str(output/'geometry.glb'),**settings)
