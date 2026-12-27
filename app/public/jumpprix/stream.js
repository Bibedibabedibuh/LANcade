// This factory runs both in the verifier worker and in the browser. Pack
// only presentation inputs. Each frame stands alone after a dropped packet.
export function streamCodec(tileIndex){
  const count=256*224
  // Camera, player, environment, sprite slots and extended sprites.
  const spans=[[0x19,5],[0x5b,1],[0x72,1],[0x74,2],[0x7b,1],[0x7d,1],[0x85,1],
    [0x94,4],[0x9e,12],[0xce,3],[0xd8,24],[0x100,1],[0xdbe,2],[0xdc2,1],[0x13ce,1],[0x1493,1],[0x14ad,2],[0x18e4,1],
    [0x13bf,1],[0x13dd,1],[0x1407,1],[0x140d,1],[0x1490,1],[0x14c8,36],
    [0x170b,50],[0x187a,1],[0x1925,1],[0x1931,1],[0x1f11,1],[0x1f17,4]]
  const cols=23,rows=26
  const length=8+count*3+spans.reduce((sum,[,n])=>sum+n,0)+cols*rows*2
  function transfer(bytes,r,write){
    let k=8+count*3
    for(const [address,n] of spans){
      if(write)bytes.set(r.subarray(address,address+n),k)
      else r.set(bytes.subarray(k,k+n),address)
      k+=n
    }
    // Include neighbouring tiles for block edges and the ground below a jump.
    const signed=i=>(r[i]|r[i+1]<<8)<<16>>16
    const left=(signed(26)&~15)-48,top=(signed(28)&~15)-64
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++,k+=2){
      const n=tileIndex(r,left+16*i,top+16*j)
      if(n<0)continue
      if(write){
        bytes[k]=r[0xc800+n];bytes[k+1]=r[0x1c800+n]
      }else{
        r[0xc800+n]=bytes[k];r[0x1c800+n]=bytes[k+1]
      }
    }
  }
  function encode(game,seq){
    const bytes=new Uint8Array(length)
    new DataView(bytes.buffer).setUint32(0,seq,true)
    bytes[4]=game.action();bytes[5]=game.stun();bytes[6]=game.frameLight()
    const src=game.video(),packed=new Uint16Array(bytes.buffer,8,count)
    // renderer.c expands each five-bit channel with (v<<3)|(v>>2).
    for(let i=0;i<count;i++){
      const c=src[i]
      packed[i]=(c>>9&0x7c00)|(c>>6&0x3e0)|(c>>3&31)
    }
    bytes.set(game.visibility(),8+count*2)
    transfer(bytes,game.ram(),true)
    return bytes
  }
  function viewer(){
    const r=new Uint8Array(131072),base=new Uint32Array(count),out=new Uint32Array(count)
    const rgba=new Uint8ClampedArray(out.buffer)
    let mask,action,stun,light
    function read(bytes){
      if(bytes.length!==length)throw Error('Jump Mania frame size')
      const packed=new Uint16Array(bytes.buffer,bytes.byteOffset+8,count)
      action=bytes[4];stun=bytes[5];light=bytes[6]
      for(let i=0;i<count;i++){
        const c=packed[i],v=(c&0x7c00)<<9|(c&0x3e0)<<6|(c&31)<<3
        base[i]=v|(v>>5&0x070707)
      }
      mask=bytes.subarray(8+count*2,8+count*3)
      r.fill(0)
      transfer(bytes,r,false)
      return new DataView(bytes.buffer,bytes.byteOffset,4).getUint32(0,true)
    }
    // Same window, sprite priority, brightness and integer rounding as
    // jp_compose. The viewer needs neither a cartridge nor a second simulation.
    function compose(actors){
      const used=typeof actors==='function'?actors(rgba):actors
      if(actors&&typeof actors!=='function')rgba.set(actors)
      for(let i=0;i<count;i++){
        const c=base[i],v=mask[i],layer=v&7
        let pixel=0xff000000|(c&255)<<16|(c&65280)|(c>>16&255)
        const src=used?out[i]:0,a=src>>>24
        if(a&&v>=16&&!(v&8)&&layer!==4&&layer!==6){
          for(let shift=0;shift<24;shift+=8){
            const fg=(((src>>shift&255)*(v>>4)+7)/15)|0
            const bg=pixel>>shift&255
            pixel=(pixel&~(255<<shift))|(((a*fg+(255-a)*bg+127)/255)<<shift)
          }
        }
        out[i]=pixel
      }
      return rgba
    }
    return {read,compose,ram:()=>r,video:()=>base,visibility:()=>mask,
      action:()=>action,stun:()=>stun,frameLight:()=>light}
  }
  return {encode,viewer}
}
