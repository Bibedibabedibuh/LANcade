// Offline import for the supplied headerless US image and the separate Horizons patch.
// File format notes: https://epicedit.stifu.fr/smk_doc/ and Epic Edit's Rom/Offsets.
import {readFileSync,writeFileSync,mkdirSync,readdirSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {crc32,deflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'

export function sources(romFile,patchFile,deluxe=false){
  const base=readFileSync(romFile),p=readFileSync(patchFile)
  assert.equal(crc32(base),0xcd80db86)
  assert.equal(p.toString('ascii',0,4),'BPS1')
  assert.equal(crc32(p.subarray(0,-4)),p.readUInt32LE(p.length-4))
  assert.equal(crc32(base),p.readUInt32LE(p.length-12))
  let pos=4
  function number(){
    let n=0,f=1
    while(pos<p.length-12){
      const b=p[pos++]
      n+=(b&127)*f
      if(b&128)return n
      f*=128;n+=f
    }
    throw Error('BPS abgeschnitten')
  }
  assert.equal(number(),base.length)
  const size=deluxe?3145728:2097152
  assert.equal(number(),size)
  const target=Buffer.alloc(size),meta=number()
  pos+=meta
  let i=0
  const offsets=[0,0,0,0]
  while(i<target.length){
    const op=number(),mode=op&3,len=(op>>>2)+1
    assert(i+len<=target.length)
    if(mode===0)base.copy(target,i,i,i+len)
    else if(mode===1){p.copy(target,i,pos,pos+len);pos+=len}
    else{
      const d=number()
      offsets[mode]+=(d&1?-1:1)*(d>>>1)
      for(let j=0;j<len;j++)target[i+j]=(mode===2?base:target)[offsets[mode]++]
    }
    i+=len
  }
  assert.equal(pos,p.length-12)
  assert.equal(crc32(target),deluxe?0xd44a71c4:0x590679e5)
  assert.equal(crc32(target),p.readUInt32LE(p.length-8))
  return [base,target]
}
export const ptr=(r,i)=>r.readUIntLE(i,3)&0x3fffff
export function decode(r,i=0,max=65536){
  const out=Buffer.alloc(max)
  let n=0
  while(i<r.length&&n<max){
    const b=r[i++]
    if(b===255)break
    const op=b<224?b>>5:(b>>2)&7,len=1+(b<224?b&31:(b&3)*256+r[i++])
    assert(op<7)
    if(op===0){r.copy(out,n,i,i+len);i+=len;n+=len;continue}
    const k=op===6?n-r[i++]:op>=4?r.readUInt16LE(i):i
    if(op!==6)i+=op===2||op>=4?2:1
    for(let j=0;j<len;j++)out[n++]=op>=4?out[k+j]^(op===5?255:0):op===3?r[k]+j:r[k+(op===2?j%2:0)]
  }
  return out.subarray(0,n)
}

function word(n){
  const b=Buffer.alloc(4)
  b.writeUInt32BE(n);return b
}
export function png(w,h,draw){
  const stride=w*4+1,rows=Buffer.alloc(stride*h)
  function chunk(name,data){
    const block=Buffer.concat([Buffer.from(name),data])
    return Buffer.concat([word(data.length),block,word(crc32(block))])
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const c=draw(x,y)
    if(c!==undefined)rows.writeUInt32BE(c*256+255,y*stride+1+x*4)
  }
  const header=Buffer.concat([word(w),word(h),Buffer.from([8,6,0,0,0])])
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))])
}
export function palette(r,id){
  const a=ptr(r,0x1e749),theme=r[a+212+id]>>1
  const p=decode(r,ptr(r,r.length>524288?0xc8000+3*id:a+96+3*theme),512)
  return Array.from({length:256},(_,i)=>{
    const b=p.readUInt16LE(i*2),ch=n=>Math.round((b>>n&31)*255/31)
    return ch(0)*65536+ch(5)*256+ch(10)
  })
}
export function pixel(r,i,x,y,depth=4){
  const shift=7-x
  let c=0
  for(let b=0;b<depth;b++)c|=(r[i+(b>>1)*16+y*2+(b&1)]>>shift&1)<<b
  return c
}

