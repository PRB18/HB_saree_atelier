"""Take only the MPFB form, fitted blouse and studio from the HBFall study."""
from pathlib import Path
import sys, os, bpy
import numpy as np
sys.path.insert(0,str(Path(__file__).parent))
from shape import fitted, smooth
root=Path(os.environ['FIG'])
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1.
scene.frame_set(1)
bpy.context.preferences.filepaths.file_preview_type='NONE'
bpy.ops.object.select_all(action='DESELECT')
for ob in list(scene.objects):
    if ob.hide_render or ob.name=='Saree' or ob.type=='ARMATURE':
        bpy.data.objects.remove(ob,do_unlink=True)
    elif ob.name!='Floor' and ob.type in ('MESH','CURVE'):
        for mod in list(ob.modifiers):
            if mod.type=='COLLISION':
                ob.modifiers.remove(mod)
                continue
            if ob.name=='Fitted high collar blouse' and mod.type=='SOLIDIFY':
                mod.thickness=.00175
                mod.offset=1.
        ob.select_set(True)
bpy.context.view_layer.objects.active=bpy.data.objects['Fitted high collar blouse']
bpy.ops.object.convert(target='MESH')
for ob in list(bpy.context.selected_objects):
    mesh=ob.data
    assert ob.matrix_world.is_identity
    p=np.empty((len(mesh.vertices),3),'f')
    mesh.vertices.foreach_get('co',p.ravel())
    p=fitted(p.astype(float),ob.name)
    p[:,:2]*=1.045
    p[:,2]=1.196+1.084*(p[:,2]-.98)
    if ob.name=='Fitted high collar blouse' or 'seam' in ob.name:
        x,y,z=p.T
        # Tuck the lower facing inside the waist. Spare both sleeves.
        trunk=np.ones_like(z)
        if ob.name=='Fitted high collar blouse':
            edges=np.array([e.vertices[:] for e in mesh.edges])
            eligible=z<1.324
            a,b=edges[eligible[edges].all(1)].T
            trunk=((abs(x)<.062)&(abs(y)<.077)&eligible).astype(float)
            for _ in range(115):
                np.maximum.at(trunk,a,trunk[b])
                np.maximum.at(trunk,b,trunk[a])
        low=trunk*(1-smooth((z-1.181)/.117))
        p[:,0] -= .27*(x-.006)*low
        p[:,1] -= .25*(y+.026)*low
        p[:,2] -= .025*low
        waist=trunk*(1-smooth((z-1.221)/.076))
        norm=np.hypot((x-.006)/.119,(y+.024)/.078)
        w=waist*np.maximum(0.,1.-1./np.maximum(norm,.02))
        p[:,0]-=w*(x-.006)
        p[:,1]-=w*(y+.024)
    if ob.name=='Neck cap and hands':
        # Flat, horizontal porcelain neck cut, retaining a rounded arris.
        z=p[:,2]
        neck=z>1.69
        z[neck]=np.minimum(z[neck],1.748)
        p[neck,2]=z[neck]
        p[:,0] += .002*smooth((1.157-z)/.084)
    mesh.vertices.foreach_set('co',p.astype('f').ravel())
    mesh.update()
    print(ob.name,len(mesh.loop_triangles),p.min(0).round(4),p.max(0).round(4))
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Form.blend'),compress=True)
