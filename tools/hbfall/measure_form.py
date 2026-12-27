"""Capture the approved fitting in its original vertex order."""
from pathlib import Path
import os,bpy,numpy as np
root=Path(os.environ['FIG'])
sc=bpy.context.scene
m=sc.objects['Saree'].data
assert len(m.vertices)==369*79
points=np.array([v.co[:] for v in m.vertices]).reshape(369,79,3)
np.save(root/'approved.npy',points)
