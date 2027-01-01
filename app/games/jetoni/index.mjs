import {shuffledBotNames} from '../../bot-names.mjs'
import {Presentation,honors} from '../../presentation.mjs'
// Keep the supplied Finale simulation private. Only the shared LANcade
// HTTP/WebSocket server has a network endpoint. Every player uses the party
// session and receives only their own frames through a server-assigned channel.
import {spawn} from 'node:child_process'
import {getAsset,isSea} from 'node:sea'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {createInterface} from 'node:readline'

function launch(){
  const mobile=process.env.LANCADE_NATIVE_DIR
  if(mobile&&!isSea()&&process.argv.includes('--handheld')){
    return spawn(join(mobile,'libjetoni.so'),[],{
      cwd:fileURLToPath(new URL('../../jetoni-runtime/',import.meta.url)),
      env:{...process.env,LD_LIBRARY_PATH:mobile},stdio:['pipe','pipe','inherit']
    })
  }
  if(process.platform==='darwin'){
    return spawn(fileURLToPath(new URL('../../../out/jetoni-macos/JetoniEngine',import.meta.url)),
      [],{stdio:['pipe','pipe','inherit']})
  }
  let dir,exe
  const cleanup=()=>{
    if(!dir)return
    try{unlinkSync(exe)}catch{}
    try{rmdirSync(dir)}catch{}
  }
  try{
    if(isSea()){
      const binary=Buffer.from(getAsset('jetoni/JetoniEngine.exe'))
      dir=mkdtempSync(join(tmpdir(),'LANcade-Game-'))
      exe=join(dir,'JetoniEngine.exe')
      writeFileSync(exe,binary,{flag:'wx'})
    }else exe=process.argv.includes('--handheld')&&process.env.LANCADE_TEST_JETONI||
      fileURLToPath(new URL('../../../jetoni/JetoniEngine.exe',import.meta.url))
    const worker=spawn(exe,[],{windowsHide:true,stdio:['pipe','pipe','ignore']})
    worker.once('close',cleanup)
    return worker
  }catch(err){cleanup();throw err}
}

const allowed=new Set(['idle','state','join','drop','auto','lane','tray','attack','spin','buy','beg','loan','give','ok','no','counter','demo','remove','regroup','lobby','configure','start','ready','restart','quit','addBot','removeBot','fillBots','clearBots','botLevel'])
const numbers=['round','lane','tray','sum','rate','target','id','level','minutes','startCash']
function command(raw){
  if(raw.length>1024)return
  let msg
  try{msg=JSON.parse(raw.toString())}catch{return}
  if(!msg||!allowed.has(msg.cmd))return
  const input={cmd:msg.cmd}
  if(['start','lobby','configure'].includes(msg.cmd)&&typeof msg.rubberBand==='boolean')input.rubberBand=msg.rubberBand
  for(const k of numbers){
    if(msg[k]===undefined)continue
    if(!Number.isInteger(msg[k])||msg[k]<-1||msg[k]>2147483647)return
    input[k]=msg[k]
  }
  if(msg.cmd==='buy'&&typeof msg.item==='string'&&/^[a-z]{1,14}$/.test(msg.item))input.item=msg.item
  if((msg.cmd==='remove'||msg.cmd==='removeBot'||msg.cmd==='botLevel')&&typeof msg.name==='string'&&msg.name.length<=64)input.name=msg.name
  const action={input,ack:Number.isSafeInteger(msg.idRequest)?msg.idRequest:null}
  if(input.cmd==='tray'&&msg.trayAck===true)action.trayAck=true
  return action
}

