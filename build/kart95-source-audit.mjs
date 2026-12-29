// Local verification only. No ASM or image data goes into the application.
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {sources,graphics,names,decode,png} from './kart95-import.mjs'
import {classic as usRules,engines} from '../app/public/kart95/rules.js'

const root='out/k95-snes-original'
const decoder=new TextDecoder('shift_jis')
const files={},texts=new Map(),symbols=new Map(),calls=[]
const manifest=readFileSync(root+'.sha256','utf8').trim().split(/\r?\n/)
assert.equal(manifest.length,readdirSync(root).length)
for(const entry of manifest){
  const [,hash,file]=entry.match(/^(\w{64})\s+([^/\\]+)$/)
  const raw=readFileSync(root+'/'+file)
  assert.equal(createHash('sha256').update(raw).digest('hex'),hash.toLowerCase(),file)
  const lines=decoder.decode(raw).replace(/\r?\n$/,'').split(/\r?\n|\r/).map(s=>s.split(';')[0].trimEnd())
  texts.set(file,lines)
  const labels={},imports=[],exports=[],includes=[]
  for(const [i,line] of lines.entries()){
    const name=line.match(/^([\w.]+)(?=\s|:|$)/)?.[1]
    if(name){
      labels[name]=i+1
      if(!symbols.has(name))symbols.set(name,[])
      symbols.get(name).push([file,i+1])
    }
    const decl=line.match(/^\s*(ext|glb|include)\s+(.+)/i)
    if(decl)({ext:imports,glb:exports,include:includes})[decl[1].toLowerCase()].push(...decl[2].split(',').map(s=>s.trim()))
    const call=line.match(/\b(?:jsl|jsr)\s+[>!]?([\w.]+)\s*$/i)
    if(call)calls.push({file,line:i+1,target:call[1]})
  }
  files[file]={lines:lines.length,labels,imports,exports,includes}
}
for(const c of calls)c.candidates=symbols.get(c.target)||[]
const summary={files:texts.size,lines:Object.values(files).reduce((a,b)=>a+b.lines,0),
  directCalls:calls.length,unresolved:calls.filter(c=>!c.candidates.length).length}
const constants=new Map()
for(const file of ['kart-data.asm','object.def']){
  for(const line of texts.get(file)){
    const m=line.match(/^(\w+)\s+equ\s+([\da-f]+)h$/i)
    if(m)constants.set(m[1],parseInt(m[2],16))
  }
}
function values(file,label,n){
  const lines=texts.get(file),result=[]
  const start=files[file].labels[label]
  assert.ok(start,label)
  for(const line of lines.slice(start-1,start+14)){
    const row=line.match(/\b(?:byte|word|dw|db)\s+(.+)/i)
    if(!row)continue
    for(const word of row[1].split(',').map(s=>s.trim())){
      const value=constants.get(word)??(/^[\da-f]+h$/i.test(word)?parseInt(word,16):Number(word))
      assert.ok(Number.isInteger(value),label+' '+word)
      result.push(value)
    }
    if(result.length>=n)break
  }
  assert.equal(result.length,n)
  return result
}
const roms=sources(...process.argv.slice(2))
const drivers=['Mario','Luigi','Koopa','Peach','Kong','Nokonoko','Kinopio','Yossy']
for(const [i,name] of drivers.entries()){
  const data=(suffix,n)=>values('kart-data.asm',name+'_'+suffix,n)
  const asm=[constants.get(name+'_max'),...data('accel',16),...data('resist',6),...data('steering',12)]
  const e=engines[[0,0,2,1,2,3,3,1][i]]
  assert.deepEqual(asm,[e.speed,...e.acceleration,...e.terrain,...e.steering.flat()],name)
  for(const rom of roms){
    const ptr=at=>0x10000+rom.readUInt16LE(at+i*2)
    const bytes=(at,n)=>rom.subarray(ptr(at),ptr(at)+n)
    const steer=[0,5,10].flatMap(j=>{
      const a=ptr(0x18088)+j
      return [rom.readUInt16LE(a),...rom.subarray(a+2,a+5)]
    })
    assert.deepEqual(asm,[rom.readUInt16LE(0x18000+i*2),...bytes(0x18010,16),...bytes(0x18060,6),...steer],name)
  }
}
// US scoring and disqualification are two independent rules. Only
// Classic uses these points. Horizons supplies a separate award table.
const points=values('Driver-point-e.asm','Point_inc',8)
assert.deepEqual(points,usRules.gpPoints)
assert.deepEqual(points,points.map((_,i)=>roms[0].readUInt16LE(0x5beb4+2*i)))
const calc=texts.get('kart-calc.asm')
const block=(a,b)=>calc.slice(files['kart-calc.asm'].labels[a]-1,files['kart-calc.asm'].labels[b]-1)
  .join(' ').replace(/\s+/g,' ').toLowerCase()
