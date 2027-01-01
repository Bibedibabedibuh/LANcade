// The native worker references logical slots. Page order in a scene depends on
// the starting grid and on which traps have fired. Send each requested page once.
export function raceAtlas(bytes){
  if(bytes.length<1024)throw Error("Truncated Turbo Rally atlas")
  const palette=Buffer.alloc(768),pages=new Map(),local=[]
  for(let i=0;i<256;i++)bytes.copy(palette,i*3,i*4,i*4+3)
  for(let pos=1024;pos<bytes.length;){
    const id=bytes.readUInt32LE(pos),size=bytes.readUInt32LE(pos+8)
    const end=pos+12+Math.ceil(size/4)*4
    if(!size||end>bytes.length||pages.has(id)||(id>=256&&id!==256+local.length))throw Error('Invalid Turbo Rally atlas')
    const block=bytes.subarray(pos,end)
    if(id>=256)local.push(block)
    else pages.set(id,block)
    pos=end
  }
  return {palette,pack(ids,initial){
    const blocks=[]
    for(let i=0;i<ids.length;i+=4){
      const id=ids.readUInt32LE(i)
      const block=pages.get(id)
      if(!block)throw Error('Missing baked Turbo Rally layer '+id)
      blocks.push(block)
    }
    if(initial)blocks.push(...local)
    return Buffer.concat(blocks)
  }}
}
