// Translevel numbers in the cartridge's Layer 1 table ($7E:D000).
// Zone membership is independent of the paths opened by the game.
export const zones={
  all:{name:'Ganze Welt'},
  island:{name:'Yoshi’s Island',map:1,levels:[42,39,38,37,41,20],extra:['yoshi','berries','saddle','dragons','set','spinCoins']},
  donut:{name:'Donut Plains',map:0,levels:[21,9,4,5,6,7,10,19,[4,47],8,3],extra:['feather','fly','key','dragons','spinCoins']},
  vanilla:{name:'Vanilla Dome',map:2,levels:[62,60,46,61,64,45,1,2,11,43,63],extra:['dragons','spinCoins','key']},
  twin:{name:'Twin Bridges',map:0,levels:[15,16,12,13,14,17],extra:['dragons','spinCoins']},
  forest:{name:'Forest of Illusion',map:3,levels:[66,68,71,67,65,70,69,31,32],extra:['yoshi','dragons','key','spinCoins']},
  chocolate:{name:'Chocolate Island',map:0,levels:[34,33,36,35,29,28,27,26,[4,59]],extra:['dragons','spinCoins']},
  valley:{name:'Valley of Bowser',map:4,levels:[58,57,56,55,51,52,49,50,53,24],extra:['dragons','key']},
  star:{name:'Star World',map:6,levels:[88,84,86,89,90],extra:['key','yoshi']},
  special:{name:'Special Zone',map:5,levels:[78,79,80,81,76,75,74,73],extra:['dragons','spinCoins']}
}
export function zoneGoals(zone){
  if(zone==='all')return
  const area=zones[zone]
  return ['sprint','exit','coins','lives',...(zone==='star'||zone==='special'?[]:['halfway']),...area.extra]
}
// The host sets the initial position before sending the first checkpoint.
// Yoshi's Island and the whole world both begin at Yoshi's House.
export function startZone(r,area){
  if(area?.ids){
    // World Domination only. All exit events except Top Secret Area, plus
    // reverse paths learned by walking from the house, pipes and stars.
    // $1EA2: passed + actual directions, without midway or collectible flags.
    r.set([
      0x00,0x83,0x83,0x00,0x87,0x87,0x89,0x8a,0x81,0x8e,0x8d,0x83,0x83,0x83,0x87,0x87,
      0x86,0x8c,0x04,0x8d,0x84,0x8e,0x08,0x00,0x8a,0x00,0x8e,0x85,0x89,0x8a,0x01,0x83,
      0x85,0x85,0x8a,0x8f,0x8e,0x89,0x8c,0x85,0x03,0x89,0x8a,0x85,0x01,0x8e,0x8c,0x85,
      0x05,0x86,0x84,0x8d,0x8e,0x8c,0x00,0x89,0x8b,0x8b,0x83,0x83,0x8d,0x8c,0x87,0x88,
      0x8c,0x87,0x8b,0x8d,0x8f,0x83,0x8c,0x87,0x01,0x83,0x83,0x83,0x83,0x01,0x83,0x83,
      0x83,0x83,0x03,0x05,0x8a,0x04,0x89,0x06,0x86,0x85,0x8b,0x09,0x0a,0x00,0x00,0x00,
    ],0x1ea2)
    // $1F02: event bits, including secret exits. Do not set unused events.
    r.set([
      0x7f,0xf7,0xff,0xff,0xff,0xff,0xfd,0xff,0xc3,0xff,0x6d,0xb6,0xf7,0xf8,0x00,
    ],0x1f02)
    r[0x1f2e]=95
    r.fill(1,0x1f27,0x1f2b)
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

// Bank 04 owns walking, branching, transitions and unlocking. Only filter
// level entry outside the selected zone. Pipes and stars remain usable.
export function zonePad(r,area,mask){
  if(r[0x100]!==14||r[0x13d9]!==3)return mask
  const x=r[0x1f1f],y=r[0x1f21],map=r[0x1f11]
  if(!map&&x===5&&y===10)mask&=~16
  if(!map&&x===5&&y===8)return mask&~0x303
  if(!area?.levels||!(mask&0x303))return mask
  const tile=(map?1024:0)+(x>>4)*256+(y>>4)*512+(y&15)*16+(x&15)
  const stage=r[0xd000+tile],kind=r[0xc800+tile]
  if(kind===0x5a||kind===0x5f||kind===0x5b||kind===0x82||stage===40&&area.map===1)return mask
  return area.levels.some(v=>(v[1]??v)===stage)?mask:mask&~0x303
}

// A game over can restart the file at Yoshi's House (mode $0C -> $0D).
// Use the original save position on a continue elsewhere. Never move a
// player during an overworld process, a warp or an ordinary level return.
export function zoneStep(game,area,keys){
  const r=game.ram(),loading=r[0x100]===12
  // The verifier already observed the goal. Suppress only the map event
  // for Donut Ghost House's secret exit, including the forced walk north.
  if(r[256]===11&&r[0x13bf]===4&&r[0xdd5]===2){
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
  let gate=0,palace=-1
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
      // Bank 04 rejects ruins ($81) and spent palaces ($85/$86).
      // Present the intact entrance for the activation frame alone.
      // Keep the map tiles, exit events and path flags untouched.
      palace=[8,20,69,63].indexOf(id)
      if(r[0x13c1]===0x81||palace>=0){
        gate=r[0x13c1]
        r[0x13c1]=palace>=0?0x76:0x5d
      }
      r[0x1ea2+id]&=0x8f
      r[0x13ce]=0
    }
  }
  if(keys>=4096)keys=0
  if(area?.ids&&r[256]===11)r.fill(1,0x1f27,0x1f2b)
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
  if(gate)r[0x13c1]=gate
  // The big switch tests its own flag before it awards the exit. Reset
  // only that color for this attempt, including the second room.
  if(palace>=0&&r[256]===15)r[0x1f27+palace]=0
  if(loading&&r[0x100]===13&&(!area?.ids||r[0x1f2e]!==95)&&r[0x1f11]===1&&!r[0x13bf]&&r[0x1f1f]===6&&r[0x1f21]===7)
    startZone(r,area)
  return samples
}
