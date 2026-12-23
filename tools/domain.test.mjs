import test from 'node:test'
import assert from 'node:assert/strict'
import {empty,fields,sample,display,toCm,previewDims,errors,selected,colourName} from '../src/domain.ts'

test('A blank consultation shows defaults without saving sample body sizes',()=>{
 const b=empty()
 assert.deepEqual(previewDims(b),sample)
 assert.equal(Object.keys(errors(b)).length,8)
 assert.deepEqual(b.dims,{length:550,width:114})
 b.design.fabric=3
 assert.equal(empty().design.fabric,0)
})
test('Sample fits and all measurements survive unit conversions',()=>{
 const b=empty()
 b.dims={...sample}
 assert.deepEqual(errors(b),{})
 for(const [k,,min,max] of fields){
  for(const val of [min,sample[k],max]){
   assert.ok(Math.abs(toCm(display(val,'in'),'in')-val)<.015)
   assert.equal(toCm(display(val,'cm'),'cm'),val)
  }
 }
 assert.equal(toCm('35.5','in'),90.17)
 assert.equal(toCm('','in'),undefined)
 assert.equal(toCm('Infinity','cm'),undefined)
})
test('Dimensional limits prevent missing and implausible inputs from reaching fitting',()=>{
 for(const [k,,min,max] of fields){
  for(const v of [-1,min-1,max+1,undefined,NaN]){
   const b={...empty(),dims:{...sample,[k]:v}}
   assert.ok(errors(b)[k])
   assert.equal(previewDims(b)[k],sample[k])
  }
 }
})
test('Cross-checks catch inconsistent height, drop, waist and cloth width',()=>{
 const check=(dims,key)=>assert.ok(errors({...empty(),dims:{...sample,...dims}})[key])
 check({drop:105,width:98},'width')
 check({height:130,drop:110},'drop')
 check({waist:145,hip:98},'waist')
 check({waist:120,bust:66},'bust')
})
test('Summary reflects selected colours, motif and finishing',()=>{
 const d=empty().design
 assert.deepEqual(selected(d),['Banarasi','Peacock teal','Buti','Classic border','Gold zari'])
 assert.equal(colourName('#eebbaa'),'#EEBBAA')
 assert.deepEqual(selected({...d,fabric:2,motif:2,border:0,zari:1}),['Chanderi','Peacock teal','Lotus','Fine border','Silver zari'])
})
import {drape} from '../src/drape.ts'
import {motifs,validArt,fresh,motifName} from '../src/domain.ts'

test('Drape reacts to weight, stiffness, hip ease and remaining cloth',()=>{
 const variants=[0,1,2,3].map(f=>drape(sample,f))
 for(const part of ['Wrap','Pleats','Sash','Train']){
   const p=variants.map(d=>d.fold(part,part==='Train'?.14:.59,.62,.1,.84,.16))
   assert.equal(new Set(p.map(v=>JSON.stringify(v))).size,4,part)
 }
 const long=drape({...sample,length:680},0),short=drape({...sample,length:470,hip:120},0)
 assert.ok(long.foldCount>short.foldCount)
 assert.ok(long.trainLength>short.trainLength)
 assert.notDeepEqual(drape({...sample,hip:112},1).fold('Wrap',1,.2,.1,.82,.14),variants[1].fold('Wrap',1,.2,.1,.82,.14))
})
test('Hanging trim stays anchored to the moving train',()=>{
 for(let i=0;i<4;i++){
  const rig=drape(sample,i)
  assert.deepEqual(rig.fold('Train',0,.52,.13,.5,-.22),rig.fold('Tassels',.5,.52,.13,.5,-.22))
 }
})
test('Custom artwork supports every preset and rejects malformed drawing data',()=>{
 const d=empty().design
 for(let i=0;i<motifs.length;i++){
  const art={...fresh(),name:'Studio',strokes:[{tool:'stamp',stamp:i,points:[56,84],mirror:true,weight:100}]}
  assert(validArt(art));assert.equal(motifName({...d,art}),'Studio')
  assert(!validArt({...art,spacing:0}))
  assert(!validArt({...art,strokes:[{...art.strokes[0],points:[5,2000]}]}))
  assert(!validArt({...art,strokes:[{...art.strokes[0],stamp:motifs.length}]}))
 }
})

