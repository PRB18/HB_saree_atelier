"""Run in a fresh Blender 5.3 background process on Nivi.blend. Units in metres."""
from pathlib import Path
import bpy, numpy as np
root = Path.cwd()
out = root/'studies/hbfall'
objects = [o for o in bpy.context.scene.objects if o.type=='MESH' and o.name!='Floor']
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1
bpy.context.preferences.filepaths.file_preview_type='NONE'
bpy.context.preferences.filepaths.save_version=0
def step(a,b,t):
    q=np.clip((t-a)/(b-a),0,1)
    return q*q*(3-2*q)
def bell(v,r):
    return np.exp(-(v/r)**2)
def key(obj,name,pts):
    assert np.isfinite(pts).all()
    if not obj.data.shape_keys:obj.shape_key_add(name='Basis',from_mix=False)
    k=obj.shape_key_add(name=name,from_mix=False)
    k.data.foreach_set('co',np.ascontiguousarray(pts,'f').ravel())
    k.value=0
for obj in objects:
    p=np.array([v.co[:] for v in obj.data.vertices])
    x,y,z=p.T
    if obj.name=='Porcelain form':
        # Lift the clavicle shelf, extend the soft return over the tendon.
        q=p.copy()
        q[:,1]-=.0018*bell(z-1.595-.15*abs(x),.009)*step(.006,.033,abs(x))*step(.093,.059,abs(x))*step(-.015,-.055,y)
        # Ease the outer wrist into the forearm and separate the fingertips.
        tip=step(1.043,.931,z)*step(-.19,-.225,x)
        q[:,0]+=.006*tip*step(-.012,-.06,y)
        q[:,1]+=.002*bell(z-1.095,.025)*step(-.17,-.20,x)
        obj.data.vertices.foreach_set('co',q.astype('f').ravel())
        obj.data.update()
    if obj.name=='Saree':
        # A sculpt over the original settled Nivi. Pin the waist, palm and shoulder.
        # Use a smooth spatial field shared by both sides of every pleat.
        skirt=step(.89,.015,z)
        trailing=step(.15,.46,x)+step(.16,.40,y)*step(.1,.27,x)
        trailing=np.clip(trailing,0,1)
        a=np.arctan2(y,x)
        radius=np.hypot(x,y)
        for name,flare,flute,train,sway in [('Banarasi',.067,.012,.028,.006),('Kanjivaram',.14,.016,.05,.001),('Chanderi',-.018,.009,-.04,.022),('Organza',.245,.024,.087,.032)]:
            q=p.copy()
            fullness=skirt*(1-trailing)*(flare+flute*np.sin(11*a+z*1.45)/np.maximum(.13,radius))
            q[:,0]+=x*fullness+trailing*train*step(1.25,.1,z)+sway*bell(z-.54,.32)
            q[:,1]+=y*fullness+.38*trailing*train*step(1.10,.08,z)+sway*np.sin(z*7.)*trailing
            q[:,2]+=step(.105,.009,z)*(.004+.004*np.sin(13*a+1.9))*(1-trailing)
            key(obj,name,q)
    if obj.name in ('Scoop blouse','Tailoring seams','Raised paisleys','Dori and latkans'):
        # Independent fitted front and back necklines; carry the binding with the cloth.
        ax=abs(x)
        for name,depth,side in [('V neck',-.042,-1),('Square neck',-.028,-1),('Raised back',.046,1),('V back',-.028,1)]:
            q=p.copy()
            w=step(.008,.046,side*y)*step(.112,.076,ax)
            w*=step(1.404,1.516,z) if side<0 else step(1.309,1.386,z)
            if name.startswith('V'): w*=np.maximum(0,1-ax/.076)
            elif name=='Square neck': w*=np.minimum(1,(ax/.061)**2)*step(.098,.070,ax)*.80
            else: w*=step(1.573,1.432,z)
            d=depth*w
            q[:,2]+=d
            q[:,1]+=d*(.96 if side<0 else .55)
            key(obj,name,q)
        w=step(.136,.172,ax)*step(1.487,1.328,z)
        for name,amount in [('Short sleeve',.062),('Bell sleeve',.021)]:
            q=p.copy()
            if name=='Short sleeve':
                q[:,2]+=w*amount
                q[:,0]-=np.sign(x)*.29*w*amount
                q[:,1]+=np.where(x>0,.46,.004)*w*amount
                q[:,1]+=(y-np.where(x>0,-.073+.47*(z-1.34),-.02))*.16*w
                q[:,0]+=(x-np.sign(x)*(.216-(z-1.34)*.27))*.12*w
            else:
                cx=np.sign(x)*(.216-(z-1.34)*.26)
                cy=np.where(x>0,-.073+.47*(z-1.34),-.020)
                q[:,0]+=(x-cx)*w*w*.39
                q[:,1]+=(y-cy)*w*w*.39
            key(obj,name,q)
    for uv in obj.data.uv_layers:uv.active_render=uv.name=='Loom'
    obj.data.uv_layers.active_index=0
bpy.ops.object.select_all(action='DESELECT')
for obj in objects:obj.select_set(True)
bpy.context.view_layer.objects.active=bpy.data.objects['Saree']
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Couture.blend'),compress=True,relative_remap=False)
bpy.ops.export_scene.gltf(filepath=str(root/'qa-output'/'raw.glb'),export_format='GLB',use_selection=True,export_extras=True,export_normals=True,export_texcoords=True,export_yup=True,export_animations=False,export_morph=True,export_morph_normal=True,export_cameras=False,export_lights=False)
