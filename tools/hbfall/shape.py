"""Local sculpt of the approved HB Fall study, Blender Z up in metres."""
import numpy as np
from numpy import exp, sin, cos

def smooth(t):
    t = np.clip(t,0,1)
    return t*t*(3-2*t)

def bell(x, width):
    return exp(-(x/width)**2)

def silhouette(p):
    """Shared space deformation keeps the tailored layers registered."""
    x,y,z = p.T
    out = p.copy()
    X,Y,Z = out.T
    # Balance the stance under the rib cage. Keep a small contrapposto.
    hip = bell(z-.861,.139)
    waist = bell(z-1.076,.099)
    leg = 1-smooth((z-.476)/.336)
    mid = .026*bell(z-.843,.32)
    X -= .011*hip
    X += (x-mid)*(.049*hip-.063*waist-.135*leg)
    X += .009*bell(z-.476,.174) - .004*bell(z-.125,.13)
    Y += (y+.017)*(.027*hip-.038*waist-.046*leg)
    Y += .006*bell(z-.831,.106)*smooth((y-.016)/.11)
    # The upper edge follows the collarbone. Shape the volume of the
    # rib cage separately from the two soft lobes of the bust.
    chest = bell(z-1.215,.093)
    front = smooth((-y-.043)/.078)
    X += x*(.034*chest-.035*bell(z-1.365,.075))
    fullness = bell(abs(x-.001)-.073,.064)
    Y -= front*((.006+.009*fullness)*chest-.009*bell(z-1.126,.047))
    Z += front*.008*bell(z-1.218,.088)
    Z -= .009*smooth((abs(x)-.082)/.127)*smooth((z-1.24)/.104)
    Z += .027*smooth((z-1.370)/.096)*bell(x,.15)
    # A clean, slightly longer neck above the stand.
    neck = smooth((z-1.412)/.039)*bell(x,.095)
    Z += .013*neck
    X -= .048*neck*(x-.008)
    Y -= .043*neck*(y-.003)
    return out

def hands(p):
    x,y,z = p.T
    out = p.copy()
    X,Y,Z = out.T
    # Close the finger fan gradually distal to the metacarpals.
    left = (x>-.127)&(z<1.21)
    d = (.070-x)*.732+(.999-z)*.682
    across = (.070-x)*.682+(z-.999)*.732
    gather = (.43*smooth((d-.071)/.088)+.035*smooth(d/.08))*left
    X += gather*.682*across
    Z -= gather*.732*across
    thumb = smooth((across-.027)/.032)*smooth((y+.24)/.038)*left
    Z -= .010*thumb
    Y -= .007*thumb
    # The distal joints follow the silk instead of pointing outward.
    Y += left*.004*smooth((d-.10)/.063)
    right = (x<-.127)&(z<1.06)
    X -= right*(.017*smooth((.863-z)/.075)+.023*smooth((x+.215)/.055))
    Y += right*.014*smooth((.885-z)/.092)
    Z -= right*.005*smooth((.862-z)/.08)
    return out

def fitted(p,part):
    x,y,z = p.T
    out = silhouette(p)
    if part=='Neck cap and hands':
        out += hands(p)-p
    if part not in ('Neck cap and hands','Fitted high collar blouse'):
        return out
    # Project each sleeve onto its shoulder, elbow and wrist segments.
    for sign,wrist,elbow,shoulder in [
        (-1,[-.2296,-.1282,.8939],[-.2142,-.0211,1.0886],[-.1473,-.0134,1.3246]),
        ( 1,[.07,-.2204,.9987],[.224,-.0907,1.0939],[.160,-.0027,1.314])]:
        w,e,s = map(np.asarray,(wrist,elbow,shoulder))
        a,b = e-w,s-e
        fore = ((p-w)@a)/(a@a)
        upper = ((p-e)@b)/(b@b)
        radial = p-w-np.clip(fore,0,1)[:,None]*a
        outer = p-e-np.clip(upper,0,1)[:,None]*b
        df = np.linalg.norm(radial,axis=1)
        du = np.linalg.norm(outer,axis=1)
        if part=='Neck cap and hands':
            mask = ((z<1.19)&((x>-.127) if sign==1 else (x<-.127))).astype(float)
        else:
            mask = np.maximum(1-smooth((df-.060)/.026),1-smooth((du-.055)/.024))
        mask *= 1-smooth((z-1.213)/.114)
        arm = p.copy() if part!='Neck cap and hands' else hands(p)
        lift = 1-smooth((fore-.015)/1.05)
        if sign==1:
            arm[:,2] += .045*lift+.017*bell(z-1.091,.080)
            arm[:,0] += .012*lift
            arm[:,1] -= .032*lift+.029*bell(fore-.595,.264)
        else:
            arm[:,0] -= .002*bell(z-.87,.165)
            arm[:,1] += .013*lift
        if part=='Fitted high collar blouse':
            # Shallow gathers on the inside bend and along the fitted cuff.
            nearest = np.where((df<du)[:,None],radial,outer)
            r = np.linalg.norm(nearest,axis=1)
            l = np.where(df<du,fore-1,upper)
            inner = smooth((.021-nearest[:,1])/.058)
            fold = (.0023*inner*bell(l,.29)*sin(40*l+38*nearest[:,0])
                    +.0011*bell(fore-.19,.14)*sin(46*fore+37*nearest[:,1]))
            factor = -.042*bell(l-.53,.416)+.019*bell(l+.4,.34)
            arm += nearest*(factor+fold/np.maximum(.02,r))[:,None]
        out += (arm-out)*mask[:,None]
    return out
