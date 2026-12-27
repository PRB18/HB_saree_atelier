"""Cycles proof set. Colour is applied live, never saved in the white export."""
import os, sys, bpy
from pathlib import Path
import numpy as np
os.environ.setdefault('SIZE','1640')
sys.path.insert(0,str(Path(__file__).parent))
from review import sc,shot,root,size
sc.cycles.use_adaptive_sampling=False
sc.cycles.samples=48 if size>900 else 6
mats={m.name:m for o in sc.objects if o.type=='MESH' and o.name!='Floor' for m in o.data.materials}
silks=('saree_body','saree_border','saree_pallu')
coverage=bpy.data.images.new('Thread coverage',2048,2048,alpha=False,float_buffer=True)
coverage.colorspace_settings.name='Non-Color'
pixels=np.ones((2048,2048,4),'f')
pixels[:,:,:3]=np.load(root/'thread.npy')[::-1,:,None]
coverage.pixels.foreach_set(pixels.ravel())
coverage.update()
del pixels
def color(rgb):return (*rgb,1.)
def style(mode):
    warm=mode=='ivory'
    dark=mode=='noir'
    for name,mat in mats.items():
        tree=mat.node_tree
        bs=tree.nodes.get('Principled BSDF')
        link=tree.links.new
        inputs=bs.inputs
        for sock in ('Base Color','Normal'):
            for edge in list(inputs[sock].links):tree.links.remove(edge)
        def new(kind):return tree.nodes.new('ShaderNode'+kind)
        uv=new('UVMap')
        uv.uv_map='Loom'
        shade=(.618,.61,.592)
        rough,metal,sheen=.67,0.,0.
        if mode=='check' and name in silks:
            tiles=new('VectorMath')
            tiles.operation='MULTIPLY'
            tiles.inputs[1].default_value=(110.,44.,1.)
            link(uv.outputs[0],tiles.inputs[0])
            checker=new('TexChecker')
            checker.inputs['Scale'].default_value=1.
            checker.inputs[1].default_value=color((.065,.065,.065))
            checker.inputs[2].default_value=color((.644,.644,.644))
            link(tiles.outputs[0],checker.inputs[0])
            link(checker.outputs[0],inputs['Base Color'])
        elif warm or dark:
            if name=='mannequin_body':
                shade=(.815,.772,.696)
                rough=.56
            else:
                trim=name in ('blouse_trim','saree_border','saree_pallu')
                shade=(.79,.65,.437) if warm else (.008,.005,.006)
                rough,metal,sheen=.45,0.,.14
                if trim:
                    shade=(.512,.265,.068) if warm else (.101,.0045,.012)
                    rough,metal,sheen=.33,.57,.09
                if name=='saree_pallu':
                    shade=(.458,.245,.065) if warm else (.095,.004,.014)
                    metal=.4
                norm=next(n for n in tree.nodes if n.type=='NORMAL_MAP')
                link(norm.outputs[0],inputs['Normal'])
                if name.startswith('blouse_'):
                    # A fine diamond jacquard, independent of the textile UVs.
                    rough=.51 if not trim else .41
                    coord=new('TexCoord')
                    grids=[]
                    for slope in (-1,1):
                        phase=new('VectorMath')
                        phase.operation='DOT_PRODUCT'
                        phase.inputs[1].default_value=(333.,170.,slope*333.)
                        link(coord.outputs['Object'],phase.inputs[0])
                        wave=new('Math')
                        wave.operation='COSINE'
                        link(phase.outputs[1],wave.inputs[0])
                        grids.append(wave)
                    grid=new('Math')
                    grid.operation='MAXIMUM'
                    for k,wave in enumerate(grids):link(wave.outputs[0],grid.inputs[k])
                    line=new('MapRange')
                    line.inputs[1].default_value=.77
                    line.inputs[2].default_value=1.
                    link(grid.outputs[0],line.inputs[0])
                    mix=new('MixRGB')
                    link(line.outputs[0],mix.inputs[0])
                    mix.inputs[1].default_value=color(shade)
                    if trim:pick=(.90,.64,.22) if warm else (.239,.019,.026)
                    else:pick=(.67,.49,.247) if warm else (.022,.014,.012)
                    mix.inputs[2].default_value=color(pick)
                    link(mix.outputs[0],inputs['Base Color'])
                if name in silks:
                    thread=new('TexImage')
                    thread.image=coverage
                    link(uv.outputs[0],thread.inputs[0])
                    mix=new('MixRGB')
                    link(thread.outputs[0],mix.inputs[0])
                    mix.inputs[1].default_value=color(shade)
                    if trim:
                        pick=(1.,.758,.326) if warm else (.265,.018,.031)
                    else:
                        pick=(.42,.195,.049) if warm else (.056,.029,.022)
                    mix.inputs[2].default_value=color(pick)
                    link(mix.outputs[0],inputs['Base Color'])
        inputs['Base Color'].default_value=color(shade)
        inputs['Metallic'].default_value=metal
        inputs['Roughness'].default_value=rough
        inputs['Sheen Weight'].default_value=sheen
        inputs['Sheen Tint'].default_value=color((.71,.56,.38) if warm else (.072,.039,.045))
        inputs['Specular IOR Level'].default_value=.22 if dark else .43
for mode in os.environ.get('MODES','clay check noir ivory').split():
    style(mode)
    views={'clay':[0,45,90,-90,180],'check':[0,180],'noir':[0,45,90,-90,180],'ivory':[30,180]}
    if mode=='noir':shot('noirDetail',40)
    for angle in views[mode]:
        if not os.getenv('VIEWS') or str(angle) in os.getenv('VIEWS').split():
            shot(mode+str(angle),angle)
