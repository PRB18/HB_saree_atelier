// Only the panel handle, category strip and bottom toolbar accept a pull.
// Native scrolling in the editor and gestures on the canvas stay separate.
export function watchDrawer(mobile:MediaQueryList,lower:()=>void,raise:()=>void){
 let pull:{id:number,x:number,y:number,target:Element}|undefined
 let suppress:Element|undefined
 document.addEventListener('pointerdown',e=>{
  suppress=undefined;pull=undefined
  if(!e.isPrimary||e.button!==0||!mobile.matches)return
  const target=(e.target as Element).closest('[data-act=sheet],[data-act=collapse],.categories,.quiet .dock')
  if(target)pull={id:e.pointerId,x:e.clientX,y:e.clientY,target}
 })
 document.addEventListener('pointerup',e=>{
  if(!pull||e.pointerId!==pull.id)return
  const {target,x,y}=pull;pull=undefined
  const dy=e.clientY-y
  if(Math.abs(dy)<30||Math.abs(dy)<1.25*Math.abs(e.clientX-x))return
  suppress=target
  if(dy>0)lower();else raise()
 })
 document.addEventListener('pointercancel',()=>{pull=undefined})
 document.addEventListener('click',e=>{
  if(suppress&&e.detail&&suppress.contains(e.target as Node)){
   e.preventDefault();e.stopPropagation();suppress=undefined
  }
 },true)
}
