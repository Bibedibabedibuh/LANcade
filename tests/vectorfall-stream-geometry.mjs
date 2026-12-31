import * as T from '../app/public/triggerfriends/three.module.min.js'
import assert from 'node:assert/strict'
import {course} from '../app/public/vectorfall/rules.js'
import {section as before} from '../out/vectorfall/streaming/district-probe/before/vectorfall/route.js'
import {section,route} from '../app/public/vectorfall/route.js'
const states=[before,section].map(make=>{
 const world=new T.Group(),m=new T.MeshBasicMaterial()
 const fixtures=[]
 const piece=make(world,m,m,{place(id,m,z){fixtures.push([id,m.elements,z])}})
 const [inst,quads]=world.children
 const g=quads.geometry
 return {piece,fixtures,inst,g}
})
// Compare in index order. The new physical buffer layout retains the
// permanent road vertices and updates only the scenery behind them.
const [a,b]=states
let total=0
for(let sector=0;sector<3;sector++){
 const r={tempo:100,sector,mode:'standard',protect:0,events:true},track=course(31415,r)
 for(let n=0;n<40;n++){
 const start=n*64,path=route(track,r,Math.floor(n/10))
 for(const lite of [true,false])for(const detail of [-1,0,1]){
  for(const s of states){s.fixtures.length=0;s.piece.build(start,path,detail,lite);s.piece.show(true,null)}
  const tag=[sector,start,lite,detail].join('/')
  assert.equal(a.inst.count,b.inst.count,tag)
  assert.equal(a.g.drawRange.count,b.g.drawRange.count,tag)
  assert.deepEqual(a.fixtures,b.fixtures,tag)
  for(const key of ['instanceMatrix','instanceColor','cell']){
   const arr=s=>s.inst[key]??s.inst.geometry.attributes.cell
   for(let i=0;i<a.inst.count*arr(a).itemSize;i++)if(arr(a).array[i]!==arr(b).array[i])throw Error([sector,n,lite,detail,key,i,arr(a).array[i],arr(b).array[i]].join())
  }
  for(const key in a.g.attributes){
    const p=a.g.attributes[key],q=b.g.attributes[key]
    for(let i=0;i<a.g.drawRange.count;i++){
      const u=a.g.index.array[i]*p.itemSize,v=b.g.index.array[i]*q.itemSize
      for(let j=0;j<p.itemSize;j++)if(p.array[u+j]!==q.array[v+j])throw Error([sector,n,lite,detail,key,i,j,p.array[u+j],q.array[v+j]].join())
    }
  }
  total++
 }
 }
}
console.log(total,'equivalent builds')
