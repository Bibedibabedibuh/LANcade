// Standalone, seeded 30-wave comparison. Run with node tests/castle-mt-balance.mjs [seed].
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,settings,heroes} from '../app/public/castle/rules.js'

function play(team,gate,seed){
 const random=Math.random
 try{
  Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
  const seats=team.map((k,slot)=>({id:'h'+slot,k,slot,team:1,name:heroes[k][0],bot:true,botLevel:1}))
  const battle=new Battle({...defaults,layout:8,mode:0,gate},seats)
  const t=battle.teams[0]
  while(!battle.winners&&battle.tick<20500){
   battle.step()
   t.fx.length=0
  }
  return {
   team:team.map(k=>heroes[k][0]).join(', '),gate:settings.gate[1][gate],
   seconds:battle.tick/10,wave:battle.wave,hp:t.hp,breaches:t.breaches,
   result:!battle.winners?'Zeitlimit':t.hp?'Sieg':'Niederlage',
   deaths:t.heroes.reduce((n,h)=>n+h.deaths,0)
  }
 }finally{Math.random=random}
}

const seed=Number(process.argv[2]??2)
if(!Number.isInteger(seed)||seed<1||seed>=2147483647)throw Error('Startwert von 1 bis 2147483646 wählen')
const teams=[[0,4,7],[2,3,1],[2,3,1,5,8]]
for(const gate of [0,1])console.table(teams.map(team=>play(team,gate,seed)))
