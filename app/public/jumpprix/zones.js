// Translevel numbers in the cartridge's Layer 1 table ($7E:D000).
// Zone membership is independent of the paths opened by the game.
export const zones={
  all:{name:'Ganze Welt'},
  island:{name:'Yoshi’s Island',map:1,levels:[42,39,38,37,41],extra:['yoshi','berries','saddle','dragons','set','spinCoins']},
  donut:{name:'Donut Plains',map:0,levels:[21,9,4,5,6,7,10,19,[4,47],3],extra:['feather','fly','key','dragons','spinCoins']},
  vanilla:{name:'Vanilla Dome',map:2,levels:[62,60,46,61,64,45,1,2,11,43],extra:['dragons','spinCoins','key']},
  twin:{name:'Twin Bridges',map:0,levels:[15,16,12,13,14,17],extra:['dragons','spinCoins']},
  forest:{name:'Forest of Illusion',map:3,levels:[66,68,71,67,65,70,31,32],extra:['yoshi','dragons','key','spinCoins']},
  chocolate:{name:'Chocolate Island',map:0,levels:[34,33,36,35,29,28,27,26,[4,59]],extra:['dragons','spinCoins']},
  valley:{name:'Valley of Bowser',map:4,levels:[58,57,56,55,51,52,49,50,53,24],extra:['dragons','key']},
  star:{name:'Star World',map:6,levels:[88,84,86,89,90],extra:['key','yoshi']},
  special:{name:'Special Zone',map:5,levels:[78,79,80,81,76,75,74,73],extra:['dragons','spinCoins']}
}
// A submap can contain several zones, and some zones span multiple submaps.
// Block only the outgoing pad bit at each boundary. Stars are also junctions
// on local routes, so leave their walking directions alone.
export function zoneBorders(selected){
  const blocked={},up=16,down=32,left=64,right=128,warp=0x303
  function link(a,from,dir,b,to,back){
    if(selected.includes(a)&&!selected.includes(b))blocked[from]=dir
    if(selected.includes(b)&&!selected.includes(a))blocked[to]=back
  }
  link('island',37,up,'donut',21,down)
  link('donut',7,up,'vanilla',62,down)
  link('vanilla',11,right,'twin',12,left)
  link('vanilla',64,down,'twin',15,left)
  // Both of these pipe tiles have translevel zero, like every local pipe.
  link('vanilla','2/10/20',warp,'twin','0/17/7',warp)
  link('twin',14,right,'forest',66,up)
  link('forest',32,down,'chocolate',34,up)
  link('chocolate',26,up,'valley',24,left)
  link('donut',22,warp,'star',91,warp)
  link('vanilla',44,warp,'star',83,warp)
  link('twin',18,warp,'star',82,warp)
  link('forest',30,warp,'star',87,warp)
  link('valley',48,warp,'star',92,warp)
  link('star',85,warp,'special',77,warp)
  if(!selected.includes('island'))blocked[72]=warp // one-way star to Yoshi's House
  return blocked
}
for(const [zone,area] of Object.entries(zones))if(area.levels)area.blocked=zoneBorders([zone])

