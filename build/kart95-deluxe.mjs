// Offline conversion of SMK Deluxe US (D44A71C4). Capture VRAM, WRAM and
// CGRAM after the grid loads, before the first race tick. Never ship saves.
import {readFileSync as read, writeFileSync as write,existsSync} from 'node:fs'
import {crc32} from 'node:zlib'
import assert from 'node:assert/strict'
import {pixel,png,line,arenaRoute,sources} from './kart95-import.mjs'
import {render,encode as vorbis} from './kart95-sound.mjs'
import {parsePack} from '../app/games/kart95/packs.mjs'
const [romFile,patchFile]=process.argv.slice(2)
const [,rom]=sources(romFile,patchFile,true)
const path='app/kart95-packs/'
const src='out/dx/'
const get=(i,type)=>read(src+i+'.'+type)
// Preserve fractional map positions and ballistic height. Store a new
// segment only when the recorded speed or vertical acceleration changes.
function actorMotion(id){
  const raw=get(id,'motion'),frames=raw.length/32
  assert.equal(frames,36000)
  const chunks=[]
  for(let slot=0;slot<4;slot++){
    const at=i=>32*i+8*slot
    const x=i=>raw.readUIntLE(at(i),3),y=i=>raw.readUIntLE(at(i)+3,3),z=i=>raw.readInt16LE(at(i)+6)
    // Trials have no deadline. Join matching rests beyond ten minutes.
    const rest=i=>z(i)===z(i+1)&&x(i)===x(i+1)&&y(i)===y(i+1)&&
      ([26,30,44].includes(id)?z(i)>=20480:z(i)===0)
    let end=frames-2
    while(end>frames-2000&&!rest(end))end--
    let best=Infinity,loop=0
    for(let i=0;i<end/2;i++)if(rest(i)){
      const d=(x(i)-x(end))**2+(y(i)-y(end))**2+(z(i)-z(end))**2
      if(d<best){best=d;loop=i}
    }
    const header=Buffer.alloc(6)
    header.writeUInt16LE(end,2);header.writeUInt16LE(loop,4)
    chunks.push(header)
    let count=0
    for(let i=0;i<frames;){
      const vx=i+1<frames?x(i+1)-x(i):0,vy=i+1<frames?y(i+1)-y(i):0
      const vz=i+1<frames?z(i+1)-z(i):0
      const az=i+2<frames?z(i+2)-z(i+1)-vz:0
      const entry=Buffer.alloc(18)
      entry.writeUInt16LE(i)
      entry.writeUIntLE(x(i),2,3);entry.writeUIntLE(y(i),5,3)
      entry.writeInt16LE(z(i),8)
      for(const [j,v] of [vx,vy,vz,az].entries())entry.writeInt16LE(v<<16>>16,10+j*2)
      chunks.push(entry);count++
      let n=1
      while(i+n<frames&&x(i+n)===x(i)+n*entry.readInt16LE(10)&&y(i+n)===y(i)+n*entry.readInt16LE(12)&&
        z(i+n)===z(i)+n*entry.readInt16LE(14)+n*(n-1)/2*entry.readInt16LE(16))n++
      i+=n
    }
    header.writeUInt16LE(count)
  }
  return Buffer.concat(chunks).toString('base64')
}
const names=JSON.parse(get('names','json')).flat()
const classic=JSON.parse(read(path+'classic.kart95'))
const original=classic.cups.flatMap(c=>c.tracks)
const pack={format:1,id:'deluxe',name:'Deluxe',version:crc32(rom).toString(16),images:{},cups:[],audio:{}}
for(const [k,v] of Object.entries(classic.audio))if(!k.startsWith('theme'))pack.audio[k]=v
const themes=[20,21,22,23,24,25,26,27,28,29,33,34,49,50]
for(const id of themes)pack.audio['dx'+id]=JSON.parse(get('audio'+id,'json'))
// Bind the common sound bank from the supplied patch to LAN item events.
const audioSave=get(25,'s'),apuStart=audioSave.indexOf('SND:066560')+11
assert(apuStart>10)
const bank=audioSave.subarray(apuStart,apuStart+65536)
for(const [key,cmd] of Object.entries({dxshell:0x2b,dxtail:0x6b,dxballoon:0x6d,dxpow:0x6e,dxpow2:0x45,dxpow1:0x44,dxboom:0x6c,dxbarrel:0x82,dxflame:0x28,dxclash:0x59,dxswat:0x58})){
  const pcm=render(bank,cmd,1.65)
  let begin=0,end=pcm.length
  while(begin<end&&Math.abs(pcm.readInt16LE(begin))<40)begin+=4
  while(end>begin&&Math.abs(pcm.readInt16LE(end-4))<40)end-=4
  assert(end>begin,key)
  pack.audio[key]={data:vorbis(pcm.subarray(Math.max(0,begin-128),end+1024))}
}
const ids=[20,21,22,23,24,25,26,27,28,29,26,28,29,33,34,25,29,34,27,28,27,33,25,34,26,25,28,26,33,49]
const cups=['Deluxe','Shell','Banana','Feather','Lightning','All-Stars']
function encode(cells){
  const bytes=[]
  for(let i=0;i<cells.length;){
    const t=cells[i++];let n=1
    while(n<255&&cells[i]===t){n++;i++}
    bytes.push(n,t)
  }
  return Buffer.from(bytes).toString('base64')
}
const put=(key,b)=>{pack.images[key]=b.toString('base64');return key}
for(let i=20;i<60;i++){
  const arena=i>=50,replace=i>=50&&i<54
  const key=replace?original[i-30].id:'dx-'+i
  const id=arena?50:ids[i-20],music='dx'+id
  const theme=arena?[2,5,4,1,2,3,1,3,0,7][i-50]:({20:3,21:2,22:0,23:4,24:1,25:3,26:0,27:6,28:2,29:1,33:2,34:2,49:7})[id]
  const donor=original.find(t=>t.theme===theme)
  const a=get(i,'ram'),v=get(i,'v'),s=get(i,'s'),w=n=>a.readUInt16LE(n)
  const pal=s.indexOf('PPU:002652')+11+64
  const rgb=Array.from({length:256},(_,j)=>{
    const b=s.readUInt16BE(pal+j*2),ch=n=>Math.round((b>>n&31)*255/31)
    return ch(0)*65536+ch(5)*256+ch(10)
  })
  const map=a.subarray(65536,81920),base=arena?map:get(i,'base')
  const types=a.subarray(0xa300,0xa400)
  const material=t=>({42:32,44:32,96:86,98:64})[types[t]]??types[t]
  const terrain=map.map(material)
  const color=(tile,x,y)=>rgb[v[1+2*(tile*64+(y&7)*8+(x&7))]]
  const paint=cells=>png(1024,1024,(x,y)=>color(cells[(y>>3)*128+(x>>3)],x,y))
  const ground=paint(map.map((t,j)=>types[t]===26?base[j]:t))
  const sky='#'+rgb[0].toString(16).padStart(6,'0')
  const backdrop=(v,rgb)=>png(1024,120,(x,y)=>{
    if(y<60||y>=108)return rgb[0]
    const b=y-60>>1
    for(const front of [true,false]){
      const u=x%(front?1024:512)
      const idx=0xf000+(front?0:1024)+(u>>8)*256+((b>>3)+1)*64+((u>>3)&31)*2
      const flags=v[idx+1]
      const c=pixel(v,0xe000+v[idx]*16,flags&64?7-u%8:u%8,flags&128?7-b%8:b%8,2)
      if(c)return rgb[(front?64:96)+(flags&28)+c]
    }
    return rgb[0]
  })
  const drops=[],panelStyles=[],overlays=[]
  terrain.forEach((t,j)=>{
    if(t!==20||map[j]&3)return
    const x=j%128,y=j>>7
    overlays.push({x,y,kind:20})
    panelStyles.push((map[j]-192)>>2)
    drops.push([x+1,y+1,1])
  })
  assert.equal(terrain.filter(t=>t===20).length,4*drops.length,'panels '+i)
  terrain.forEach((t,j)=>{if(t===26)drops.push([j%128+.5,(j>>7)+.5,0])})
  const name=arena?'Battle Map '+(i-49):names[i-20]
  const t={id:key,name,sky:[sky,sky,sky],music,theme,drops,panelStyles,terrain:encode(terrain),obstacles:[],objectType:0,
    edgeTile:Math.max(0,map.indexOf(0)),ground:put('floor-'+i,ground),background:put('sky-'+i,backdrop(v,rgb)),
    panelArt:put('panel-'+i,png(64,16,(x,y)=>color(208+2*(y>>3)+(x>>3&1)+(x>>4)*4,x,y)))}
  for(const k of ['hudArt','snesFloorArt','drivers','turns','starArt','sprites','lightArt','lakitu','wheelArt','stolenArt','coinArt','projectileArt','finishArt','timeFont','duelFont','warningArt','rivalArt','victoryArt','crushArt','matchArt','lavaArt']){
    if(donor[k])t[k]=put(donor[k],Buffer.from(classic.images[donor[k]],'base64'))
  }
  if(arena)t.points=arenaRoute({overlays,terrain})
  else{
    const n=w(0x148),zones=a.subarray(0x15000,0x16000),angles=a.subarray(0x13fff,0x15000)
    const anchors=Array.from({length:n},(_,j)=>{
      const x=w(0xa100+2*j),y=w(0xa200+2*j)
      return [x,y,angles.readInt16LE((y>>4)*64+(x>>4))]
    })
    t.navigation={zones:zones.toString('base64'),angles:angles.toString('base64'),anchors,
      pace:anchors.map((_,j)=>a[0xa000+2*j]&3),flyover:anchors.flatMap((_,j)=>a[0xa000+2*j]&128?[j]:[])}
    const left=w(0x1718),right=w(0x1618),y=w(0x14a),x=w(0x146)&1023
    t.start=[Math.round((left*3+right)/4),w(0x171c)-16,Math.round((right*3+left)/4)]
    // Derive the finish strip from the staggered lanes. Some courses
    // have another section of asphalt alongside the finish straight.
    const center=Math.round((left+right)/2)
    let lo=center>>3,hi=lo
    const open=j=>{const b=terrain[(y>>3)*128+j];return b<32||b>=64&&b<128}
    while(lo>0&&open(lo-1)&&center-lo*8<120)lo--
    while(hi<127&&open(hi+1)&&hi*8-center<120)hi++
    t.finish=[lo*8,y,(hi-lo+1)*8]
    // Daisy Garden interleaves separate branches around the hedges.
    // Keep every original zone for gameplay, fit one continuous racing line.
    const omit=({29:[5,6,7,9,10,11],32:[45],35:[52]})[i]||[]
    const targets=anchors.filter((_,j)=>!omit.includes(j)).map(([u,v])=>[u+4,v+4])
    const lane=Buffer.from(terrain)
    if(i===24){
      // Pass the bank of four pipes on the open side of the final bend.
      targets[41]=[816,932]
      for(const y of [58,64])for(let x=37;x<=40;x++)lane[y*128+x]=64
    }
    if(i===34){
      // The Jungle jump crosses the outbound lane diagonally.
      for(let x=41;x<69;x++)for(let y=x+4;y<=x+9;y++)lane[y*128+x]=78
    }
    if(i===35){
      // Rally 2 crosses its own road twice. Only the path planner can
      // see through the guard rails on the two boost-assisted jumps.
      for(const y of [31,32,39,40])for(let x=72;x<=75;x++)lane[y*128+x]=76
      for(const x of [68,69,78,79])for(let y=87;y<=90;y++)lane[y*128+x]=76
    }
    t.points=line(rom,i,{terrain:lane},{targets,x:t.finish[0],y,w:t.finish[2]})
    t.trialGround=put('trial-'+i,paint(base))
    t.trialTerrain=encode(base.map(material))
    t.coinMaterials=Array.from(base.filter((_,j)=>types[map[j]]===26),material)
    if(id===34){
      const sv=get(i+'-sun','v'),sp=get(i+'-sun','pal')
      const sunny=rgb.map((_,j)=>{
        const b=sp.readUInt16BE(j*2),ch=n=>Math.round((b>>n&31)*255/31)
        return ch(0)*65536+ch(5)*256+ch(10)
      })
      t.sunSky=put('sunsky-'+i,backdrop(sv,sunny))
      const sunGround=cells=>png(1024,1024,(x,y)=>sunny[sv[1+2*(cells[(y>>3)*128+(x>>3)]*64+(y&7)*8+(x&7))]])
      t.sunGround=put('sunfloor-'+i,sunGround(map.map((k,j)=>types[k]===26?base[j]:k)))
      t.sunTrial=put('suntrial-'+i,sunGround(base))
    }
    const animated=({25:[168,169,170,171],27:[164,165,166,167,180,181,182,183],28:[112,113,114,120,122,128,129,130],29:[56],33:[2,29,148,149,150,151,156,157,158,159],34:[51,52,58,59,60]})[id]
    if(animated){
      const motion=get(id+'-1','v')
      const dynamic=[25,35,45,27,40].includes(i)
      t.dxMotion=animated
      const alt=dynamic?i+(id===25?'-2':'-t259'):i
      const pixels=dynamic?get(alt,'v'):v,palette=dynamic?get(alt,'pal'):s.subarray(pal,pal+512)
      t.dxTiles=map.toString('base64')
      t.dxAtlas=put('alternate-'+i,png(128,128,(x,y)=>{
        const tile=(y>>3)*16+(x>>3)
        const idx=1+2*(tile*64+(y&7)*8+(x&7))
        if(animated.includes(tile))return rgb[motion[idx]]
        const b=palette.readUInt16BE(2*pixels[idx])
        const ch=n=>Math.round((b>>n&31)*255/31)
        return ch(0)*65536+ch(5)*256+ch(10)
      }))
    }
    if([26,30,44,33,41,48,27,38,40].includes(i)){
      t.dxPaths=actorMotion(i)
    }
    if(i===28||i===39)t.dxSun=[0xc1106,0xc10ce,0xc105e,0xc0fee].map((pos,k)=>
      Array.from({length:k<2?28:56},(_,j)=>rom.readInt16LE(pos+j*2)).reverse())
    if(i===22)t.objectType=1
    if(i===22||i===23){
      t.blockTypes=donor.blockTypes
      if(donor.blockArt)t.blockArt=put(donor.blockArt,Buffer.from(classic.images[donor.blockArt],'base64'))
    }
    if(i!==22){
      t.objectType=i===20?4:i===21?3:0
      const prototype=original.find(z=>z.objectType===t.objectType&&z.theme!=null)
      for(const field of ['obstacleArt','fishArt','pipeArt'])if(prototype[field])t[field]=put(prototype[field],Buffer.from(classic.images[prototype[field]],'base64'))
      for(let j=0;j<(i===23?8:i===47?1:16);j++){
        const pair=rom.readUInt16LE(0xb3280+(i-20)*64+j*2)
        if(pair&&pair<16384&&pair!==0x3f80){
          // Fireballs on Volcano 2 and moles use a six pixel offset.
          const shift=i===38||i===21?.75:0
          t.obstacles.push([(pair&127)+shift,(pair>>7)+shift])
        }
      }
    }
  }
  if(replace){
    const old=original[i-30]
    for(const k of ['ground','background','panelArt'])classic.images[old[k]]=pack.images[t[k]]
    Object.assign(old,{drops,terrain:t.terrain,points:t.points,panelStyles,edgeTile:t.edgeTile})
    continue
  }
  if(i===54||!arena&&i%5===0)pack.cups.push({name:arena?'Deluxe Battle':cups[(i-20)/5]+' Cup',arena,tracks:[]})
  pack.cups.at(-1).tracks.push(t)
}
for(const key of Object.keys(pack.images))if(!pack.cups.some(c=>c.tracks.some(t=>Object.values(t).includes(key))))delete pack.images[key]
// Keep Classic's track keys stable. Only the arena data is refreshed.
for(const p of [classic,pack]){
  const json=JSON.stringify(p)
  parsePack(json)
  console.log(p.id,json.length)
}
for(const p of [classic,pack])write(path+p.id+'.kart95',JSON.stringify(p))

