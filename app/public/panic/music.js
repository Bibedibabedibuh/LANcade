import {remixes} from './remixes.js'
import {remixScore} from './soundtrack.js'

// Shuffle a full set before repeating. The preview and the following round
// use the same choice. A pause, reconnect or change of board never redraws it.
export function playlist(random=Math.random){
  let queue=[],chosen,last,round,choice='random'
  function select(id){
    choice=id
    const fixed=remixes.find(song=>song.id===id)
    if(fixed){chosen=fixed;queue=[]}
    else{
      if(!queue.some(song=>song!==last))queue=remixes.slice()
      const pool=queue.filter(song=>song!==last)
      chosen=pool[Math.floor(random()*pool.length)]
      queue.splice(queue.indexOf(chosen),1)
    }
    return chosen
  }
  function prepare(){
    if(!chosen||choice==='random'&&chosen===last)select(choice)
    return chosen
  }
  function start(number){
    if(round!==number){
      last=prepare()
      round=number
    }
    return last
  }
  return {select,prepare,start}
}

export function dangerMusic(board,previous){
  if(board.danger)return true
  // Ignore barriers in flight. One extra row of headroom prevents flutter.
  const falling=new Set(board.motions.filter(m=>m.kind==='drop'||m.kind==='fall').flatMap(m=>m.indices))
  return [...board.cells.slice(0,previous?18:12)].some((id,i)=>id!=='0'&&!falling.has(i))
}
export function createMusic(ctx,song=remixes[0]){
  const score=remixScore(ctx,song)
  let playing=false,urgent=false,pulse=0,rescueId
  return function update(board,finale=false){
    if(!board){
      if(playing)score.stop()
      playing=false
      return
    }
    if(!playing)score.resume()
    playing=true
    const now=ctx.currentTime
    urgent=dangerMusic(board,urgent)
    if(!board.danger)pulse=0
    else if(now>=pulse){
      score.pulse(now)
      pulse=now+.52-.18*board.danger/board.grace
    }
    if(board.rescue&&board.rescue.id!==rescueId)score.rescue(now,board.rescue.close)
    rescueId=board.rescue?.id
    score.pump({urgent,finale,level:board.level,chain:board.chain})
  }
}

export function soundtrack(track,label,context){
  const list=playlist()
  const random=document.documentElement.lang==='en'?'Random':'Zufällig'
  track.replaceChildren(new Option(random,'random'),...remixes.map(s=>new Option(s.name,s.id)))
  let song=list.prepare(),preview,match,round,inMenu=true
  label.textContent=song.name
  function stopPreview(){
    preview?.stop()
    preview=null
  }
  function sync(){
    if(!inMenu||!window.lancadeRoomMusic||window.LANcadeAudio?.music===false)return stopPreview()
    const ctx=context()
    if(!ctx)return stopPreview()
    preview??=remixScore(ctx,song,ctx.destination,.65)
    preview.play()
  }
  function choose(s){
    if(s!==song)stopPreview()
    song=s
    label.textContent=song.name
  }
  track.onchange=()=>{
    choose(list.select(track.value))
    sync()
  }
  function phase(state){
    match?.(null)
    inMenu=state.phase==='waiting'
    if(inMenu){
      choose(list.prepare())
      sync()
    }else{
      stopPreview()
      if(round!==state.round){
        round=state.round
        match=null
        choose(list.start(round))
      }
    }
  }
  function update(board,finale){
    if(!board||window.LANcadeAudio?.music===false)return match?.(null)
    if(!match){
      const ctx=context()
      if(!ctx)return
      match=createMusic(ctx,song)
    }
    match(board,finale)
  }
  window.addEventListener('lancaderoommusic',sync)
  parent.addEventListener('lancadeaudiochange',sync)
  window.addEventListener('pagehide',()=>{
    parent.removeEventListener('lancadeaudiochange',sync)
    match?.(null)
    stopPreview()
  })
  sync()
  return {phase,update,sync,createScore:(ctx,bus)=>remixScore(ctx,song,bus)}
}
