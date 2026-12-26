import {waveAt} from './survival.mjs'
import {elapsed,teams,standings} from '../../public/triggerfriends/modes.js'
import {compare,dist,clear,weapons} from '../../public/triggerfriends/rules.js'

// Earshot is computed once, before the next simulation step. A cue contains
// neither the position nor an actor ID. Occluded shots share one generic sample.
const ranges={step:4,slide:7,door:8,load:3,shot:13,burst:19,break:10,snap:6}
export function listen(s,e){
  const max=ranges[e.kind]
  if(!max)return
  for(const p of s.players){
    if(!p.alive||p.level!=null)continue
    const d=dist(e,p)
    if(d>max)continue
    const muffled=d>.1&&!clear(s.blocks,p,e)
    if(muffled&&d>max*.68)continue
    const pan=Math.abs(e.x-p.x)<Math.max(.7,d*.3)?0:Math.sign(e.x-p.x)
    const band=d<1?0:d<max*.48?1:2
    p.cues.push([e.id,e.t,e.kind,pan,band,+muffled])
  }
}

export function eliminated(s,p,killer,q){
  const self=p===killer
  p.cause={k:q.k,bounce:!!q.bounce,self}
  if(!self){killer.duels[p.slot]++;killer.lastKill={t:s.t,k:q.k}}
  if(!self&&killer.kills===s.target)s.decisions.push({id:killer.id,k:q.k})
}

// Decide only after simultaneous deaths, using the same ordering as the final table.
export function updateLead(s){
  const [first,second]=s.players.filter(p=>!p.dnf).sort(compare)
  if(!second||!compare(first,second)){s.lead=null;return}
  if(s.lead?.id!==first.id)s.lead={id:first.id,shot:first.lastKill?.t===s.t?first.lastKill:null}
}
export function series(){
  let key='',wins=[],previous=[],record=[]
  return s=>{
    const roster=JSON.stringify([s.mode,s.lives,s.players.map(p=>[p.id,p.level,p.team])])
    if(key!==roster||s.players.some(p=>p.dnf)){
      key='';wins=[];previous=[];record=[]
    }
    const before=previous
    previous=s.players.map(p=>({kills:p.kills,duels:[...p.duels]}))
    s.players.forEach((p,i)=>{
      wins[i]=(wins[i]||0)+Number(p.rank===1)
      const rival=s.players.filter(q=>q!==p&&!q.dnf&&(q.duels[i]||p.duels[q.slot]))
        .sort((a,b)=>b.duels[i]-a.duels[i]||p.duels[b.slot]-p.duels[a.slot])[0]
      const lines=[]
      if(rival){
        const j=rival.slot
        const score=p.duels[j]+' zu '+rival.duels[i]
        const last=before.length?' (vorher '+before[i].duels[j]+' zu '+before[j].duels[i]+')':''
        lines.push((rival.duels[i]>p.duels[j]?'Rivale ':'Gegen ')+rival.name+' · '+score+last)
      }
      record[i]=Math.max(record[i]||0,p.kills)
      if(before.length){
        const delta=p.kills-before[i].kills
        lines.push((delta>0?'+':'')+delta+' Abschüsse zur Vorrunde · Bestwert '+record[i])
      }
      p.recap=lines
    })
    if(s.mode!==2)s.wins=[...wins]
    key=s.players.some(p=>p.dnf)?'':roster
  }
}

export function verdict(s){
  if(s.mode===2)return 'Welle '+waveAt(s.t,s.waveSeconds)+' · '+elapsed(s.t)+' überlebt · '+s.players.reduce((n,p)=>n+p.kills,0)+' Zombies besiegt'
  if(s.teamPlay||s.mode===1){
    const sides=standings(s),winner=sides[0]
    if(!winner||sides[1]?.members[0].rank===1)return 'Unentschieden'
    const title=s.teamPlay?'Team '+teams[winner.team]:winner.members[0].name
    return title+' gewinnt · '+(s.mode===1?winner.lives+' Leben übrig':winner.score+' Punkte')
  }
  const names=s.decisions.map(d=>s.players.find(p=>p.id===d.id).name+' · '+weapons[d.k].name)
  if(names.length)return s.target+'. Abschuss · '+names.join(' / ')
  const shot=s.lead?.shot
  if(shot&&s.places[0]?.length===1&&s.places[0][0]===s.lead.id)
    return 'Führung übernommen mit '+weapons[shot.k].name+' nach '+Math.floor(shot.t/60)+' s'
  return s.players.filter(p=>!p.dnf).length>=2?'Zeit abgelaufen':'Runde beendet'
}
