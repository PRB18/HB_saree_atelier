"""Bake a white-label handloom relief into a tangent normal map, never albedo."""
from pathlib import Path
import os
import numpy as np
from PIL import Image

root=Path(os.environ['FIG'])
size=2048
y,x=np.indices((size,size),dtype='f')
# Image-space y increases downward, corresponding to distance from the top rail.
u=(x+.5)/size*5.5
v=(y+.5)/size*2.2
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
# Re-bake each straight strip at its physical width, including gutters.
rails=np.load(root/'rails.npz')
band=np.zeros_like(x,dtype=bool)
border=np.zeros_like(x)
for name in ['hem','bias','sweep','inner','drop']:
    (x0,y0),(x1,y1)=rails[name]
    width=y1-y0
    hit=(u>=x0-.009)&(u<x1+.009)&(v>=y0-.008)&(v<y1+.008)
    a=repeat(u[hit]-x0,(x1-x0)/round((x1-x0)/min(.063,width*.92)))
    d=(v[hit]-y0)/width
    sel=np.minimum(d,1-d)
    b=(d-.5)/.70
    line=petal(a,b,7)
    line+=.47*stroke(abs(a)+abs(b)*.76-.46,.039)
    line+=.44*stroke(abs(a)-.493,.042)*stroke(b,.12)
    for t,w in [(.043,.014),(.119,.012),(.18,.009)]:
        line+=.81*stroke(sel-t,max(w,.00061/width))
    line+=.54*stroke(sel-.083,.023)*(.5+.5*cos(a*2*pi*5))
    border[hit]=line
    band|=hit
(x0,y0),(x1,y1)=rails['panel']
panel=(u>=x0-.012)&(u<x1+.012)&(v>=y0-.012)&(v<y1+.012)
a=repeat(u-x0,(x1-x0)/7)
b=repeat(v-y0,(y1-y0)/5)
tile=petal(a,b,8)+.62*stroke(abs(a)+abs(b)-.48,.03)
tile+=.48*stroke(abs(a)+abs(b)-.565,.027)
tile+=.67*stroke(repeat(u-x0,(x1-x0)/14),.038)*(abs(b)>.36)
# Very low brocade relief in the field. Repeat scales in actual metres.
a=repeat(u+.058*(np.floor(v/.112)%2),.116)
b=repeat(v-.056,.112)
sprig=.38*petal(a*2.25,b*2.2,6)*np.exp(-12*(a*a+b*b))
diamond=.21*stroke(abs(repeat(u,.047))+abs(repeat(v,.047))-.49,.071)
# Temporary, scalar thread coverage for live recolouring in the look reviews.
thread=np.clip(np.where(band,1.5*border,np.where(panel,1.55*tile,
        sprig*3.7+diamond*.68)),0,1).astype('f')
np.save(root/'thread.npy',thread)
Image.fromarray(np.rint(thread*255).astype('uint8')).save(root/'live.png')

# Runtime sample swatch. Independent, tileable coverage in RGB avoids
# enlarging the 2K normal or embedding a fixed colourway in the model.
ty,tx=(np.indices((512,512),dtype='f')+.5)/512
warp=1.-.18*(.5+.5*cos(2*pi*ty*101))
a=repeat(tx+.5*np.floor(ty*2),1)
b=repeat(ty*2-.5,1)
bud=petal(a*2.25,b*2.20,6)*np.exp(-11*(a*a+b*b))
lattice=abs(repeat(tx*3,1))+abs(repeat(ty*6,1))
field=1.2*bud+.108*stroke(lattice-.50,.033)
a=repeat(tx,1)
b=(ty-.5)/.70
d=np.minimum(ty,1-ty)
blade=abs(a)+abs(b)*.76
angle=np.arctan2(b,a)
rad=np.hypot(a,b)
rim=.318+.086*cos(7*angle)
trim=stroke(rad-rim,.015)+.72*stroke(rad-.86*rim,.011)
trim+=.92*stroke(rad-.60*rim,.015)+.8*stroke(rad-.096,.012)
trim+=.85*stroke(rad,.068)+.74*stroke(rad-.245,.022)*(.5+.5*cos(7*angle))**6
trim+=.72*stroke(blade-.46,.012)
trim+=.54*stroke(blade-.42,.008)+.82*stroke(abs(a)-.492,.013)*stroke(b,.106)
for center,width in [(.022,.007),(.046,.009),(.118,.008),(.144,.004),(.174,.006)]:
    trim+=.93*stroke(d-center,width)
trim+=.78*stroke(d-.082,.019)*(.5+.5*cos(2*pi*tx*13))
trim+=.35*stroke(d-.08-.018*sin(2*pi*tx*13),.004)
b=repeat(ty,1)
end=petal(a,b,8)+.6*stroke(abs(a)+abs(b)-.48,.018)+.55*stroke(abs(a)+abs(b)-.565,.014)
end+=.70*stroke(repeat(tx*2,1),.025)*(abs(b)>.36)
mask=np.dstack([field,trim,end])*warp[...,None]
Image.fromarray(np.rint(np.clip(mask,0,1)*255).astype('uint8')).save(root/'swatch.png')
# A shallow, regular plain weave. Keep the brocade coverage independent
# of the tangent vectors so changing motifs never leaves embossed ghosts.
# Bake a periodic tile at full map resolution for use over the entire Loom.
a = (x+.5)*(2*pi/8)
b = (y+.5)*(2*pi/8)
crossing = cos(a)*cos(b)
height = .034*cos(2*a)+.039*cos(2*b)+.022*crossing
du = np.roll(height,-1,1)-np.roll(height,1,1)
dv = np.roll(height,-1,0)-np.roll(height,1,0)
normal = np.stack((-.5*du,.5*dv,np.ones_like(x)),axis=-1)
normal /= np.linalg.norm(normal,axis=2,keepdims=True)
Image.fromarray(np.rint(127.5*(normal+1)).astype('uint8')).save(root/'Relief.png',optimize=True)
