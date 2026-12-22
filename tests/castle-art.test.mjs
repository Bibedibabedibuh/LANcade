import {defaults} from '../app/public/castle/rules.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {groundTiles,tileMap} from '../app/public/castle/tiles.js'
import {mapFor,settings} from '../app/public/castle/rules.js'
import {biome} from '../app/public/castle/art.js'
import {groups,pairs} from '../app/public/castle/art/terrain.js'
import {portalPosition,pick} from '../app/public/castle/selection.js'
import {direction} from '../app/public/castle/motion.js'

test('BNE-Atlanten decken alle Posen, Ausbaustufen, Geschütze und Porträts ab',()=>{
 for(const [name,w,h] of [
  ['actors',8*5*80,4*12*80],['faces',8*64,4*64],['portrait',14*46,14*38],['goods',8*46,38],['goods-hd',8*138,114],
  ['forts',5*160,4*160],['structures',16*128,12*128],['weapons',5*64,5*64],['effects',35*72,21*72]
 ]){
  const buf=readFileSync(new URL('../app/public/castle/art/'+name+'.png',import.meta.url))
  assert.equal(buf.readUInt32BE(16),w,name)
  assert.equal(buf.readUInt32BE(20),h,name)
 }
})
test('Fünf Ansichten bilden acht Laufrichtungen einschließlich gespiegelter Angriffe',()=>{
 const turns=Array.from({length:8},(_,i)=>direction(Math.atan2(Math.sin((i-2)*Math.PI/4),Math.cos((i-2)*Math.PI/4))))
 assert.deepEqual(turns.map(t=>t.dir),[0,1,2,3,4,3,2,1])
 assert.deepEqual(turns.map(t=>t.flip),[false,false,false,false,false,true,true,true])
})
test('Alle sechs Landschaften verwenden vollständige Übergänge und räumen belegte Zellen frei',()=>{
 for(const land of settings.land[1].keys()){
  const theme=biome(land),limit=[372,379,373,384][theme]
  for(const masks of groups[theme]){
   assert.equal(masks.length,16)
   for(const options of masks)assert.ok(options.length&&options.every(n=>n>0&&n<limit))
  }
  for(const layout of [defaults.layout]){
   const map=mapFor(layout),grid=tileMap(map,land),plain=groundTiles(grid)
   const site={x:160,y:160},placed=groundTiles(grid,[site])
   assert.ok(plain.every(n=>n>0&&n<limit&&(theme!==0||n!==187)))
   assert.deepEqual(plain,groundTiles(grid))
   const allowed=new Set([...groups[theme][0].flat(),...groups[theme][6].flat()])
   for(const x of [4,5])for(const y of [4,5])assert.ok(allowed.has(placed[y*grid.cols+x]))
  }
 }
})
test('Portale bleiben am Kartenrand sichtbar und an der gezeichneten Stelle auswählbar',()=>{
 for(const layout of [defaults.layout]){
  const map=mapFor(layout)
  for(const [id,[start]] of map.paths.entries()){
   const p=portalPosition(map,start)
   assert.ok(p.x>=58&&p.x<=map.W-58&&p.y>=58&&p.y<=map.H-58)
   assert.deepEqual(pick({heroes:[],mobs:[],pets:[],buildings:[]},map,p),{kind:'portal',id})
  }
 }
})
test('CV4-Kanten passen auch nach dem Freiräumen von Bauplätzen auf allen Karten zusammen',()=>{
 for(const land of settings.land[1].keys()){
  const byTile=new Map(),table=groups[biome(land)]
  for(const [i,pair] of pairs.entries())for(let mask=0;mask<16;mask++){
   const corners=[1,2,4,8].map(bit=>pair[Number(!!(mask&bit))])
   for(const tile of table[i][mask])byTile.set(tile,corners)
  }
  for(const layout of [defaults.layout]){
   const map=mapFor(layout),grid=tileMap(map,land),w=grid.cols
   const sites=[map.end,{x:160,y:160},{x:map.W*.19,y:map.H*.41}]
   for(const cells of [groundTiles(grid),groundTiles(grid,sites)]){
    for(const [i,tile] of cells.entries()){
     const [a,b,c]=byTile.get(tile)
     if(i%w){
      const left=byTile.get(cells[i-1])
      assert.ok(left[1]===a&&left[3]===c)
     }
     if(i>=w){
      const top=byTile.get(cells[i-w])
      assert.ok(top[2]===a&&top[3]===b)
     }
    }
   }
  }
 }
})
