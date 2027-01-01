import {defaults,heroes,equipment,tech,relics,curses,counters} from '../app/public/castle/rules.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {groundTiles,tileMap} from '../app/public/castle/tiles.js'
import {mapFor,settings} from '../app/public/castle/rules.js'
import {biome} from '../app/public/castle/art.js'
import {groups,pairs} from '../app/public/castle/art/terrain.js'
import {portalPosition,pick} from '../app/public/castle/selection.js'
import {sprites} from '../app/public/castle/art/patch.js'
import {entries,choices,symbolUses as uses} from '../tools/castle-icons/symbol-catalog.mjs'
import {createAssignments} from '../tools/castle-icons/symbol-editor.mjs'
import {columns,library,libraryIcon,drawSymbol,skillSymbols,skillSymbol,equipmentSymbols,researchSymbols,
 relicSymbols,mercenarySymbol,curseSymbols,counterSymbols,commandSymbols,auraSymbols,resourceSymbols} from '../app/public/castle/symbols.js'
import {direction,appearance} from '../app/public/castle/motion.js'

test('HD-Atlanten und Übersicht decken alle Posen, Ausbaustufen, Geschütze und Porträts ab',()=>{
 for(const [name,w,h] of [
  ['actors',8*5*80,5*12*80],['faces',8*64,4*64],['portrait',14*46,14*38],['goods',8*46,38],['goods-hd',8*138,114],
  ['forts',5*160,4*160],['structures',16*128,5*128],['weapons',5*64,5*64],['effects',16*72,15*72]
 ]){
  const buf=readFileSync(new URL('../app/public/castle/art/'+name+'.png',import.meta.url))
  const factor=name==='actors'?.5:name==='goods'?1:2
  assert.equal(buf.readUInt32BE(16),w*factor,name)
  assert.equal(buf.readUInt32BE(20),h*factor,name)
 }
 for(let i=0;i<37;i++){
  const page=readFileSync(new URL('../app/public/castle/art/company/'+i+'.png',import.meta.url))
  assert.equal(page.readUInt32BE(16),5*160)
  assert.equal(page.readUInt32BE(20),12*160)
 }
})
test('Symbolbibliothek erhält die Galerienummern und das HD-Raster von 92 × 76 Pixeln',()=>{
 const ids=library.map(([id])=>id)
 assert.deepEqual(ids,[1079,1040,1041,1042,1043,1082,1083,1012,1013,1014,1017,1087,1088,1018,1019,1180,1181,1112,1113,1114,1115,1116,1117,1118])
 const png=readFileSync(new URL('../app/public/castle/art/symbols.png',import.meta.url))
 assert.equal(png.readUInt32BE(16),columns*92)
 assert.equal(png.readUInt32BE(20),Math.ceil(ids.length/columns)*76)
 assert.equal(new Set(ids.map(id=>libraryIcon(id))).size,ids.length)
 assert.equal(libraryIcon(1020),'')
})
test('Die 40 neuen Motive behalten die Belegungscodes und teilen sich ein Raster mit fünf Auren',()=>{
 const png=readFileSync(new URL('../app/public/castle/art/crests.png',import.meta.url))
 const updated=choices.filter(c=>c.sheet==='crests')
 const ids=[4,12,28,30,34,35,39,40,41,44,47,54,57,60,64,65,79,80,85,93,95,96,100,130,134,136,152,165,168,184,186,192,193,208,209,1018,1041,1042,1082,1083]
 assert.deepEqual(updated.map(c=>c.id).sort((a,b)=>a-b),ids)
 assert.equal(new Set(updated.map(c=>c.y*c.cols+c.x)).size,ids.length)
 for(const c of updated){
  assert.equal(png.readUInt32BE(16),c.cols*92)
  assert.equal(png.readUInt32BE(20),c.rows*76)
  assert.ok(c.x<c.cols&&c.y<c.rows&&([12,35,209].includes(c.id)||entries.some(e=>e.id===c.id)))
  assert.match(libraryIcon(c.id),/crests/)
 }
 assert.deepEqual(updated.filter(c=>!c.y).sort((a,b)=>a.x-b.x).map(c=>c.id),Object.values(auraSymbols))
})
test('Jede Fähigkeit, Forschung und Ausrüstung hat ein eigenes gültiges Bild',()=>{
 assert.deepEqual(skillSymbols.map(row=>row.length),heroes.map(hero=>hero[5].length))
 const ids=skillSymbols.flat()
 for(const [keys,items] of [[equipmentSymbols,equipment],[researchSymbols,tech],[relicSymbols,relics],
                            [curseSymbols,curses],[counterSymbols,counters]]){
  assert.equal(keys.length,items.length)
  ids.push(...keys)
 }
 ids.push(mercenarySymbol,...Object.values(commandSymbols),...Object.values(auraSymbols),...Object.values(resourceSymbols))
 for(const [i,base] of [[1,1113],[2,1116]]){
  assert.deepEqual([0,1,2,3,5,6,12].map(rank=>skillSymbol(8,i,rank)),[base,base,base,base+1,i===2?base+2:base+1,base+2,base+2])
  ids.push(base+1,base+2)
 }
 assert.equal(new Set(ids).size,ids.length)
 const symbolUses=uses()
 const selected=library.map(([id])=>id)
 for(const id of ids)assert.ok(Number.isInteger(id)&&((id>=0&&id<196)||[208,209,210,211,212,214].includes(id)||selected.includes(id)),String(id))
 for(const id of selected){
  assert.ok(ids.includes(id)||[1013,1040].includes(id)&&choices.some(c=>c.id===id))
  if(![1013,1040].includes(id))assert.ok(symbolUses.get(id)?.length)
 }
 assert.equal(symbolUses.get(1083),'Ausrüstung · Glutklinge')
 assert.equal(symbolUses.get(1082),'Schmiede · Stahlspitzen')
 assert.equal(symbolUses.get(1012),'Waldläufer · Jagdinstinkt')
})
test('Separates Offline-Werkzeug erlaubt freie Zuordnung, Tausch, Rücknahme und geprüfte Übertragung',()=>{
 const model=createAssignments(entries,choices,'test-castle-symbols')
 assert.equal(new Set(choices.map(c=>c.id)).size,225)
 assert.equal(new Set(entries.map(e=>e.id)).size,118)
 for(const {id} of entries)assert.ok(choices.some(c=>c.id===id))
 model.reset()
 model.assign(1043,0)
 assert.equal(model.current(1043),0)
 const code=model.code()
 model.assign(1043,1115)
 assert.equal(model.current(1115),0)
 assert.equal(model.current(1043),1115)
 assert.equal(model.current(1114),1114)
 model.undo()
 assert.equal(model.code(),code)
 model.reset()
 model.restore(code)
 for(const bad of ['CC1 1043=1115','CC1 1043=177','CC1 1043=0 1043=1','CC1 999=0','CC1 1043=<b>','CC2']){
  assert.throws(()=>model.restore(bad))
  assert.equal(model.code(),code)
 }
})
test('Auf der Karte haben Beute und Effekte feste Bildquellen',()=>{
 const art={symbols:{width:276,height:152},'goods-hd':{width:1104,height:114}}
 const calls=[],ctx={drawImage:(...args)=>calls.push(args)}
 drawSymbol(ctx,art,200,1,2,3,4)
 drawSymbol(ctx,art,1043,5,6,7,8)
 assert.deepEqual(calls,[[art['goods-hd'],0,0,138,114,1,2,3,4],[art.symbols,184,0,46,38,5,6,7,8]])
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

test('Patch enthält alle Einzelbilder mit vollständigen Zeilen und Spalten',()=>{
 assert.equal(new Set(sprites.map(([id])=>id)).size,56)
 assert.equal(sprites.reduce((total,[,n])=>total+n,0),1401)
 for(const [id,n,w,h] of sprites){
  const cols=n===196?14:n%5===0?5:1
  const png=readFileSync(new URL('../app/public/castle/art/patch/'+id+'.png',import.meta.url))
  assert.equal(png.readUInt32BE(16),w*cols*(id.startsWith('portrait-')?2:1),id)
  assert.equal(png.readUInt32BE(20),n/cols*h*(id.startsWith('portrait-')?2:1),id)
 }
})
test('Aufgewertete Sprites gelten nur für passende Helden und Elitegegner',()=>{
 for(const [base,skin] of [[0,32],[3,33],[4,34],[1,1]]){
  assert.equal(appearance(base,{level:5},true),base)
  assert.equal(appearance(base,{level:6},true),skin)
  assert.equal(appearance(base,{level:10},false),base)
 }
 for(const [base,skin] of [[9,35],[10,36],[6,6]]){
  assert.equal(appearance(base,{},false),base)
  assert.equal(appearance(base,{boss:true},false),skin)
  assert.equal(appearance(base,{elite:true},false),skin)
 }
})

test('Alle 37 HD-Kostüme haben fünf Richtungen und zwölf Posen',()=>{
 for(let i=0;i<37;i++){
  const buf=readFileSync(new URL('../app/public/castle/art/company/'+i+'.png',import.meta.url))
  assert.equal(buf.readUInt32BE(16),5*160)
  assert.equal(buf.readUInt32BE(20),12*160)
 }
})
