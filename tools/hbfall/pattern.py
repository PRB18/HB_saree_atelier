"""One 5500 x 1150 mm cloth. Set the loom first, then dress the pin cage."""
import numpy as np
from numpy import sin,cos,pi,exp
from scipy.interpolate import PchipInterpolator
from pathlib import Path
import os
from shape import smooth,bell
root=Path(os.environ['FIG'])
N,M=368,78
i,j=np.indices((N+1,M+1))
# Exact 80 mm selvedges and 420 mm brocade end.
U=np.interp(i,[0,340,N],[0,5.08,5.5])
V=np.interp(j,[0,5,M-5,M],[0,.08,1.07,1.15])
flat=np.stack([U,V,np.zeros_like(U)],axis=2)
uv=np.stack([U/5.5,1-V/1.15],axis=2)
ids=np.arange(i.size).reshape(i.shape)
quads=np.stack([ids[:-1,:-1],ids[:-1,1:],ids[1:,1:],ids[1:,:-1]],axis=2).reshape(-1,4)
slot=np.where((V[:-1,:-1]<.07999)|(V[:-1,:-1]>=1.06999),1,np.where(i[:-1,:-1]>=340,2,0))

def curve(rows):
    a=np.array(rows)
    return PchipInterpolator(a[:,0],a[:,1:],axis=0)
# Horizontal radii, centre of the supporting petticoat, in metres.
profile=curve([
 [0,.219,.176,-.017,.004],[.072,.197,.157,-.017,-.004],
 [.24,.163,.132,-.009,-.013],[.46,.149,.123,.002,-.012],
 [.57,.148,.124,.008,-.009],[.72,.165,.124,.016,-.007],
 [.87,.189,.131,.021,-.001],[.959,.200,.137,.021,.002],
 [1.015,.198,.136,.020,.004],[1.084,.183,.121,.017,.002],
 [1.15,.157,.106,.014,-.010],[1.205,.139,.096,.009,-.022],
 [1.26,.131,.090,.004,-.033],[1.30,.136,.096,.000,-.035]])
def circle(a,h,extra=0):
    rx,ry,cx,cy=profile(h).transpose(2,0,1)
    return np.stack([cx+(rx+extra)*sin(a),cy-(ry+extra)*cos(a),h],axis=-1)

def knife(t):
    # Long outer face, short return, rounded fold at both tangencies.
    q=t%1
    r=np.where(q<.63,q/.63,(1-q)/.37)
    return .76*r+.24*smooth(r)

def fall(z):
    return smooth((.75-z)/.69)

def ripples(a,h):
    weight=smooth((.68-h)/.59)
    cloth=.006*sin(7*a-3*h+sin(2*a+h))+.005*sin(12*a+3*h)
    cloth+=.009*bell(h,.126)*sin(9*a+4*h+sin(3*a))
    return weight*cloth

A,B,C,D=72,156,207,263
s=i[:C+1]
v=V[:C+1]/1.15
t=np.clip((s-B)/(C-B),0,1)
pleat=np.clip((s-A)/(B-A),0,1)
h_top=1.218+.041*smooth((t-.33)/.64)
hem=.008+.0025*sin(.43*s)+.002*sin(.71*s+.33)
h=h_top*(1-v)+hem*v
loose=fall(h)
mid=-.110-.108*loose+.037*sin(4*v)
extent=.47+.205*smooth(v/.44)+.57*loose+.17*loose**5
start=mid-extent*.55
stop=mid+extent*.45
a=start-(2*pi+.34)*(1-s/A)
extra=.003+.013*smooth((s-62)/10)-.005*(1-smooth(s/15))
inner=circle(a,h,extra+ripples(a,h))
# Six knife folds, pinched at their source, gradually opening from the knee.
phase=6*pleat+(.055+.11*loose)*sin(pleat*pi)*sin(14*pleat+4*v)
q=knife(phase)
ap=start+pleat*extent+(.182+.056*v+.072*loose)*q
fp=.016+.008*pleat+(.020+.017*smooth(v/.21)+.026*loose)*q*(1+.145*sin(11*pleat+5.4*v))
fp+=.0015*sin(12*v+10*pleat)*sin(pi*pleat)
fan=circle(ap,h,fp+ripples(ap,h))
# Carry the bottom edge around the entire back at floor level. All lift
# happens on the front after the right side, never across the back calf.
aw=stop+(2*pi-1.485-stop)*t+.17*sin(t*pi)*v
wr=.024-.009*smooth(t/.58)+ripples(aw,h)
wr+=.0028*sin(27*t-36*v+1.25*sin(6*t+5*v))*bell(v-.27,.33)*sin(t*pi)
for c,sl,depth in [(.043,.34,.005),(.104,.39,.006),(.163,.46,.004),(.25,.47,.004),
                   (.408,.27,.005),(.519,-.27,.0045)]:
    r=v-c-sl*t+.015*sin(t*7+c*8)
    wr+=depth*bell(t-.175,.17)*(bell(r,.013)-.58*bell(r-.018,.021))
