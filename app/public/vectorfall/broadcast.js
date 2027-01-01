import {number,liveries} from './art.js'

export {director} from './direction.js'

// Dim the single live canvas. Change pilot only on a fully dark frame,
// and reverse from the current opacity if the selection changes again.
export function cameraFade(canvas){
  let dark=0,last=null
  function reset(){
    dark=0;last=null
    canvas.style.opacity=''
  }
  function select(players,previous,target,now,reduced,angleChange=false){
    const switching=previous!=null&&(previous.id!==target.id||angleChange)
    if(!switching&&last==null)return target
    const dt=last==null?0:Math.max(0,now-last)
    last=now
    dark=switching?Math.min(1,dark+dt/(reduced?60:120)):Math.max(0,dark-dt/(reduced?80:160))
    if(!switching&&dark===0){reset();return target}
    canvas.style.opacity=String(1-dark*dark*(3-2*dark))
    if(switching&&dark<1)return players.find(q=>q.id===previous.id)??previous
    return target
  }
  return {select,reset,get covered(){return dark===1}}
}

export function tip(p,tr){
  switch(p.reason){
    case 'lane':return tr('Auf die freie Spur wechseln','Move to an open lane')
    case 'drone':return tr('Der Drohne seitlich ausweichen','Dodge the drone sideways')
    case 'height':return tr('Mit Magnetic Lift überspringen','Jump with Magnetic Lift')
    case 'release':return tr('Absenken lösen und springen','Release compression and jump')
    case 'late':return tr('Sprung früher beginnen','Jump earlier')
    case 'early':return tr('Sprung später beginnen','Jump later')
    case 'airborne':return tr('Vor der Durchfahrt landen','Land before passing underneath')
    case 'compress':return tr('Absenken bis zur Durchfahrt halten','Hold compression until clear')
    default:return ''
  }
}
function outcome(event,ownAttack,tr){
  const name=event.kind===4?tr('Drohne','Drone'):tr('Impuls','Pulse')
  switch(event.outcome){
    case 'blocked':return ownAttack?name+tr(' abgewehrt',' blocked'):tr('Abgewehrt · ','Blocked · ')+name
    case 'dodged':return ownAttack?tr('Drohne verfehlt','Drone missed'):tr('Drohne ausgewichen','Drone dodged')
    case 'protected':return tr('Trefferschutz aktiv','Hit protection active')
    case 'hit':return ownAttack?tr('Drohne trifft','Drone hit'):tr('Drohnentreffer','Drone impact')
    case 'pulse':return (ownAttack?tr('Ziel','Target'):name)+' · −'+event.amount+tr(' Energie',' energy')
  }
}
export function feedback(p,t,tr){
  if(t<0)return ''
  if(p.exit!=null)return tip(p,tr)
  if(p.threat)return ''
  const event=(p.strike?.at??-1)>(p.defence?.at??-1)?p.strike:p.defence
  if(event&&t-event.at<80)return outcome(event,event===p.strike,tr)
  if(p.immune>t)return tr('Schild verbraucht','Shield spent')
  if(t-p.nearAt<52)return tr('Knapp geschafft!','Close call!')
  return ''
}

export function duelHud(el,pilots,live,active,duel,tr){
  const bar=el.parentElement
  const key=duel?JSON.stringify([active,...live.map(p=>[p.id,p.name,p.shield,p.profileColor])]):''
  if(bar.dataset.duel===key)return
  bar.dataset.duel=key
  bar.classList.toggle('duel',duel)
  pilots.hidden=duel
  if(!duel)return
  el.replaceChildren()
  for(const [i,p] of live.entries()){
    if(i)el.append(document.createTextNode(' × '))
    const row=document.createElement('span'),name=document.createElement('b'),shield=document.createElement('i')
    const color=p.profileColor||liveries[p.slot]
    row.style.setProperty('--pilot',color)
    bar.parentElement.style.setProperty(i?'--duel-b':'--duel-a',color)
    row.className='vf-finalist'+(p.id===active?' selected':'')
    name.textContent=number(p.slot)+' '+p.name
    shield.textContent=p.shield?'◆':'◇'
    shield.title=p.shield?tr('Schild','Shield'):tr('Offen','Exposed')
    row.append(name,shield);el.append(row)
  }
}
