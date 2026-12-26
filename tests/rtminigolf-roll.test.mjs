import test from 'node:test'
import assert from 'node:assert/strict'
import {R} from '../app/public/rtminigolf/courses.js'
import {rollBy,orientation,trackRoll} from '../app/public/rtminigolf/roll.js'

const quarter=Math.PI*R/2
const same=(a,b)=>a.forEach((v,i)=>assert(Math.abs(v-b[i])<1e-8))
const pole=q=>orientation(q).filter((_,i)=>i%3===2)

test('Roll follows the stroke, independent of render frequency and speed',()=>{
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1],[.6,.8]]){
    const q=rollBy([0,0,0,1],quarter*x,quarter*y)
    same(pole(q),[x,y,0])
    let slow=[0,0,0,1]
    for(let i=0;i<80;i++)slow=rollBy(slow,quarter*x/80,quarter*y/80)
    same(orientation(slow),orientation(q))
    same(orientation(rollBy(q,3*quarter*x,3*quarter*y)),orientation())
  }
})
test('Banks compose rotations and a reversed putt rolls back along the same surface',()=>{
  const q=rollBy([0,0,0,1],quarter,0)
  const turn=rollBy(q,0,quarter)
  same(pole(turn),[1,0,0])
  same(orientation(rollBy(turn,0,-quarter)),orientation(q))
  same(orientation(rollBy(q,-quarter,0)),orientation())
})
test('Stopped balls retain orientation, resets, tee placement and lifts cause no roll',()=>{
  let last
  function move(x,rolling,more={},state={}){
    last=trackRoll(last,{x,y:50,rolling,...more},{hole:1,round:1,tick:20,...state},false)
    return pole(last.q)
  }
  move(0,false)
  same(move(160,false),[0,0,1])
  move(160+quarter/2,true)
  same(move(160+quarter,false),[1,0,0])
  same(move(160+quarter,false),[1,0,0])
  same(move(420,true,{transit:{}}),[1,0,0])
  same(move(670,true),[1,0,0])
  same(move(700,false,{reset:1}),[1,0,0])
  same(move(160,false),[1,0,0])
  same(move(160,true,{}, {hole:2}),[0,0,1])
  same(move(160+quarter,true,{}, {hole:2}),[1,0,0])
  same(move(160,false,{}, {hole:2,tick:0}),[0,0,1])
})