export function zoneGoals(zone){
  if(zone==='all')return
  const area=zones[zone]
  return ['sprint','exit','coins','lives',...(zone==='star'||zone==='special'?[]:['halfway']),...area.extra]
}
// The host sets the initial position before sending the first checkpoint.
// Yoshi's Island and the whole world both begin at Yoshi's House.
export function startZone(r,area){
  // The Vanilla Dome 1 key route requires red blocks even on a fresh map.
  r[0x1f2a]=1
  if(area?.ids){
    r.fill(1,0x1f27,0x1f2b)
    // World Domination: omit palaces and all four approach directions.
    // $1EA2: passed + actual directions, without midway or collectible flags.
    r.set([
      0x00,0x83,0x83,0x00,0x87,0x87,0x89,0x8a,0x00,0x8c,0x8d,0x83,0x83,0x83,0x87,0x87,
      0x86,0x8c,0x04,0x8d,0x00,0x8e,0x08,0x00,0x8a,0x00,0x8e,0x85,0x89,0x8a,0x01,0x83,
      0x85,0x85,0x8a,0x8f,0x8e,0x89,0x8c,0x85,0x03,0x81,0x8a,0x85,0x01,0x8e,0x8c,0x85,
      0x05,0x86,0x84,0x8d,0x8e,0x8c,0x00,0x89,0x8b,0x8b,0x83,0x83,0x8c,0x8c,0x87,0x00,
      0x8c,0x87,0x8b,0x8d,0x8e,0x00,0x8c,0x87,0x01,0x83,0x83,0x83,0x83,0x01,0x83,0x83,
      0x83,0x83,0x03,0x05,0x8a,0x04,0x89,0x06,0x86,0x85,0x8b,0x09,0x0a,0x00,0x00,0x00,
    ],0x1ea2)
    // $1F02: exclude Top Secret Area, palace paths ($01,$0A,$18,$2D)
    // and palace exits ($02,$28,$29,$37). Keep other secret paths.
    r.set([
      0x1f,0xd7,0xff,0x7f,0xff,0x3b,0xfc,0xff,0xc3,0xff,0x6d,0xb6,0xf7,0xf8,0x00,
    ],0x1f02)
    r[0x1f2e]=87
    r[0x100]=11
  }
  if(!area?.levels||area.map===1)return
  const start=area.map?0xd400:0xd000
  const offset=r.subarray(start,start+1024).indexOf(area.levels[0])
  if(offset<0)throw Error('Missing zone entrance')
  const tx=(offset&15)+((offset>>8)&1)*16,ty=((offset>>4)&15)+(offset>>9)*16
  const put=(i,v)=>{r[i]=v;r[i+1]=v>>8}
  r[0x1f11]=area.map
  put(0x1f17,tx*16+8);put(0x1f19,ty*16+8)
  put(0x1f1f,tx);put(0x1f21,ty)
  r[0x100]=11 // Let the game load the map and apply the shared events.
}

// Bank 04 owns walking, branching and transitions. Guard closed branches
// even if a synchronized map has stale directions.
export function zonePad(r,area,mask){
  if(r[0x100]!==14||r[0x13d9]!==3)return mask
  const x=r[0x1f1f],y=r[0x1f21],map=r[0x1f11]
  if(map===1&&x===3&&y===8)mask&=~16
  if(!map&&x===3&&y===13)mask&=~64
  if(map===2&&x===8&&y===16||map===3&&x===10&&y===26)mask&=~128
  if(!map&&x===5&&y===10)mask&=~16
  if(!map&&x===5&&y===8)return mask&~0x303
  if(!area?.levels)return mask
  const tile=(map?1024:0)+(x>>4)*256+(y>>4)*512+(y&15)*16+(x&15)
  const stage=r[0xd000+tile],kind=r[0xc800+tile]
  mask&=~area.blocked?.[stage||[map,x,y].join('/')]
  if(!(mask&0x303)||kind===0x5a||kind===0x5f||kind===0x5b||kind===0x82||stage===40&&(area.map===1||area.selected?.includes('island')))return mask
  return area.levels.some(v=>(v[1]??v)===stage)?mask:mask&~0x303
}

