import {launch} from '../../app/games/funtracks/engine.mjs'
import fs from 'node:fs'
const root=new URL('../../out/funtracks/sfx-remaster/',import.meta.url),traces={}
fs.mkdirSync(root,{recursive:true})
for(const track of [7,0,1,2,3,4,5,6]){
 const total=12,frames=[],ids=new Set(),tags=new Set()
 await new Promise((ok,no)=>{
 let n=0
 const stop=launch({models:[0],track,total,lapCount:1,obstacles:true,boostMode:'expanded'},s=>{
 const w=new Int32Array(s.poses.buffer,s.poses.byteOffset,s.poses.length/4)
 const keep=Array.from(w.subarray(0,total*40))
 if(track===7)keep.push(...w.subarray(total*40,total*40+8*160))
 for(let i=total*40;i<w.length;i+=8){
 if(w[i]===-801||w[i]===-802||track===4&&w[i+7]===357&&w[i]>=0){
   if(w[i]<0)(w[i]===-801?tags:ids).add(w[i+2])
   if(track!==7||i>=total*40+8*160)keep.push(...w.subarray(i,i+8))
 }}
 if(n++<340)frames.push([s.elapsed,s.cars[0].model,s.cars[0].nitro,s.cars[0].nitroReserve,keep])
 if(n>4200||s.cars.every(c=>c.place)){stop();ok();return}
 return ()=>Buffer.alloc(12,32)
 },no,0)
 })
 traces[track]={shots:[...ids],loops:[...tags]}
 console.log(track,traces[track],frames[0][4][39],frames.at(-1)[0])
 fs.writeFileSync(new URL('trace'+track+'.json',root),JSON.stringify(frames))
 fs.writeFileSync(new URL('events.json',root),JSON.stringify(traces,null,2))
}

