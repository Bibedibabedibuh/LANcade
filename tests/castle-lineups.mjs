// Separate processes keep the seeded random streams independent.
import {fork} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {availableParallelism} from 'node:os'
import {fileURLToPath} from 'node:url'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,passLayout,mapName} from '../app/public/castle/rules.js'

const lineups=['0','1','2','3','4','5','6','7','8','03','47','12','58','36','047','231','658','111','0357','2468','23158','04678','012345','012345678','777','222','555','333','167','237','457','134','125','348','0123467','01234567']
function scenarios(args){
 const [seed='2',gate='0',layout=String(passLayout),bots='1',...teams]=args
 if(!/^\d+$/.test(seed)||+seed<1||+seed>=2147483647||!/^([01])$/.test(gate)||
  layout!==String(passLayout)||!/^[0-2]$/.test(bots)||teams.some(team=>!/^[0-8]{1,12}$/.test(team))){
  throw Error('Aufruf: node tests/castle-lineups.mjs --suite oder Startwert Torregel 8 KI [Klassenfolgen aus je 1 bis 12 Ziffern von 0 bis 8]')
 }
 return (teams.length?teams:lineups).map(team=>({seed,gate,layout,bots,team}))
}
// Replay the documented roster exactly, keeping leading zeros for knights.
// Parse the numeric arguments only. Never execute commands from the CSV.
function suite(){
 const csv=readFileSync(new URL('../docs/Castle-Carnage-Balance.csv',import.meta.url),'utf8')
 return csv.trim().split(/\r?\n/).slice(1).filter(row=>row.split(';')[2]===mapName).map(row=>{
  const match=row.match(/;node tests\/castle-lineups\.mjs (\d+ [01] [0-8] [0-2] [0-8]{1,12})$/)
  if(!match)throw Error('Ungültiger Eintrag in der Balance-Tabelle')
  return scenarios(match[1].split(' '))[0]
 })
}
function play({seed,gate,layout,bots,team}){
 let s=Number(seed)
 Math.random=()=>((s=s*16807%2147483647)/2147483647)
 const b=new Battle({...defaults,mode:0,layout:+layout,gate:+gate},[...team].map((k,slot)=>({
  slot,k:+k,id:'p'+slot,team:1,bot:true,botLevel:+bots,name:'Bot'+slot
 })))
 const t=b.teams[0]
 let first=0
 while(!b.winners&&b.tick<21000){
  b.step()
  t.fx.length=0
  if(!first&&t.hp<b.c.base)first=b.wave
 }
 if(!b.winners)console.error('Restkampf',team,t.mobs.length,t.mobs.slice(0,3).map(m=>[m.role,m.next,Math.round(m.x),Math.round(m.y),Math.round(m.hp)]))
 return [team,b.winners?t.hp?'win':'loss':'timeout',b.wave,t.hp,b.tick/10,first,t.kills,
  t.heroes.map(h=>h.deaths).join('/'),t.heroes.map(h=>h.record.casts).join('/'),
  t.heroes.map(h=>h.record.kills).join('/')].join(' ')
}
if(process.send){
 process.on('message',team=>process.send(play(team)))
}else{
 const full=process.argv[2]==='--suite'
 const layoutFilter=process.argv[3]
 const queue=full?suite().filter(s=>!layoutFilter||s.layout===layoutFilter):scenarios(process.argv.slice(2))
 if(!queue.length)throw Error('Keine Testpartien für die ausgewählte Karte')
 const workers=Math.min(availableParallelism(),full?12:6,queue.length)
 if(full)queue.sort((a,b)=>b.layout-a.layout||b.team.length-a.team.length)
 console.log((full?'seed gate layout bots ':'')+'team outcome wave hp seconds firstHit kills deaths casts lastHits')
 for(let i=0;i<workers;i++){
  const child=fork(fileURLToPath(import.meta.url))
  let job=queue.shift()
  child.on('message',line=>{
   const {seed,gate,layout,bots}=job
   console.log((full?[seed,gate,layout,bots,''].join(' '):'')+line)
   job=queue.shift()
   if(job)child.send(job)
   else child.disconnect()
  })
  child.on('exit',code=>{if(code!==0||job)process.exitCode=code||1})
  child.send(job)
 }
}
