"""Bake a white-label handloom relief into a tangent normal map, never albedo."""
from pathlib import Path
import os
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image

root=Path(os.environ['FIG'])
size=2048
y,x=np.indices((size,size),dtype='f')
# Image-space y increases downward, corresponding to distance from the top rail.
u=(x+.5)/size*5.5
v=(y+.5)/size*1.15
pi=np.pi
cos,sin=np.cos,np.sin
def stroke(distance,r):
    return np.exp(-(distance/r)**2)
def repeat(a,w):
    return (a/w+.5)%1-.5

def petal(x,y,n):
    angle=np.arctan2(y,x)
    r=np.hypot(x,y)
    edge=.32+.093*cos(n*angle)
    return (.68*stroke(r-edge,.034)+.45*stroke(r-.62*edge,.032)
            +.86*stroke(r-.097,.028)+.52*stroke(r,.061)+
            .54*stroke(r-.62,.032)*(.5+.5*cos(n*angle))**2)
sel=np.minimum(v,1.15-v)
band=sel<.08
panel=(u>5.08)&~band
a=repeat(u,5.5/88)
b=(sel-.04)/.056
border=petal(a,b,7)
border+=.49*stroke(abs(a)+abs(b)*.76-.46,.035)
border+=.44*stroke(abs(a)-.493,.042)*stroke(b,.12)
for t,w in [(.003,.0011),(.006,.0005),(.011,.00065),(.016,.0007),(.068,.001),(.076,.0008)]:
    border+=.77*stroke(sel-t,w)
border+=.55*stroke(sel-.073,.0018)*(.5+.5*cos(u*2*pi/.011))
border+=.58*stroke(sel-.008,.0019)*(.5+.5*cos(u*2*pi/.012))
# Staggered flower and diamond cartouches within the dedicated pallu.
a=repeat(u-5.08,.084)
b=repeat(v-.04,.084)
tile=petal(a,b,8)+.62*stroke(abs(a)+abs(b)-.48,.023)
tile+=.45*stroke(abs(a)+abs(b)-.565,.028)
tile+=.75*stroke(repeat(u-5.08,.042),.04)*(abs(b)>.36)
# Very low brocade relief in the field. Repeat scales in actual metres.
a=repeat(u+.058*(np.floor(v/.112)%2),.116)
b=repeat(v-.056,.112)
sprig=.38*petal(a*2.25,b*2.2,6)*np.exp(-12*(a*a+b*b))
diamond=.21*stroke(abs(repeat(u,.047))+abs(repeat(v,.047))-.49,.071)
design=np.where(band,border,np.where(panel,tile,sprig+diamond))
# Temporary, scalar thread coverage for live recolouring in the look reviews.
np.save(root/'thread.npy',np.clip(np.where(band,1.5*border,np.where(panel,1.55*tile,
        sprig*3.7+diamond*.68)),0,1).astype('f'))
height=gaussian_filter(design,(.48,.45),mode='wrap')
dv,du=np.gradient(height)
nx=-du*.99
ny=dv*.87+.043*sin(2*pi*y/4)
nz=np.ones_like(nx)
normal=np.stack((nx,ny,nz),axis=-1)
normal/=np.linalg.norm(normal,axis=2,keepdims=True)
Image.fromarray(np.rint(127.5*(normal+1)).astype('uint8')).save(root/'Relief.png',optimize=True)
