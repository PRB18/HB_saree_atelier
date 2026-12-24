"""Fit a garment shell to a subdivided, posed MPFB core body in metres."""
import bpy,bmesh,math
from pose import pose

def new_surface(bm,name,mat):
 data=bpy.data.meshes.new(name)
 bm.normal_update()
 bm.to_mesh(data)
 data.update()
 data.polygons.foreach_set('use_smooth',[True]*len(data.polygons))
 ob=bpy.data.objects.new(name,data)
 bpy.context.scene.collection.objects.link(ob)
 data.materials.append(mat)
 return ob

def cut(bm,origin,direction,zone=lambda p: True):
 inside=[v for v in bm.verts if zone(v.co)]
 whole=set(inside)
 geom=inside+[e for e in bm.edges if all(v in whole for v in e.verts)]+[f for f in bm.faces if all(v in whole for v in f.verts)]
 bmesh.ops.bisect_plane(bm,geom=geom,dist=1e-6,plane_co=origin,plane_no=direction,clear_outer=True)
 bm.normal_update()

def rim(bm):
 return [e for e in bm.edges if e.is_boundary]
def display(root,out,china,blouse,collider,thread,sub):
 # Import without enabling MPFB in the working scene. Its generated shape
 # keys, weights and armature are sufficient for evaluating a new pose.
 with bpy.data.libraries.load(str(root/'qa-output/anatomy/Rig.blend')) as (src,dst):
  dst.objects=['Human','Human.rig']
 human,rig=dst.objects
 for ob in dst.objects:bpy.context.scene.collection.objects.link(ob)
 bpy.context.view_layer.update()
 pose(rig)
 bpy.context.view_layer.update()
 # Save an editable armature and shape keys separately from the static form.
 bpy.ops.wm.save_as_mainfile(filepath=str(out/'Posed.blend'),compress=True,copy=True)
 form=bmesh.new()
 form.from_object(human,bpy.context.evaluated_depsgraph_get())
 form.transform(human.matrix_world)
 assert len(form.verts)>12000 and len(form.verts)<15000
 for ob in [human,rig]:
  ob.hide_set(True);ob.hide_render=True
 # Sculpt a rolled edge on the cut through the original neck.
 cut(form,(0,0,1.453),(0,0,1))
 cap=[e for e in rim(form) if e.verts[0].co.z>1.45]
 bmesh.ops.holes_fill(form,edges=cap)
 bmesh.ops.bevel(form,geom=cap,offset=.0022,segments=3,affect='EDGES')
 form.normal_update()
 # The sleeve opening is cut perpendicular to the armature's forearm at
 # the wrist. Use skinning weights to keep the torso clear of the cut.
 top=form.copy()
 layer=top.verts.layers.deform.active
 def arm(v):
  return any(human.vertex_groups[n].name.startswith(('upperarm','lowerarm','hand','thumb','middle','pinky','index','ring')) and w>.18 for n,w in v[layer].items())
 contact={}
 for side in ['l','r']:
  fore=rig.pose.bones['lowerarm_'+side]
  wrist=rig.matrix_world@fore.tail
  axis=(rig.matrix_world.to_3x3()@fore.vector).normalized()
  contact[side]=(wrist,axis)
 # Separate cut sets by weight since a bent arm lies across the torso.
 def crop(point,axis,test):
  verts={v for v in top.verts if test(v)}
  geom=list(verts)+[e for e in top.edges if all(v in verts for v in e.verts)]+[f for f in top.faces if all(v in verts for v in f.verts)]
  bmesh.ops.bisect_plane(top,geom=geom,dist=1e-6,plane_co=point,plane_no=axis,clear_outer=True)
 crop((0,0,.973),(0,0,-1),lambda v:not arm(v))
 for side,(wrist,axis) in contact.items():
  crop(wrist+.004*axis,axis,lambda v:arm(v) and (v.co-wrist).length<.207)
 cut(top,(0,0,1.43),(0,0,1))
 # Darts are eased into the shell. Smooth ripples left by elbow flexion.
 def relax(mesh,amount,count):
  verts=[v for v in mesh.verts if not v.is_boundary]
  for _ in range(count):
   bmesh.ops.smooth_vert(mesh,verts=verts,factor=amount,use_axis_x=True,use_axis_y=True,use_axis_z=True)
  mesh.normal_update()
 relax(top,.41,4)
 for v in top.verts:
  n=v.normal.copy()
  v.co+=n*.0041
  if v.co.z>1.383:
   # Closely fitted stand collar cut from the anatomical neck.
   v.co+=n*.0019
  for wrist,axis in contact.values():
   if (v.co-wrist).length<.065:
    d=(v.co-wrist).dot(axis)
    v.co+=n*(.0017*math.exp(-((d+.035)/.005)**2)+.0009*math.sin(110*d))
 # Display and contact use the same fully evaluated rig. Keep only the
 # hands and neck visible beyond the blouse, avoiding duplicate surfaces.
 base=new_surface(form,'MPFB display form',china)
 sub(base)
 base.hide_render=True
 base.hide_set(True)
 visible=form.copy()
 skin=visible.verts.layers.deform.active
 def is_exposed(v):
  if v.co.z>1.397:return True
  if v.co.z<.675:return False
  if not any(human.vertex_groups[n].name.startswith(('lowerarm','hand','thumb','middle','pinky','index','ring')) and w>.08 for n,w in v[skin].items()):return False
  return any((v.co-w).length<.198 and (v.co-w).dot(a)>-.033 for w,a in contact.values())
 bmesh.ops.delete(visible,geom=[v for v in visible.verts if not is_exposed(v)],context='VERTS')
 display=new_surface(visible,'Neck cap and hands',china)
 sub(display,2)
 shell=new_surface(top,'Fitted high collar blouse',blouse)
 sub(shell)
 thick=shell.modifiers.new('Lined cuffs','SOLIDIFY');thick.thickness=.0017
 collider(shell,.002)
 collider(display,.0018)
 # Narrow piped seams follow measured section edges, including both cuffs.
 for j,loop in enumerate(boundary_loops(top)):
  if len(loop)<9:continue
  thread('Bound edge '+str(j),[(p.x,-p.y,p.z) for p in loop],.0011,blouse,True)
  if min(p.z for p in loop)>1.40:
   thread('Collar facing',[(p.x,-p.y,p.z-.025) for p in loop],.001,blouse,True)
 for mesh in (top,visible,form):mesh.free()
 return shell,display

def boundary_loops(mesh):
 edges=set(rim(mesh))
 while edges:
  e=edges.pop()
  start,v=e.verts
  pts=[start.co.copy()]
  while v!=start:
   pts.append(v.co.copy())
   e=next((x for x in v.link_edges if x in edges),None)
   if not e:break
   edges.remove(e);v=e.other_vert(v)
  yield pts