wr+=.007*bell(v-.58,.17)*sin(26*v+11*t)*sin(t*pi)
wrap=circle(aw,h,wr)
bottom=np.where((s<A)[...,None],inner,np.where((s<B)[...,None],fan,wrap))
bottom[:,:,0]-=.003*bell(s-C,4)*bell(h-1.245,.065)
# Move the lower border towards the floor in the last few centimetres.
bottom[:,:,1]+=smooth((.135-h)/.124)*(.023*smooth((bottom[:,:,1]-.01)/.11)-.009)
# Seven guide points across each fold stack. The shoulder crown follows
# an arc from clavicle to scapula. Upper selvedge follows the bust line.
stations=curve([
 [0,-.144,-.044,1.246,-.255,-.002,.008,-.225,-.027,.633],
 [.11,-.147,-.132,1.321,-.199,-.144,.184,-.210,-.138,.793],
 [.23,-.118,-.192,1.389,-.163,-.167,.406,-.174,-.173,.912],
 [.39,-.041,-.218,1.468,-.110,-.205,.678,-.111,-.204,1.056],
 [.53,.035,-.179,1.536,-.041,-.220,.855,-.023,-.199,1.165],
 [.65,.080,-.122,1.580,.039,-.202,1.021,.049,-.216,1.303],
 [.75,.092,-.090,1.614,.105,-.157,1.198,.105,-.214,1.420],
 [.85,.096,-.069,1.644,.165,-.131,1.401,.139,-.154,1.514],
 [.94,.099,-.040,1.667,.197,-.085,1.550,.153,-.087,1.608],
 [1,.102,.008,1.674,.206,.008,1.612,.156,.008,1.649]])
s=(i[C:D+1]-C)/(D-C)
v=V[C:D+1]/1.15
axes=stations(s)
h0,h1,pivot=np.split(axes,3,axis=2)
w=v[...,None]
sash=h0*(1-w)+h1*w+4*w*(1-w)*(pivot-(h0+h1)/2)
q=knife(5*v+.11*sin(8*s)*sin(pi*v))
a=(.014+.008*bell(s-.49,.23))*(1-smooth((s-.73)/.25))+.004
sash[:,:,1]-=a*q*(1-smooth((s-.76)/.24))
sash[:,:,0]+=a*q*(.39+.5*smooth((s-.56)/.32))
sash[:,:,2]+=.006*q*smooth((s-.64)/.31)
sash[:,:,1]-=.0035*bell(s-.41,.30)*sin(34*v-4*s)*sin(v*pi)
sash+=(bottom[-1]-sash[0])[None,:,:]*(1-smooth(s/.11))[...,None]
sash[:,:,1]-=.028*bell(s-.386,.162)*bell(sash[:,:,2]-.956,.135)
sash[:,:,1]+=.061*bell(sash[:,:,2]-1.282,.095)*bell(s-.81,.108)
sash[:,:,1]+=.011*bell(sash[:,:,2]-1.174,.092)*bell(s-.53,.132)
# Pallu, on the back of the shoulder, dropping vertically with a rolled toe.
s=(i[D:]-D)/(N-D)
v=V[D:]/1.15
phase=5*v+.107*sin(pi*v)*sin(6*s+9*v)
q=knife(phase)
top=sash[-1]
release=smooth(s/.22)
opening=smooth((s-.16)/.73)
x=top[:,0]+.042*release+.028*opening+.115*opening*(v-.3)+.006*sin(6*s)*release
x+=.009*sin(9*v+4*s)*opening+.002*q*release
y=top[:,1]+.105*(1-exp(-s*26))+.026*release+.010*opening
y+=(.034*q+.013*cos(4*v+3*s)-.087*v**1.9)*release+.035*bell(s-.43,.134)
z=top[:,2]-(1.742+.034*v)*s+.055*(1-exp(-s*29))+.006*(q-.4)*release
toe=.5*(np.sqrt(z*z+.00093)-z)
x+=toe*(.81+.11*v)
y+=toe*(.96-.1*v)
y-=.027*q*smooth((s-.902)/.081)
z=z+toe+.003+.0035*toe/.113*(1+sin(19*v))
tail=np.stack([x,y,z],axis=-1)
xyz=np.concatenate([bottom[:-1],sash[:-1],tail])
# Ease body load across a wide waist band with a short, strong shoulder pin.
pin=np.maximum((1-smooth((V-.023)/.084))*(i<=C),
               1-smooth((abs(i-D)-2)/9))
pin=np.maximum(pin,.54*bell((i-D)/N,.043))
pin=np.maximum(pin,.56*(i>=A)*(i<=B)*(1-smooth((V-.072)/.61)))
pin=np.maximum(pin,.28*(i<=C)*smooth((V-.99)/.14))
pin=np.maximum(pin,.15*(i>D)*smooth((i-D)/16))
pin=np.maximum(pin,.40*bell((i-C)/N,.082)*bell(V-.12,.32))
a,h=np.meshgrid(np.arange(96)*2*pi/96,np.linspace(.018,1.205,63),indexing='ij')
lining=circle(a,h,-.011-.021*fall(h))
np.savez(root/'pattern.npz',flat=flat,uv=uv,quad=quads,slot=slot.ravel(),
         xyz=xyz,pin=pin,lining=lining)
