"""MPFB2 core base, morph targets and game rig. No downloaded asset packs."""
from pathlib import Path
import bpy,sys,addon_utils
root=Path(__file__).resolve().parents[1]
out=root/'qa-output'/sys.argv[sys.argv.index('--')+1]

bpy.ops.wm.read_factory_settings(use_empty=True)
repo=bpy.context.preferences.extensions.repos.new(name="HBLocal",module="hblocal",custom_directory=str(root/'qa-output'))
repo.use_custom_directory=True
addon_utils.modules_refresh()
assert addon_utils.enable('bl_ext.hblocal.mpfb',default_set=True)
from bl_ext.hblocal.mpfb.services.humanservice import HumanService
from bl_ext.hblocal.mpfb.services.targetservice import TargetService
info=TargetService.get_default_macro_info_dict()
info.update(gender=0.,age=.48,weight=.49,muscle=.34,proportions=.79,height=.57,cupsize=.72,firmness=.83)
human=HumanService.create_human(macro_detail_dict=info,scale=.1)
def target(name,value):
 path=next((root/'qa-output/mpfb/data/targets').glob('*/'+name+'.target.gz'))
 TargetService.load_target(human,str(path),weight=value)
for key,value in [('measure-shoulder-dist-decr',.34),('measure-waist-circ-decr',.41),('hip-scale-horiz-incr',.34),('buttocks-volume-incr',.24),('breast-trans-up',.19)]:
 target(key,value)
for side in 'lr':
 for part in ['upperarm','lowerarm']:
  target(f'{side}-{part}-fat-decr',.23)
bpy.context.view_layer.update()
rig=HumanService.add_builtin_rig(human,'game_engine')
bpy.context.view_layer.update()
print('BASE',human.name,len(human.data.vertices),human.dimensions[:],rig.name,rig.location[:])
print('GROUPS',[g.name for g in human.vertex_groups if 'Body' in g.name or 'body' in g.name])
print('MODS',[m.name for m in human.modifiers])
for bone in rig.pose.bones:
 print(bone.name,tuple(round(q,4) for q in rig.matrix_world@bone.head),tuple(round(q,4) for q in rig.matrix_world@bone.tail))
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Rig.blend'),compress=True)
