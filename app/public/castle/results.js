import {achievementPoints} from '../galaxy/results.js'

// The final column is the target for a lone defender.
export const titles=[
 ['bosses','Königsmörder','Bossabschüsse',1],
 ['revives','Seelenretter','Wiederbelebungen',1],
 ['kills','Hordenschreck','Abschüsse',10],
 ['healing','Heilende Hand','LP für Verbündete geheilt',200],
 ['towerKills','Zinnenmeister','Turmabschüsse',5],
 ['petKills','Rudelführer','Dienerabschüsse',4],
 ['burst','Blutbad','Abschüsse mit einem Zauber',3],
 ['research','Hofgelehrter','Forschungen abgeschlossen',2],
 ['taken','Eiserne Haut','Schaden eingesteckt',250],
 ['upgrades','Baumeister','Turmausbauten abgeschlossen',3],
 ['curses','Fluchweber','Flüche gewirkt',2],
 ['counters','Runenwächter','Gegenzauber gewirkt',2],
 ['damage','Hammerschlag','Schaden verursacht',1000],
 ['casts','Runenmeister','Fähigkeiten eingesetzt',10],
 ['deaths','Stammgast im Jenseits','Tode',3]
]

export function record(){
 return {damage:0,kills:0,bosses:0,elite:0,towerKills:0,petKills:0,healing:0,taken:0,
  revives:0,casts:0,burst:0,built:0,upgrades:0,research:0,curses:0,counters:0,goldEarned:0}
}

export function merit(p){
 return Math.round(p.damage/10+p.healing/4+40*p.kills+100*p.bosses+150*p.revives+50*p.research)
}

// Rank the current snapshot without changing the order used by commands.
export function liveStandings(scores){
 const compare=(a,b)=>b.hp-a.hp||b.fall-a.fall||b.kills-a.kills
 const rows=scores.map(s=>({...s,players:[...s.players].sort((a,b)=>b[4]-a[4]||a[3]-b[3])}))
 rows.sort((a,b)=>compare(a,b)||a.id-b.id)
 rows.forEach((s,i)=>{
  s.rank=i&&!compare(s,rows[i-1])?rows[i-1].rank:i+1
  let rank=0
  s.players=s.players.map((p,j)=>{
   if(!j||p[4]!==s.players[j-1][4])rank=j+1
   return [...p,rank]
  })
 })
 return rows
}

// One entry per castle in competitive play, one per hero in co-op.
// Recompute from the frozen values, never from a previous reveal.
export function standings(report,paid=report.awards.length){
 const rows=report.entries.map(e=>{
  const bonus=report.awards.slice(0,paid).reduce((n,a)=>n+(a.key===e.key?a.points:0),0)
  return {...e,bonus,points:e.base+bonus}
 })
 const compare=(a,b)=>Number(b.alive)-Number(a.alive)||b.fall-a.fall||b.points-a.points
 rows.sort((a,b)=>compare(a,b)||a.key-b.key)
 rows.forEach((r,i)=>r.rank=i&&!compare(r,rows[i-1])?rows[i-1].rank:i+1)
 return rows
}

export function makeReport(battle,early=false){
 const {teams,tick,c,wave}=battle
 const unit=achievementPoints(tick/10)
 const players=[],entries=[]
 for(const t of teams){
  for(const h of t.heroes){
   const {slot,name,k,level,deaths,bot}=h
   const p={id:h.id,slot,name,k,level,deaths,bot,team:t.id,key:c.mode?t.id:slot,...h.record}
   for(const key of ['damage','taken','healing'])p[key]=Math.round(p[key])
   p.merit=merit(p)
   players.push(p)
   if(!c.mode)entries.push({key:slot,team:t.id,base:p.merit,alive:!!t.hp,fall:0,hp:t.hp})
  }
  if(c.mode)entries.push({key:t.id,team:t.id,base:t.hp,alive:!!t.hp,fall:t.fall||0,hp:t.hp})
 }
 const values=entries.map(e=>e.base).sort((a,b)=>a-b)
 const median=(values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2
 const awards=[],counts=new Map()
 for(const [stat,title,goal,target] of titles){
  const best=Math.max(...players.map(p=>p[stat]))
  const leaders=players.filter(p=>p[stat]===best)
  if(!best||leaders.length!==1||players.length===1&&best<target)continue
  const {key,slot}=leaders[0]
  const base=entries.find(e=>e.key===key).base
  const limit=1+Math.min(2,Math.max(0,Math.floor((median-base)/unit)))
  const n=(counts.get(key)||0)+1
  counts.set(key,n)
  const weight=['bosses','revives','healing','counters'].includes(stat)?3:['kills','damage','burst','research'].includes(stat)?2:1
  awards.push({key,slot,title,goal,value:best,weight,points:n<=limit?unit:0,catchup:!c.mode&&n>1&&n<=limit})
 }
 // In competitive play all titles share a bounded pool. Rounding down keeps the cap strict.
 const pool=Math.min(unit,Math.floor(c.base*.2))
 if(c.mode){
  const total=awards.reduce((sum,a)=>sum+a.weight,0)
  for(const a of awards)a.points=Math.floor(pool*a.weight/total)
 }
 return {mode:c.mode,lastFlag:battle.lastFlag,endless:c.waves===0,layout:c.layout,gate:c.gate,breaches:teams.map(t=>[t.id,t.breaches]),early,tick,wave,unit,pool,players,entries,awards}
}
