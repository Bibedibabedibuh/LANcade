import {dist,RATE} from '../../public/triggerfriends/rules.js'

// Radio has a separate clock per team and never consumes gameplay randomness.
// A short reply can follow an opening line. Stale reports are discarded.
const variants={
  contact:['contact','contact2','engaging'],down:['down','down2','down3'],
  help:['help','help2','takingFire'],blind:['blind','blind2'],disarm:['disarm','disarm2'],
  time:['time','time2'],hostages:['hostages','watch'],many:['many','swarm'],
  ack:['ack','ack2','ack3'],cover:['cover','cover2'],nice:['nice','nice2']
}
const urgent=new Set(['plantA','plantB','disarm','blind','help','time','picked','escort'])
const priority=topic=>urgent.has(topic)?3:['contact','carrier','sniper','many','last'].includes(topic)?2:1
const alive=p=>p.alive&&!p.dnf
const speaker=p=>p.level!=null&&p.team!=null&&alive(p)
const teammates=(s,p)=>s.players.filter(q=>q!==p&&q.team===p.team&&alive(q))

export function initComms(s){
  if(!s.teamPlay&&s.mode!==2)return
  s.comms=[0,1].map(team=>({
    team,next:0,count:0,repeat:new Map(),line:null,reply:null,waiting:null,
    bots:s.players.filter(p=>p.team===team&&p.level!=null)
  }))
}
export function report(s,p,topic){
  if(!s.comms||!speaker(p))return
  const c=s.comms[p.team],rank=priority(topic)
  if(s.t<(c.repeat.get(topic)??0)||c.waiting?.rank>=rank)return
  c.waiting={p,topic,rank,until:s.t+(topic==='escort'?3*RATE:RATE)}
}
export function contact(s,p,foes,q=foes[0]){
  if(!s.comms||!q)return
  if(foes.length>=3)report(s,p,'many')
  else if(s.mode===3&&q.id===s.carrier)report(s,p,'carrier')
  else if(s.mode>=3&&[5,17].includes(q.guns[q.slot].k))report(s,p,'sniper')
  else report(s,p,'contact')
}
function transmit(s,c,p,topic,reply=false){
  const pool=variants[topic]??[topic]
  const key=pool[(s.seed+(s.round||0)+c.count++)%pool.length]
  c.line={at:s.t,id:p.id,key}
  c.next=s.t+RATE*(reply?4:6)
  c.repeat.set(topic,s.t+RATE*(urgent.has(topic)?6:10))
  c.reply=null
  if(reply||['blind','time','last','many'].includes(topic))return
  const response=topic==='down'?'nice':['help','plantA','plantB','disarm','escort'].includes(topic)?'cover':'ack'
  c.reply={at:s.t+2*RATE,from:p,response,topic}
}
function valid(s,p,topic){
  if(!speaker(p))return false
  if(topic==='plantA'||topic==='plantB')return p.work>0&&s.carrier===p.id
  if(topic==='disarm')return p.work>0&&s.planted
  if(topic==='escort')return s.civilians.some(q=>q.leader===p.id)
  if(topic==='picked')return s.carrier===p.id
  if(topic==='blind')return p.flash>s.t
  return true
}
function opening(s,c){
  const p=c.bots.find(speaker)
  if(!p)return
  if(s.mode===4)return report(s,p,p.role?'hostages':'rescue')
  if(s.mode!==3)return
  if(!p.role)return report(s,p,p.model%s.targets.length?'guardB':'guardA')
  const b=(s.seed+s.round)%s.targets.length
  const carrier=c.bots.find(q=>q.id===s.carrier)
  if(carrier)report(s,carrier,b?'carryB':'carryA')
  else if(!s.loose)report(s,p,b?'b':'a')
}

export function updateComms(s){
  if(!s.comms||s.phase!=='play'||s.t<0||s.mode>=3&&s.stage!=='live')return
  const elapsed=s.t-(s.liveAt||0)
  for(const c of s.comms){
    if(!c.bots.length)continue
    if(s.radio&&s.t-s.radio.t<2.5*RATE){
      c.reply=null;c.line=null
      if(c.waiting?.topic!=='escort')c.waiting=null
      continue
    }
    if(s.mode>=3&&elapsed===2.5*RATE&&!s.planted)opening(s,c)
    if(s.mode>=3&&s.until-s.t===10*RATE){
      const p=c.bots.find(speaker)
      if(p&&p.role===Number(s.mode===3&&!s.planted))report(s,p,'time')
    }
    const w=c.waiting
    if(w&&(s.t>w.until||!valid(s,w.p,w.topic)))c.waiting=null
    if(c.waiting&&(s.t>=c.next||w.rank===3&&s.t-(c.line?.at??-Infinity)>=2.25*RATE)){
      c.waiting=null
      if(teammates(s,w.p).length)transmit(s,c,w.p,w.topic)
    }else if(c.reply&&s.t>=c.reply.at){
      const {from,response,topic}=c.reply
      c.reply=null
      if(!valid(s,from,topic))continue
      const bots=c.bots.filter(q=>q!==from&&speaker(q)&&!(q.flash>s.t)&&!q.work)
      const other=bots.sort((a,b)=>dist(from,a)-dist(from,b))[0]
      if(other)transmit(s,c,other,response==='cover'&&dist(from,other)>7?'ack':response,true)
    }
  }
}

export function teamCall(s,viewer){
  const line=s.comms?.[viewer?.team]?.line
  if(!line||s.t-line.at>=2*RATE||s.phase!=='play'||s.mode>=3&&s.stage!=='live')return
  if(s.players.some(p=>p.id===line.id&&alive(p)))return line
}
