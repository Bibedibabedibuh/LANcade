import {courseDrawMs,tracks,course,cupFor,packNames} from './track.js'
import {artImage,mapView} from './view.js'
import {portrait} from './selection.js'

function node(tag,cls,label){
  const el=document.createElement(tag)
  el.className=cls
  if(label!=null)el.textContent=label
  return el
}

export function canPick(state,id){
  const ballot=state.ballot
  return ballot?.winner===null&&ballot.entries.some(e=>e.id===id&&e.track==null&&!e.abstained)
}

// The host supplies the winning seat and the time left. The travelling
// highlight is cosmetic, so a reconnect cannot cause another draw.
export function voteScreen(box,s,id,end,openPicker,reduced){
  const {entries,winner}=s.ballot,collecting=winner==null
  const heading='Rennen '+s.ballot.raceNumber+' / '+s.settings.seriesCount
  const title=node('h2','',collecting?'Spielerwahl':'Streckenauslosung')
  const header=node('header','')
  const clock=node('strong','voteClock')
  header.append(node('span','',heading),title,clock)
  const grid=node('div','voteGrid'),footer=node('footer','')
  footer.setAttribute('role','status')
  const tickets=[],answered=entries.filter(e=>e.track!=null||e.abstained).length
  for(const entry of entries){
    if(entry.track==null)continue
    const player=s.players.find(p=>p.id===entry.id)
    const card=node('article','voteTicket')
    const name=node('strong','',player.name+(entry.id===id?' · Du':''))
    card.append(name)
    const track=tracks[entry.track],scene=node('div','voteScene')
    const canvas=node('canvas','landscape'),kart=node('canvas','voter'),map=node('canvas','outline')
    canvas.width=288;canvas.height=96
    kart.width=kart.height=80
    map.width=map.height=135
    scene.append(canvas,kart,map)
    portrait(kart,player.driver,player.skin)
    mapView(map.getContext('2d'),course(entry.track,s.settings.mirror))
    const bg=artImage(track.background)
    const paint=()=>canvas.getContext('2d').drawImage(bg,0,28,192,80,0,0,288,96)
    if(bg.naturalWidth)paint()
    else bg.addEventListener('load',paint,{once:true})
    card.append(scene,node('small','',packNames.get(cupFor(entry.track).pack)),node('b','',track.name))
    tickets.push(card)
    grid.append(card)
  }
  if(collecting&&answered<entries.length)grid.append(node('article','voteTicket waiting','Wahl läuft …'))
  grid.style.setProperty('--cols',Math.min(4,Math.max(1,Math.ceil(Math.sqrt(grid.childElementCount)))))
  if(collecting){
    if(canPick(s,id)){
      const button=node('button','', 'Strecke vorschlagen')
      button.id='nextCourse'
      button.onclick=()=>openPicker(s)
      footer.append(button)
    }else footer.textContent=entries.some(e=>e.id===id&&e.abstained)?'Du bist offen · Kein eigenes Los':'Warte auf die Auslosung …'
  }else if(!tickets.length){
    grid.append(node('strong','', 'Keine Vorschläge · Zufallsauswahl'))
  }
  box.classList.add('courseVote')
  box.replaceChildren(header,grid,footer)
  const winnerIndex=entries.slice(0,winner).filter(e=>e.track!=null).length
  const reveal=()=>{
    if(tickets.length){
      tickets[winnerIndex].classList.add('won')
      tickets[winnerIndex].scrollIntoView({block:'nearest'})
    }
    clock.textContent='Gewählt'
    footer.textContent=packNames.get(cupFor(s.nextTrack).pack)+' · '+tracks[s.nextTrack].name
  }
  const pickTitle=document.getElementById('pickCup')
  let previous,shown=false
  return ()=>{
    if(shown)return
    const left=Math.max(0,end-performance.now())
    if(collecting){
      const seconds=Math.ceil(left/1000)
      if(previous!==seconds){
        previous=seconds
        clock.textContent=answered+' / '+entries.length+' · '+seconds+' s'
      }
      const progress=heading+' · '+clock.textContent
      if(pickTitle.textContent!==progress)pickTitle.textContent=progress
      return
    }
    const t=Math.max(0,(courseDrawMs-left)/2700)
    if(t>=1||reduced||tickets.length<2){
      if(previous)previous.classList.remove('lit')
      shown=true
      reveal()
      return
    }
    const steps=tickets.length*Math.ceil(15/tickets.length)+winnerIndex
    const active=tickets[Math.floor(steps*(1-(1-t)**2))%tickets.length]
    if(previous!==active){
      previous?.classList.remove('lit')
      active.classList.add('lit')
      previous=active
    }
  }
}
