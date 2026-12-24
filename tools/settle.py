"""Run on the frozen study to finish the tuck before the model inspection."""
import bpy,sys
from math import exp
from pathlib import Path
K,N=60,330
def smooth(x):
 x=min(1,max(0,x))
 return x*x*(3-2*x)
garment=bpy.data.objects['Saree']
assert len(garment.data.vertices)==(K+1)*(N+1)
# Static cleanup of the frozen solve. Retain the crease direction through
# the waistband, and lay the inside selvedge outside the turn at the seat.
def finish(garment):
 mesh=garment.data
 for vert in mesh.vertices:
  i,j=divmod(vert.index,K+1)
  u=5.5*i/N;v=j/K
  if u>3.9:
   vert.co.y+=.026*exp(-((u-4.66)/.22)**2-(v/.11)**2)
  if 1.08<u<2.24 and j<4:
   # Tucked edge shares the section below the pin instead of folding
   # through its neighbours when the solver compresses the stack.
   p=mesh.vertices[i*(K+1)+4].co
   a=smooth((4-j)/4)
   vert.co.x+=a*(.91*p.x-vert.co.x)
   vert.co.y+=a*(.905*p.y-vert.co.y)
   vert.co.z+=a*(p.z+.065-vert.co.z)
 mesh.update()
 for vert in bpy.data.objects['Left hand'].data.vertices:
  vert.co.y-=(.004-.018*smooth((-.004-vert.co.x)/.047))*smooth((1.015-vert.co.z)/.067)
finish(garment)
path=Path(bpy.data.filepath).parent.parent/sys.argv[-1]
path.mkdir(exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(path/'Clay.blend'),compress=True)
