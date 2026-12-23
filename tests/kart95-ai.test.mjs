import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step,botKeys} from '../app/games/kart95/race.mjs'
import {equip} from '../app/games/kart95/items.mjs'
import {classicItems,FIRE,BACK} from '../app/public/kart95/track.js'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
const seat=(id,bot)=>({id,driver:id,profile:0,online:true,bot})
function race(players,options={}){
  const r=makeRace(players,{track:0,mode:'race',cc:1,laps:1,preset:'custom',enabled:classicItems,...options})
  r.tick=-1
  return r
}
function tick(r,keys=0){step(r,new Map([[0,{keys}]]))}
function attack(level,kind,item){
  const r=race([seat(0),seat(1,level)])
  const [shooter,p]=r.players
  Object.assign(p,{x:shooter.x,y:shooter.y-36,s:shooter.s+36})
  equip(shooter,kind);equip(p,item)
  tick(r,FIRE)
  let pressed,seen
  for(let i=0;i<95&&p.itemHit==null&&p.parryTick==null;i++){
    tick(r)
    if(p.redAlert||p.blueAlert)seen??=r.tick
    if(p.held&(FIRE|BACK))pressed??=r.tick
  }
  return {p,delay:pressed-seen}
}

test('Bots react to real shell warnings and spend their own banana or horn',()=>{
  for(const [level,ticks] of [24,14,7].entries()){
    for(const [kind,item] of [[17,2],[17,3],[17,17],[12,15]]){
      const {p,delay}=attack(level,kind,item)
      assert.equal(delay,ticks)
      assert.ok(p.parryTick>0)
      assert.equal(p.item,0)
      assert.equal(p.itemHit,undefined)
    }
  }
  assert.ok(attack(2,12,2).p.itemHit>0,'a banana cannot stop a spiny')
  assert.ok(attack(0,6,2).p.itemHit>0,'the fast triple red beats a slow reaction')
  assert.ok(attack(2,6,2).p.parryTick>0)
})

test('A replacement missile restarts the delay, and horn use waits for range',()=>{
  const r=race([seat(0),seat(1,2)])
  const p=r.players[1]
  equip(p,15)
  const o={serial:1,kind:17,owner:1,target:p.n,life:100,vx:0,vy:-1024,x:p.x,y:p.y+30}
  r.objects.push(o)
  const button=()=>botKeys(p,r)&(FIRE|BACK)
  for(r.tick=0;r.tick<=10;r.tick++)assert.equal(button(),0)
  o.serial=2;o.y=p.y+6
  for(;r.tick<18;r.tick++)assert.equal(button(),0)
  assert.equal(button(),FIRE)
  r.objects=[]
  assert.equal(button(),0)
})

test('Outside coins are physically collected on both packs. Blocked or worthless detours are declined.',()=>{
  for(const level of [0,1,2]){
    const r=race([seat(0,level),seat(1)],{track:34,coinLine:true,enabled:0})
    const [p,q]=r.players
    Object.assign(q,r.road.at(r.road.length-30,4),{s:r.road.length-30,side:4})
    p.coins=3
    let mask=0
    for(let i=0;i<3400&&p.linePrize==null;i++){
      tick(r)
      for(const [j,coin] of r.line.coins.entries()){
        if((p.lineMask&~mask)&(1<<j))assert.ok(Math.hypot(p.x-coin.x,p.y-coin.y)<=2.25)
      }
      mask=p.lineMask||0
    }
    assert.equal(mask,7)
    assert.equal(p.turbo,30)
    assert.equal(p.turboLevel,1)
  }
  for(const mirror of [false,true]){
    const r=race([seat(0,2),seat(1)],{track:0,coinLine:true,enabled:0,mirror})
    const [p,q]=r.players
    Object.assign(q,r.road.at(r.road.length-30,4),{s:r.road.length-30,side:4})
    for(let i=0;i<2200&&!p.chasingLine;i++)tick(r)
    assert.ok(p.chasingLine)
    r.objects=[{...r.line.coins[1],kind:2,life:300,owner:q.n}]
    p.lineTarget=null
    botKeys(p,r)
    assert.equal(p.chasingLine,false)
    r.objects=[]
    p.lineTarget=null;p.coins=10;p.driftTurbo=false
    botKeys(p,r)
    assert.equal(p.chasingLine,false)
  }
})

test('Human replay of AI buttons produces the same physics, including ramps, collisions and Lakitu',()=>{
  let ramps=0,falls=0,contacts=0
  for(const track of [0,8,27,33]){
    const options={track,coinLine:true,enabled:0}
    const bot=race([seat(0,1)],options)
    const human=race([seat(0)],options)
    const [p]=bot.players,[q]=human.players
    let pad
    const simulation={...bot,policy:{...bot.policy,planBot(driver,r){return pad=bot.policy.planBot(driver,r)}}}
    const fields=['x','y','s','side','dir','heading','v','dx','dy','rack','air','rampZ','impact','rescue','coins','turbo','lap','finish']
    for(let i=0;i<3800&&p.finish==null;i++){
      tick(simulation)
      tick(human,pad)
      for(const key of fields)if(p[key]!==q[key])assert.fail(track+' / '+i+' / '+key+' '+p[key]+' vs '+q[key])
      if(p.rampZ)ramps++
      if(p.rescue)falls++
      if(p.impact)contacts++
    }
    assert.ok(p.finish>0)
  }
  assert.ok(ramps&&falls&&contacts)
})

test('The live SNES preset also drives GP bots via pad input without adding optional items or coin lines',()=>{
  const r=race(Array.from({length:8},(_,id)=>seat(id,id?2:null)),{mode:'cup',preset:'snes',driftTurbo:false})
  tick(r)
  assert.ok(r.players.slice(1).every(p=>p.padBot&&!p.cpuStart))
  assert.equal(r.line,undefined)
})

test('The back row can drive through the Jungle Ruins starting straight on either layout',()=>{
  for(const mirror of [false,true]){
    const r=race(Array.from({length:12},(_,i)=>seat(i,i%3)),{track:33,mirror,enabled:0,cc:2})
    for(const p of r.players){
      const flip=mirror?-1:1
      for(let y=p.y*flip;y>=r.players[0].y*flip;y-=.4){
        const surface=r.road.surface(p.x,y*flip)
        assert.ok(surface<128&&(surface<32||surface>=64))
      }
    }
    for(let i=0;i<320;i++)tick(r)
    assert.ok(r.players.every(p=>p.s>0))
  }
})