export function names(r){
  const read=i=>{
    const a=65536+r.readUInt16LE(0x1ca32+i*2)
    return Array.from(r.subarray(a,r.indexOf(255,a)),x=>'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'[x]||' ')
      .join('').trim().replace(/ +/g,' ').toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase())
  }
  const a=ptr(r,0x1e749)
  const order=[...r.subarray(a+192,a+212),...r.subarray(0x1c15c,0x1c160)]
  return order.map((id,i)=>{
    const start=0x1c9e3+4*i
    const name=i<20?read(r[start+1]-224)+(r[start+2]===255?'':' '+r[start+2]):read(11)+' '+(i+1-20)
    return {id,name,cup:i<20?read(Math.floor(i/5)):'Arenen'}
  })
}
export function geometry(r,id){
  const bank=(r[0x1fbd3]&63)*65536
  const targets=[],lap=0x180d4+id*6
  let z=bank+r.readUInt16LE(0x1ff9b+id*2),t=bank+r.readUInt16LE(0x1ffcb+id*2)
  while(r[z]!==255){
    assert(targets.length<128)
    targets.push([r[t]*8+4,r[t+1]*8+4,r[t+2]])
    z+=r[z]===0?5:4;t+=3
  }
  return {targets,x:(r[lap+2]&63)*16,y:r.readUInt16LE(lap)&1023,w:(r[lap+4]&63)*16}
}
// The grid table uses its own course order, independent of cup order.
function startingGrid(r,id){
  const slot=[14,10,7,8,15,19,16,4,17,13,6,12,11,5,18,9,2,3,1,0][id]
  const address=0x18c13+8*slot
  const x=r.readUInt16LE(address),y=r.readUInt16LE(address+2),offset=r.readInt16LE(address+4)
  return [x+offset/4,y-16,x+offset*3/4]
}
export function graphics(r,id){
  const a=ptr(r,0x1e749),theme=r[a+212+id]>>1,extra=r.length>524288
  const map=decode(decode(r,ptr(r,a+3*id)))
  assert.equal(map.length,16384)
  const gfx=decode(r,ptr(r,a+72+theme*3)),common=extra?null:decode(r,0x40000)
  const pal=palette(r,id)
  const genres=extra?r.subarray(ptr(r,0xb79f)+18+theme*256):decode(r,0x7fdba)
  const off=r.readUInt16LE(a-16+2*theme)
  const types=Uint8Array.from({length:256},(_,i)=>genres[extra?i:i>=192?i-192:i+off])
  const tiles=Array.from({length:256},(_,i)=>{
    const shared=!extra&&i>=192,data=shared?common:gfx,j=shared?i-192:i
    return Array.from({length:64},(_,k)=>{
      const b=data[256+j*32+(k>>1)]>>(k%2*4)&15
      return pal[b?(data[j]&240)+b:0]
    })
  })
  // Coin overlays define pickup positions. Keep the underlying road for rendering.
  const baseMap=Buffer.from(map)
  const overlays=[]
  for(let n=0;n<41;n++){
    const p=0x5d000+128*id+n*3
    if(r.readUInt16LE(p+1)===65535)break
    const x=r[p+1]&127,y=(r[p+2]&63)*2+(r[p+1]>>7)
    const size=0x4f384+(r[p]>>6)*2,w=r[size],h=r[size+1]
    const start=0x40000+r.readUInt16LE(0x4f23d+(r[p]&63)*2)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const tile=r[start+j*w+i]
      if(tile!==255&&x+i<128&&y+j<128)map[(y+j)*128+x+i]=tile
    }
    overlays.push({x,y,w,h,tile:r[start],kind:types[r[start]]})
  }
  const floor=map.map((tile,i)=>types[tile]===26?baseMap[i]:tile)
  const render=cells=>(x,y)=>tiles[cells[(y>>3)*128+(x>>3)]][(y%8)*8+x%8]
  const bg=decode(r,ptr(r,a+144+3*theme))
  const layout=decode(r,ptr(r,extra?0xc8060+3*id:a+168+3*theme))
  function background(x,y){
    if(y<60||y>=108)return pal[0]
    const b=(y-60)/2|0
    for(const front of [true,false]){
      const u=x%(front?1024:512)
      const idx=(front?0:1024)+(u>>8)*256+((b>>3)+1)*64+((u>>3)&31)*2
      const flags=layout[idx+1]
      const c=pixel(bg,layout[idx]*16,flags&64?7-u%8:u%8,flags&128?7-b%8:b%8,2)
      if(c)return pal[(front?64:96)+(flags&28)+c]
    }
    return pal[0]
  }
  // The used versions of the four question panels are $D0..$DF.
  const panel=(x,y)=>tiles[208+2*(y>>3)+(x>>3&1)+(x>>4)*4][(y&7)*8+(x&7)]
  // $80:FC2C selects the four successive tile IDs by theme.
  const blocks=Array.from({length:4},(_,j)=>r[(theme?0xfc6f:0xfc73)-j])
  const blockPixel=(x,y)=>tiles[blocks[x>>3]][8*y+(x&7)]
  return {theme,pal,panel,blocks,blockPixel,ground:render(floor),background,overlays,map,types,terrain:map.map(tile=>types[tile]),
    trialGround:render(baseMap),trialTerrain:baseMap.map(tile=>types[tile])}
}

export function driver(r,pal,x,y,turns=false){
  const row=y>>(turns?5:6),slot=[0,3,2,5,1,7,4,6][row]
  const bank=[0,2,1,5,0,4,3,6][row]
  const col=turns?x>>5:x>>6,half=turns?10:4,angle=Math.min(col,2*half-col)
  let u=(turns?x:x>>1)&31
  if(col>half)u=31-u
  const v=(turns?y:y>>1)&31
  // The straight rear and front views share one four-tile slot, two columns each.
  const tx=(angle===0||angle===half)?Math.min(u,31-u)+(angle===half?16:0):u
  const frame=turns?angle%10:[0,3,5,8,0][angle]
  const tile=(frame>>2)*64+(frame%4)*4+(v>>3)*16+(tx>>3)
  let c=pixel(r,0x2000+bank*65536+tile*32,tx%8,v%8)
  if(row===4&&v<16){
    const upper=(frame>>2)*32+(frame%4)*4+(v>>3)*16+(tx>>3)
    c=pixel(r,0x4a000+upper*32,tx%8,v%8)
  }
  if(c)return pal[128+(r[0x848f+slot*2]>>1)*16+c]
}

