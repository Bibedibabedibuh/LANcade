import {readdirSync,createReadStream} from 'node:fs'
import {join} from 'node:path'

// Optional user-supplied CD audio lives outside the desktop application.
// Only the local client can request indexed tracks. Never expose a filesystem path.
export function library(folder){
  let files=[]
  try{
    files=readdirSync(folder,{withFileTypes:true}).filter(e=>e.isFile()&&/^(1995|2097)-(0[2-9]|1[012])\.ogg$/.test(e.name))
      .map(e=>e.name).sort((a,b)=>a.slice(5).localeCompare(b.slice(5))||a.localeCompare(b))
  }catch{}
  return (req,res,path,local)=>{
    const index=Number(path.slice('/vectorfall/disc/'.length))
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Cache-Control','private, no-store')
    if(path==='/vectorfall/disc/count'){
      res.setHeader('Content-Type','application/json')
      return res.end(String(local?files.length:0))
    }
    if(!local||!files[index]||!Number.isInteger(index)){res.writeHead(404);return res.end()}
    res.setHeader('Content-Type','audio/ogg')
    if(req.method==='HEAD')return res.end()
    const stream=createReadStream(join(folder,files[index]))
    stream.on('error',()=>{if(!res.headersSent)res.writeHead(404);res.end()})
    res.once('close',()=>stream.destroy())
    stream.pipe(res)
  }
}
