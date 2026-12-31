// Adapters expose the game's already decoded public spectator state. Never
// substitute the subject for the local player or change input ownership.
const number=n=>Number.isFinite(n)?n:0
const score=p=>number(p.score??p.pts??p.points??p.distance??p.total??p.kills??p.damage??p.hits??p.body?.length)
const key=p=>p.id??p.slot??p.name
const rank=p=>p.rank>0?p.rank:999
function active(game,p){
  if(p.dnf||p.quit||p.eliminated||p.online===false||p.dead||p.alive===false)return false
  switch(game){
    case 'motocross':return p.finish==null&&p.out==null
    case 'kart95':return p.finish==null&&p.duelAge==null
    case 'vectorfall':return p.exit==null
    case 'cableclash':return p.body?.length>0
    case 'rtminigolf':return !p.done
    case 'galopp':return p.finishAt==null
    case 'dagebaem':return p.hp>0
    case 'jetoni':return !p.broke
    case 'triggerfriends':return p.x!=null
    default:return !p.out&&p.outAt==null&&p.finish==null
  }
}
function action(game,p,old,state){
  const gain=old&&score(p)>old.score
  const pass=old&&rank(p)<old.rank
  if(p.critical||p.incoming||p.warning)return 9
  if(p.id!=null&&state.lastHit?.playerId===p.id&&gain)return 10
  if(old&&p.kills>old.kills)return 10
  if(game==='rtminigolf'&&p.rolling)return 8
  if(game==='galopp'&&state.players.some(q=>{
    const gap=q.distance-p.distance
    return gap>0&&gap<12&&p.speed>q.speed&&gap/(p.speed-q.speed)<3
  }))return 8
  if(game==='kart95'&&state.duelId===p.id)return 6
  if(game==='triggerfriends'&&state.players.some(q=>q.alive&&q!==p&&
    (p.team==null||p.team!==q.team)&&Math.hypot(p.x-q.x,p.y-q.y)<5))return 7
  if(game==='kickring'&&state.ballOwner===p.slot)return gain?10:7
  if(game==='toyboxtnt'&&state.bombs?.some(b=>Math.hypot(b.x-p.x,b.y-p.y)<2.5))return 8
  if(game==='dagebaem'&&old&&p.hp<old.hp)return 8
  if(game==='aimgott'&&p.aim)return gain?10:4
  if(game==='tauziehen'&&old&&p.hits>old.hits)return 7
  if(pass)return rank(p)===1?10:8
  return gain?3:0
}

export function shots(game){
  let current,cut=-Infinity,previous=new Map(),round
  const last=new Map()
  return (s,now)=>{
    const all=s.players??[]
    const ranked=all.slice().sort((a,b)=>Number(!!a.dnf)-Number(!!b.dnf)||rank(a)-rank(b)||score(b)-score(a))
    const live=ranked.filter(p=>active(game,p))
    if(!live.length)return {ranked}
    if(round!==s.round){current=undefined;previous.clear();last.clear();round=s.round}
    const interest=new Map(live.map(p=>[p,action(game,p,previous.get(key(p)),s)]))
    previous=new Map(live.map(p=>[key(p),{score:score(p),rank:rank(p),hp:p.hp,kills:p.kills,hits:p.hits}]))
    let p=live.find(q=>key(q)===current)
    const candidates=live.filter(q=>q!==p)
    const weight=q=>interest.get(q)+(now-(last.get(key(q))??-60000)>30000?2:0)
    candidates.sort((a,b)=>weight(b)-weight(a)||(last.get(key(a))??-1)-(last.get(key(b))??-1))
    const next=candidates[0]
    const age=now-cut
    if(!p||next&&(age>=11000||age>=8000&&interest.get(next)>=3||age>=4000&&interest.get(next)>=8)){
      p=next||live[0]
      cut=now
      current=key(p)
      last.set(current,now)
    }
    const rival=live.filter(q=>q!==p).sort((a,b)=>Math.abs(score(a)-score(p))-Math.abs(score(b)-score(p)))[0]
    return {p,rival,ranked}
  }
}

function insetView(inset,view){
  inset.hidden=!view
  if(!view)return
  const {canvas,x=.5,y=.5,fraction=1,title}=view
  if(!canvas?.width||!canvas.height||!isFinite(x+y)){inset.hidden=true;return}
  const out=inset.firstElementChild
  const w=canvas.width*fraction,h=canvas.height*fraction
  const left=Math.max(0,Math.min(canvas.width-w,x*canvas.width-w/2))
  const top=Math.max(0,Math.min(canvas.height-h,y*canvas.height-h/2))
  if(out.width!==Math.round(320*w/h)||out.height!==320){
    out.width=Math.round(320*w/h)
    out.height=320
  }
  out.getContext('2d').drawImage(canvas,left,top,w,h,0,0,out.width,out.height)
  if(inset.lastElementChild.textContent!==title)inset.lastElementChild.textContent=title
}

export function director(game,read,follow,focus,inset){
  const choose=shots(game)
  let last
  return now=>{
    const state=read()
    if(!state?.players?.length)return
    const {p,rival,ranked}=choose(state,now)
    const subject=state.subject??p
    if(subject)follow?.(subject,key(subject)!==last)
    last=subject&&key(subject)
    focus(subject,ranked.slice(0,4))
    insetView(inset,subject&&state.detail?.(subject,rival))
  }
}
