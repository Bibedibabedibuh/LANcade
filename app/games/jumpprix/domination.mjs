import {fps} from '../../public/jumpprix/machine.js'
import {approaches} from './approaches.mjs'
import {regular} from './regular.mjs'
import {ticks as clock,collectionLimit,allowance,compare,simultaneous,capturePoints,eventBonus} from '../../public/jumpprix/contest.js'
export {allowance}
import {areaFor,castles,houses,forts,awards} from '../../public/jumpprix/territories.js'

const minute=60*fps
const score=r=>r[189]+256*r[190]+65536*r[191]
const pick=(list,rng)=>list[Math.floor(rng()*list.length)]
const order=(list,rng)=>{
  const copy=list.slice()
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1))
    ;[copy[i],copy[j]]=[copy[j],copy[i]]
  }
  return copy
}
function ruleFor(id,rng){
  if(castles.includes(id)||forts.includes(id))return 'boss'
  if(id===42)return 'ride'
  if(id===21)return 'coins'
  if(id===62)return 'dragons'
  const pool=['speed','score','coins']
  if([42,66,34,41,39,13,15,62,55,78,81].includes(id))pool.push('dragons')
  if([41,39,66,15,28,13,55,76].includes(id))pool.push('combo')
  if([41,39,66,15,28,13,55,76,9,5,6].includes(id))pool.push('items')
  if([39,41,38,5,6,9,12,13,15,16,28,34,55,66,78,81].includes(id))pool.push('tape')
  return pick(pool,rng)
}
const profile=()=>({ticks:0,bonus:0,captures:0,longest:0,castles:0,peak:0,drop:1,deaths:0,personal:{},rivals:new Map(),improved:new Set(),failures:new Map(),missedExit:new Map()})
const strategies=['Entdecker','Jäger','Verteidiger','Opportunist','Rivale']
// Reliable first choices, not a whitelist. Rotate entrances after an
// unsuccessful run and allow a deliberate attempt outside this group.
const familiar=new Set([1,2,4,10,13,15,19,21,28,29,33,35,36,38,41,42,43,45,51,55,56,57,60,62,65,66,67,68,70,71,75,76,81,84,86,88,
  ...castles,...forts,5,6,16,17,34,39,47,58,59,61,73,74,80])
// Approximate the commitment before picking a long castle near the end.
// This only affects destination choice. Fades, misses and retries take extra time.
const travelTime=Object.fromEntries(Object.entries(approaches).map(([id,rooms])=>[
  id,rooms.reduce((sum,[,,moves])=>sum+moves.reduce((n,step)=>n+step[3],0),0)
]))
const keys=new Set([9,10,21,36,51,56,57,60,62,66,67,68,71,84,86,88,89,90])
const alternatives=new Set([4,15,19,35,45,65,...keys])
const pose=p=>({x:p.x,y:p.y,skin:p.skin,room:p.room,action:p.action,step:p.step,power:p.power,mounted:p.mounted,
  air:p.air,falling:p.falling,right:p.right,flight:p.flight,tongue:p.tongue})
