import * as T from 'three'

// Camera centres on the posed Nivi in metres. The small proof crops
// use the same materials and centre as the larger, pannable views.
export const closeups={
 macro:{x:-.073,y:-.028,yaw:0,height:.103,zoom:7.4},
 border:{x:-.049,y:-.022,yaw:0,height:.144,zoom:9.2},
 detail:{x:-.120,y:.084,yaw:0,height:.126,zoom:10.7},
 pallu:{x:-.248,y:-.542,yaw:Math.PI,height:.232,zoom:3.15}
}
export type Closeup=keyof typeof closeups

export function renderCloseups(renderer:T.WebGLRenderer,scene:T.Scene,stage:T.Group,pitch:number,buttons:HTMLButtonElement[]){
 const camera=new T.OrthographicCamera(-1,1,1,-1,.1,40)
 const rotation=stage.rotation.clone()
 const viewport=renderer.getViewport(new T.Vector4())
 const scale=renderer.getPixelRatio()
 // Draw into a small corner of the same drawing buffer before the main
 // frame. No second WebGL context or persistent render targets.
 try{
  renderer.setScissorTest(true)
  for(const button of buttons){
   const {x,y,yaw,height}=closeups[(button.dataset.closeup||'macro') as Closeup]
   const tile=button.querySelector('canvas')!
   const g=tile.getContext('2d')!
   const w=Math.min(tile.width,renderer.domElement.width)
   const h=Math.min(tile.height,renderer.domElement.height)
   camera.position.set(x,y,7)
   camera.top=height/2;camera.bottom=-camera.top
   camera.right=camera.top*w/h;camera.left=-camera.right
   camera.updateProjectionMatrix()
   stage.rotation.set(pitch,yaw,0)
   renderer.setViewport(0,0,w/scale,h/scale)
   renderer.setScissor(0,0,w/scale,h/scale)
   renderer.render(scene,camera)
   g.clearRect(0,0,tile.width,tile.height)
   g.drawImage(renderer.domElement,0,renderer.domElement.height-h,w,h,0,0,tile.width,tile.height)
  }
 }finally{
  renderer.setScissorTest(false)
  renderer.setViewport(viewport)
  stage.rotation.copy(rotation)
 }
}
