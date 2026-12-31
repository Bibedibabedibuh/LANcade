import {randomUUID} from 'node:crypto'

// Only the host needs Internet access. Never forward a player's credentials,
// arbitrary URLs or redirects, and keep images out of game snapshots.
const types=new Set(['image/png','image/jpeg','image/webp','image/gif','image/avif'])
export function portrait(url){
  if(typeof url!=='string')return
  let src
  try{src=new URL(url)}catch{return}
  if(src.origin!=='https://landash.dg-media.com'||!src.pathname.startsWith('/avatars/')||
    src.username||src.password)return
  return {src:src.href,path:'/player-avatar/'+randomUUID()}
}

async function download(src){
  const res=await fetch(src,{redirect:'error',signal:AbortSignal.timeout(6000)})
  const type=res.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  const limit=2*1024*1024
  if(!res.ok||!types.has(type)||Number(res.headers.get('content-length'))>limit){
    await res.body?.cancel()
    throw Error('Avatar nicht verfügbar')
  }
  const chunks=[]
  let size=0
  for await(const chunk of res.body){
    size+=chunk.length
    if(size>limit)throw Error('Avatar zu groß')
    chunks.push(chunk)
  }
  return {type,data:Buffer.concat(chunks)}
}

export async function servePortrait(image,req,res){
  image.loading??=download(image.src)
  try{
    const {type,data}=await image.loading
    res.writeHead(200,{'Content-Type':type,'Content-Length':data.length,
      'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",
      'Cross-Origin-Resource-Policy':'same-origin','Cache-Control':'private, no-store'})
    res.end(req.method==='HEAD'?undefined:data)
  }catch{
    res.writeHead(404,{'Cache-Control':'no-store'})
    res.end()
  }
}

// Dashboard names may be longer than manually entered LAN names. Resolve
// collisions without changing the account, seat, score or original nickname.
export function uniqueName(nickname,taken,limit=64){
  const base=nickname.normalize('NFC').replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu,'').trim()||'Spieler'
  // Node 18 on Android lacks toWellFormed. In Unicode mode a surrogate
  // matches only on its own, including when slicing split an emoji.
  const cut=end=>base.slice(0,end).replace(/[\uD800-\uDFFF]/gu,'\uFFFD')
  let name=cut(limit)
  for(let n=2;taken(name);n++){
    const suffix=limit===14?' '+n:' ('+n+')'
    name=cut(limit-suffix.length).trimEnd()+suffix
  }
  return name
}
