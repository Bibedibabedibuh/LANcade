// Offline extraction from the same checked sources as kart95-import.mjs.
import {sources,graphics,geometry} from './kart95-import.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const [usa,horizons]=sources(...process.argv.slice(2))
const ptr=(rom,at)=>0x10000+rom.readUInt16LE(at)
const bytes=(rom,start,n)=>Array.from(rom.subarray(start,start+n))
function engines(rom){
  // Mario, Peach, Bowser, Koopa in LANcade profile order. Each has a second driver.
  function steering(slot,index){
    const addr=ptr(rom,0x18088+2*slot)+index*5
    return [rom.readUInt16LE(addr),...bytes(rom,addr+2,3)]
  }
  return [0,3,2,5].map(slot=>({
    steering:[0,1,2].map(index=>steering(slot,index)),
    speed:rom.readUInt16LE(0x18000+2*slot),
    terrain:bytes(rom,ptr(rom,0x18060+2*slot),6),
    acceleration:bytes(rom,ptr(rom,0x18010+2*slot),16)
  }))
}
assert.deepEqual(engines(horizons),engines(usa))
const cc=[-usa.readUInt16LE(0x1f03e),0,usa.readUInt16LE(0x1f038)]
function distribution(rom){
  // $81:B698 uses an offset per map, the rank/lap row and a random five-bit number.
  // Zero thresholds skip an item. The ninth byte also selects the roulette animation.
  function row(start){
    const cuts=bytes(rom,start,9),weights=cuts.map(()=>0)
    for(let roll=0;roll<32;roll++){
      const index=cuts.findIndex(limit=>limit>roll)
      assert.ok(index>=0)
      weights[index]++
    }
    return weights
  }
  const groups=table=>Array.from({length:7},(_,i)=>{
    const start=ptr(rom,table+i*2)
    return [0,9,18].map(offset=>row(start+offset))
  })
  const cycles=Array.from({length:6},(_,i)=>{
    const start=ptr(rom,0x1b491+2*i)
    return bytes(rom,start,rom.indexOf(128,start)-start)
  })
  const selectors=table=>Array.from({length:7},(_,i)=>{
    const start=ptr(rom,table+i*2)
    return [8,17,26].map(at=>rom[start+at]&15)
  })
  // Battle spawn pairs in internal map order 20..23. The US version
  // selects a shared record, with the second driver stored first.
  const battleGrid=Array.from({length:4},(_,i)=>{
    const at=rom===usa?0x18bff+(i===0?10:0):0x80000+8*i
    const coords=Array.from({length:4},(_,j)=>rom.readUInt16LE(at+2*j))
    return rom===usa?coords.slice(2).concat(coords.slice(0,2)):coords
  })
  // File offset $5C16A compares the points tallied per place with this word table.
  const gpPoints=Array.from({length:8},(_,i)=>rom.readUInt16LE(0x5beb4+2*i))
  // Initial reserve at $81:EE1E, rank checks use twice the zero-based place.
  assert.equal(rom[0x1ee1e],0xa9)
  const gpAttempts=rom.readUInt16LE(0x1ee1f)
  const gpQualifiers=rom.readUInt16LE(0x1a6b0)/2
  assert.equal(rom.readUInt16LE(0x9832),2*gpQualifiers)
  assert.equal(rom[0x9beb],2*gpQualifiers)
  return {battleGrid,gpPoints,gpAttempts,gpQualifiers,cycles,gpCycle:selectors(0x1b471),matchCycle:selectors(0x1b481),arenaCycle:rom[ptr(rom,0x1b47f)+8]&15,
    maps:bytes(rom,0x18b73,20).map(n=>n/2),gp:groups(0x1b471),match:groups(0x1b481),arena:row(ptr(rom,0x1b47f))}
}
// Signed changes in the integer half of the speed accumulator.
const losses=Object.fromEntries(['brake','combined','coast','overspeed'].map((name,i)=>{
  const at=0xa65d+16*i
  assert.ok(usa.subarray(at,at+16).equals(horizons.subarray(at,at+16)))
  return [name,Array.from({length:8},(_,j)=>-usa.readInt16LE(at+j*2))]
}))
// Each block describes speed threshold, spin accumulation, travel and visible yaw.
function traction(rom){
  return {
    surface:Array.from({length:16},(_,i)=>rom[0xa4a0+i*2]>>4),
    rows:Array.from({length:8},(_,r)=>Array.from({length:8},(_,i)=>rom.readInt16LE(0xac36+r*16+i*2)))
  }
}
assert.deepEqual(traction(usa),traction(horizons))
// $81:EE28 reads the row indexed by the last human's character.
// Each row holds the seven rivals from pole to seventh in internal IDs.
const slots=[0,3,2,5,1,7,4,6]
function rivals(rom){
  return slots.map(slot=>{
    const row=Array.from({length:7},(_,i)=>slots.indexOf(rom.readUInt16LE(0x1ee97+16*slot+2*i)/2))
    assert.deepEqual([...row,slots.indexOf(slot)].sort(),[0,1,2,3,4,5,6,7])
    return row.reverse()
  })
}
assert.deepEqual(rivals(usa),rivals(horizons))
// $80:EF95 and $80:F007 index the attack masks and possible actions
// by the rival's cartridge character ID, then the human's rank.
function attackTables(rom){
  const words=(at,n)=>Array.from({length:n},(_,i)=>rom.readUInt16LE(at+2*i))
  const rows=at=>words(at,8).map(address=>words(address,8))
  return {ids:slots.map(i=>2*i),masks:rows(0xef95),actions:rows(0xf007)}
}
const attacks=attackTables(usa)
assert.deepEqual(attacks,attackTables(horizons))