export function domination(zone,{minutes,mode,events,count=1},rng=Math.random){
  const area=areaFor(zone,count),ids=area.ids,end=clock(minutes*60)
  const sites=Object.fromEntries(ids.map(id=>[id,{rule:mode==='speed'?'speed':ruleFor(id,rng)}]))
  const match={domination:true,ids,sites,minutes,count,end,seconds:minutes*60,history:[],done:false,event:null}
  const stats=new Map(),runs=new Map(),records=new Map(),plans=new Map()
  let t=0,nextEvent=clock(180),cycle=[],serial=0
  const get=id=>{if(!stats.has(id))stats.set(id,profile());return stats.get(id)}
  const owner=id=>sites[id].owner
  const announce=entry=>{
    match.history.unshift({...entry,n:++serial})
    match.history.length=Math.min(5,match.history.length)
  }
  function changeEvent(players){
    if(end-t<=clock(120)){
      if(match.event?.kind!=='final'){
        const targets=order(ids,rng).sort((a,b)=>Number(!!owner(b))-Number(!!owner(a))).slice(0,3)
        match.event={kind:'final',targets,until:end,bonus:30}
      }
      return
    }
    if(match.event?.until<=t)match.event=null
    if(!events||t<nextEvent)return
    nextEvent+=clock(180)
    if(!cycle.length)cycle=order(['rush','haunt','siege','bounty','border','stars'],rng)
    let kind=cycle.pop(),targets=[],bonus=20
    const leader=players.find(p=>p.rank===1)
    if(kind==='haunt'||kind==='siege'){
      targets=ids.filter(id=>(kind==='haunt'?houses:[...forts,...castles]).includes(id))
      bonus=25
    }else if(kind==='bounty'&&leader){
      targets=ids.filter(id=>owner(id)===leader.id)
    }else if(kind==='border'){
      const subset=area.selected.length>1?areaFor(pick(area.selected,rng)).ids:order(ids,rng).slice(0,3)
      targets=subset;bonus=15
    }else if(kind==='stars'){
      targets=order(ids,rng).slice(0,3)
    }
    if(!targets.length){kind='rush';targets=[pick(ids,rng)];bonus=20}
    match.event={kind,targets,bonus,until:Math.min(t+clock(90),end-clock(120)),leader:kind==='bounty'?leader?.id:undefined}
  }
  const arrivals=new Map()
  const creditFor=(run,s)=>run.owner===s.owner&&run.since===s.since?run.credit:0
  function collect(p,run){
    const {id}=run,s=sites[id],st=get(p.id)
    const result={value:run[s.rule]||0,time:t-run.start+1}
    const attempt={...result,credit:creditFor(run,s)}
    const report=p.lastFinish={id,t,attempt,reference:s.best,owner:s.owner}
    delete p.missed
    if(!st.personal[id]||compare(result,st.personal[id])<0)st.personal[id]=result
    p.personal=st.personal
    if(s.best&&compare(attempt,s.best)>=0){
      p.missed={id,t}
      report.status='miss'
      return
    }
    if(!arrivals.has(id))arrivals.set(id,[])
    arrivals.get(id).push({p,run,attempt,result,report})
  }
  function resolve(id,group){
    group.sort((a,b)=>simultaneous(a.attempt,b.attempt))
    const {p,run,attempt,result,report}=group[0]
    const tied=group.length>1&&!simultaneous(attempt,group[1].attempt)
    for(const entry of group){
      if(!tied&&entry===group[0])continue
      entry.report.status=simultaneous(entry.attempt,attempt)?'outpaced':'tie'
      entry.report.rival=attempt
    }
    if(tied)return
    if(group.length>1)report.rival=group[1].attempt
    const {value,time}=result,s=sites[id],st=get(p.id),old=s.owner,prev=s.best
    const own=old===p.id
    let points=0
    if(own){
      if((value>prev.value||time<=prev.time-clock(1))&&!st.improved.has(id)){
        st.improved.add(id);points=5
        p.improved=[...st.improved]
      }
    }else{
      // A captured site never becomes neutral again during this round.
      points=capturePoints(id,old)
      if(old){
        const lost=get(old)
        lost.longest=Math.max(lost.longest,t-s.since)
        const n=(st.rivals.get(old)||0)+1
        st.rivals.set(old,n);lost.rivals.set(p.id,n)
      }
      report.bonus=eventBonus(match.event,id,old,run.flawless)
      points+=report.bonus
      s.owner=p.id;s.since=t
      st.captures++
    }
    s.best=result
    report.status=own?'improved':'capture'
    report.points=points
    records.set(id,run.path)
    st.bonus+=points
    announce({id,player:p.id,old,points})
  }
  function failedAttempt(p,id){
    const st=get(p.id),plan=plans.get(p.id)
    st.failures.set(id,(st.failures.get(id)||0)+1)
    if(plan?.id===id&&alternatives.has(id)&&plan.goal!=='supply')
      st.missedExit.set(id,plan.goal)
  }
  function observe(p,a,b,delta,players){
    let run=runs.get(p.id)
    const id=p.level,site=sites[id]
    if(p.scene==='map'){
      if(run&&!run.done&&p.difficulty!=null)failedAttempt(p,run.id)
      runs.delete(p.id);delete p.run;delete p.ghost
      return
    }
    if(!site)return
    if(p.scene==='level'&&(!run||run.id!==id)){
      const credit=allowance(t,site,p,players.length)
      run={id,start:t,owner:site.owner,since:site.since,credit,coins:0,dragons:0,score:0,items:0,combo:0,tape:0,
        path:[],flawless:true,seen:new Set(),rooms:new Map(),initial:score(b)}
      runs.set(p.id,run)
      if(plans.has(p.id))plans.get(p.id).entered=true
    }
    if(!run||run.done||run.id!==id)return
    if(b[33]===9||b[21]<a[21]&&b[21]!==255&&p.scene==='level'){
      const st=get(p.id)
      st.deaths++
      failedAttempt(p,id)
      run.done=true;delete p.run;delete p.ghost;return
    }
    // retry_course restarts through mode 15, often at the same room address.
    // Start a new visit without losing the previous best for this room.
    if(a[0]===20&&b[0]===15){
      run.flawless=false
      run.room=undefined
    }
    if(b[198])run.flawless=false
    if(p.scene==='level'){
      if(a[7]&&!b[7]||a[23]&&!b[23])run.flawless=false
      const elapsed=t-run.start
      if(elapsed%4===0&&elapsed<clock(600))run.path.push(pose(p))
      const ghost=records.get(id)?.[Math.floor(elapsed/4)]
      if(ghost&&ghost.room===p.room&&site.owner!==p.id)p.ghost=ghost
      else delete p.ghost
      // Like the other disciplines, compare the primary value before time.
      // A finish on foot is valid, but cannot beat a mounted finish.
      run.ride=Number(!!p.mounted)
      const plan=plans.get(p.id)
      if(plan?.next&&plan.id===id)plan.equipped=id===21?p.power===2:p.mounted
      const collecting=elapsed<=collectionLimit
      if(collecting){
        run.score=Math.max(run.score,(score(b)-run.initial)*10)
        run.combo=Math.max(run.combo,b[192]||0,b[25]||0)
        run.dragons=Math.min(5,run.dragons+(delta.dragons||0))
        // A reloaded room may respawn coins. Only count its best single visit.
        if(run.room!==p.room){run.room=p.room;run.visit=0}
        if(delta.coins){
          const previous=run.rooms.get(p.room)||0
          run.visit+=delta.coins
          if(run.visit>previous){run.coins+=run.visit-previous;run.rooms.set(p.room,run.visit)}
        }
      }
      if(collecting&&(delta.fire||delta.feather||delta.superstar||delta.yoshi||!a[7]&&b[7]===1)){
        const key=[p.room,p.x>>4,p.y>>4,p.power,p.mounted].join('/')
        if(!run.seen.has(key)){run.items++;run.seen.add(key)}
      }
      if(delta.exit)run.tape=Math.max(0,Math.min(50,(b[193]||0)-(a[193]||0)))||Math.max(0,Math.min(50,Math.round((192-(p.y-p.cy+32))/3)))
      p.run={id,start:run.start,flawless:run.flawless,credit:creditFor(run,site),value:run[site.rule]||0}
    }
    if(delta.exit||[1,2].includes(b[194])&&b[194]!==a[194]&&b[0]!==14){
      get(p.id).missedExit.delete(id)
      run.done=true;collect(p,run);delete p.run;delete p.ghost
    }
  }
  function standings(players){
    for(const p of players){
      const st=get(p.id),held=ids.filter(id=>owner(id)===p.id)
      p.held=held.length
      p.income=held.length*10
      st.peak=Math.max(st.peak,p.income)
      st.castles=held.filter(id=>castles.includes(id)).length
      for(const id of held)st.longest=Math.max(st.longest,t-sites[id].since)
      p.points=st.bonus+Math.floor(st.ticks*10/minute)
      p.forecast=st.bonus+Math.floor((st.ticks+(end-t)*p.held)*10/minute)
      p.captures=st.captures
    }
    for(const p of players){
      p.rank=1+players.filter(q=>q.points>p.points).length
      p.projected=1+players.filter(q=>q.forecast>p.forecast).length
      get(p.id).drop=Math.max(get(p.id).drop,p.rank)
    }
  }
  function finish(players){
    const earned=players.map(p=>{
      const s=get(p.id)
      return {p,king:p.points,speed:ids.filter(id=>owner(id)===p.id&&['speed','boss','ride'].includes(sites[id].rule)).length,
        captures:s.captures,defense:s.longest,castle:s.castles,income:s.peak,comeback:s.drop-p.rank,
        deaths:s.deaths,rival:Math.max(0,...s.rivals.values())}
    })
    for(const row of earned){
      const p=row.p
      p.awards=Object.keys(awards).filter(k=>row[k]>0&&row[k]===Math.max(...earned.map(r=>r[k])))
      p.extra=p.awards.length*5
      p.points+=p.extra
    }
    match.done=true
  }
  function botPlan(p){
    if(!p.personality)p.personality=pick(strategies,rng)
    let plan=plans.get(p.id)
    if(p.scene!=='map')return plan||{id:p.level,goal:'exit'}
    if(plan&&!plan.entered&&t-plan.at<clock(15))return plan
    const st=get(p.id)
    if(plan?.next&&plan.entered&&plan.equipped){
      const next={...plan.next,at:t}
      st.last=next.id
      plans.set(p.id,next)
      return next
    }
    const explore=rng()<(p.personality==='Entdecker'?.32:.1)
    const choices=ids.map(id=>{
      const target=owner(id)
      let weight=rng()*4+(!explore&&familiar.has(id)?3:0)+(target===p.id?-5:target?1:2)
      if(!target&&p.personality==='Entdecker'||target&&target===match.leader&&p.personality==='Jäger'||
        p.personality==='Verteidiger'&&target===p.id||p.personality==='Opportunist'&&match.event?.targets.includes(id)||
        p.personality==='Rivale'&&target&&st.rivals.has(target))weight+=5
      weight-=Math.min(8,(st.failures.get(id)||0)*3)
      if(st.last===id)weight-=7
      if(travelTime[id]>end-t)weight-=10
      return {id,weight}
    })
    const id=choices.sort((a,b)=>b.weight-a.weight)[0].id
    // Try the other branch after a miss, even if the first choice
    // was the ordinary route. Remember it separately for each course.
    const missed=st.missedExit.get(id)
    const other=missed?missed!=='regular':
      (regular[id]||[21,36,65,66,67,84,86].includes(id))&&rng()<.28
    const goal=sites[id].rule==='ride'?'berries':id===42?'spinCoins':other?'regular':keys.has(id)?'key':'exit'
    plan={id,goal,at:t}
    // Secure equipment in a real, permitted course. The preparation
    // itself can score. A failed errand never chains into another one.
    const wantsCape=goal==='key'&&id===9||goal==='exit'&&(
      id===4&&p.personality==='Entdecker'||approaches[id]?.[0][1]===2)
    if(wantsCape&&p.power!==2&&ids.includes(21))
      plan={id:21,goal:'key',next:plan,at:t}
    if(goal==='key'&&(id===89||id===90)&&!p.mounted&&ids.includes(84))
      plan={id:84,goal:'supply',next:plan,at:t}
    st.last=plan.id
    plans.set(p.id,plan)
    return plan
  }
  function debugCapture(p){
    const id=ids.find(i=>!owner(i)&&!arrivals.has(i))
    if(id==null)return false
    // Let the next regular tick adjudicate simultaneous arrivals and update standings.
    collect(p,{id,start:t-clock(60),path:[],credit:0})
  }
  return {match,botPlan,debugCapture,debugBonus(id,points){get(id).bonus+=points},forget(id){runs.delete(id);plans.delete(id)},tick(frame,players,updates){
    if(match.done)return false
    t=Math.min(frame,end)
    match.seconds=Math.max(0,Math.ceil((end-t)/fps))
    changeEvent(players)
    const before=serial
    // No writes to sites until every seat (including bots) saw the same snapshot.
    if(frame<=end)for(const row of updates)observe(...row,players)
    // Credit the elapsed interval to its original owner, then commit in map order.
    for(const id of ids){
      if(owner(id))get(owner(id)).ticks++
      if(arrivals.has(id))resolve(id,arrivals.get(id))
    }
    arrivals.clear()
    if(before!==serial)for(const p of players){
      const run=runs.get(p.id)
      if(!p.run||!run)continue
      const site=sites[run.id]
      p.run.credit=creditFor(run,site)
      if(site.since===t)delete p.ghost
    }
    if(before!==serial||t%30===1||t>=end){
      standings(players)
      match.leader=players.find(p=>p.rank===1)?.id
    }
    if(t>=end)finish(players)
    return before!==serial||match.done
  }}
}
