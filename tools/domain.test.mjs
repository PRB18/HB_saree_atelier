import test from 'node:test'
import assert from 'node:assert/strict'
import {empty,fields,garmentDefaults as sample,garmentValues,display,toCm,previewDims,errors,selected,colourName} from '../src/domain.ts'

test('A blank consultation shows defaults without saving sample body sizes',()=>{
 const b=empty()
 assert.deepEqual(previewDims(b),sample)
 assert.equal(Object.keys(errors(b)).length,0)
 assert.deepEqual(b.dims,{length:550,width:115,blouse:32,sleeve:52})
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
test('Older consultations retain garment fields only',()=>{
 const legacy={height:178,waist:64,hip:92,bust:91,sleeve:41,length:580}
 assert.deepEqual(garmentValues(legacy),{...sample,sleeve:41,length:580})
 assert.deepEqual(previewDims({...empty(),dims:legacy}),garmentValues(legacy))
})
test('Summary reflects selected colours, motif and finishing',()=>{
 const d=empty().design
 assert.deepEqual(selected(d),['Banarasi','Peacock teal','Buti','Classic border','Antique gold zari','Medallion pallu','Raw silk blouse'])
 assert.equal(selected({...d,blouse:2}).at(-1),'Velvet blouse')
 assert.equal(colourName('#eebbaa'),'#EEBBAA')
 assert.deepEqual(selected({...d,fabric:2,motif:2,border:0,zari:1}),['Chanderi','Peacock teal','Lotus','Fine border','Silver zari','Medallion pallu','Raw silk blouse'])
})
import {placeForm} from '../src/drape.ts'
import {Group,Mesh,BoxGeometry} from 'three'
import {motifs,validArt,fresh,motifName} from '../src/domain.ts'

test('Fitting only centers the parent without altering vertices or scale',()=>{
 const form=new Group(),m=new Mesh(new BoxGeometry(.4,1.5,.35))
 m.position.y=.75; form.add(m)
 const coords=m.geometry.attributes.position.array.slice()
 assert.equal(placeForm(form),1.5)
 assert.equal(form.position.y,-.75)
 assert.deepEqual(m.geometry.attributes.position.array,coords)
 assert.deepEqual(form.scale.toArray(),[1,1,1])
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


import {blouseDyes,validDyes} from '../src/domain.ts'
test('Blouse silk follows the saree until overridden. Each custom dye survives a round trip',()=>{
 const d=empty().design
 const start=blouseDyes(d)
 assert.notEqual(start.Blouse,d.colour)
 assert.notEqual(blouseDyes({...d,colour:'#822f33'}).Blouse,start.Blouse)
 assert.notEqual(blouseDyes({...d,zari:1}).Border,start.Border)
 const dyes={Blouse:'#f5dfb7',Border:'#eab965',Embroidery:'#892e3e',Tassels:'#235632'}
 assert.equal(blouseDyes({...d,dyes:{Embroidery:'#ffffff'}}).Tassels,start.Tassels)
 assert(validDyes(dyes))
 assert(validDyes(undefined))
 assert.deepEqual(blouseDyes(JSON.parse(JSON.stringify({...d,dyes}))),dyes)
 for(const bad of [null,[],{Body:'#aabbcc'},{Blouse:13},{Border:'red'},{Embroidery:'#123'},{Tassels:'#12345678'}])
  assert(!validDyes(bad))
})
