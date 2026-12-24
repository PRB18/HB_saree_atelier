import bpy,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from pose import pose
r=bpy.data.objects['Human.rig']
pose(r)
human=bpy.data.objects['Human']
ob=human.evaluated_get(bpy.context.evaluated_depsgraph_get())
print('shape',len(ob.data.vertices),ob.matrix_world)
def limb(v):
 return sum(g.weight for g in v.groups if any(k in human.vertex_groups[g.group].name for k in ('arm','hand','finger','index','middle','pinky','ring','thumb')))>.45
vs=[ob.matrix_world@v.co for v in ob.data.vertices if not limb(v)]
for h in [.78,.85,.91,.96,1,1.04,1.07,1.12,1.16,1.2,1.24,1.28,1.31,1.34,1.37,1.4,1.42,1.45,1.468]:
 ps=[v for v in vs if abs(v.z-h)<.015]
 print(h,[round(f(p[i] for p in ps),3) for i in (0,1) for f in (min,max)] if ps else '-')
print('floor',min(p.z for p in vs))