// A game over can restart the file at Yoshi's House (mode $0C -> $0D).
// Use the original save position on a continue elsewhere. Never move a
// player during an overworld process, a warp or an ordinary level return.
export function zoneStep(game,area,keys){
  const r=game.ram(),loading=r[0x100]===12
  // Chocolate Island 2 reads the native timer digits at the second pipe
  // ($05:DB82). The race clock replaces the countdown, leaving 300 (tens
  // digit zero) permanently on the slow branch. Keep its private 40-frame
  // cadence for both players and verifiers, without music or a time-out.
  if(r[256]===20&&r[0x13bf]===36&&!r[0x1493]&&!r[0x9d]&&!r[0x13d4]){
    if(!r[0xf30]){
      r[0xf30]=39
      const time=100*r[0xf31]+10*r[0xf32]+r[0xf33]
      if(time>0){
        r[0xf31]=Math.floor((time-1)/100)
        r[0xf32]=Math.floor((time-1)/10)%10
        r[0xf33]=(time-1)%10
      }
    }else r[0xf30]--
  }
  // The verifier saw the finish. Skip only the event and automatic walk
  // to a removed destination (normal exit at Island 1, secret elsewhere).
  if(r[256]===11&&(r[0xdd5]===1&&r[0x13bf]===41||
      r[0xdd5]===2&&[4,9,60,68].includes(r[0x13bf]))){
    // Keep the passed flag and clear the midway flag just like $04:8F5F.
    // Otherwise an abort with $13CE set would save a midway checkpoint.
    r[0x1ea2+r[0x13bf]]=(r[0x1ea2+r[0x13bf]]|0x80)&~0x40
    r[0x13ce]=0
    r[0xdd5]=128;r[0x1de9]=1
  }
  // Dedicated retreat, including uncompleted courses. Use the native
  // Start+Select abort result, never a normal or secret exit.
  if(keys===8192&&r[256]===20&&!r[0x1493]&&!r[0x1434]&&!r[0x13d2]&&!r[0xdd5]){
    r[0x13d4]=r[0x13ce]=0
    r[0xdd5]=128
    r[0x1de9]=1
    r[256]=11
  }
  const walking=r[256]===14&&r[0x13d9]===4
  // Bank 04 can start a walk without pad input after revealing the next
  // path. Cancel that pending step only at an outgoing normal exit, after
  // the map event and completion credit have been processed.
  if(r[256]===14&&r[0x13d9]===3&&r[0xdd5]===1&&area?.blocked?.[r[0x13bf]]&&
      [37,7,11,64,14,32,26].includes(r[0x13bf]))r[0xdd5]=0
  // Both the local console and verifier resolve the same validated map input.
  // Native exits and power-ups stay intact. Fast travel only runs on a resting map.
  if(area?.ids&&r[256]===14&&r[0x13d9]===3){
    // Fast travel skips bank 04's arrival at $9654. Set the same water
    // flag as a normal walk instead of carrying it over from the last stop.
    const kind=r[0x13c1]
    if(r[0x1f13]<16)r[0x1f13]=(r[0x1f13]&7)|(kind===0x80||kind>=0x6a&&kind<0x6e?8:0)
    const x=r[0x1f1f],y=r[0x1f21],map=r[0x1f11]
    const id=r[0xd000+(map?1024:0)+(x>>4)*256+(y>>4)*512+(y&15)*16+(x&15)]
    const ids=area.ids,i=ids.indexOf(id)
    let dest=keys>=4096?keys-4096:0
    if(keys<4096&&(keys&3072))dest=ids[(Math.max(0,i)+(keys&1024?-1:1)+ids.length)%ids.length]
    if(dest&&dest!==id&&area.nodes[dest]){
      const [m,tx,ty]=area.nodes[dest]
      const put=(a,v)=>{r[a]=v;r[a+1]=v>>8}
      r[0x1f11]=m
      put(0x1f17,tx*16+8);put(0x1f19,ty*16+8)
      put(0x1f1f,tx);put(0x1f21,ty)
      r[256]=11
      keys=0
    }else if(i>=0&&keys<4096&&(keys&0x303)){
      r[0x1ea2+id]&=0x8f
      r[0x13ce]=0
    }
  }
  if(keys>=4096)keys=0
  const samples=game.step(zonePad(r,area,keys),1)
  // Add half the native per-axis velocity in 8.8 fixed point. Clamp at
  // each bend so bank 04 still owns routing, footsteps and transitions.
  if(walking&&r[256]===14&&r[0x13d9]===4){
    const word=a=>r[a]|r[a+1]<<8
    for(const axis of [0,2]){
      const a=0x1f17+axis,f=0x13d5+axis
      const remaining=word(0xdc7+axis)-word(a),v=word(0xdcf+axis)<<16>>16
      if(v*remaining<=0)continue
      const extra=r[f]+Math.trunc(v/2)
      const next=word(a)+(extra>>8)
      r[f]=extra;r[a]=next;r[a+1]=next>>8
    }
  }
  if(loading&&r[0x100]===13&&(!area?.ids||r[0x1f2e]!==87)&&r[0x1f11]===1&&!r[0x13bf]&&r[0x1f1f]===6&&r[0x1f21]===7)
    startZone(r,area)
  return samples
}