assert.match(block('End_up_loop','Set_1up_flag'),/lda #02h check_1up_loop cmp <up_counter,x bcc set_1up_flag/)
assert.match(block('Same_time_goalin','Same_velocity'),/cmp <obj_pos_yh,x .*cmp <vector_velocity,x/)
assert.match(block('Corect_time','Goalin_set'),/sed .*sbc #100h/)
console.log('PASS US GP points, bonus and photo finish source checks')
// The steering scan and the final style job use different counters.
// Verify the source paths separately from the free-running replay.
function routine(file,label,count){
  const at=files[file].labels[label]-1
  assert.ok(at>=0,file+' '+label)
  return texts.get(file).slice(at,at+count).join(' ').replace(/\s+/g,' ').toLowerCase()
}
const scan=routine('kart-drive.asm','Enemy_drive_control',65)
assert.match(scan,/lda <nmi_counter .*loop_decrece lda !time_checker bne return_drive_control jsr !enemy_control_200/)
assert.match(scan,/loop_increce lda !time_checker bne return_drive_control jsr !enemy_control_200/)
assert.match(scan,/end_drive_control lda !time_checker bne return_drive_control lda <frame_counter .*jsr !enemy_control_300/)
assert.match(routine('kart-enemy.asm','Enemy_control_200',16),/jsr !check_target_direction .*sta <point_direction,x/)
assert.match(routine('kart-enemy.asm','Enemy_control_300',9),/jsr !check_drive_status .*sta <drive_status,x/)
assert.match(routine('kart-bg.asm','Skip_set_area',6),/jsr !check_goal_line jsr !rank_subroutin/)
assert.match(routine('kart-bg.asm','Not_jump_status',14),/cmp <old_area,x beq not_new_area .*jsr !rank_subroutin/)
assert.match(routine('kart-calc.asm','Set_rank_loop',31),/cmp <kart_area,x beq not_change_rank bcc not_change_rank .*bra set_rank_loop/)
assert.match(routine('kart-bg.asm','IRQ_5',7),/dec !time_checker/)
assert.match(routine('kart-obj.asm','Check_backmirror',10),/lda <camera_mode,x cmp #2/)
assert.match(routine('Meter.asm','DMA_meter',13),/lda <nmi_counter lsr a bcc skip_meter/)
assert.match(routine('kart-bg.asm','Set_window_bias',15),/!red_color,x .* !green_color,x .* !blue_color,x sta !color_bias/)
// US rank 2 takes the lower-rank window path only in Match Race.
for(const image of roms){
  const rankTable=Array.from({length:8},(_,i)=>image.readUInt16LE(0x4f027+2*i))
  const qualifiers=image===roms[0]?4:7
  assert.deepEqual(rankTable,rankTable.map((_,i)=>i===1?0xf092:i<qualifiers?0xf096:0xf037))
  assert.equal(image.readUInt32BE(0x4f092),0xa62cd0a1)
  assert.equal(0xf096+image.readInt8(0x4f095),rankTable[7])
}
console.log('PASS rival scan, IRQ cutoff, meter DMA and rank window dispatch')
const power=values('Item.asm','item_GPVS',7)
assert.deepEqual([power[1],power[3],power[6]],[0,4,4],'GP / Match / Battle table offsets')
for(const [label,start,n] of [['item_index0',0xf174,2],['item_index2',0xf15c,6]]){
  const slots=values('Item.asm',label,n+1)
  for(const image of roms)
    assert.deepEqual(slots,slots.map((_,i)=>image.readUInt16LE(start+2*i)))
}
// The retail image shares the last 64 tiles across themes. Count actual
// pixels after palette lookup, and positions after applying race overlays.
const classic=roms[0],common=decode(classic,0x40000)
const groups=new Map()
const courses=names(classic).map(({id,name})=>{
  const {theme,pal,types,map}=graphics(classic,id)
  if(!groups.has(theme))groups.set(theme,{title:name.replace(/ [1-4]$/,''),pal,used:new Set()})
  for(const tile of map)groups.get(theme).used.add(tile)
  function inspect(type){
    const colors=new Set(),tiles=[]
    for(let i=0;i<64;i++){
      if(types[192+i]!==type)continue
      tiles.push(192+i)
      for(let j=0;j<64;j++){
        const c=common[256+i*32+(j>>1)]>>(j%2*4)&15
        colors.add(pal[c?(common[i]&240)+c:0])
      }
    }
    return {tiles,colors:colors.size,placed:map.filter(t=>types[t]===type).length}
  }
  return {id,name,theme,boost:inspect(22),oil:inspect(24)}
})
mkdirSync('out/kart95-snes',{recursive:true})
writeFileSync('out/kart95-snes/source-audit.json',JSON.stringify({summary,files,calls,courses},null,2))
console.log(summary,'PASS 8 × 35 driver values, GP and Match/Battle slots, both images')
for(const key of ['boost','oil']){
  console.log(key,'placed on',courses.filter(c=>c[key].placed).map(c=>c.name))
  console.log('colors by theme',Object.fromEntries(courses.map(c=>[c.theme,c[key].colors])))
}
// Display only the user's retail graphics. Compare tile numbers against
// all 20 race and four battle maps, including objects baked into the floor.
const panels=[['Turbo A',224,2,2],['Turbo B',228,2,2],['Turbo C',232,2,2],['Turbo D',236,2,2],
  ['Öl',250,2,2],['Rampe ↔',244,3,1],['Rampe ↕',247,1,3]]
for(const [i,label] of ['Arow_0','Arow_1','Arow_2','Arow_3','Oil_0','JmpW_0','JmpL_0'].entries()){
  const [,id,w,h]=panels[i]
  assert.deepEqual(values('BGunit_set.asm',label,w*h),Array.from({length:w*h},(_,j)=>id+j),label)
}
const preview=(group,[label,id,w,h])=>{
  const data=png(w*8,h*8,(x,y)=>{
    const i=id-192+Math.floor(y/8)*w+Math.floor(x/8)
    const b=common[256+i*32+(y%8)*4+(x%8>>1)]>>(x%2*4)&15
    return group.pal[b?(common[i]&240)+b:0]
  })
  const used=Array.from({length:w*h},(_,i)=>id+i).some(t=>group.used.has(t))
  return '<td class="'+(used?'used':'free')+'"><img alt="'+label+'" width="'+w*32+'" height="'+h*32+'" src="data:image/png;base64,'+data.toString('base64')+'"><span>'+(used?'Im Einsatz':'Unbenutzt')+'</span></td>'
}
const table=[...groups.values()].map(g=>'<tr><th>'+g.title+'</th>'+panels.map(p=>preview(g,p)).join('')+'</tr>').join('')
writeFileSync('out/kart95-snes/Kacheln.html',`<!doctype html>
<html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Super Kart ’95 · Kachelarchiv</title>
<style>
*{box-sizing:border-box}body{font:16px/1.5 system-ui;background:#101626;color:#f8fafc;margin:0 auto;padding:32px;max-width:1180px}
header{color:#8bc9ff;font-weight:700;letter-spacing:2px;font-size:13px}h1{font-size:30px;margin:6px 0}
p{color:#bdcce1;margin:8px 0 20px;max-width:850px}button{color:#fff;font:inherit;background:#27314d;border:1px solid #49587a;border-radius:6px;padding:7px 14px;cursor:pointer}
div{overflow:auto;max-height:72vh}table{width:100%;border-spacing:4px}thead th{position:sticky;top:0;background:#101626;padding:10px;white-space:nowrap}tbody th{text-align:left;min-width:135px}td{background:#1b243a;text-align:center;padding:8px;border-radius:5px;width:12%;color:#b4bfd2}
img{image-rendering:pixelated;display:block;margin:auto}span{font-size:12px;display:block;margin-top:6px}
.free{background:#133638;color:#83ebc8}.filter .used>*{visibility:hidden}.filter .used{background:#151c30}
</style>
<header>SUPER KART ’95 &nbsp; / &nbsp; CLASSIC &nbsp; / &nbsp; USA</header>
<h1>Welche Kacheln blieben ungenutzt?</h1>
<p>Alle acht Farbpaletten mit vier Turbofeldern, Öl und zwei Rampen. Grün markiert sind Kombinationen, die innerhalb ihres Themas unbenutzt bleiben. Verglichen wurden alle 20 Rennstrecken und vier Arenen. Gezählt wird bereits eine einzelne Teilkachel. Die Vorschau zeigt die ROM-Pixel in vierfacher Größe.</p>
<button aria-pressed="false" onclick="this.setAttribute('aria-pressed',document.body.classList.toggle('filter'));this.textContent=this.getAttribute('aria-pressed')==='true'?'Alle anzeigen':'Nur unbenutzte anzeigen'">Nur unbenutzte anzeigen</button>
<div><table><thead><tr><th>Streckenthema</th>${panels.map(p=>'<th>'+p[0]+'</th>').join('')}</tr></thead><tbody>${table}</tbody></table></div>
<p>Die Formen werden für alle Themen gemeinsam gespeichert. Eine ungenutzte Kombination kann deshalb genauso aussehen wie eine verwendete. Der Vergleich erfasst die Karten mit allen regulären Streckenobjekten. Er prüft keine dynamischen Änderungen während des Rennens.</p></html>`)
console.log('Unused theme / panel combinations:',table.match(/class="free"/g)?.length)

