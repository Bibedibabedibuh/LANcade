// Usage: node build/kart95-terrain.mjs original.sfc horizons.bps
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {sources,graphics,names} from './kart95-import.mjs'

const labels=new Map([
  [0x10,'Sprungfeld'],[0x12,'Kante'],[0x14,'Itemfeld'],[0x16,'Beschleunigung'],
  [0x18,'Öl'],[0x1a,'Münze'],[0x1c,'Bodenwelle'],[0x1e,'Holz'],
  [0x20,'Leere'],[0x22,'Wasser'],[0x24,'Lava'],[0x26,'Aus'],[0x28,'Leerer Rand'],
  [0x40,'Straße'],[0x42,'Plankenstoß'],[0x44,'Pflaster'],[0x46,'Lehm'],
  [0x48,'Feuchter Sand'],[0x4a,'Weicher Sand'],[0x4c,'Rauer Lehm'],[0x4e,'Ebene Fläche'],
  [0x50,'Brücke'],[0x52,'Rutschiger Boden'],[0x54,'Sand'],[0x56,'Gelände'],
  [0x58,'Schnee'],[0x5a,'Gras'],[0x5c,'Seichtes Wasser'],[0x5e,'Schlamm'],
  [0x80,'Fester Block'],[0x82,'Zerbrechlicher Block'],[0x84,'Eisblock']
])
const hex=n=>n.toString(16).toUpperCase()
const [base,patch]=process.argv.slice(2)
assert(base&&patch,'Specify both the original ROM and the Horizons patch')
const packs=sources(base,patch)
assert.equal(packs.length,2)
const lines=[
  '# Super Kart ’95 – Fundstellen für die Rennprüfung','',
  'Die Tabellen zeigen die vom Importer dekodierten Feldtypen einschließlich der platzierten Objekte. Die Koordinaten nennen je Typ eine Beispielzelle im ungespiegelten 128 × 128-Raster. Der Ursprung liegt links oben, X verläuft nach rechts und Y nach unten. Die Zellmitte liegt bei (8X + 4, 8Y + 4) in Kartenpixeln. Bevorzugt werden Zellen neben einem Fahrbahnbelag. Die Erreichbarkeit und Wirkung bleiben in der [Rennprüfung](Super-Kart-95-Rennpruefung.md) zu testen.','',
  'Die Kennungen sind hexadezimal. Die Zahl in Klammern gibt die Anzahl der Rasterzellen an. Ein zusammenhängendes Itemfeld kann mehrere Zellen umfassen. Neu erzeugen mit `node build/kart95-terrain.mjs "<USA.sfc>" "<Horizons.bps>"`.',''
]
for(const [i,rom] of packs.entries()){
  const courses=names(rom)
  assert.equal(new Set(courses.map(c=>c.id)).size,24)
  const records=courses.map(({name,id})=>{
    const {terrain}=graphics(rom,id)
    assert.equal(terrain.length,128*128)
    const cells=new Map()
    for(const [j,t] of terrain.entries()){
      assert(labels.has(t),'Unknown type '+hex(t))
      const x=j%128,y=j>>7
      const isRoad=u=>u>=0x40&&u<=0x5e&&u!==t
      const edge=(x&&isRoad(terrain[j-1]))||(x<127&&isRoad(terrain[j+1]))||isRoad(terrain[j-128])||isRoad(terrain[j+128])
      if(!cells.has(t))cells.set(t,{count:0,x,y})
      const cell=cells.get(t)
      cell.count++
      if(edge&&!cell.edge)Object.assign(cell,{x,y,edge})
    }
    return {name,id,cells}
  })
  lines.push('## '+['Classic','Horizons'][i],'','| Typ | Kurse | Beispielkurs | X, Y |','|---|---:|---|---|')
  for(const [t,label] of labels){
    const hits=records.filter(r=>r.cells.has(t))
    const sample=hits.find(r=>r.cells.get(t).edge)||hits[0]
    const cell=sample?.cells.get(t)
    lines.push('| '+hex(t)+' '+label+' | '+hits.length+' | '+(sample?.name||'–')+' | '+(cell?cell.x+', '+cell.y:'–')+' |')
  }
  lines.push('','| Karte | Kurs | Typ (Zellen) |','|---|---|---|')
  for(const {id,name,cells} of records){
    const counts=[...labels.keys()].filter(t=>cells.has(t)).map(t=>hex(t)+' ('+cells.get(t).count+')')
    lines.push('| '+id+' | '+name+' | '+counts.join(' · ')+' |')
  }
  lines.push('')
}
writeFileSync(new URL('../docs/Super-Kart-95-Streckenfelder.md',import.meta.url),lines.join('\n'))
