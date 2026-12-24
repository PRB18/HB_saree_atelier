"""Finish the existing fitted MPFB surface. All distances in metres."""
import bpy,bmesh
from math import sin,cos,pi,exp
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def smooth(x):
 t=min(1.,max(0.,x))
 return t*t*(3-2*t)

def shell():
 objects=bpy.data.objects
 top=objects['Fitted high collar blouse']
 rig=objects['Human.rig']
 # Preserve the original bindings as hidden construction guides.
 for o in objects:
  if o.name.startswith(('Bound edge','Collar','Princess seam','Centre back')):
   o.hide_render=True
   o.hide_set(True)
 cloth=top.data.materials[0]
 bm=bmesh.new()
 bm.from_mesh(top.data)
 bm.normal_update()
 # Bindings are the rolled returns of the sleeves themselves. The shaped
 # cuff shares the last ring of sleeve vertices instead of a separate cord.
 for side in 'lr':
  bone=rig.pose.bones['lowerarm_'+side]
  wrist=rig.matrix_world@bone.tail
  axis=(rig.matrix_world.to_3x3()@bone.vector).normalized()
  def cuff(v):
   q=v.co-wrist
   return q.length<.075 and abs(q.dot(axis))<.01
  edges=[e for e in bm.edges if e.is_boundary and all(cuff(v) for v in e.verts)]
  assert len(edges)>8,len(edges)
  # Gentle underarm compression and ease over the outside elbow.
  for v in bm.verts:
   q=v.co-wrist
   d=-q.dot(axis)
   radial=q+axis*d
   if radial.length>.060 or d<-.01 or d>.232:continue
   sideward=radial.normalized().dot(Vector((.5,-.8,0)))
   h=.0028*exp(-((d-.17)/.035)**2)*sin(201*d+1.7*sideward)
   h+=.0017*exp(-((d-.061)/.026)**2)*cos(217*d+2.2*sideward)
   v.co+=v.normal*(.00065+h)
  ring={v for e in edges for v in e.verts}
  for v in ring:v.co-=axis*.012
  for length,flare in [(.001,.00078),(.009,.0003),(.0018,-.00018)]:
   grown=bmesh.ops.extrude_edge_only(bm,edges=edges)['geom']
   verts=[v for v in grown if isinstance(v,bmesh.types.BMVert)]
   for v in verts:
    q=v.co-wrist
    v.co+=length*axis+flare*(q-axis*q.dot(axis)).normalized()
   edges=[e for e in grown if isinstance(e,bmesh.types.BMEdge) and e.is_boundary]
 # Shift the old neckline under the new stand. The inner fabric still
 # closes the gap between the display neck and the stand facing.
 for v in bm.verts:
  if v.co.z>1.408:v.co.z-=.010*smooth((v.co.z-1.408)/.023)
 bm.normal_update()
 bm.to_mesh(top.data);bm.free()
 top.data.update()
 # Set in the sleeves on the evaluated blouse. Keep the seam part of the
 # blouse surface, including where the arm bends across the body.
 bpy.context.view_layer.objects.active=top
 bpy.ops.object.modifier_apply(modifier=top.modifiers[0].name)
 mesh=top.data
 normals=[v.normal.copy() for v in mesh.vertices]
 for side in 'lr':
  elbow=rig.matrix_world@rig.pose.bones['lowerarm_'+side].head
  wrist=rig.matrix_world@rig.pose.bones['lowerarm_'+side].tail
  shoulder=rig.matrix_world@rig.pose.bones['upperarm_'+side].head
  low=(elbow-wrist).normalized()
  up=(shoulder-elbow).normalized()
  facing=(up-low*low.dot(up)).normalized()
  sign=1 if side=='l' else -1
  for v in mesh.vertices:
   q=v.co-wrist
   along=q.dot(low)
   radius=q-along*low
   n=normals[v.index]
   if radius.length<.058 and -.002<along<(wrist-elbow).length+.006:
    r=radius.normalized()
    c=r.dot(facing)
    t=along+.008*r.x+.009*r.y
    # Heel of the cuff and the draw of a bent elbow.
    d=.0013*(1-smooth((along-.026)/.008))-.00068*exp(-((along-.035)/.006)**2)
    d+=.0023*exp(-((t-.168)/.045)**2)*sin(178*t+1.2*c)*smooth((c+.5)/1.4)
    d+=.0017*exp(-((t-.072)/.021)**2)*cos(221*t-2.7*c)
    if side=='l' and n.y>0:d*=.24
    v.co+=d*n
   q=v.co-shoulder
   # Set-in sleeve seam follows the slope over the shoulder.
   t=sign*q.x-.003+.17*q.z+.27*abs(q.y)
   if -.126<q.z<.1 and abs(q.y)<.103 and abs(t)<.025:
    amp=smooth((q.z+.126)/.052)
    if side=='l':amp*=.35
    v.co+=n*amp*(.0023*exp(-((t-.006)/.005)**2)-.00125*exp(-((t+.002)/.0036)**2))
 mesh.update()
 sub=top.modifiers.new('Soft tailoring','SUBSURF');sub.render_levels=1;sub.levels=1
 top.modifiers.move(len(top.modifiers)-1,0)
 lining=next(m for m in top.modifiers if m.type=='SOLIDIFY')
 lining.thickness=.00185
 lining.offset=1.0
 bevel=top.modifiers.new('Rounded cuff and hem turns','BEVEL')
 bevel.width=.00057;bevel.segments=3;bevel.limit_method='ANGLE';bevel.angle_limit=1.27
 top.modifiers.move(len(top.modifiers)-1,len(top.modifiers)-2)
 top.collision.thickness_outer=.001
 bpy.context.view_layer.update()
 bvh=BVHTree.FromObject(top,bpy.context.evaluated_depsgraph_get())
 neck=BVHTree.FromObject(objects['Neck cap and hands'],bpy.context.evaluated_depsgraph_get())
 # Follow the measured neckline of the shell, then turn up to the mandarin
 # collar. The centre-front ends separate gradually, with rounded tips.
 verts=[];faces=[]
 count=98
 levels=[0,.028,.09,.27,.64,.88,.964,1]
 for i in range(count+1):
  t=i/count
  for k,h in enumerate(levels):
   opening=.016+.17*smooth((h-.37)/.62)
   a=opening+(2*pi-2*opening)*t
   r=Vector((sin(a),-cos(a),0))
   center=Vector((.01,-.005,1.4))
   front=max(0,cos(a))
   low=1.401-.021*front**4
   high=1.439-.005*front-.006*exp(-(min(i,count-i)/2.2)**2)
   q=center.copy();q.z=low
   hit=bvh.ray_cast(q+.24*r,-r)[0]
   q.z=1.428
   end=neck.ray_cast(q+.24*r,-r)[0]
   if hit is None or end is None:raise ValueError('Open neckline')
   dist=(hit-center).dot(r)
   radius=(end-center).dot(r)+.0044
   radius+=(dist-radius)*((1-h)**3.1)+.0008-.0025*(1-h)**11
   p=center+r*radius
   p.z=low+(high-low)*h
   verts.append(p)
   if i and k:
    v=len(verts)-1;w=len(levels)
    faces.append((v-w-1,v-1,v,v-w))
 data=bpy.data.meshes.new('Stand pattern')
 data.from_pydata(verts,[],faces);data.materials.append(cloth)
 data.polygons.foreach_set('use_smooth',[True]*len(faces))
 collar=bpy.data.objects.new('Mandarin stand',data)
 bpy.context.scene.collection.objects.link(collar)
 sub=collar.modifiers.new('Shape collar','SUBSURF');sub.levels=1;sub.render_levels=1
 thick=collar.modifiers.new('Interlined facing','SOLIDIFY')
 thick.thickness=.00235;thick.offset=1
 turn=collar.modifiers.new('Rounded front edges','BEVEL')
 turn.segments=3;turn.width=.00073;turn.angle_limit=.9
 collar.modifiers.new('Collar contact','COLLISION')
 collar.collision.thickness_outer=.001
 # Pick up the fitted princess lines from the outward face of the new
 # shell. Their ends terminate at the yoke and disappear into the tuck.
 def seam(name,points,width):
  data=bpy.data.curves.new(name,'CURVE')
  data.dimensions='3D';data.resolution_u=1;data.bevel_depth=width;data.bevel_resolution=1
  l=data.splines.new('POLY');l.points.add(len(points)-1)
  for v,p in zip(l.points,points):v.co=(*p,1)
  obj=bpy.data.objects.new(name,data);data.materials.append(cloth)
  bpy.context.scene.collection.objects.link(obj)
 for d in [0,.073,-.073]:
  pts=[]
  for j in range(96):
   h=.996+j*(.401 if not d else .354)/95
   x=.006-.02*sin((h-1.08)*11)+d*(1.1+.19*sin(12*(h-1.16)))
   hit,n,_,_=bvh.ray_cast((x,.25,h),(0,-1,0))
   if hit:pts.append(hit-.00042*n)
  seam('Back panel seam',pts,.00142)
 return top,collar
