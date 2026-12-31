import {EventEmitter} from 'node:events'
import {randomUUID} from 'node:crypto'

// The programme is selected once on the host. A session always owns the screen.
export function programme({active,series,users},pin,current){
  if(series)return ['playing','result'].includes(series.phase)?series.list[series.round]:''
  if(pin&&active[pin])return pin
  const ids=Object.keys(active).filter(id=>users.some(p=>p.game===id&&!p.watching))
  const running=ids.filter(id=>active[id].phase==='running')
  if(running.length)return running.includes(current)?current:running[0]
  return ids.includes(current)&&active[current]?.phase==='finished'?current:ids.find(id=>active[id].phase==='lobby')??ids[0]??''
}

// One ordered stream per screen. Programme changes, arena, results and binary
// game packets share the same delay. Never drop a delta or split a cut.
function output(ws,seconds){
  const queue=[]
  let bytes=0,timer
  function flush(){
    timer=null
    while(queue.length){
      const item=queue[0],wait=item.at-performance.now()
      if(wait>0){timer=setTimeout(flush,Math.ceil(wait));return}
      queue.shift()
      bytes-=item.size
      if(ws.readyState===1)ws.send(item.data)
    }
  }
  ws.once('close',()=>{clearTimeout(timer);queue.length=0})
  return data=>{
    if(ws.readyState!==1)return
    if(!seconds)return ws.send(data)
    const size=typeof data==='string'?Buffer.byteLength(data):data.byteLength
    bytes+=size
    if(bytes>48*1024*1024||queue.length>=8192)return ws.close(4010,'TV buffer full')
    queue.push({data:typeof data==='string'?data:Buffer.from(data),size,at:performance.now()+seconds*1000})
    if(!timer)flush()
  }
}

export function television(rooms){
  const screens=new Set()
  let game='',delay=0,enabled=true,current=''
  const accepting=()=>enabled&&screens.size<12
  function detach(screen){
    const peer=screen.peer
    if(!peer)return
    screen.peer=null
    peer.room.audience.delete(peer)
    peer.readyState=3
    peer.emit('close')
  }
  function update(state){
    if(game&&!rooms.has(game))game=''
    current=programme(state,game,current)
    if(!screens.size)return
    const room=rooms.get(current)
    const {users,series}=state
    const status=state.active[current]
    const info=JSON.stringify({users,series,game:current,room:status&&{
      phase:status.phase,count:status.count,max:status.max,ready:status.ready,names:status.names,
      leaderId:status.leaderId,playerIds:status.playerIds,portraitKeys:status.portraitKeys
    },delay})
    for(const screen of screens){
      const {ws,send}=screen
      if(ws.readyState!==1)continue
      const cut=screen.peer?.room!==room||screen.game!==current
      if(!cut&&screen.info===info)continue
      screen.info=info
      screen.game=current
      if(cut)detach(screen)
      send('@'+JSON.stringify({type:'programme',cut,data:JSON.parse(info)}))
      if(!room||!cut)continue
      const peer=screen.peer=new EventEmitter()
      Object.assign(peer,{room,tv:true,readyState:1,send(data){
        if(screen.peer===peer)send(data)
      },close(){if(screen.peer===peer)ws.close(4011,'TV reconnect')}})
      Object.defineProperty(peer,'bufferedAmount',{get:()=>ws.bufferedAmount})
      room.audience.set(peer,null)
      room.watch(peer,{id:randomUUID(),name:'LANcade TV',host:false,avatar:0})
    }
  }
  return {
    settings:()=>({enabled,game,delay,screens:screens.size}),
    accepting,
    configure(msg){
      if(typeof msg.enabled!=='boolean'||![0,5,10,20].includes(msg.delay)||
          msg.game!==''&&!rooms.has(msg.game))return
      game=msg.game
      if(delay!==msg.delay||enabled!==msg.enabled){
        delay=msg.delay
        enabled=msg.enabled
        for(const {ws} of screens)ws.close(4012,'TV settings')
      }
    },
    update,
    arena(json){
      if(!current)for(const screen of screens)if(screen.ws.bufferedAmount<32768)screen.send('@'+json)
    },
    remove(room){
      for(const screen of screens)if(screen.peer?.room===room)detach(screen)
    },
    connect(ws,refresh,arena){
      if(!enabled){ws.send('@{"type":"disabled"}');return ws.close(4013)}
      if(!accepting())return ws.close(4014)
      const screen={ws,send:output(ws,delay)}
      screens.add(screen)
      ws.send('@'+JSON.stringify({type:'buffer',delay}))
      ws.once('close',()=>{screens.delete(screen);detach(screen);refresh()})
      ws.on('message',raw=>{
        // Only spectator video requests can reach a game. No lobby, gameplay,
        // votes, chat, reactions or ceremony acknowledgements from a screen.
        if(!screen.peer||raw.length>256||!['jumpprix','castle'].includes(screen.game))return
        let m
        try{m=JSON.parse(raw)}catch{return}
        if(screen.game==='castle'?m?.type==='view'&&Number.isInteger(m.slot):
          m?.type==='view'&&typeof m.id==='string'||m?.type==='viewerFormat'&&typeof m.raw==='boolean')
          screen.peer.emit('message',raw)
      })
      refresh(true)
      if(!current)screen.send('@'+JSON.stringify(arena()))
    }
  }
}
