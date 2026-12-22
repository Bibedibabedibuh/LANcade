import {defaults} from '../app/public/castle/rules.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {mapFor,settings} from '../app/public/castle/rules.js'
import {tileMap,SIZE} from '../app/public/castle/tiles.js'
import {crossings,bridgeTiles} from '../app/public/castle/bridges.js'
import {portalsClosed} from '../app/public/castle/overview.js'

test('Felsenpass nutzt seine breite Brücke ohne zusätzliche Zufallsbrücken',()=>{
 for(const land of settings.land[1].keys()){
  const map=mapFor(defaults.layout,land),grid=tileMap(map,land)
  assert.equal(crossings(map,grid).length,0)
  assert.equal(map.bridge.halfWidth*2,160)
  assert.equal(map.blocked(58,110),true)
  assert.equal(map.blocked(52,110),false)
 }
})
test('Portale bleiben zwischen Wellen aktiv und schließen nach dem letzten Spawn',()=>{
 const c={waves:3}
 assert.equal(portalsClosed({wave:0,remaining:0},c),false)
 assert.equal(portalsClosed({wave:2,remaining:0},c),false)
 assert.equal(portalsClosed({wave:3,remaining:1},c),false)
 assert.equal(portalsClosed({wave:3,remaining:0},c),true)
})

test('Alle Karten und Landschaften verwenden ein reproduzierbares Raster mit wiederverwendeten Kacheln',()=>{
 for(const layout of [defaults.layout])for(const land of settings.land[1].keys()){
  const map=mapFor(layout),grid=tileMap(map,land)
  const {ids,types,rows,cols}=grid
  assert.deepEqual(grid,tileMap(map,land))
  assert.equal(cols,Math.ceil(map.W/SIZE))
  assert.equal(rows,Math.ceil(map.H/SIZE))
  assert.equal(ids.length,cols*rows)
  assert.ok(types.length<ids.length/2)
  if(map.relief)assert.ok(map.relief.some(cell=>cell&16))
  else assert.equal(types.some(t=>t.water),[0,3,5].includes(land))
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
