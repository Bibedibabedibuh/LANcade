import {readFileSync} from 'node:fs'
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0)
const ratio=(a,f,g)=>sum(a,f)/sum(a,g)
const mean=(a,f)=>ratio(a,f,()=>1)
const pct=(a,f,g=()=>1)=>100*ratio(a,f,g)
const quant=(a,x)=>a.length?a[Math.ceil(a.length*x)-1]:NaN
function atTop(g,stat){
  const max=Math.max(...g.rows.map(p=>p[stat]))
  return g.rows.some(p=>p.rank===1&&p[stat]===max)
}
function playerStats(r){
  return [...['points','crashes','cuts','drops'].map(k=>mean(r,p=>p[k])),
    pct(r,p=>p.points===0),pct(r,p=>p.points-p.lengthPoints,p=>p.points)]
}
function summary(games){
  const r=games.flatMap(g=>g.rows)
  const waits=r.flatMap(p=>p.wait).sort((a,b)=>a-b)
  return [games.length,...playerStats(r),
    pct(games,g=>g.rows.filter(p=>p.rank===1).length>1),pct(games,g=>atTop(g,'eaten')),
    pct(r,p=>p.full,p=>p.checks),pct(r,p=>p.used,p=>p.drops),pct(r,p=>p.failed,p=>p.observed),
    sum(r,p=>p.returns),pct(r,p=>p.quick,p=>p.returns),quant(waits,.95),waits.at(-1),
    pct(r,p=>p.spawnDirs[0],p=>p.wait.length),pct(r,p=>p.first)]
}
function print(label,values){
  console.log(label,...values.map(x=>Number.isFinite(x)?+x.toFixed(2):'-'))
}
// Compare complete sets of first-place finishers, preserving both tie-breakers.
function winners(rows,value){
  const score=p=>p.lengthPoints+value*p.cuts
  const compare=(p,q)=>score(q)-score(p)||p.crashes-q.crashes||q.record-p.record
  const top=rows.reduce((p,q)=>compare(p,q)<=0?p:q)
  return rows.map(p=>Number(compare(p,top)===0)).join('')
}
for(const file of process.argv.slice(2)){
  const all=JSON.parse(readFileSync(file)),mixed=all.filter(g=>g.mode==='mixed')
  console.log(file,all.length,'games')
  console.log('group games pts deaths cuts drops zero% cutPts% ties% topFood% maxScore% gapUsed% deadDrop2s% returns died2s% p95ms maxms right% startDeaths%')
  if(!process.env.BRIEF)for(let n=2;n<=12;n++)print(n,summary(mixed.filter(g=>g.n===n)))
  for(const mode of ['mixed','easy','medium','hard','off','short','long','ninety'])
    print(mode,summary(all.filter(g=>g.mode===mode)))
  const paired=new Set(all.filter(g=>g.mode==='off').map(g=>g.n+'-'+g.seed))
  print('paired-on',summary(mixed.filter(g=>paired.has(g.n+'-'+g.seed))))
  const rows=mixed.flatMap(g=>g.rows)
  print('drops observed, crashes, returns observed, crashes', ['observed','failed','returns','quick'].map(k=>sum(rows,p=>p[k])))
  print('90s games scored at deadline',[sum(all,g=>g.mode==='ninety'&&g.lastScore===90000)])
  for(const [lo,hi] of [[2,2],[3,6],[7,12]]){
    const subset=mixed.filter(g=>g.n>=lo&&g.n<=hi)
    print(lo+'-'+hi+' changed winners% for cuts worth 0/2/4/5/6 vs 3',
      [0,2,4,5,6].map(value=>pct(subset,g=>winners(g.rows,value)!==winners(g.rows,3))))
  }
  for(let level=0;level<3;level++){
    const r=mixed.flatMap(g=>g.rows.filter(p=>p.level===level).map(p=>({...p,win:(p.rank===1?1:0)/g.rows.filter(q=>q.rank===1).length})))
    print('level'+level,playerStats(r))
    print('wins / drop used% / dead2s%',[sum(r,p=>p.win),pct(r,p=>p.used,p=>p.drops),pct(r,p=>p.failed,p=>p.observed)])
  }
  for(const [a,b] of [[1,0],[2,1],[2,0]]){
    const pairs=mixed.flatMap(g=>g.rows.filter(p=>p.level===a).flatMap(p=>g.rows.filter(q=>q.level===b).map(q=>({n:g.n,win:p.rank<q.rank?1:p.rank===q.rank?.5:0}))))
    print(a+' beats '+b+' (2, 3-6, 7-12)%',[...[[2,2],[3,6],[7,12]].map(([lo,hi])=>pct(pairs.filter(q=>q.n>=lo&&q.n<=hi),x=>x.win))])
  }
}
