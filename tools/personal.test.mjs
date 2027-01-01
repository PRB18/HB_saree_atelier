import test from 'node:test'
import assert from 'node:assert/strict'
import {placement,validPersonal,descriptions,zones,standard} from '../src/personal.ts'
const logo={...placement(8),src:'data:image/webp;base64,QUJD'}
test('Custom designs can be optional on original consultations',()=>{
 assert.ok(validPersonal({}))
 assert.ok(validPersonal({cut:standard,pieces:{0:logo,13:logo},width:42}))
 assert.equal(descriptions({pieces:{8:logo}})[0][0],zones[8])
})
test('Reject invalid regions, ranges, shape controls and executable sources',()=>{
 for(const invalid of [{14:logo},{'-1':logo},{0:{...logo,src:'data:image/svg+xml;base64,QUJD'}},{0:{...logo,src:'https://example.org/logo.png'}},{0:{...logo,ratio:0}},{0:{...logo,size:Infinity}},{0:{...logo,angle:190}},{0:{...logo,finish:9}},{0:{...logo,thread:'red'}}])assert.equal(validPersonal({pieces:invalid}),false)
 for(const d of [{width:400},{reference:'bad'},{cut:{...standard,short:110}},{cut:{...standard,front:-1}}])assert.equal(validPersonal(d),false)
})
test('Repeats are opt-in for individual fitted panels',()=>{
 assert.equal(placement(6).repeat,false)
 assert.equal(placement(2).repeat,true)
 assert.equal(placement(3).repeat,false)
})
