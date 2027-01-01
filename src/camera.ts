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
 x:number,y:number,width:number,height:number,margin=.24){
 const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(pitch),v=Math.sin(pitch)
 let nearest=Infinity,moveX=0,moveY=0
 for(let i=0;i<points.length;i+=3){
  const dx=(c*points[i]+s*points[i+2]-x)/width
  const dy=(u*points[i+1]-v*(c*points[i+2]-s*points[i])-y)/height
  const mx=dx-clamp(dx,-margin,margin),my=dy-clamp(dy,-margin,margin)
  const distance=mx*mx+my*my
  if(distance<nearest){
   nearest=distance;moveX=mx;moveY=my
   if(distance===0)break
  }
 }
 return {x:x+moveX*width,y:y+moveY*height}
}

// Pan is always a displacement from the fitted portrait's optical centre.
// It must never contain the composition offset, including after clamping.
export function frameCentre(yaw:number,spanAtFit:number,ratio:number,height:number){
 const tall=MathUtils.smoothstep(.72-ratio,0,.20)
 const y=.007*(1-MathUtils.smoothstep(height,510,590))+.083*tall
 return {x:.052*Math.cos(yaw),y:-y*spanAtFit}
}

export function constrainPan(points:Float32Array,yaw:number,pitch:number,origin:{x:number,y:number},
 x:number,y:number,width:number,height:number,margin=.24){
 const safe=keepInView(points,yaw,pitch,x+origin.x,y+origin.y,width,height,margin)
 return {x:safe.x-origin.x,y:safe.y-origin.y}
}

// Interpolate the offset in world units per pixel. An off-centre
// inspection returns to the full frame in proportion to magnification.
export function zoomReturn(current:number,next:number){
 if(next<=1)return 0
 if(next>=current)return 1
 return (1-1/next)/(1-1/current)
}

// Equal slider travel changes magnification by the same ratio. Leave a
// separate short section below 100% for extra space around the train.
export const fromScale=(v:number)=>v<0?Math.pow(.6,-v/2):Math.pow(12,v/10)
export const toScale=(z:number)=>Math.log(z)*(z<1?-2/Math.log(.6):10/Math.log(12))
const steps=[.6,.8,1,1.2,1.5,2,2.5,3,4,5,6,8,10,12,16,20,24,32,40,48]
export function zoomStep(current:number,inward:boolean,limit=12){
 const index=steps.findIndex(v=>v>current+(inward?.005:-.005))
 if(index<0)return limit
 return Math.min(limit,steps[Math.max(0,inward?index:index-1)])
}

// Reproject the point under the old cursor or pinch midpoint, then
// follow the midpoint in both axes. Screen Y runs down the page.
export function zoomFocus(x:number,y:number,oldScale:number,newScale:number,
 anchorX:number,anchorY:number,dx=0,dy=0){
 const amount=oldScale-newScale
 return {x:x+anchorX*amount-dx*newScale,y:y-anchorY*amount+dy*newScale}
}

// A swipe remains useful on a close-up. Cap the physical travel on
// wide monitors and reduce sensitivity only a little at deep zoom.
export function orbitDelta(pixels:number,width:number,zoom:number){
 const travel=Math.min(840,Math.max(width,300))*(1+.105*Math.log2(Math.max(zoom,1)))
 return 2*Math.PI*pixels/travel
}
