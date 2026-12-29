import {mkdir,writeFile,rename} from 'node:fs/promises'
import {join,dirname} from 'node:path'
import {homedir} from 'node:os'

export const actions=new Set(['left','right','down','cw','ccw','drop','hold'])
export const serial=p=>p.turn*1000000+p.board.index+p.board.exchanges
const number=n=>Number.isSafeInteger(n)?n:null

// Only fixed codes, seat numbers and integers. Never store a packet or a player.
export function inputTrace(file,capacity=512){
 const entries=new Array(capacity)
 let count=0,timer,writing=false,failed=false
 const latest=()=>count<capacity?entries.slice(0,count):entries.slice(count%capacity).concat(entries.slice(0,count%capacity))
 function schedule(){
  if(file&&!failed&&!timer&&!writing){
   timer=setTimeout(flush,1000)
   timer.unref()
  }
 }
 async function flush(){
  clearTimeout(timer);timer=null
  if(!file||failed||writing||!count)return
  const serial=count
  writing=true
  try{
   await mkdir(dirname(file),{recursive:true})
   await writeFile(file+'.tmp',JSON.stringify({count,events:latest()}),'utf8')
   await rename(file+'.tmp',file)
  }catch{
   failed=true
   console.warn('Pixel Plague: Eingabeprotokoll konnte nicht gespeichert werden.')
  }finally{
   writing=false
   if(count!==serial)schedule()
  }
 }
 function record(match,p,m,status){
  entries[count%capacity]={
   round:match.round,ms:match.time,tick:match.time/10,seat:match.players.indexOf(p)+1,
   field:p?.board.field,currentPair:p?serial(p):null,
   inputRound:number(m.round),pair:number(m.pair),seq:number(m.seq),
   action:actions.has(m.action)?m.action:null,status
  }
  count++
  schedule()
 }
 return {record,latest,flush}
}

export function localTrace(){
 if(process.env.LANCADE_PIXEL_TRACE!=='1')return
 return inputTrace(join(process.env.LOCALAPPDATA||homedir(),'LANcade','diagnostics','pixel-plague-'+process.pid+'.json'))
}