export function createGame({beforeStart,beforePractice,onStart,onAbort,host,onEnd,onChange,session=false,onResult,onSingleResult}){
  const podium=new Presentation(session)
  const finalFrames=new Map()
  function publish(){
    for(const [ws,frame] of finalFrames)if(ws.readyState===1)ws.send(JSON.stringify({...frame,report:podium.snapshot()}))
  }
  function beginReport(players){
    if(!podium.active)podium.begin(players.length,honors(players,[
      ['inserted','Dauerspieler','Meiste Einwürfe'],['netGifts','Glückspilz','Höchster Geschenküberschuss']
    ]),publish)
  }
  const worker=launch()
  const debugRequests=new Map()
  function debugState(input){
    return new Promise(resolve=>{
      const channel=++serial
      const timer=setTimeout(()=>{debugRequests.delete(channel);resolve(null)},1500).unref()
      debugRequests.set(channel,data=>{clearTimeout(timer);debugRequests.delete(channel);resolve(data)})
      post({op:'debug',channel,input})
    })
  }
  const channels=new Map(),clients=new Map()
  let serial=0,stopped=false,exited=false,received=false,reported=false,practice=false
  let status={phase:'lobby',count:1,names:[host.name],portraitKeys:[host.portraitKey],max:12,spectate:false,training:!session,needsBot:session}
  function close(){
    podium.stop()
    if(stopped)return
    stopped=true
    for(const done of debugRequests.values())done(null)
    clearTimeout(deadline)
    for(const ws of channels.values())ws.close(4001)
    clients.clear();channels.clear()
    if(!worker.stdin.destroyed&&!worker.stdin.writableEnded)worker.stdin.end()
    if(!exited)setTimeout(()=>{if(!exited)worker.kill()},1500).unref()
  }
  function finish(error){
    if(stopped)return
    close()
    onEnd?.(error)
  }
  const fail=()=>finish('Jetoni Wars wurde unterbrochen. Bitte öffne das Spiel erneut.')
  const deadline=setTimeout(fail,15000).unref()
  worker.on('error',fail)
  worker.stdin.on('error',fail)
  worker.once('close',()=>{exited=true;fail()})
  const lines=createInterface({input:worker.stdout,crlfDelay:Infinity})
  lines.on('error',fail)
  lines.on('line',line=>{
    if(stopped)return
    if(line==='Q')return finish()
    const space=line.indexOf(' '), key=line.slice(0,space), payload=line.slice(space+1)
    if(key==='D'){
      let data
      try{data=JSON.parse(payload)}catch{return fail()}
      debugRequests.get(data.channel)?.(data)
      return
    }
    if(key==='B'){
      let ids
      try{ids=JSON.parse(payload)}catch{return fail()}
      podium.stop();finalFrames.clear()
      reported=false
      practice=!session&&ids.length===1
      if(!practice)onStart?.(ids)
      return
    }
    if(key==='S'){
      const wasRunning=status.phase==='running'
      try{status=JSON.parse(payload)}catch{return fail()}
      if(wasRunning&&status.phase==='lobby'&&!practice)onAbort?.()
      if(!received){received=true;clearTimeout(deadline)}
      onChange?.()
      return
    }
    // The private worker supplies lobby IDs after settling all debts.
    // Never forward this record to a browser or expose it via status().
    if(key==='R'){
      if(reported||practice)return
      let data
      try{data=JSON.parse(payload)}catch{return fail()}
      const {reportRows,...result}=data
      reported=true
      const dnfIds=result.participants.filter(id=>!clients.has(id))
      if(dnfIds.length)result.dnfIds=dnfIds
      if(session){
        if(reportRows)beginReport(reportRows)
        onResult?.(result)
      }
      else onSingleResult?.(result)
      return
    }
    const ws=channels.get(Number(key))
    if(ws?.readyState!==1)return
    // Close slow connections instead of silently losing financial events.
    if(ws.bufferedAmount>512*1024)return ws.terminate()
    if(payload.includes('"mode":"done"')){
      const frame=JSON.parse(payload)
      if(frame.players){
        beginReport(frame.players)
        finalFrames.set(ws,frame)
        ws.send(JSON.stringify({...frame,report:podium.snapshot()}))
        return
      }
    }else if(finalFrames.size){podium.stop();finalFrames.clear()}
    ws.send(payload)
  })
  function post(message){
    if(stopped||worker.stdin.destroyed)return
    if(worker.stdin.writableLength>512*1024)return fail()
    worker.stdin.write(JSON.stringify(message)+'\n')
  }
  post({op:'init',botNames:shuffledBotNames(),id:host.id,name:host.name,portraitKey:host.portraitKey,session})
  function watch(ws){
    if(stopped||channels.size>=64)return ws.close(4001)
    const channel=++serial,id=(ws.tv?'tv-':'viewer-')+channel
    channels.set(channel,ws)
    post({op:'watch',id,channel})
    ws.once('close',()=>{
      finalFrames.delete(ws)
      channels.delete(channel)
      post({op:'disconnect',id,channel})
    })
  }
  function connect(ws,{id,name,portraitKey}){
    if(stopped||(!clients.has(id)&&clients.size>=32))return ws.close(4001)
    const old=clients.get(id)
    if(old){channels.get(old)?.close(4002);channels.delete(old)}
    const channel=++serial
    clients.set(id,channel);channels.set(channel,ws)
    post({op:'connect',id,name,channel,portraitKey})
    let at=performance.now(),count=0
    ws.on('message',raw=>{
      if(clients.get(id)!==channel||ws.readyState!==1)return
      const now=performance.now()
      if(now-at>=1000){count=0;at=now}
      if(++count>100)return ws.terminate()
      const finalFrame=finalFrames.get(ws)
      if(finalFrame&&raw.length<=1024){
        let msg
        try{msg=JSON.parse(raw.toString())}catch{return}
        if(['nextAward','skipReport','finishReport'].includes(msg?.type)){
          const player=finalFrame.players.find(p=>p.id===finalFrame.me)
          podium.handle(msg,id===host.id,!finalFrame.watch&&!!player&&!player.left)
          return
        }
      }
      const action=command(raw)
      if(id===host.id&&action?.input.cmd==='start'){
        const start=readyIds=>post({op:'command',id,channel,...action,readyIds})
        // Solo games stay local. The worker rechecks that no human joined
        // between this readiness check and the actual start.
        if(!session&&status.replaceable&&clients.size===1&&beforePractice)
          return beforePractice(ws,()=>start([host.id]))
        if(beforeStart)return beforeStart(ws,start)
      }
      if(action)post({op:'command',id,channel,...action})
    })
    ws.once('close',()=>{
      finalFrames.delete(ws)
      if(clients.get(id)!==channel)return
      channels.delete(channel);clients.delete(id)
      post({op:'disconnect',id,channel})
    })
  }
  function leave({id}){
    const channel=clients.get(id)
    if(channel){channels.get(channel)?.close(4004);channels.delete(channel);clients.delete(id)}
    post({op:'leave',id})
  }
  function updateUser({id,name}){post({op:'profile',id,name})}
  function returnToLobby(){
    post({op:'backToRoom',id:host.id})
  }
  return {returnToLobby,debugState,leaderChanged:()=>post({op:"leader",id:host.id}),presentationDone:podium.finished,status:()=>status,watch,connect,leave,close,updateUser}
}

