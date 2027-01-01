// Preserve the exact interpolation controls used by the game, including rounding.
import assert from 'node:assert/strict'
import {master,output} from './masters.mjs'

const bytes=master('motors.json')
const models=JSON.parse(bytes)
assert.equal(models.length,11)
for(const curves of models){
  assert.equal(curves.length,4)
  for(const line of curves){
    assert.equal(line.length%2,0)
    assert.equal(line[0],0)
    assert.equal(line.at(-2),199)
    for(let i=0;i<line.length;i+=2){
      assert.ok(Number.isInteger(line[i])&&(!i||line[i]>line[i-2]))
      const y=line[i+1]
      assert.ok(Number.isInteger(y)&&y>=-128&&y<=127)
    }
  }
}
output(process.argv[2])('motors.json',bytes)
console.log('11 Fahrzeuge mit je vier unveränderten Kennlinien')
