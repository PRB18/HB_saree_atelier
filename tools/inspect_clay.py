"""Verify the frozen clay study from the command line, including cloth crossings."""
import bpy
from mathutils.bvhtree import BVHTree
from collections import Counter
hits=[]
deps=bpy.context.evaluated_depsgraph_get()
def surface(o):
 ob=o.evaluated_get(deps)
 mesh=ob.to_mesh()
 points=[ob.matrix_world@v.co for v in mesh.vertices]
 faces=[tuple(p.vertices) for p in mesh.polygons]
 ob.to_mesh_clear()
 return BVHTree.FromPolygons(points,faces),points,faces
silk,points,fs=surface(bpy.data.objects['Saree'])
print('EVALUATED',len(points),len(fs),min(v.z for v in points))
g=bpy.data.objects['Saree'].evaluated_get(deps).to_mesh()
uvs=g.uv_layers.active.data
def report(name,overlaps):
 ids={i for i,j in overlaps}
 if not ids:return
 hits.append(name)
 if name!='Self':
  coords=[uvs[g.polygons[k].loop_start].uv for k in ids]
  print('Contacts',name,Counter((int((1-u)*66),int((1-v)*6)) for u,v in coords).most_common(23))
 centers=[points[fs[i][0]] for i in ids]
 print(name,len(ids),[tuple(round(f(c[k] for c in centers),3) for k in range(3)) for f in [min,max]])
for o in bpy.context.scene.objects:
 if o.type!='MESH' or o.hide_render or o.name=='Saree':continue
 ob,_,_=surface(o)
 report(o.name,silk.overlap(ob))
# Group crossings by material coordinates. Pairs with u near one another
# are within the same pleat, other pairs lie on different passes of silk.
def site(face):
 u=5.5*(1-uvs[g.polygons[face].loop_start].uv[0])
 return 'W' if u<1.1 else 'F' if u<2.2 else 'H' if u<3 else 'C' if u<3.9 else 'T'
pairs={}
crossings={(min(i,j),max(i,j)) for i,j in silk.overlap(silk) if not set(fs[i]).intersection(fs[j])}
for i,j in crossings:
 a,b=sorted([i,j],key=site)
 pair=site(a)+site(b)
 source=lambda f:uvs[g.polygons[f].loop_start].uv
 pairs.setdefault(pair,[]).append([5.5*(1-source(a).x),1-source(a).y,5.5*(1-source(b).x),1-source(b).y,*points[fs[a][0]]])
for pair,values in pairs.items():
 print(pair,Counter((round(a*12),round(c*12)) for a,b,c,d,*_ in values).most_common(15))
 print(pair, [tuple(round(f(v),3) for v in zip(*values)) for f in [min,max]])
print('Layer pairs',Counter({key:len(values) for key,values in pairs.items()}))
report('Self',crossings)
assert not hits, 'Saree intersects '+str(hits)
print('No intersections with visible meshes or non-adjacent cloth faces detected.')
