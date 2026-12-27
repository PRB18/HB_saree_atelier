import test from 'node:test'
import assert from 'node:assert/strict'
import {borderMM,chart,defaultEdge,limits,layouts,panelMM,transitionMM,validEdge} from '../src/edge.ts'
import {motifs,selected,empty} from '../src/domain.ts'

test('Every supported chart closes on whole rows with room for uncut round medallions',()=>{
 for(const b of borderMM.keys())for(const l of layouts.keys()){
  for(const frameWidth of [24,68,140])for(let columns=2;columns<=6;columns++)for(let band=6;band<=32;band++){
   const {height,field,rows,radius,rail}=chart(b,l,{...defaultEdge,frameWidth,columns,band})
   assert(Number.isInteger(rows))
   assert(Math.abs(height*rows+2*rail-1150)<1e-8)
   assert(Math.abs(frameWidth+columns*(field+band)+transitionMM-panelMM)<1e-8)
   assert(field>0&&radius*2<Math.min(height,field))
  }
 }
})
test('Validate all edge parameters and reject out-of-range and partial imports',()=>{
 const valid=e=>validEdge(e,motifs.length)
 assert(valid(defaultEdge))
 for(const [key,[a,b]] of Object.entries(limits)){
  for(const x of [a,b])assert(valid({...defaultEdge,[key]:x}))
  for(const x of [a-1,b+1,undefined,NaN,a+.5])assert(!valid({...defaultEdge,[key]:x}))
 }
 for(const x of [null,{},...['red','#123',123].map(contrast=>({...defaultEdge,contrast})),
    ...[3,20,-1,Infinity].map(flower=>({...defaultEdge,flower}))])assert(!valid(x))
})
test('The consultation includes new choices while legacy designs retain their numeric finish IDs',()=>{
 const d={...empty().design,edge:{...defaultEdge,match:2},pallu:3,zari:4}
 const lines=selected(d).join(' ')
 assert.match(lines,/Antique gold zari Minimal zari pallu/)
 assert.match(lines,/29 groups · Contrast #9E2545/)
 assert.match(selected({...d,zari:3,pallu:1}).join(' '),/Tonal zari Striped pallu/)
})
