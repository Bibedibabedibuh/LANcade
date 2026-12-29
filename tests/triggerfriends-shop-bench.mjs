// node tests/triggerfriends-shop-bench.mjs [matches per map and level]
// 12 synthetic seats. Keep full rounds separate from controlled firing lanes.
import {tacticalMatch as match,tacticalTick as tick,tacticalInput as input} from '../app/games/triggerfriends/tactics.mjs'
import {equipment,shotPattern} from '../app/public/triggerfriends/operations.js'
import assert from 'node:assert/strict'
const seats=Array.from({length:12},(_,i)=>({id:'b'+i,team:i%2,name:'Bot'+i,avatar:i,online:true}))
const repeats=Number(process.argv[2]??2)
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]
const guns=[2,3,4,5,19]
function lanes(k,d,moving,armor,burst){
  const times=[]
  for(let i=0;i<30;i++){
    const s=match(seats,((i+1)*2654435761)>>>0,i%2,{mode:i%2?4:3})
    Object.assign(s,{stage:'live',until:9000,liveAt:0,blocks:[],carrier:null})
    s.map.doors=[]
    for(const [j,p] of s.players.entries()){
      Object.assign(p,{x:10+p.team*d,y:6+Math.floor(j/2)*10,a:Math.PI*p.team,armor,helmet:!!armor})
      if(!p.team){p.slot=1;p.guns[1]={k,ammo:equipment[k].mag,stock:300}}
    }
    const distance=shotPattern(s.players[0],equipment[k]).range
    if(distance<=d)return null
    for(let t=0;t<=300&&s.stage==='live';t++){
      for(let j=0;j<12;j+=2){
        const p=s.players[j],q=s.players[j+1]
        if(!q.alive)continue
        const y=moving?(Math.floor((t+12)/24)%2?-1:1):0
        input(s,p,{seed:s.seed,tick:t,seq:t,x:0,y,a:Math.atan2(q.y-p.y,d),fire:!burst||t%(equipment[k].gap*3+7)<equipment[k].gap*3})
      }
      tick(s)
    }
    for(const q of s.players.filter(p=>p.team))times.push(q.alive?Infinity:Math.round((q.outAt-1)*1000/60))
  }
  return median(times)??null
}
const trials=[['door',3,false,0],['moving',5,true,0],['medium',8,false,0],['long',12,false,0],['armored',8,false,100],['burst',8,false,0,true],['burstArmored',8,false,100,true]]
const duels=guns.map(k=>Object.fromEntries([['weapon',equipment[k].name],...trials.map(([tag,...params])=>[tag,lanes(k,...params)])]))
console.error(duels)
const matches=[]
for(let pass=0;pass<repeats;pass++)for(let level=0;level<3;level++)for(let arena=0;arena<5;arena++)for(const mode of [3,4]){
  const seed=130139+pass*5107+level*179+arena*67+mode
  const s=match(seats.map(p=>({...p,level})),seed,arena,{mode,buyTime:5,winTarget:5,switchAt:4})
  const rounds=[]
  while(s.phase!=='finished'){
    if(s.stage==='buy'){
      const gear=s.players.map(p=>{
        assert(p.cash>=0&&p.utility.length<=1)
        return {k:p.guns[p.slot].k,role:p.role,cash:p.cash,armor:p.armor,grenade:p.utility[0],kit:p.kit}
      })
      s.t=s.until-1
      const start=s.t
      tick(s)
      while(s.stage==='live')tick(s)
      for(const [i,p] of s.players.entries()){
        gear[i].kills=p.roundKills
        gear[i].thrown=p.throws
        gear[i].survived=p.alive
      }
      rounds.push({gear,time:Math.round((s.t-start)/60),result:s.reason,rescued:s.rescued,planted:!!s.planted})
      s.t=s.until-1
    }
    tick(s)
    assert(s.t<60000)
  }
  matches.push({mode,level,map:s.map.name,seed,rounds})
}
console.log(JSON.stringify({duels,trialsPerCase:180,matches}))
