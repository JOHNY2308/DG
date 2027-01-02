import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {locate,inspect} from './course-check.js'
const borders=JSON.parse(readFileSync('vendor/borders.json'))
for(const [a,b,c] of [[55.75,37.62,'RU'],[60.19,24.94,'FI'],[52.37,4.89,'NL'],[38.9,-77.04,'US'],[0,0,undefined]])assert.equal(locate(borders,a,b),c)
const h={Number:1,TeeLat:55,TeeLng:37,BasketLat:55.001,BasketLng:37,Length:111}
const map=(...baskets)=>inspect({baskets},1)
assert.equal(map(h).state,'full')
assert.equal(map(h,{...h,TeeLat:null}).state,'part')
assert.equal(map({Number:1,Length:100}).state,'none')
assert.equal(map({...h,Length:850}).warnings,1)
assert.throws(()=>inspect({Errors:['invalid']},1))
assert.throws(()=>inspect({course:{ID:2},baskets:[h]},1))
console.log('PASS')
