"""Pose the Blender 5.3 MPFB game rig, preserving its built-in skin weights."""
from mathutils import Vector,Matrix,Quaternion
from math import radians
import bpy
def pose(rig):
 bones=rig.pose.bones
 def rotate(name,rotation):
  bone=bones[name]
  mat=bone.matrix.copy()
  bone.matrix=Matrix.LocRotScale(mat.translation,rotation@mat.to_quaternion(),mat.to_scale())
  bpy.context.view_layer.update()
 def aim(name,vec):
  rotate(name,bones[name].vector.rotation_difference(Vector(vec)))
 def frame(a,b):
  e=a.normalized()
  z=e.cross(b).normalized()
  return Matrix((e,z.cross(e),z)).transposed()
 def orient(name,b,t,d):
  a=bones[name].vector
  turn=frame(Vector(t),Vector(d)) @ frame(a,b).transposed()
  rotate(name,turn.to_quaternion())
 def turn(name,axis,angle):
  rotate(name,Quaternion(Vector(axis),radians(angle)))
 turn('pelvis',(0,1,0),-5)
 turn('pelvis',(0,0,1),-3)
 turn('spine_01',(0,1,0),-1)
 turn('spine_02',(0,1,0),-5)
 turn('spine_03',(0,1,0),13)
 turn('spine_03',(0,0,1),5)
 aim('neck_01',(.015,-.07,1))
 for s in ['l','r']:
  left=s=='l'
  aim('thigh_'+s,(-.082,.06,-.38) if left else (.013,-.057,-.390))
  aim('calf_'+s,(-.011,.024,-.4) if left else (.014,.004,-.4))
  aim('foot_'+s,(.03 if left else -.034,-.113,-.058))
  fore='lowerarm_'+s;arm='upperarm_'+s
  up=(.064,-.088,-.22) if left else (-.07,-.008,-.247)
  low=(-.152,-.128,-.094) if left else (-.015,-.104,-.189)
  orient(arm,bones[fore].vector,up,low)
  aim(fore,low)
  idx=bones['index_01_'+s];pinky=bones['pinky_01_'+s]
  hand='hand_'+s
  orient(hand,idx.head-pinky.head,(-.81,-.18,-.58) if left else (.08,-.16,-1),
         (-.5,.02,.81) if left else (.27,-1,.1))
  for digit in ['index','middle','ring','pinky']:
   for n in [1,2,3]:
    key=f'{digit}_0{n}_{s}'
    angle=(4 if left else 7)+(2 if digit=='pinky' else 0)
    turn(key,(1,0,0) if left else (0,-1,0),angle)
 rig.location=(.027,.01,.008)
 bpy.context.view_layer.update()
 for name in ['pelvis','spine_02','neck_01','upperarm_l','lowerarm_l','hand_l','hand_r','middle_03_l','middle_03_r','foot_r','foot_l']:
  b=bones[name]
  print('landmark',name,tuple(round(x,3) for x in rig.matrix_world@b.head),tuple(round(x,3) for x in rig.matrix_world@b.tail))
