import {brotliCompressSync,brotliDecompressSync,constants} from 'node:zlib'

// Built-in packs share a media table, then pass through normal pack validation.
export function bundlePacks(files){
  const media=[],index=new Map(),packs=[]
  for(const [name,bytes] of files){
    const pack=JSON.parse(bytes)
    for(const group of [pack.images,pack.audio]){
      for(const [key,value] of Object.entries(group||{})){
        const encoded=JSON.stringify(value)
        if(!index.has(encoded)){
          index.set(encoded,media.length)
          media.push(value)
        }
        group[key]=index.get(encoded)
      }
    }
    packs.push([name,pack])
  }
  return brotliCompressSync(JSON.stringify({packs,media}),{params:{
    [constants.BROTLI_PARAM_QUALITY]:6,[constants.BROTLI_PARAM_LGWIN]:24
  }})
}

export function unpackPacks(bytes){
  const {packs,media}=JSON.parse(brotliDecompressSync(bytes))
  return new Map(packs.map(([name,pack])=>{
    for(const group of [pack.images,pack.audio]){
      for(const key of Object.keys(group||{}))group[key]=media[group[key]]
    }
    return [name,Buffer.from(JSON.stringify(pack))]
  }))
}
