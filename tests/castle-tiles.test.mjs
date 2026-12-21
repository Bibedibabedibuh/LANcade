import test from 'node:test'
import assert from 'node:assert/strict'
import {mapFor,settings} from '../app/public/castle/rules.js'
import {tileMap,SIZE} from '../app/public/castle/tiles.js'

test('Alle Karten und Landschaften verwenden ein reproduzierbares Raster mit wiederverwendeten Kacheln',()=>{
 for(const layout of settings.layout[1].keys())for(const land of settings.land[1].keys()){
  const map=mapFor(layout),grid=tileMap(map,land)
  const {ids,types,rows,cols}=grid
  assert.deepEqual(grid,tileMap(map,land))
  assert.equal(cols,Math.ceil(map.W/SIZE))
  assert.equal(rows,Math.ceil(map.H/SIZE))
  assert.equal(ids.length,cols*rows)
  assert.ok(types.length<ids.length/2)
  assert.equal(types.some(t=>t.water),[0,3,5].includes(land))
  assert.equal(types.some(t=>t.link),!!map.link)
  const at=(x,y)=>types[ids[Math.min(rows-1,Math.floor(y/SIZE))*cols+Math.min(cols-1,Math.floor(x/SIZE))]]
  for(const path of map.paths)for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],n=Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/4)
   for(let j=0;j<=n;j++){
    const x=a.x+(b.x-a.x)*j/n,y=a.y+(b.y-a.y)*j/n
    const {road}=at(x,y)
    assert.ok(road&&Math.max(...road)<=48,'Weg fehlt bei '+layout+' / '+x+', '+y)
   }
  }
 }
})