// $81:FEB6 expands a 64-byte block per original class into WRAM $0690.
function opponents(rom){
  return [0,1,2].map(cc=>{
    const addr=ptr(rom,0x1fed5+cc*2)
    return {
      acceleration:bytes(rom,addr,16).map(n=>n/16),
      limits:bytes(rom,addr+16,16).map(n=>n*16),
      steering:bytes(rom,addr+32,32).map(n=>n*16)
    }
  })
}
assert.deepEqual(opponents(usa),opponents(horizons))
// $80:AEFC uses all three low bits of the leading kart's lap.
// Values 5..7 index beyond the five explicit rows at $AF0F.
const gapLimits=Array.from({length:8},(_,lap)=>Array.from({length:8},(_,rank)=>
  usa.readUInt16LE(0xaf0f+16*lap+2*rank)))
assert.deepEqual(bytes(usa,0xaf0f,128),bytes(horizons,0xaf0f,128))
const avoidance=Array.from({length:32},(_,i)=>usa.readUInt16LE(0x88cd+i*2))
assert.deepEqual(bytes(usa,0x88cd,64),bytes(horizons,0x88cd,64))
const bearings=bytes(usa,0x1a010,256)
assert.deepEqual(bearings,bytes(horizons,0x1a010,256))
const ticks={}
for(const [name,at] of Object.entries({roll:0x1b76c,flash:0x1b3e7,ghost:0xe95f,star:0xea05,lightning:0xea9c})){
  ticks[name]=usa.readUInt16LE(at)
  assert.equal(ticks[name],horizons.readUInt16LE(at))
}
// $81:8EB4 selects the tile in $0D2A. $81:B7A9 writes it to
// the course after a coin pickup. Its material differs by pack.
function coinSurface(rom){
  const values=[]
  for(let id=0;id<20;id++){
    const {theme,types}=graphics(rom,id)
    const material=types[rom[0x18bbd+theme]]
    if(values[theme]!=null)assert.equal(values[theme],material)
    values[theme]=material
  }
  assert.equal(values.filter(Number.isInteger).length,8)
  return values
}
const coinGround={classic:coinSurface(usa),horizons:coinSurface(horizons)}
// Ghost Valley uses a sliding four-object window, not the fixed
// groups in the standard object list. $84:DD15 points to each window
// table and its map-specific lookup by navigation zone.
function trialObjects(rom){
  const tables={}
  for(let id=0;id<20;id++){
    const slot=rom[0x18b8c+id]
    if([16,1,8].includes(id)){
      const start=0x40000+rom.readUInt16LE(0x4dd15+slot)
      const zones=bytes(rom,0x40000+rom.readUInt16LE(start),geometry(rom,id).targets.length)
      const points=bytes(rom,start+2,2*(Math.max(...zones)+4))
      assert(points.every(x=>x<128))
      tables[id]={zones,points}
    }else if([2,3,9,10,11,14,17,18].includes(id)){
      const table=0x40000+rom.readUInt16LE(0x4db83+rom[0x18b73+id])
      const offset=rom===horizons?0x80219+10*id:0x40000+rom.readUInt16LE(table+slot)
      const cuts=bytes(rom,offset,5)
      assert(cuts.includes(255))
      tables[id]={cuts:cuts.slice(0,cuts.indexOf(255))}
      const rear=bytes(rom,offset+5,5)
      assert(rear.includes(255))
      tables[id].rearCuts=rear.slice(0,rear.indexOf(255))
    }
  }
  return tables
}
const trialGroups={classic:trialObjects(usa),horizons:trialObjects(horizons)}
const lines=['// Generated from the supplied US and Horizons images by build/kart95-rules.mjs.']
for(const [key,data] of Object.entries({engines:engines(usa),opponents:opponents(usa),rivals:rivals(usa),attacks,avoidance,gapLimits,coinGround,ccOffsets:cc,losses,traction:traction(usa),bearings,ticks,trialGroups,classic:distribution(usa),horizons:distribution(horizons)})){
  const json=JSON.stringify(data,null,2).replace(/\[\s*\d+(?:,\s*\d+)*\s*\]/g,s=>s.replace(/\s/g,''))
  lines.push('export const '+key+'='+json)
}
writeFileSync(new URL('../app/public/kart95/rules.js',import.meta.url),lines.join('\n')+'\n')