// Split routes interleave targets of the two branches in ROM order. Choose one
// continuous line through each fork, then fit it to the actual drivable tiles.
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const blocked=c=>c>=128||c>=32&&c<64
function lane(terrain){
  const costs=Float32Array.from(terrain,c=>blocked(c)?36:c>=84&&c<=94?3:1)
  for(let i=0;i<16384;i++){
    if(costs[i]>1)continue
    for(const d of [1,-1,128,-128]){
      if(blocked(terrain[i+d]))costs[i]+=2
      else if(blocked(terrain[i+d*2]))costs[i]+=.45
    }
  }
  return (a,b)=>{
    const index=p=>(p[1]>>3)*128+(p[0]>>3)
    const start=index(a),end=index(b)
    const cost=new Float32Array(16384).fill(Infinity),prev=new Int32Array(16384)
    cost[start]=0
    const queue=[{i:start,f:0}]
    while(queue.length){
      const {i}=queue.pop()
      if(i===end)break
      for(const d of [-1,1,-128,128,-129,-127,127,129]){
        const j=i+d
        if(j<0||j>=16384||Math.abs(i%128-j%128)>1)continue
        const score=cost[i]+costs[j]*(Math.abs(d)===128||Math.abs(d)===1?1:1.414)
        if(score>=cost[j]-1e-4)continue
        cost[j]=score;prev[j]=i
        const f=score+Math.hypot((j>>7)-(end>>7),j%128-end%128)
        let l=0,h=queue.length
        while(l<h){const mid=(l+h)>>1;if(queue[mid].f>f)l=mid+1;else h=mid}
        queue.splice(l,0,{i:j,f})
      }
    }
    const route=[]
    for(let i=end;i!==start;i=prev[i])route.push([i%128*8+4,(i>>7)*8+4])
    return route.reverse()
  }
}
export function line(r,id,g,layout=geometry(r,id)){
  const {targets:all,x,y,w}=layout
  // Bowser Castle 3 has three parallel lanes divided by continuous walls.
  // Keep the left lane instead of stitching adjacent, interleaved targets.
  const targets=r.length===524288&&id===9?all.filter((_,i)=>![13,15,17,18,29,30,33,34,36,37,39,40].includes(i)):all
  const crossing=targets.findIndex(([u,v],j)=>v<=y&&targets.at(j-1)[1]>=y&&u>=x-80&&u<=x+w+80)
  assert(crossing>=0)
  const from=targets.at(crossing-1),to=targets[crossing]
  const start=[from[0]+(to[0]-from[0])*(from[1]-y)/(from[1]-to[1]||1),y]
  const ordered=[start,...targets.slice(crossing),...targets.slice(0,crossing),start]
  const best=[0],prev=[]
  for(let i=1;i<ordered.length;i++){
    best[i]=Infinity
    for(let j=Math.max(0,i-5);j<i;j++){
      const d=dist(ordered[j],ordered[i]),v=best[j]+d+54*(i-j-1)+Math.max(0,d-160)*1.5
      if(v<best[i]){best[i]=v;prev[i]=j}
    }
  }
  const route=lane(g.terrain),path=[]
  for(let i=ordered.length-1;i>0;i=prev[i])path.unshift(...route(ordered[prev[i]],ordered[i]))
  const points=[start]
  for(let i=4;i<path.length-4;i+=5){
    const p=[0,0]
    for(let j=-4;j<=4;j++)for(let d=0;d<2;d++)p[d]+=path[i+j][d]/9
    if(dist(p,points.at(-1))>=22&&dist(p,start)>=24)points.push(p)
  }
  return points.map(p=>p.map(c=>Math.round((c-512)*40)/100))
}

// Lakitu's OBJ tiles. The two poses use the same rod and cloud palette.
export function lakitu(r,pal=palette(r,16)){
  const gfx=decode(r,0x10000)
  return png(64,32,(x,y)=>{
    const u=31-x%32,base=x<32?[0,2,4,6]:[0,10,4,12]
    const tile=base[(y>>4)*2+(u>>4)]+((u>>3)&1)+16*((y>>3)&1)
    const color=pixel(gfx,512+tile*32,u%8,y%8)
    if(color)return pal[208+color]
  })
}
// OBJ $FB..$FE use palette 4, green and red in their off/on states.
function startLights(r,pal){
  const gfx=decode(r,0x10000)
  return png(32,8,(x,y)=>{
    const color=pixel(gfx,(12+(x>>3))*32,x&7,y)
    if(color)return pal[192+color]
  })
}
// Car.asm sand_select, Object.asm OAM_option. Each cell has the same
// anchor (40,18). Bake OBJ priority, flips and palette XOR once on import.
export function snesFloorAtlas(r,id,pal=palette(r,id)){
  const blocks=decode(r,0x5ee00),pages=[decode(r,0x903),decode(r,0x49c19)]
  assert.equal(blocks.length,6457)
  assert.equal(pages[0].length,2048)
  assert.equal(pages[1].length,1024)
  const theme=r[ptr(r,0x1e749)+212+id]>>1
  const normal=r[0x18f5c+theme]&128?0:4 // Scene.asm map_attr
  const width=1280,height=832
  const colors=new Uint32Array(width*height)
  function group(slot,selector,count,xor,page=1,first=0){
    const base=r.readUInt16LE(0xd1ce+selector*6)-0x2000
    for(let i=0;i<count;i++){
      const j=base+blocks.readUInt16LE(base+2*(first+i))
      const x0=((slot+i)%16)*80+40,y0=((slot+i)>>4)*52+18
      assert(blocks[j]>0&&blocks[j]<=8)
      for(let k=blocks[j]-1;k>=0;k--){
        const q=j+1+k*4,dx=blocks.readInt8(q),dy=blocks.readInt8(q+1)
        const tile=blocks[q+2],attr=blocks[q+3]^xor
        // The upper viewport's OAM size bits switch to 8x8 for stop_00.
        const size=selector===2&&first+i>=6?8:16
        assert(dx>=-40&&dx<=24&&dy>=-18&&dy<=18&&tile+(size===16?17:0)<pages[page].length/32)
        for(let y=0;y<size;y++)for(let x=0;x<size;x++){
          const a=attr&64?size-1-x:x,b=attr&128?size-1-y:y
          const ink=pixel(pages[page],32*(tile+(a>>3)+16*(b>>3)),a&7,b&7)
          if(ink)colors[(y0+dy+y)*width+x0+dx+x]=1+pal[128+(attr&14)*8+ink]
        }
      }
    }
  }
  group(0,6,48,normal)
  group(48,0,48,0)
  group(96,1,48,0,0)
  group(144,3,49,0,0)
  group(193,2,10,0,0)
  group(203,4,8,normal^4)
  group(211,5,8,4)
  group(219,11,12,normal,1,48)
  group(231,11,12,0,1,48)
  return png(width,height,(x,y)=>{const v=colors[y*width+x];if(v)return v-1})
}

