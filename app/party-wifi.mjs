// Windows Wi-Fi Direct legacy access point. No saved Wi-Fi key is used.
// The helper owns the AP for exactly the lifetime of the parent pipe.
import {spawn} from 'node:child_process'
import {randomInt} from 'node:crypto'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {isIP} from 'node:net'
import {getAsset,isSea} from 'node:sea'
import {fileURLToPath} from 'node:url'
import {mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {createInterface} from 'node:readline'

function launch(){
  let dir,exe
  const cleanup=()=>{
    if(!dir)return
    try{unlinkSync(exe)}catch{}
    try{rmdirSync(dir)}catch{}
  }
  try{
    if(isSea()){
      const binary=Buffer.from(getAsset('windows/PartyWifi.exe'))
      dir=mkdtempSync(join(tmpdir(),'LANcade-'))
      exe=join(dir,'PartyWifi.exe')
      writeFileSync(exe,binary,{flag:'wx'})
    }else exe=fileURLToPath(new URL('../windows/PartyWifi.exe',import.meta.url))
    const child=spawn(exe,[],{windowsHide:true,stdio:['pipe','pipe','ignore']})
    child.once('close',cleanup)
    child.stdin.on('error',()=>{})
    return child
  }catch(e){cleanup();throw e}
}
const known=new Set(['NO_WIFI','BUSY','RADIO_OFF','ACCESS_DENIED','UNSUPPORTED','TIMEOUT','NO_IP','ABORTED','IP_LOST','LISTENER','FAILED','HELPER','DISABLED','PROTECTION','CANCELLED'])
function privateHost(address){
  if(isIP(address)!==4)return false
  const [a,b]=address.split('.').map(Number)
  return a===10||a===192&&b===168||a===172&&b>=16&&b<=31
}
function credentials(){
  const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  return {ssid:'LANCADE join',
    password:Array.from({length:16},()=>alphabet[randomInt(alphabet.length)]).join('')}
}

// This mode is read-only. It verifies the embedded x64 helper and the Windows
// API bindings without beginning an advertisement or requesting credentials.
export function checkHelper(){
  return new Promise(resolve=>{
    let child,verified=false,reason='HELPER'
    try{child=launch()}catch{return resolve('HELPER')}
    const timer=setTimeout(()=>child.kill(),10000)
    child.once('error',()=>{})
    createInterface({input:child.stdout}).on('line',line=>{
      if(line==='CHECKED')verified=true
      if(line.startsWith('ERROR ')&&known.has(line.slice(6)))reason=line.slice(6)
    })
    child.once('close',()=>{clearTimeout(timer);resolve(verified?'CHECKED':reason)})
    child.stdin.end('CHECK\n')
  })
}

// The caller must send this object's state ONLY to authenticated loopback hosts.
export function createPartyWifi({notify,hasAddress,port,enabled=true,run=launch,deadline=55000}){
  let instance=null, state={phase:'off'}
  function publish(next){state=next;notify(next)}
  function reset(instanceRef){
    clearTimeout(instanceRef.timer)
    clearTimeout(instanceRef.killTimer)
    clearInterval(instanceRef.check)
  }
  function finish(ref,code){
    if(instance!==ref)return
    reset(ref)
    instance=null
    // The broker can exit cleanly even if the driver never confirmed STOP.
    const unconfirmed=ref.unconfirmed||(ref.protected&&!ref.stopped)
    const err=unconfirmed?'STOP_UNCONFIRMED':code||ref.error
    if(err)publish({phase:'failed',error:err})
    else if(ref.ending)publish({phase:'off'})
    else publish({phase:'failed',error:'ABORTED'})
  }
  function stop(reason){
    const ref=instance
    if(!ref||ref.ending)return
    ref.ending=true
    ref.error=reason
    reset(ref)
    publish({phase:'stopping'})
    if(!ref.child.stdin.destroyed&&!ref.child.stdin.writableEnded)ref.child.stdin.end('STOP\n')
    if(instance===ref)ref.killTimer=setTimeout(()=>{if(instance===ref)ref.child.kill()},6000)
  }
  function start(){
    if(instance||state.phase==='on')return
    if(!enabled||!Number.isInteger(port())||port()<8787||port()>8816)return publish({phase:'failed',error:'DISABLED'})
    publish({phase:'starting'})
    let child
    try{child=run()}catch{return publish({phase:'failed',error:'HELPER'})}
    const ref=instance={child,ending:false}
    const {ssid,password}=credentials()
    ref.timer=setTimeout(()=>stop('TIMEOUT'),deadline)
    child.once('error',()=>finish(ref,'HELPER'))
    child.once('close',()=>finish(ref))
    const input=createInterface({input:child.stdout})
    input.on('error',()=>{if(instance===ref)stop('HELPER')})
    input.on('line',line=>{
      if(instance!==ref)return
      // These can still arrive while a user-initiated stop is in flight.
      if(line==='PROTECTED')ref.protected=true
      if(line==='ERROR STOP_UNCONFIRMED'){
        ref.unconfirmed=true
        return stop('STOP_UNCONFIRMED')
      }
      if(line==='STOPPED'){
        ref.stopped=true
        return stop('ABORTED')
      }
      if(ref.ending)return
      const [type,value]=line.trim().split(' ')
      if(type==='ERROR')return stop(known.has(value)?value:'FAILED')
      if(state.phase==='starting'&&type==='STARTING')return publish({phase:'starting',stage:'filter'})
      if(state.phase==='starting'&&line==='PROTECTED')return publish({phase:'starting',stage:'address'})
      if(type==='CLIENTS'&&state.phase==='on'&&/^\d{1,3}$/.test(value)){
        if(state.clients!==Number(value))publish({...state,clients:Number(value)})
        return
      }
      if(type==='EXTERNAL')return stop('BUSY')
      if(state.phase!=='starting'||type!=='READY'||ref.check)return
      if(!privateHost(value))return stop('NO_IP')
      if(!ref.protected)return stop('PROTECTION')
      clearTimeout(ref.timer)
      // Wait until the OS address table and the game server agree. Never
      // advertise an assumed subnet or the PC's previous Ethernet address.
      let missing=0
      function verify(){
        if(instance!==ref||ref.ending)return
        if(hasAddress(value)){
          missing=0
          if(state.phase==='starting')publish({phase:'on',ip:value,ssid,password})
        }else if(++missing>=5)stop(state.phase==='starting'?'NO_IP':'IP_LOST')
      }
      ref.check=setInterval(verify,1000)
      verify()
    })
    child.stdin.write('START '+ssid+' '+password+' '+port()+' '+process.pid+'\n')
  }
  return {
    start, stop:()=>stop(), status:()=>state
  }
}

