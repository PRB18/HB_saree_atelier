// Millimetres on the material chart. These values never depend on camera zoom
// or on the display form's projected dimensions.
export const borderMM=[47,106,166] as const
export const panelMM=796,transitionMM=52
export const layouts=['Medallion rows','Classic stripes','Dense brocade','Minimal zari']
export const transitions=['Temple','Seed chain','Twin rails']
export const frames=['Vine','Coin','Reeded']
export const drops=['Silk fan','Bell','Long','None']
export const counts=[19,29,39]
export const matches=['Zari','Body silk','Contrast']
export const limits={
 scale:[60,120],columns:[2,6],band:[6,32],frameWidth:[24,140],
 transition:[0,transitions.length-1],frame:[0,frames.length-1],
 style:[0,drops.length-1],density:[0,counts.length-1],match:[0,matches.length-1]
}
export type Edge=Record<keyof typeof limits|'flower',number>&{contrast:string}
export const defaultEdge:Readonly<Edge>={
 flower:2,scale:100,columns:3,band:18,transition:0,frame:0,frameWidth:68,
 style:0,density:1,match:0,contrast:'#9e2545'
}
export function validEdge(edge:Edge,motifCount:number){
 return !!edge&&typeof edge.contrast==='string'&&/^#[0-9a-f]{6}$/i.test(edge.contrast)
 &&Number.isInteger(edge.flower)&&edge.flower>=0&&edge.flower<motifCount&&edge.flower!==3
 &&Object.entries(limits).every(([k,[min,max]])=>{
  const v=edge[k as keyof typeof limits]
  return Number.isInteger(v)&&v>=min&&v<=max
 })
}
export function chart(border:number,layout:number,e:Edge){
 const rail=borderMM[border],inner=1150-2*rail
 const pitch=(panelMM-e.frameWidth-transitionMM)/e.columns
 const field=pitch-e.band
 const rows=Math.max(2,Math.round(inner/(field*[.86,.68,.61,1.22][layout])))
 const height=inner/rows
 const radius=Math.min(field,height)*.45
 return {rail,inner,pitch,field,rows,height,radius}
}
export function edgeNotes(e:Edge,motifs:readonly string[]){
 return [
  ['Pallu motif',motifs[e.flower]+' · '+e.scale+'%'],
  ['Vertical bands',e.columns+' × '+e.band+' mm · '+transitions[e.transition]],
  ['End frame',frames[e.frame]+' · '+e.frameWidth+' mm'],
  ['Kuchus',e.style===3?'None':drops[e.style]+' · '+counts[e.density]+' groups · '+matches[e.match]+(e.match===2?' '+e.contrast.toUpperCase():'')]
 ]
}