// Six poses from the paired 16x16 objects at the lava surface. Each layer
// is the left OBJ with its top scanline in the 112-line viewport and flips.
function lavaSplash(r,pal){
  const gfx=decode(r,0x903)
  const base=[32,90]
  const poses=[
    [[8,69],[6,85],base],
    [[14,77,0,1],[14,80,1,1],[10,83],base],
    [[14,81,1],[14,83,0,1],[14,85,1],base],
    [[14,87,1],[14,88],[14,89,1],base],
    [base],[[34,90]]
  ]
  return png(192,40,(x,y)=>{
    const u=x%32<16?x%32:31-x%32
    for(const [tile,top,h,v] of poses[x>>5]){
      const row=y+69-top
      if(row<0||row>=16)continue
      const a=h?15-u:u,b=v?15-row:row
      const color=pixel(gfx,(tile+(a>>3)+16*(b>>3))*32,a%8,b%8)
      if(color)return pal[240+color]
    }
  })
}
// $85:E67F. The spinning coin uses three 16x16 objects and palette 6.
function coinFrames(r,pal){
  const gfx=decode(r,0x10000)
  return png(48,16,(x,y)=>{
    const tile=[96,134,162][x>>4]-48+((x>>3)&1)+16*(y>>3)
    const color=pixel(gfx,tile*32,x%8,y%8)
    if(color)return pal[224+color]
  })
}
// Match Race OBJ tiles at $7F:8000 and $7F:D580.
// Each source contains four 16x16 poses followed by four small tiles.
function matchSprites(r,pal,projectiles=false,rivals=false){
  // $7F:8000 banana, $8280 and $8500 shell animation. Red and
  // green share the same two images but select different OBJ palettes.
  const source=decode(r,0x40594)
  // GP rivals use the additional mushroom, fireball and egg sheets.
  const poses=rivals?[0,1,3,4,5]:[0,1,2,1,2]
  const sheets=projectiles||rivals?poses.map(n=>source.subarray(n*640)):[source,decode(r,0x60000)]
  return png(128,16*sheets.length,(x,y)=>{
    const row=y>>4,level=x>>4,small=level>=4
    const u=x%16-(small?4:0),v=y%16-(small?4:0)
    if(u<0||v<0||u>=(small?8:16)||v>=(small?8:16))return
    const tile=small?16+level-4:4*level+(u>>3)+2*(v>>3)
    const color=pixel(sheets[row],tile*32,u%8,v%8)
    const bank=rivals?[224,224,208,224,208][row]:projectiles?(row>=3?208:224):row?192:224
    if(color)return pal[bank+color]
  })
}
// The referee uses three arrangements of the same four body objects,
// with an extra 16×16 object above the flag pole on two of the poses.
function finishFlag(r,pal){
  const gfx=decode(r,0x10000)
  return png(120,32,(x,y)=>{
    const pose=Math.floor(x/40),flag=pose===1?108:140
    const objects=pose?[[flag,24,8],[74,0,0],[flag+2,16,0],[76,0,16],[68,16,16]]:
      [[74,0,0],[128,16,0],[76,0,16],[130,16,16]]
    for(const [tile,dx,dy] of objects){
      const u=15-(x%40-dx),v=y-dy
      if(u<0||u>=16||v<0||v>=16)continue
      const color=pixel(gfx,(tile-48+(u>>3)+16*(v>>3))*32,u%8,v%8)
      if(color)return pal[208+color]
    }
  })
}
function wheelColour(r){
  const dark=r.readUInt16LE(0xb82f),rgb=n=>Math.round((dark>>n&31)*255/31)
  return rgb(0)*65536+rgb(5)*256+rgb(10)
}
// $016C selects the four tiles at $7F:D000 + driver * $40.
// The console mirrors the left 16 x 16 half, retaining its transparent rows.
function crushedDrivers(r,pal){
  const dark=wheelColour(r)
  const gfx=decode(r,0x11c0e)
  assert.equal(gfx.length,2048)
  return png(32,128,(x,y)=>{
    const slot=[0,3,2,5,1,7,4,6][y>>4]
    const u=Math.min(x,31-x)
    const base=1024+64*slot+32*((u>>3)+16*((y&15)>>3))
    const c=pixel(gfx,base,u%8,y%8)
    if(!c)return
    const index=128+(r[0x848f+slot*2]>>1)*16+c
    // The rolling animation stops on its dark tyre colour during this pose.
    return index===(r.readUInt16LE(0xb837+slot*2)>>1)?dark:pal[index]
  })
}
function victoryPixel(r,pal,x,y){
  const row=y>>5,slot=[0,3,2,5,1,7,4,6][row]
  const bank=[0,2,1,5,0,4,3,6][row]
  const base=row===4&&y%32<16?0x4c100:bank*65536+0x7900
  const u=Math.min(x,31-x)
  const c=pixel(r,base+32*(16*((y%32)>>3)+(u>>3)),u%8,y%8)
  if(c)return pal[128+(r[0x848f+slot*2]>>1)*16+c]
}
// $80:B826 darkens only one OBJ colour per driver. Horizons routes
// the writes to the transparent entry, so it needs no overlay.
function wheelMask(r){
  const indices=[0,3,2,5,1,7,4,6].map(slot=>r.readUInt16LE(0xb837+slot*2)>>1)
  if(indices.every(i=>i===128))return null
  const colour=wheelColour(r)
  const pal=indices.map(index=>{const p=[];p[index]=colour;return p})
  return png(672,256,(x,y)=>x<640?driver(r,pal[y>>5],x,y,true):victoryPixel(r,pal[y>>5],x-640,y))
}
// BG3 clock and inventory, OBJ counters and finish portraits, and
// the two HDMA window spans per row of each translucent position.
export function raceHud(r,id){
  const bg=decode(r,0x112f8),objects=decode(r,0x10000)
  const faces=decode(r,0x30000),windows=decode(r,0x5e770),pal=palette(r,id)
  assert.equal(windows.length,2688)
  const tile=(src,t,u,v,base,depth=4)=>{
    const ink=pixel(src,t*depth*8,u&7,v&7,depth)
    if(ink)return pal[base+ink]
  }
  return png(384,112,(x,y)=>{
    if(y>=96){
      if(x>=128)return
      const slot=[0,3,2,5,1,7,4,6][x>>4]
      return tile(faces,slot*2+((x>>3)&1)+16*((y-96)>>3),x,y,128+(r[0x848f+slot*2]>>1)*16)
    }
    if(y>=32){
      const large=y-32,rank=x/48|0,u=192+x%48
      const row=640+rank*256+large*4
      for(let j=row;j<row+4;j+=2)if(u>=windows[j]&&u<=windows[j+1])return 0xffffff
      return
    }
    if(x<96&&y<16){
      const n=x>>3
      if(y>=8&&n>=10)return
      return tile(bg,n+16*(y>>3),x,y,60,2)
    }
    if(x>=96&&x<128&&y<24){
      const u=x-96,col=u>>3
      const t=[[0xd0,0xd1,0xd1,0xd0],[0xd2,0xcc,0xcd,0xd2],[0xd3,0xea,0xeb,0xd3]][y>>3][col]
      return tile(bg,t-128,col===3?31-u:u,y,60,2)
    }
    if(x>=128&&x<256&&y<20){
      const u=224+x%16,row=((x-128)>>4)*80+y*4
      for(let j=row;j<row+4;j+=2)if(u>=windows[j]&&u<=windows[j+1])return 0xffffff
      return
    }
    if(x>=256&&y<16){
      const slot=[0,3,2,5,1,7,4,6][(x-256)>>4]
      return tile(faces,64+slot*2+((x>>3)&1)+16*(y>>3),x,y,128+(r[0x848f+slot*2]>>1)*16)
    }
    if(x>=256&&y>=16)
      return tile(faces,96+((x&31)>>3)+16*((y-16)>>3),x,y,[144,208,224,144][(x-256)>>5])
    if(y>=24&&x<112){
      const n=x>>3,t=n<10?(n<5?0xa7:0xb2)+n:[0x4e,0x4f,0x5e,0x5f][n-10]
      return tile(objects,t-48,x,y,192)
    }
  })
}

