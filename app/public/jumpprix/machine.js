// Shared by the browser and the server's independent input replay.
// The reactor has no filesystem, network, device or wall-clock authority.
export const fields=[
  0x100,0x13d9,0x1f11,0x13bf,0xce,0xcf,0xd0,0x19,
  0x94,0x95,0x96,0x97,0x1a,0x1b,0x1c,0x1d,
  0x1f17,0x1f18,0x1f19,0x1f1a,0xdbf,0xdbe,0xdc2,0x187a,
  0x1490,0x18d2,0x1420,0x76,0x72,0x13db,0x1df9,0x1f2e,
  0x1493,0x71,0x18e4,0x1434,0x7d,0x1407,0x13d4,0x14a3
]
export const fps=60.0988, tag=0x3157504a
export function machine(module,{rom,hash,snapshot}){
  let x
  const view=()=>new DataView(x.memory.buffer)
  const wasi={
    environ_sizes_get(a,b){const v=view();v.setUint32(a,0,true);v.setUint32(b,0,true);return 0},
    environ_get:()=>0,clock_time_get(id,precision,p){view().setBigUint64(p,0n,true);return 0},
    fd_write(fd,p,n,out){
      let bytes=0
      const v=view()
      while(n-->0){bytes+=v.getUint32(p+4,true);p+=8}
      v.setUint32(out,bytes,true);return 0
    },
    fd_close:()=>8,fd_fdstat_get:()=>8,fd_fdstat_set_flags:()=>8,fd_prestat_dir_name:()=>8,
    fd_prestat_get:()=>8,fd_read:()=>8,fd_seek:()=>8,path_open:()=>44,poll_oneoff:()=>52,
    proc_exit:code=>{throw Error('WASM exit '+code)}
  }
  const env={sha256_compute(p,n,out){
    const memory=x.memory.buffer
    new Uint8Array(memory,out,32).set(hash(new Uint8Array(memory,p,n)))
  }}
  const imports={env,wasi_snapshot_preview1:wasi}
  if(typeof window!=='undefined')return WebAssembly.instantiate(module,imports).then(start)
  return start(new WebAssembly.Instance(module,imports))
  function start(instance){
    x=instance.exports
    x._initialize()
    if(snapshot){
      const pages=(snapshot.byteLength-x.memory.buffer.byteLength)/65536
      if(pages)x.memory.grow(pages)
      new Uint8Array(x.memory.buffer).set(snapshot)
    }else{
      if(rom?.length!==524288)throw Error('US cartridge required')
      new Uint8Array(x.memory.buffer,x.image(),rom.length).set(rom)
      if(!x.boot())throw Error('SMW boot failed')
      new Uint8Array(x.memory.buffer,x.image(),rom.length).fill(0)
    }
    const ram=()=>new Uint8Array(x.memory.buffer,x.ram(),131072)
    function read(out){
      const r=ram()
      for(let i=0;i<fields.length;i++)out[i]=r[fields[i]]
      out.set(r.subarray(0x1ea2,0x1f11),40)
      out.set(r.subarray(0x1f27,0x1f2b),151)
      out.set(r.subarray(0x9e,0xaa),155)
      out.set(r.subarray(0x14c8,0x14d4),167)
      // Midway, P-switches, spin jump, berries, P-meter, keyhole & carried item.
      if(out.length>=188){
        out[179]=r[0x13ce];out[180]=r[0x14ad];out[181]=r[0x14ae]
        out[182]=r[0x140d];out[183]=r[0x18d4];out[184]=r[0x13e4]
        out[185]=r[0x141c];out[186]=r[0x1470];out[187]=r[0x191c]
      }
      if(out.length>=189){
        out[188]=x.action()
        // The map's facing is independent of the last level's $76.
        if(r[0x100]===14||r[0x100]===15&&out[188]>=200)out[27]=x.mapRight()
      }
      if(out.length>=198){
        out.set(r.subarray(0xf34,0xf37),189)
        out[192]=r[0x1697]
        out[193]=r[0xf48]
        out[194]=r[0xdd5]
        out[195]=r[0x13d6]
        out[196]=r[0xf40]
        out[197]=r[0x13c6]
        if(out.length>=199)out[198]=x.stun()
      }
      return out
    }
    function share(map){
      const r=ram()
      if(r[0x100]!==14||r[0x13d9]!==3)return false
      let redraw=false,exits=0
      for(let i=0;i<115;i++){
        const addr=i<111?0x1ea2+i:0x1f27+i-111
        const bits=map[i]&(i<96?0x8f:255)
        if(bits&~r[addr]&(i<96?0x80:255))redraw=true
        r[addr]|=bits
        if(i>=96&&i<111)for(let b=r[addr];b;b&=b-1)exits++
      }
      if(redraw){r[0x1f2e]=exits;r[0x100]=11}
      return true
    }
    // Only the local browser adds the other seats. The output buffer is
    // separate from video(), so presentation cannot feed back into replay.
    let rgba
    function compose(actors){
      if(rgba?.buffer!==x.memory.buffer)rgba=new Uint8ClampedArray(x.memory.buffer,x.presentation(),256*224*4)
      // Let the browser write the sprite plane directly into the output buffer.
      if(typeof actors==='function')actors=actors(rgba)
      else if(actors)rgba.set(actors)
      x.compose(+!!actors)
      return rgba
    }
    return {read,share,ram,compose,visibility:()=>new Uint8Array(x.memory.buffer,x.visibility(),256*224),frameLight:x.frameLight,predict:x.predict,step:x.step,costume:x.costume,action:x.action,raceTime:x.raceTime,stun:x.stun,
      memory:()=>new Uint8Array(x.memory.buffer),
      widescreen:x.widescreen,wideOrigin:x.wideOrigin,
      wideVideo:()=>new Uint32Array(x.memory.buffer,x.wideVideo(),400*224),
      video:()=>new Uint32Array(x.memory.buffer,x.video(),256*224),
      audio:n=>new Int16Array(x.memory.buffer,x.audio(),n*2)}
  }
}
// Use the camera and signed coordinates belonging to this exact frame.
export function framePose(game,origin=0){
  const r=game.ram(),signed=i=>(r[i]|r[i+1]<<8)<<16>>16
  const mode=r[256],map=mode===14||mode===15&&game.action()>=200
  return {light:game.frameLight(),mode,origin,scene:map?'map':mode===20?'level':'other',
    map:r[0x1f11],level:r[0x13bf],room:r[0xce]|r[0xcf]<<8|r[0xd0]<<16,
    cx:signed(0x1a),cy:signed(0x1c),x:signed(map?0x1f17:0x94),y:signed(map?0x1f19:0x96),
    mounted:!!r[0x187a],stun:game.stun()}
}
export function bootPad(t){
  if(t>=440&&t<443||t>=550&&t<552||t>=740&&t<742)return 8
  return t>=1750&&t<1754?1:0
}
