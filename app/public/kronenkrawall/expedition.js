import {established,limits,power,housing,occupied} from './rules.js'

export const sum=a=>a.reduce((n,x)=>n+x,0)
export {occupied}
export const benefits=[
 'Halte die Krone für Ruhm. Im Finale zählt die Haltezeit doppelt.|Hold the crown for glory. Control time counts double in the finale.',
 'Die Goldinsel finanziert Gebäude und Truppen.|Gold island funds buildings and troops.',
 'Der Königswald liefert Holz für den Ausbau.|Royal wood provides timber for construction.',
 'Die Weizenbucht liefert Brot für die Ausbildung.|Wheat bay supplies bread for training.',
 'Der Runenschrein beschleunigt die Manaregeneration ab dem Dorf.|Rune shrine speeds up mana recovery from Village onward.'
]
export const transit=s=>Math.ceil(s.speed.travel*(s.event===4?.65:1))
export function portion(reserve,percent){
 // Round the whole army once, including armies with several single soldiers.
 let count=0
 return reserve.map(n=>{
  const before=Math.ceil(count*percent/100)
  count+=n
  return Math.ceil(count*percent/100)-before
 })
}
export function mission(s,p,to){
 const mine=s.groups.filter(u=>u.i===p.i&&u.to===to)
 const active=mine.filter(u=>!u.back)
 const moving=active.filter(u=>u.eta>s.t)
 const here=active.filter(u=>u.eta<=s.t)
 const back=mine.filter(u=>u.back)
 const site=s.sites[to-s.players.length]
 const held=here.some(u=>u.assist)||!!site&&s.players[site.owner]?.team===p.team
 const contested=!!site&&s.groups.some(u=>u.to===to&&!u.back&&u.eta<=s.t&&s.players[u.i]?.team!==p.team)
 const state=here.length?(held&&!contested?'holding':'fighting'):moving.length?
  (moving.every(u=>u.start>s.t)?'waiting':'marching'):back.length?'returning':'idle'
 return {state,held,contested,active,here,moving,back}
}

// Hints are derived from the current host snapshot. They never issue commands.
export function recommend(s,p){
 if(!p||p.out||p.dnf)return null
 if(!established(p))return {action:'home',reason:'opening'}
 const mode=s.settings.mode,n=s.players.length,ready=housing(p.reserve)
 const incoming=s.groups.some(u=>u.to===p.i&&!u.assist&&!u.back)
 const own=s.groups.filter(u=>u.i===p.i)
 const active=own.filter(u=>!u.back)
 const spare=occupied(s,p)<limits(p,s.speed).cap
 const defend=mode==='horde'||mode==='siege'&&!p.i
 const train=()=>({action:p.base.some(b=>b.k===4&&power(b))?'army':'home',
  reason:p.queue.length?'training':!defend&&!p.attacks&&p.conquests&&['gold','crown','team','last','siege'].includes(mode)?'prepare':'train'})
 const target=(to,reason)=>({action:'target',to,reason})
 if(incoming){
  if(active.length&&ready<5)return target(active[0].to,'recall')
  return {action:spare&&ready<5?'army':'home',reason:'defend'}
 }
 const missionTarget=active.find(u=>u.eta<=s.t&&mission(s,p,u.to).state==='fighting')||active.find(u=>u.eta>s.t)
 if(missionTarget)return target(missionTarget.to,mission(s,p,missionTarget.to).state)
 if(!ready&&own.some(u=>u.back))return target(own.find(u=>u.back).to,'returning')
 if(!spare&&active.length&&ready<10)return target(active[0].to,'recall')
 if(ready<5||!p.reserve.some((n,k)=>n&&k!==9&&k!==5))return train()
 const hostile=v=>v.team!==p.team&&!v.out&&!v.dnf&&v.shield<=s.t&&s.t>=s.speed.peace
 const enemy=s.players.filter(hostile).sort((a,b)=>a.base[0].hp-b.base[0].hp)[0]
 const owner=j=>s.players[s.sites[j].owner]
 const available=j=>owner(j)?.team!==p.team
 const ordered=[1,2,3]
 if(p.wood<p.gold*.55)ordered.unshift(2)
 if(!p.food)ordered.unshift(3)
 const free=ordered.filter(j=>!owner(j))
 const quiet=free.find(j=>!s.groups.some(u=>!u.back&&u.to===n+j))
 const first=quiet??free[0]
 if(mode==='wonder'&&!p.base.some(b=>b.k===13)&&p.conquests)return {action:'home',reason:'wonder'}
 if(!defend&&enemy&&ready>=10&&((mode==='gold'||mode==='siege')||p.conquests&&!p.attacks&&mode!=='hill'))
  return target(enemy.i,mode==='gold'?'loot':'raid')
 if(defend)return {action:'home',reason:'defend'}
 if(first!=null&&!p.conquests&&(quiet!=null||ready>=10))return target(n+first,quiet!=null?'island':'contested')
 if(ready<10&&spare)return train()
 if(available(0)&&ready>=10&&['crown','hill','team'].includes(mode))return target(n,'crown')
 if(mode==='hill'&&!available(0))return target(n,active.some(u=>u.to===n)?'holding':'reinforce')
 if(enemy&&ready>=10)return target(enemy.i,mode==='gold'?'loot':'raid')
 const other=first??ordered.find(available)
 if(other!=null)return target(n+other,quiet!=null?'island':'contested')
 if(active.length)return target(active[0].to,'holding')
 return {action:'home',reason:'grow'}
}
