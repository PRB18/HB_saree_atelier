import {Group,MathUtils,Mesh,Vector3} from 'three'

const {clamp}=MathUtils

// Subsample the actual cloth in stage coordinates once. A fixed pan box
// includes empty space around the arms, train and end-on fabric.
export function cameraGuide(subject:Group){
 const points:number[]=[]
 const v=new Vector3()
 subject.updateWorldMatrix(true,true)
 subject.traverse(o=>{
  if(!(o instanceof Mesh))return
  const positions=o.geometry.getAttribute('position')
  for(let i=0;i<positions.count;i+=8){
   v.fromBufferAttribute(positions,i).applyMatrix4(o.matrixWorld)
   points.push(v.x,v.y,v.z)
  }
 })
 return new Float32Array(points)
}

// Hold a small patch of the garment inside the central part of the view.
// Use screen-space distance so the constraint follows the actual aspect
// ratio and rotation. An already valid focus returns immediately.
export function keepInView(points:Float32Array,yaw:number,pitch:number,
 x:number,y:number,width:number,height:number){
 const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(pitch),v=Math.sin(pitch)
 let nearest=Infinity,moveX=0,moveY=0
 for(let i=0;i<points.length;i+=3){
  const dx=(c*points[i]+s*points[i+2]-x)/width
  const dy=(u*points[i+1]-v*(c*points[i+2]-s*points[i])-y)/height
  const mx=dx-clamp(dx,-.24,.24),my=dy-clamp(dy,-.24,.24)
  const distance=mx*mx+my*my
  if(distance<nearest){
   nearest=distance;moveX=mx;moveY=my
   if(distance===0)break
  }
 }
 return {x:x+moveX*width,y:y+moveY*height}
}

// Reproject the point under the old cursor or pinch midpoint, then
// follow the midpoint in both axes. Screen Y runs down the page.
export function zoomFocus(x:number,y:number,oldScale:number,newScale:number,
 anchorX:number,anchorY:number,dx=0,dy=0){
 const amount=oldScale-newScale
 return {x:x+anchorX*amount-dx*newScale,y:y-anchorY*amount+dy*newScale}
}
