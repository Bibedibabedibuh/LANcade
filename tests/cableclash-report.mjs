import {readFileSync} from 'node:fs'
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0)
const ratio=(a,f,g)=>sum(a,f)/sum(a,g)
const mean=(a,f)=>ratio(a,f,()=>1)
const pct=(a,f,g=()=>1)=>100*ratio(a,f,g)
const quant=(a,x)=>a.length?a[Math.ceil(a.length*x)-1]:NaN
function summary(games){
  const r=games.flatMap(g=>g.rows)
  const waits=r.flatMap(p=>p.wait).sort((a,b)=>a-b)
  return [games.length,...['points','length','collected','record','crashes'].map(k=>mean(r,p=>p[k])),
    pct(games,g=>g.rows.filter(p=>p.rank===1).length>1),pct(r,p=>!p.length),
    ...[0,1,2,9].map(i=>pct(r,p=>p.items[i]??0,p=>p.items.reduce((a,b)=>a+b,0))),
    pct(r,p=>p.quick,p=>p.returns),quant(waits,.95),waits.at(-1),pct(r,p=>p.first)]
}
function print(label,values){
  console.log(label,...values.map(x=>Number.isFinite(x)?+x.toFixed(2):'-'))
}
for(const file of process.argv.slice(2)){
  const all=JSON.parse(readFileSync(file))
  console.log(file,all.length,'games')
  const combo=all.filter(g=>g.goal==='combined')
  const changed=combo.filter(({rows})=>{
    const previous=Math.max(...rows.map(p=>p.length+p.collected))
    return rows.some(p=>(p.rank===1)!==(p.length+p.collected===previous))
  })
  const waits=all.flatMap(g=>g.rows.flatMap(p=>p.wait)).sort((a,b)=>a-b)
  console.log('returns, median, 95%, max (ms)',waits.length,quant(waits,.5),quant(waits,.95),waits.at(-1))
  console.log('changed winners vs. length + collected',changed.length,'of',combo.length)
  for(const goal of ['length','collected','combined']){
    const matches=all.filter(g=>g.goal===goal)
    console.log(goal,'games points length collected record crashes ties% down% chip% spool% plug% jackpot% quick% wait95 max first%')
    print('all',summary(matches))
    for(let n=2;n<=12;n++)print(n,summary(matches.filter(g=>g.n===n)))
    const mixed=matches.filter(g=>g.mode==='mixed').flatMap(g=>g.rows)
    console.log('level seats avgRank avgPts wins% (shared included)')
    for(const level of [0,1,2]){
      const group=mixed.filter(p=>p.level===level)
      print(level,[group.length,mean(group,p=>p.rank),mean(group,p=>p.points),pct(group,p=>p.rank===1)])
    }
  }
}
