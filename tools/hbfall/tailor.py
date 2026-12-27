"""Local finish of the approved grid, in metres. No remesh or cloth solve."""
import os
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter1d as blur
from scipy.interpolate import CubicSpline
root=Path(os.environ['FIG'])
p=np.load(root/'approved.npy')
I,J=np.indices(p.shape[:2])
i,j=I[:-1,:-1],J[:-1,:-1]
v=J/78
X,Y,Z=p.transpose(2,0,1)
def ease(t):
    t=np.clip(t,0,1)
    return t*t*(3-2*t)
def bell(t):return np.exp(-t*t)
def mix(target,amount):
    p[:]+=(target-p)*amount[...,None]
# 1. Only the free selvedge emerges from the tuck under the right arm.
# The other long edge (the floor hem) remains completely uninterrupted.
tuck=190
mats=np.where(((i>=tuck)&(j<5))|(j>=73),1,np.where(i>=340,2,0))
u=ease((I-141)/12)*ease((191-I)/10)*(1-ease(J/4))
X-=.0035*u*X/.14
Y-=.0038*u*(Y+.018)/.094
Z-=.0018*u
# Small vertical run-ins into the waist, with no horizontal edging.
g=ease((I-143)/13)*ease((191-I)/10)*bell((J-2)/6)
f=.0017*np.sin(I*1.66+.23*J+.38*np.cos(I*.52))*g
X+=f*X/.14
Y+=f*(Y+.018)/.094

# 2. Press the crown onto one smoothly rounded support. Preserve the
# curved selvedges and grade the folds back in below the pin.
def across(grid,sigma):
    ext=round(sigma*4)+1
    padded=np.pad(grid,((0,0),(ext,ext),(0,0)),mode='reflect',reflect_type='odd')
    return blur(padded,sigma,axis=1)[:,ext:-ext]
pressed=across(p,4.6)
fraction=np.interp(v,[0,5/78,73/78,1],[0,.142,.896,1])
rail=pressed[:,0:1]*(1-fraction[...,None])+pressed[:,-1:]*(fraction[...,None])
crown=bell((I-270)/5)
bow=np.sin(fraction*np.pi)
rail[:,:,2]+=(.006+.005*crown)*bow
rail[:,:,1]+=.006*np.tanh((I-270)/3.5)*bow
w=ease((I-254)/11)*ease((284-I)/10)
pressed+=(rail-pressed)*(.83*w[...,None])
pressed=blur(pressed,.76,axis=0)
pressed[:,:,2]+=.0017*crown
mix(pressed,ease((I-248)/15)*ease((296-I)/17))

# 3. Run the pallu into a rolled turn, then a flat, straight cut on the
# ground. Construct the end panel as a ruled sheet, orthogonal at the cut.
# Stations in xyz along the middle. The terminal tangent lies on the floor.
spine=CubicSpline([310,324,334,340,348,354,358,361,363,365,368],
    [[.220,.116,.992],[.254,.162,.728],[.274,.168,.552],[.293,.174,.449],
     [.316,.184,.307],[.337,.195,.200],[.353,.207,.129],[.368,.224,.075],
     [.379,.244,.040],[.389,.269,.013],[.406,.324,0]],axis=0)
s=np.maximum(I,310)
c=spine(s)
width=np.interp(s,[310,326,340,368],[.235,.313,.364,.417])
angle=.292
cross=(v-.5)*width
tilt=ease((I-325)/30)
roll=ease((I-355)/12)
end=c.copy()
end[:,:,0]+=cross*np.cos(angle)
end[:,:,1]-=cross*np.sin(angle)
end[:,:,2]+=cross*(.18*(1-tilt))
# Long flutes relax against the floor. Both outer corners are collinear
# with all other cut vertices. No sharpened crease is left at either tip.
phase=2*np.pi*(4.37*v+.125*np.sin(6*v+.009*I)+.051*np.cos(.09*I))
fold=(.012*np.sin(phase)+.003*np.sin(phase*2+.6)+.005*np.sin(11*v+.17*I))
fold*=.84+.13*np.cos(8*v+.17*I)
fold*=1-ease((I-357)/11)
end[:,:,0]+=fold*np.sin(angle)*(1-roll)
end[:,:,1]+=fold*np.cos(angle)*(1-roll)
end[:,:,2]+=fold*roll
end[:,:,2]=np.maximum(end[:,:,2],0)
mix(end,ease((I-312)/30))
p[-1,:,2]=0