// Result characters are assembled in VRAM. Keep their two ink colours
// and black outline. The lower rows cycle the highlighted time palette.
function timeFont(data){
  const font=Buffer.from(data,'base64')
  assert.equal(font.length,36*32)
  return png(288,136,(x,y)=>{
    const c=pixel(font,(x>>3)*32,x&7,y&7)
    if(!c)return
    if(c===3)return 0
    const phase=(y>>3)-1
    if(phase<0)return c===1?0xffffff:0xcecfef
    const green=7+8*(phase&3),blue=28+(phase>>2)
    return 0xff0000+Math.round(green*255/31)*256+Math.round(blue*255/31)
  })
}
// Match Race win/loss, digits, dash and small W/L from the OBJ page.
function duelFont(data){
  const font=Buffer.from(data,'base64')
  assert.equal(font.length,40*32)
  return png(320,8,(x,y)=>{
    const ink=pixel(font,(x>>3)*32,x&7,y)
    if(ink)return [0,0xffffff,0xcecfef,0][ink]
  })
}
function warningFlag(r,pal){
  const gfx=decode(r,0x10000)
  return png(80,32,(x,y)=>{
    const alt=x>=40
    // Tile numbers from the OBJ page at VRAM $8000. The flag occupies
    // the outer eight pixels beyond the ordinary cloud footprint.
    for(const [tile,dx,dy] of [[alt?136:104,24,8],[alt?100:98,0,0],[alt?138:106,16,0],[alt?102:76,0,16],[68,16,16]]){
      const u=15-(x%40-dx),v=y-dy
      if(u<0||u>=16||v<0||v>=16)continue
      const color=pixel(gfx,(tile-48+(u>>3)+16*(v>>3))*32,u%8,v%8)
      if(color)return pal[208+color]
    }
  })
}
function sprites(r,id,g){
  const special=r.length>524288
  const type=id>=20?0:special?r[0x80062+id]:id===19?0:[1,0,3,4,0,5,2,6][g.theme]
  const color=id>=20?7:special?r[ptr(r,0x19e2c)+19+4*id]>>1:id===19?5:[7,7,7,6,7,6,4,1][g.theme]
  const obj=decode(r,ptr(r,ptr(r,0x1e749)+120+3*[1,0,6,2,3,5,7][type]))
  const icons=decode(r,0x112f8)
  const obstacles=[]
  if(id<20)for(let i=0;i<16;i++){
    const p=0x5c800+64*id+i*2
    const x=r[p]&127,y=(r[p+1]&63)*2+(r[p]>>7)
    if(x||y)obstacles.push([x,y])
  }
  function itemPixel(col,x,y){
    const k=0x1b320+col*2
    const tile=(r[k]&127)+(x>>3)+2*(y>>3)
    const c=pixel(icons,tile*16,x%8,y%8,2)
    if(c)return g.pal[(r[k+1]&60)+c]
  }
  // The tenth HUD image is the failed theft / stolen inventory marker.
  // Leave the road sprite in column ten of the existing atlas.
  const stolen=png(16,14,(x,y)=>itemPixel(9,x,y))
  const image=png(160,16,(x,y)=>{
    const col=x>>4,u=x%16
    if(col===9){
      const offset=type===4||type===5?4:32
      const c=pixel(obj,(offset+(u>>3)+16*(y>>3))*32,u%8,y%8)
      if(c)return g.pal[128+color*16+c]
    }else return itemPixel(col,u,y)
  })
  // Two phases at each native size. The smallest four use single 8×8 tiles.
  // Pole.asm uses the same two frame tables for fish and flowers.
  const fish=type===5||type===4?png(144,32,(x,y)=>{
    const level=x>>4,small=level>=5
    const u=x%16-(small?4:0),v=y%16-(small?4:0)
    if(u<0||v<0||u>=(small?8:16)||v>=(small?8:16))return
    const tile=[0,4,8,12,32,36,38,52,54][level]+(y>>4)*(small?1:2)+(u>>3)+16*(v>>3)
    const c=pixel(obj,tile*32,u%8,v%8)
    if(c)return g.pal[128+color*16+c]
  }):null
  // Pole.asm uses tire_char0 for pipes and both Thwomps, poo_c0 for
  // moles. C0 and C2 supply the left halves. Bit 14 mirrors the right.
  const near=[0,2,3,6].includes(type)&&id<20?png(32,type===6?96:32,(x,row)=>{
    const y=row&31,u=Math.min(x,31-x)
    const tile=(y>>4)*2+(u>>3)+16*((y>>3)&1)
    const c=pixel(obj,tile*32,u&7,y&7)
    // Pole.asm frash_attre XORs $2ec0 with $0c00, $0000, $0600, $0000.
    const bank=type===6?[1,7,4][row>>5]:color
    if(c)return g.pal[128+bank*16+c]
  }):null
  return {type,image,obstacles,fish,stolen,near}
}
export function arenaRoute(g){
  const spots=g.overlays.filter(o=>o.kind===20).map(o=>[(o.x+1)*8,(o.y+1)*8])
  const route=lane(g.terrain),path=[]
  const loop=Array.from({length:10},(_,i)=>{
    const a=2*Math.PI*i/10,point=[512+Math.cos(a)*360,512+Math.sin(a)*360]
    return spots.slice().sort((a,b)=>dist(a,point)-dist(b,point))[0]
  })
  for(let i=0;i<loop.length;i++)path.push(...route(loop.at(i-1),loop[i]))
  const out=[]
  for(let i=0;i<path.length;i+=Math.max(4,Math.ceil(path.length/115))){
    if(out.length&&dist(out.at(-1),path[i])<10)continue
    out.push(path[i])
  }
  while(dist(out[0],out.at(-1))<10)out.pop()
  return out.map(p=>p.map(c=>(c-512)/2.5))
}
export function generate(r){
  const extra=r.length>524288
  const pack={format:1,id:extra?'horizons':'classic',name:extra?'Horizons':'Classic',version:crc32(r).toString(16),images:{},cups:[]}
  const navFile=join('out','kart95-snes','navigation-'+pack.id+'.json')
  const matchFile=join('out','kart95-snes','hazards-'+pack.id+'.json')
  const match=existsSync(matchFile)?JSON.parse(readFileSync(matchFile,'utf8')):null
  if(match)assert(match.pack===pack.id&&match.crc==='0x'+pack.version&&match.runs.length===20)
  else console.warn('Kart95: '+matchFile+' fehlt. Keine Startobjekte im Zweierduell.')
  const fishFile=join('out','kart95-snes','fish-start-'+pack.id+'.json')
  const fish=existsSync(fishFile)?JSON.parse(readFileSync(fishFile,'utf8')):null
  if(fish)assert(fish.pack===pack.id&&fish.crc==='0x'+pack.version)
  const nav=existsSync(navFile)?JSON.parse(readFileSync(navFile,'utf8')):null
  if(nav)assert(nav.pack===pack.id&&nav.crc==='0x'+pack.version&&nav.maps.length===20)
  else console.warn('Kart95: '+navFile+' fehlt. Ohne SNES-Zonen wird die Ersatzroute verwendet.')
  const store=(key,data)=>{pack.images[key]=data.toString('base64');return key}
  const wheels=wheelMask(r)
  if(wheels)store('wheels',wheels)
  pack.lakitu=store('lakitu',lakitu(r))
  const finishFile=join('out','kart95-snes','finish-'+pack.id+'.json')
  if(existsSync(finishFile)){
    const finish=JSON.parse(readFileSync(finishFile,'utf8'))
    assert(finish.pack===pack.id&&finish.crc==='0x'+pack.version)
    store('time-font',timeFont(finish.font))
  }
  const duelFile=join('out','kart95-snes','duel-'+pack.id+'.json')
  if(existsSync(duelFile)){
    const duel=JSON.parse(readFileSync(duelFile,'utf8'))
    assert(duel.pack===pack.id&&duel.crc==='0x'+pack.version)
    if(duel.font)store('duel-font',duelFont(duel.font))
  }
  const musicFolder=join('out','kart-audio-tools',pack.id)
  if(existsSync(musicFolder)){
    const clips=readdirSync(musicFolder).filter(name=>name.endsWith('.json'))
    assert.equal(clips.length,68,'Audioimport unvollständig. Bitte effects() in kart95-sound.mjs erneut ausführen.')
    assert(clips.includes('startcup.json')&&clips.includes('start.json'),'Startsignale fehlen')
    assert(clips.includes('star.json'),'Sternmusik fehlt')
    pack.audio=Object.fromEntries(clips.map(file=>[file.slice(0,-5),JSON.parse(readFileSync(join(musicFolder,file),'utf8'))]))
  }
  // Keep the 4-bit colour index of every driver pixel. The final row
  // carries the track's eight OBJ palettes, including duplicate colours.
  const indices=Array.from({length:256},(_,i)=>i&15)
  const drivers=new Map()
  for(const [index,{id,name,cup}] of names(r).entries()){
    const g=graphics(r,id),sprite=sprites(r,id,g),arena=id>=20
    const group=pack.cups.at(-1)
    if(group?.name!==cup)pack.cups.push({name:cup,arena,tracks:[]})
    const hash=crc32(Buffer.from(g.pal.slice(128).flatMap(n=>[n>>16,n>>8,n])))
    if(!drivers.has(hash))drivers.set(hash,{
      drivers:store('drivers-'+id,png(512,512,(x,y)=>driver(r,g.pal,x,y))),
      turns:store('turns-'+id,png(640,256,(x,y)=>driver(r,g.pal,x,y,true))),
      starArt:store('star-'+id,png(640,257,(x,y)=>y===256?g.pal[128+x]:driver(r,indices,x,y,true)))
    })
    const sky='#'+g.pal[0].toString(16).padStart(6,'0')
    // Some Horizons arenas contain additional panels in the base map.
    // Preserve overlay order, then add all remaining complete 2x2 panels.
    const corners=new Set(g.overlays.filter(o=>o.kind===20).map(o=>o.y*128+o.x))
    g.terrain.forEach((v,i)=>{if(v===20&&!(g.map[i]&3))corners.add(i)})
    const drops=[],panelStyles=[]
    for(const i of corners){
      const tile=g.map[i]
      assert(tile>=192&&tile<=204&&!(tile&3)&&g.types[tile+16]===64)
      assert([0,1,128,129].every((offset,j)=>g.map[i+offset]===tile+j&&g.terrain[i+offset]===20))
      drops.push([i%128+1,(i>>7)+1,1])
      panelStyles.push((tile-192)>>2)
    }
    assert.equal(drops.length*4,g.terrain.filter(v=>v===20).length)
    g.terrain.forEach((v,i)=>{if(v===26)drops.push([i%128+.5,(i>>7)+.5,0])})
    function encodeTerrain(cells){
      const terrain=[]
      for(let i=0;i<cells.length;){
        const t=cells[i++];let n=1
        while(n<255&&cells[i]===t){n++;i++}
        terrain.push(n,t)
      }
      return Buffer.from(terrain).toString('base64')
    }
    const track={id:'map-'+id,name,music:pack.audio?(arena?'arena':'theme'+g.theme):undefined,sky:[sky,sky,sky],points:arena?arenaRoute(g):line(r,id,g),
      ground:store('floor-'+id,png(1024,1024,g.ground)),background:store('sky-'+id,png(1024,120,g.background)),
      hudArt:store('hud-'+id,raceHud(r,id)),
      snesFloorArt:store('terrain-fx-'+id,snesFloorAtlas(r,id,g.pal)),
      ...drivers.get(hash),sprites:store('sprites-'+id,sprite.image),obstacles:sprite.obstacles,objectType:sprite.type,
      terrain:encodeTerrain(g.terrain),drops,edgeTile:Math.max(0,g.map.indexOf(0))}
    if(sprite.near){
      if(sprite.type===0)track.pipeArt=store('pipe-'+id,sprite.near)
      else track.obstacleArt=store('obstacle-'+id,sprite.near)
    }
    if(!arena){
      // Time Trial uses the decompressed map before any racing overlays.
      track.theme=g.theme
      track.trialTerrain=encodeTerrain(g.trialTerrain)
      track.trialGround=store('trial-'+id,png(1024,1024,g.trialGround))
      track.start=startingGrid(r,id)
      if(match){
        // $80:F56D creates up to four items from the second half of the
        // obstacle table. The black balls already move during the introduction.
        const {map,initial,clock}=match.runs[index]
        if(initial.some(Boolean))track.matchArt=store('match-'+id,matchSprites(r,g.pal))
        track.matchClock=clock
        assert.equal(map,id)
        track.matchStart=initial.flatMap((object,slot)=>{
          if(!object)return []
          const raw=r.readUInt16LE(0x5c820+id*64+slot*2)
          const [type,x,y,vx,vy]=object
          assert(raw&&type===(raw&0x8000?0:6))
          const sx=((raw&127)*8+4)*256,sy=(((raw&0x3f80)>>4)+4)*256
          if(!type||raw&0x4000)assert.equal(x,sx)
          if(!type||!(raw&0x4000))assert.equal(y,sy)
          // Stationary slots can retain unused velocity words inside walls.
          return [[slot,type?3:2,x,y,type?vx:0,type?vy:0]]
        })
      }
      const {x,y,w}=geometry(r,id)
      track.finish=[x,y,w]
    }
    if(g.terrain.includes(130)||g.terrain.includes(132)){
      track.blockArt=store('block-'+id,png(32,8,g.blockPixel))
      track.blockTypes=g.blocks.map(t=>g.types[t])
      track.blockPhase=arena?0:nav?.maps[index].block_phase??0
    }
    if(wheels)track.wheelArt='wheels'
    track.panelStyles=panelStyles
    track.panelArt=store('panels-'+id,png(64,16,g.panel))
    track.stolenArt=store('stolen-'+id,sprite.stolen)
    track.crushArt=store('crush-'+id,crushedDrivers(r,g.pal))
    track.lightArt=store('lights-'+id,startLights(r,g.pal))
    track.lakitu=store('cloud-'+id,lakitu(r,g.pal))
    track.projectileArt=store('projectiles-'+id,matchSprites(r,g.pal,true))
    if(!arena)track.rivalArt=store('rivals-'+id,matchSprites(r,g.pal,false,true))
    if(!arena)track.coinArt=store('coin-'+id,coinFrames(r,g.pal))
    if(!arena){
      track.warningArt=store('warning-'+id,warningFlag(r,g.pal))
      track.finishArt=store('finish-'+id,finishFlag(r,g.pal))
      track.victoryArt=store('victory-'+id,png(32,256,(x,y)=>victoryPixel(r,g.pal,x,y)))
      if(pack.images['time-font'])track.timeFont='time-font'
      if(pack.images['duel-font'])track.duelFont='duel-font'
    }
    if(g.terrain.includes(36))track.lavaArt=store('lava-'+id,lavaSplash(r,g.pal))
    if(sprite.fish)track.fishArt=store('fish-'+id,sprite.fish)
    if(!arena&&(sprite.type===0||sprite.type===5&&fish)){
      // $84:DBD5 on Classic, $C8:01C8 on Horizons. The latter indexes
      // its own per-course table even when the map uses the same tileset.
      const group=r[0x18b73+id],slot=r[0x18b8c+id]
      const table=0x40000+r.readUInt16LE(0x4db83+group)
      const offset=extra?0x80219+10*id:0x40000+r.readUInt16LE(table+slot)
      const cuts=[...r.subarray(offset,offset+5)]
      assert(cuts.includes(255))
      const sectors=cuts.slice(0,cuts.indexOf(255))
      if(sprite.type===0){
        assert.equal(sectors.length*4,track.obstacles.length)
        track.pipeCuts=sectors
      }else{
        const [seed,sector,initial]=fish.starts[index]
        for(const [i,entry] of initial.entries()){
          assert.deepEqual(entry.slice(6),track.obstacles[i].map(n=>n*8+4))
        }
        track.fish={seed,sector,cuts:sectors,initial:initial.map(entry=>entry.slice(0,6))}
      }
    }
    if(nav&&!arena){
      const {zones,angles,targets}=nav.maps[index]
      const directions=Buffer.from(angles,'base64')
      assert.equal(directions.length,4097)
      const {targets:sectors}=geometry(r,id)
      const anchors=sectors.map(([cx,cy],i)=>{
        const x=cx-4,y=cy-4
        assert.deepEqual(targets[i],[x,y],name+' navigation mismatch')
        return [x,y,directions.readInt16LE((y>>4)*64+(x>>4))]
      })
      // $80:B074 indexes one of four speeds with the low bits of
      // the third target byte. High bits can mark branch properties.
      const pace=sectors.map(t=>t[2]&3)
      track.navigation={zones,anchors,angles,pace}
      // $80:8962 checks the sign bit before adopting an airborne sector.
      const flyover=sectors.flatMap((t,j)=>t[2]&128?[j]:[])
      if(flyover.length)track.navigation.flyover=flyover
    }
    pack.cups.at(-1).tracks.push(track)
  }
  return pack
}
if(import.meta.main){
  const {parsePack}=createRequire(import.meta.url)('../app/games/kart95/packs.mjs')
  const [rom,patch,directory='runtime/kart95-packs']=process.argv.slice(2)
  assert(rom&&patch,'node build/kart95-import.mjs <USA.sfc> <Horizons.bps> [Zielordner]')
  const output=sources(rom,patch).map(r=>{
    const pack=generate(r),json=JSON.stringify(pack)
    parsePack(json)
    return {pack,json}
  })
  mkdirSync(directory,{recursive:true})
  for(const {pack,json} of output){
    writeFileSync(join(directory,pack.id+'.kart95'),json)
    console.log(pack.name,pack.cups.map(c=>c.name+' '+c.tracks.length),json.length)
  }
}
