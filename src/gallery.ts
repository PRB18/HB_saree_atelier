// Each photograph is embedded once. Its thumbnail reuses the same resource.
export function initGallery(){
 const gallery=document.getElementById('lookbook')!
 const photos=Array.from(gallery.querySelectorAll<HTMLImageElement>('.portraits img'))
 const shades=Array.from(gallery.querySelectorAll<HTMLButtonElement>('.look-shades button'))
 const detail=gallery.querySelector<HTMLButtonElement>('#zari-detail')!
 const teal=gallery.querySelector<HTMLButtonElement>('[aria-controls="look-teal"]')!
 function thumbnail(button:HTMLButtonElement){
  const source=document.getElementById(button.getAttribute('aria-controls')!) as HTMLImageElement
  button.querySelector('img')!.src=source.src
 }
 thumbnail(detail)
 function show(shade:HTMLButtonElement,close=false){
  const id=shade.getAttribute('aria-controls')!
  for(const photo of photos)photo.hidden=photo.id!==(close?'look-zari':id)
  for(const button of shades)button.setAttribute('aria-pressed',String(button===shade))
  gallery.querySelector('h2')!.textContent=shade.dataset.title!
  detail.hidden=shade!==teal
  detail.setAttribute('aria-controls',close?'look-teal':'look-zari')
  thumbnail(detail)
  detail.querySelector('span')!.textContent=close?'Full drape':'Zari detail'
 }
 for(const shade of shades){
  thumbnail(shade)
  shade.onclick=()=>show(shade)
 }
 detail.onclick=()=>show(teal,detail.getAttribute('aria-controls')==='look-zari')
 gallery.querySelector<HTMLButtonElement>('#start-design')!.onclick=()=>{
  const start=document.getElementById('configurator')!
  start.focus({preventScroll:true})
  start.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 }
}
