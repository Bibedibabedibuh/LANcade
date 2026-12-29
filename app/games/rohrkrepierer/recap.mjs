import {HZ,TELEPORT,NUKE,STRIKE} from '../../public/rohrkrepierer/rules.js'

// Only the latest launch can produce a comparison. Descendants inherit
// salvo even when their own id changes or they detonate a supply crate.
export function launch(p,b){
  b.salvo=b.id
  p.comparison=null
  p.salvo=b.w===TELEPORT?null:{id:b.id,w:b.w,angle:b.angle,power:b.power,origin:p.x,fromY:p.y,contacts:[]}
}

export function contact(g,b){
  const s=g.players[b.owner].salvo
  if(!s||s.id!==b.salvo)return
  if(b.id===s.id)s.main={x:b.x,y:b.y}
  else s.contacts.push({x:b.x,y:b.y})
}

export function finishSalvo(g,p){
  const s=p.salvo??p.comparison
  if(!s)return
  if(Math.hypot(p.x-s.origin,p.y-s.fromY)>=g.L/2)s.moved=true
  if(p.comparison){
    if(g.tick-s.t>=10*HZ)p.comparison=null
    return
  }
  if(g.shots.some(b=>b.salvo===s.id)||g.zones.some(z=>z.salvo===s.id&&(z.w===STRIKE||z.w===NUKE)))return
  p.salvo=null
  const {main,contacts,...info}=s
  const point=main??contacts.sort((a,b)=>a.x-b.x)[Math.floor(contacts.length/2)]
  if(!point)return
  const kind=main?(contacts.length||s.w===5||s.w===STRIKE||s.w===NUKE?'main':undefined):'middle'
  p.comparison={...info,...point,kind,t:g.tick}
}

// Record only HP actually lost, in the same order as shield and HP
// consumption. Scoring uses its own rules, including overkill and assists.
export function loss(p,t,n,by,w){
  if(!n)return
  if(p.loss?.t!==t)p.loss={t,causes:[]}
  const list=p.loss.causes,prev=list.at(-1)
  if(prev&&prev.by===by&&prev.w===w)prev.n+=n
  else list.push({by,w,n})
}
export function knockout(p,t,killer,sudden){
  const list=p.loss?.t===t?p.loss.causes:[]
  p.lastKO={t,causes:list.slice(-2),rest:list.slice(0,-2).reduce((sum,c)=>sum+c.n,0),
    credit:sudden?undefined:killer?.slot??p.slot}
  p.salvo=p.comparison=null
}
