"""Stage A2. A spatially varying draft sampled by Blender Cloth."""
import bpy
import numpy as np

def apply_field(sc, study):
    lift,depth,gravity,duration=study.float_field
    if duration < 6 or gravity < 0 or not (lift or depth):
        raise ValueError('Expected at least six frames, nonnegative gravity and a nonzero draft')
    if study.crest and not study.updraft:
        raise ValueError('The crest adjustment needs a height-dependent updraft')
    sc.gravity.z=-9.81*gravity
    bpy.ops.object.effector_add(type='TEXTURE',location=(0.,0.,.55))
    air=bpy.context.object
    air.name='Mid-float | distributed buoyancy and crossflow'
    air.scale=(3.,3.,3.)
    field=air.field
    field.texture_mode='RGB'
    field.use_object_coords=True
    field.use_2d_force=False
    w,h=512,256 if study.updraft else 8
    x=((np.arange(w)+.5)/w-.5)*6
    pixels=np.full((h,w,4),.5,dtype=np.float32)
    pixels[:,:,3]=1.
    phase=2*np.pi*(x+.37)/2.96
    blend=np.clip((2.7-np.abs(x))/.85,0.,1.)
    blend=blend*blend*(3.-2.*blend)
    envelope=.45+.55*blend
    buoyancy=.16+.78*np.cos(phase)*envelope
    breeze=-.12+.76*np.cos(phase+.14)*envelope
    turn=np.exp(-((x-2.88)/.63)**2)*study.return_flow
    buoyancy-=.29*turn
    breeze-=turn
    if study.updraft:
        # Sample the field across X and height. Concentrate part of the
        # lift near the upper edge to let the free hem fall on its own.
        air.rotation_euler.x=np.pi/2
        z=(((np.arange(h)+.5)/h-.5)*6+.55)[:,None]
        high=np.exp(-((z-1.35)/.42)**2)
        jets=np.exp(-((x+.32)/.38)**2)+.81*np.exp(-((x-2.26)/.44)**2)
        buoyancy=buoyancy+study.updraft*(high*jets-.073)
        breeze=breeze+study.updraft*(high-.26)*(.52*np.cos(phase+.3)+.3)
        if study.crest:
            crown=np.exp(-((x+.34)/.265)**2-((z-1.34)/.32)**2)
            buoyancy+=abs(study.crest)*.43*crown
            breeze+=study.crest*crown
    strength=2.1*max(abs(lift)*np.max(abs(buoyancy)),abs(depth)*np.max(abs(breeze)))
    pixels[:,:,2]-=lift*buoyancy/strength
    pixels[:,:,1]-=depth*breeze/strength
    im=bpy.data.images.new('Wide air current',width=w,height=h,float_buffer=True)
    im.colorspace_settings.name='Non-Color'
    im.pixels.foreach_set(pixels.ravel())
    im.update()
    im.pack()
    tex=bpy.data.textures.new('Air velocity profile',type='IMAGE')
    tex.image=im
    tex.extension='EXTEND'
    field.texture=tex
    for t,k in [(1,.58),(int(duration*.36),1.),(int(duration*.78),.85),(int(duration),0.)]:
        field.strength=strength*k
        field.keyframe_insert(data_path='strength',frame=t)