# 4. Bias tension from the hip into the back. Use the outward elliptical
# normal and fade before either the front fan or the hem stiffening.
region=ease((I-149)/11)*ease((190-I)/9)
a=(I-167)/15
w=Z-.077*a+.046*a*a
d=np.zeros_like(w)
for center,slope,width_mm,depth in [
    (1.158,-.052,14,.0031),(1.096,-.025,19,.0038),(.862,.026,25,.0042),
    (.788,.042,23,.0054),(.704,.065,27,.004),(.579,.085,35,.0034)]:
    r=(w-center-slope*a-.009*np.sin(4*a+center*9))/(width_mm*.001)
    d+=depth*(bell(r)-.67*bell((r-1.32)/1.19))*(.68+.32*np.sin(a*3.7+center*33))
hang=np.sin((I-158)*.88+Z*3.1+.52*np.sin(I*.6+4*Z))
d+=.0059*hang*ease((.87-Z)/.41)*ease((Z-.045)/.189)
d+=.0023*np.sin(I*1.62+Z*4.6)*bell((Z-.48)/.33)
d*=region*1.36
# Broader, asymmetric drags spread from the hip to the back of the knee.
for z0,lift,strength in [(.811,.086,.0056),(.722,.122,.0047),(.553,-.065,.0038)]:
    f=(Z-z0-lift*a-.061*a*a)/.037
    d+=strength*region*bell((a-.20)/.77)*(bell(f)-.6*bell(f-1.27))
# Give the hidden return clearance where a new trough comes in.
Y-=.010*bell((I-45)/8)*bell((J-45)/19)*(I<70)
a=np.arctan2((X-.009)*.72,Y+.006)
X+=.006*bell((I-56)/5)*bell((J-60)/9)*(I<70)
Y-=.005*bell((I-56)/5)*bell((J-60)/9)*(I<70)
X+=d*np.sin(a)
Y+=d*np.cos(a)
# 5. Slide grid samples along the existing surface. Place the inside of
# each narrow band at a metric distance from its outside selvedge, including
# the bias where a mesh row is almost tangent to the running edge.
from scipy.spatial import cKDTree
def spacing(start,reverse,control):
    q=p[:,::-1] if reverse else p
    edge=q[:,0].copy()
    line=CubicSpline(np.arange(369),edge)(np.linspace(start-14,368,(382-start)*24+1))
    tree=cKDTree(line)
    dist=tree.query(q[start:,:24])[0]
    wanted=np.interp(np.arange(start,369),*np.array(control).T)
    offset=np.array([np.interp(w,np.maximum.accumulate(s),np.arange(24)) for w,s in zip(wanted,dist)])
    offset=blur(np.clip(offset,1.65,13),.95,mode='nearest')
    for r,pivot in enumerate(offset,start):
        jac=pivot/5
        cols=np.arange(30)
        # A monotone re-spacing, blending back into the untouched interior.
        src=np.where(cols<=5,cols*jac,cols+(pivot-5)*(1-ease((cols-5)/21)))
        s=q[r,:30].copy()
        q[r,:30]=CubicSpline(cols,s)(src)
spacing(170,True,[(170,.095),(180,.094),(183,.056),(185,.031),
    (244,.031),(267,.027),(272,.023),(287,.023),(298,.025),(368,.025)])
spacing(185,False,[(185,.071),(190,.036),(249,.036),(265,.033),(270,.028),
    (277,.024),(298,.024),(368,.024)])
# Ease the seam allowance along the bias at the start of the right
# underarm trim. Let the first cross-thread meet the edge squarely.
rows=np.arange(369)
for col in range(20):
    advance=3.9*min(1,col/5)*(1-ease((col-5)/14))
    src=rows+advance*bell((rows-190)/8.5)
    p[:,col]=CubicSpline(rows,p[:,col])(src)
# Make the last row linearly spaced as well as straight.
p[-1]=np.linspace(p[-1,0],p[-1,-1],79)
p[:,:,2]=np.maximum(p[:,:,2],0)
assert np.array_equal(p[72:139],np.load(root/'approved.npy')[72:139])
assert np.max(np.abs(np.diff(p[-1],2,axis=0)))<1e-8
np.savez(root/'cut.npz',p=p,mats=mats)
