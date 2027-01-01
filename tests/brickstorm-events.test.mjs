import test from 'node:test'
import assert from 'node:assert/strict'
import {Board,cavities} from '../app/games/brickstorm/board.mjs'
import {Match,defaults,configure} from '../app/games/brickstorm/match.mjs'
import {events,FLOOR,CORE} from '../app/public/brickstorm/pieces.js'
import {awardRound} from '../app/public/brickstorm/standings.js'

function room(n=3,options={}){
  const m=new Match(Array.from({length:n},(_,i)=>({id:String(i),name:'Player '+i,team:i%2})),{...defaults,...options})
  m.elapsed=0
  return m
}
function clear(b){
  b.grid.fill(2,190)
  b.resolve(true)
}
function storm(name,options={}){
  const m=room(3,{chaos:true,...options})
  m.chaos.name=name
  m.elapsed=29960
  m.step(40)
  return m
}

test('Blitzduell pays simultaneous fourth rows once, including the final open tick',()=>{
  for(const time of [49920,49960,50000,50040]){
    const m=storm('Blitzduell')
    m.elapsed=time-40
    m.step(40)
    for(const p of m.players.slice(0,2)){
      const b=p.board
      b.lines=3
      b.spawn(1)
      b.grid.fill(4,190,193)
      b.grid.fill(4,197)
      m.input(p,'drop')
      assert.equal(b.lines,4)
    }
    const before=m.players.map(p=>p.board.score)
    for(let i=0;i<80;i++)m.step(40)
    const bonus=time<50000?1000:0
    assert.deepEqual(m.players.map((p,i)=>p.board.score-before[i]),[bonus,bonus,0],'clear at '+time)
  }
})

test('return flight starts at full duration independent of seat order',()=>{
  for(const sender of [0,1])for(const rows of [0,2]){
    const m=room(),p=m.players[sender],q=m.players[1-sender]
    assert.ok(m.hit(p,rows?'Störreihen':'Frost',rows,q))
    q.board.reflect=true
    m.step(40)
    const duration=rows?3000:1200
    assert.equal((p.board.incoming||p.board.warning).ms,duration)
    assert.equal(p.board.effects.Schutz,duration)
    for(let t=40;t<duration;t+=40)m.step(40)
    assert.equal(p.taken,0)
    m.step(40)
    assert.equal(p.taken,1)
  }
})

test('solid floor alone cannot spend the one comeback opportunity',()=>{
  const b=new Board(defaults,480)
  b.spawn(2)
  b.garbage(16,true)
  b.checkChance()
  assert.equal(b.chanceUsed,false)
  b.grid[30]=1
  b.checkChance()
  assert.equal(b.chance.rows,2)
  assert.ok(b.grid.slice(40).every(n=>n===FLOOR))
})

test('Fever and Goldrausch on the final drop pay exactly twice before awards',()=>{
  const m=storm('Goldrausch',{goal:'score',minutes:1})
  const p=m.players[0],b=p.board
  m.elapsed=59960
  m.chaos.end=60000
  b.fever=40;b.spawn(2)
  for(let i=180;i<200;i++)if(![4,5].includes(i%10))b.grid[i]=3
  m.input(p,'drop')
  m.step(40)
  assert.equal(b.score,72+1800+9000)
  assert.equal(m.phase,'finished')
  const total=b.score+m.awards.filter(a=>a.id===p.id).reduce((v,a)=>v+a.points,0)
  m.input(p,'drop');m.step(40)
  assert.equal(p.total,total)
  assert.equal(b.pieces,1)
})

test('all eight Fever, comeback and finale combinations keep the other rules intact',()=>{
  const keys=['fever','comeback','finale']
  for(const key of keys)assert.equal(defaults[key],true)
  for(let mask=0;mask<8;mask++){
    const options={...defaults}
    keys.forEach((key,i)=>{
      const on=!!(mask&(1<<i))
      configure(options,key,on)
      configure(options,key,String(!on))
      assert.equal(options[key],on)
    })
    const m=room(3,options),b=m.players[0].board
    clear(b);clear(b)
    assert.equal(b.heat,options.fever?2:0)
    clear(b)
    assert.equal(b.combo,3)
    assert.equal(b.multiplier,options.fever?2:1)
    b.grid[40]=1
    m.players[2].board.out=true
    m.step(40)
    assert.equal(!!b.chance,options.comeback)
    assert.equal(!!m.view().finalists,options.finale)
    assert.equal(m.view().finalIn,options.finale?45000:null)
    m.elapsed+=44960;m.step(40)
    assert.equal(m.sudden,options.finale)
  }
})
test('Goldrausch and timed sudden death can run without Fever or a finale',()=>{
  const m=room(2,{finale:false,sudden:true,minutes:1})
  assert.equal(m.finalists,null)
  m.elapsed=59960;m.step(40)
  assert.equal(m.sudden,true)
  assert.equal(m.finalists,null)
  const b=storm('Goldrausch',{fever:false}).players[0].board
  assert.equal(b.multiplier,2)
})

test('Fever requires consecutive clears, doubles all playing points for 10s without stacking',()=>{
  const b=new Board(defaults,17)
  clear(b);clear(b);b.resolve(true)
  assert.equal(b.heat,0)
  clear(b);clear(b);assert.equal(b.fever,0)
  clear(b)
  assert.equal(b.fever,10000)
  b.event='Goldrausch'
  assert.equal(b.multiplier,2)
  b.event=null
  const score=b.score
  b.input('down')
  assert.equal(b.score,score+2)
  clear(b)
  assert.equal(b.flash.bonus,6000)
  b.tick(9960,9960)
  assert.equal(b.multiplier,2)
  b.tick(40,10000)
  assert.equal(b.multiplier,1)
})
test('one comeback per round, 5s deadline, two bottom rows removed without harming the floor',()=>{
  const m=room(),b=m.players[0].board
  b.garbage(1,true)
  b.grid[41]=3;b.grid[140]=2;b.grid[180]=4
  m.step(40)
  assert.deepEqual(b.chance,{ms:5000,rows:2})
  b.grid.fill(2,160,170);b.resolve(true)
  assert.equal(b.chance.rows,1)
  b.grid.fill(2,160,170);b.resolve(true)
  assert.ok(b.anim.comeback)
  assert.equal(b.grid[180],2)
  assert.ok(b.grid.slice(190).every(cell=>cell===FLOOR))
  b.grid[40]=1;m.step(40)
  assert.equal(b.chance,null)
  m.next()
  const fresh=m.players[0].board
  fresh.grid[40]=1;fresh.checkChance();fresh.tick(5000,5000)
  assert.equal(fresh.chance,null)
  clear(fresh);clear(fresh)
  assert.ok(!fresh.anim.comeback)
})
test('finalists start a 45s duel only after elimination in larger survival games',()=>{
  for(const goal of ['last','team','score']){
    const m=room(3,{goal})
    m.players[2].board.out=true;m.step(40)
    assert.deepEqual(m.view().finalists,['0','1'])
    assert.equal(m.view().finalIn,goal==='score'?null:45000)
    m.elapsed+=44960;m.step(40)
    assert.equal(m.sudden,goal!=='score')
    if(m.sudden){m.elapsed+=2960;m.step(40);assert.equal(m.players[1].board.floor,1)}
  }
  const m=room(2)
  m.step(40);m.elapsed=46000;m.step(40)
  assert.equal(m.sudden,false)
})
test('cavities exclude sideways access and Lückenbüßer preserves solid floors and existing tiles',()=>{
  const m=room(),p=m.players[0],b=p.board
  b.garbage(1,true)
  b.grid[172]=CORE|3;b.grid[181]=2
  assert.equal(cavities(b.grid),0)
  b.grid[183]=4
  assert.equal(cavities(b.grid),1)
  b.inventory[0]='Lückenbüßer'
  m.input(p,'slot1')
  assert.equal(b.grid[182],13)
  assert.deepEqual(b.view().filled,[182])
  assert.equal(b.destroyed,0)
  assert.equal(b.grid[172],CORE|3)
  assert.equal(b.grid[192],FLOOR)
  b.tick(720,720)
  assert.equal(b.view().filled,undefined)
})
test('Schwerkraft continues after placement, Zeitlupe halves fall speed, blackout hides preview only',()=>{
  const m=room(),[p,q]=m.players,b=p.board
  b.inventory=['Schwerkraft','Zeitlupe','Stromausfall']
  b.grid[130]=7
  m.input(p,'slot1')
  assert.equal(b.grid[190],7)
  b.grid[121]=6;b.input('drop')
  assert.equal(b.grid[191],6)
  m.input(p,'slot2');b.tick(800,800)
  assert.equal(b.y,0)
  b.tick(800,1600);assert.equal(b.y,1)
  const next=q.board.view().next
  m.input(p,'slot3')
  assert.equal(q.board.warning.item,'Stromausfall')
  assert.deepEqual(q.board.view().next,next)
  m.receive(q,1200)
  assert.deepEqual(q.board.view().next,[])
  q.board.tick(8000,8000)
  assert.deepEqual(q.board.view().next,next)
})
test('opt-in chaos has a five second warning and rotates the eight events without repeats',()=>{
  const o={...defaults}
  configure(o,'chaos','true');assert.equal(o.chaos,false)
  configure(o,'chaos',true)
  const m=room(3,o)
  const seen=new Set()
  for(let i=0;i<8;i++){
    const c=m.chaos,t=c.start
    assert.equal(c.view(t-5001),null)
    assert.equal(c.view(t-5000).warning,true)
    c.update(t,m.players)
    assert.ok(m.players.every(p=>p.board.event===c.name))
    seen.add(c.name)
    c.update(c.end,m.players)
    assert.ok(c.start-t>=30000&&c.start-t<=60000)
    assert.ok(m.players.every(p=>p.board.event===null))
  }
  assert.deepEqual(seen,new Set(Object.keys(events)))
  assert.ok(!room(2,{rules:'classic',chaos:true}).chaos.pool.includes('Kernschmelze'))
})
test('all chaos selections restrict warnings and effects, including empty and single-event schedules',()=>{
  const names=Object.keys(events)
  for(const name of names)assert.equal(defaults['chaos'+name],true)
  for(const rules of ['storm','battle','classic']){
    for(let mask=0;mask<2**names.length;mask++){
      const options={...defaults,rules,chaos:true}
      const expected=names.filter((name,i)=>{
        const key='chaos'+name,on=!!(mask&(1<<i))
        configure(options,key,on)
        configure(options,key,String(!on))
        assert.equal(options[key],on)
        return on&&(name!=='Kernschmelze'||rules==='storm')
      })
      const m=room(2,options),c=m.chaos
      if(!expected.length){
        assert.equal(c,null)
        assert.equal(m.view().nextEvent,null)
        continue
      }
      assert.deepEqual(c.pool,expected)
      let last
      for(let cycle=0;cycle<2;cycle++){
        const seen=new Set()
        for(let i=0;i<expected.length;i++){
          const warning=c.view(c.start-5000)
          assert.ok(expected.includes(warning.name))
          if(expected.length>1)assert.notEqual(warning.name,last)
          seen.add(warning.name)
          last=warning.name
          c.update(c.start,m.players)
          assert.ok(m.players.every(p=>p.board.event===warning.name))
          c.update(c.end,m.players)
        }
        assert.equal(seen.size,expected.length)
      }
    }
  }
})

test('chaos events change the drawn pieces, gravity, cores and scoring, then expire',()=>{
  const board=name=>storm(name).players[0].board
  assert.equal(board('Goldrausch').multiplier,2)
  assert.equal(board('Stromausfall').blackout,true)
  const forms=board('Formenwahnsinn')
  const next=forms.view().next
  assert.ok(next.every(t=>t>=8&&t<=11))
  for(const t of next){forms.spawn();assert.equal(forms.type,t)}
  const meltdown=board('Kernschmelze')
  for(let i=0;i<3;i++)meltdown.spawn()
  assert.ok(meltdown.core>=0&&meltdown.untilCore>=3&&meltdown.untilCore<=5)
  const slow=board('Schwerelosigkeit'),fast=board('Adrenalin')
  slow.tick(800,30800);fast.tick(800,30800)
  assert.equal(slow.y,0);assert.equal(fast.y,2)
  const m=room(3,{chaos:true})
  m.chaos.name='Erdbeben'
  for(const p of m.players)p.board.grid[100]=2
  m.elapsed=29960;m.step(40)
  assert.ok(m.players.every(p=>p.board.grid[190]===2))
  assert.ok(m.players.every(p=>!p.board.anim.magnet),'quake has its own effect')
})
test('Blitzduell pays all simultaneous winners once and ignores old lines',()=>{
  const m=storm('Blitzduell'),[p,q,r]=m.players
  p.board.lines+=4;q.board.lines+=4;r.board.lines+=3
  m.step(40);r.board.lines++;m.step(40)
  assert.deepEqual(m.players.map(p=>p.board.score),[1000,1000,0])
  assert.deepEqual(m.view().players.map(p=>p.duelLines),[4,4,3])
  assert.ok(m.view().chaos.result.includes(q.name))
})
test('repeat hits extend protection, control effects share lockout and rejected extras stay in hand',()=>{
  const m=room(),[p,q]=m.players
  m.impact(p,q,'Frost')
  assert.equal(q.board.effects.Schutz,3000)
  q.board.tick(4000,4000);m.elapsed=4000
  p.board.inventory[0]='Spiegel'
  m.input(p,'slot1')
  assert.equal(p.board.inventory[0],'Spiegel')
  assert.equal(q.board.warning,null)
  m.impact(p,q,'Turbo')
  assert.equal(q.board.effects.Schutz,5000)
  m.impact(p,q,'Nebel')
  assert.equal(q.board.effects.Schutz,7000)
  delete q.board.effects.Schutz
  assert.equal(m.hit(p,'Virus'),false)
  q.board.tick(8000,12000);m.elapsed=12000
  assert.equal(m.hit(p,'Spiegel'),true)
})
test('award metrics track danger periods, precision, rank gains and blocked attack streaks',()=>{
  const m=room(3,{goal:'score'}),[p,q,r]=m.players
  p.board.grid[40]=2;q.board.score=300;r.board.score=200
  m.step(40);p.board.grid[40]=0;m.step(40);p.board.grid[40]=2;m.step(40)
  clear(p.board);p.board.score=600;m.step(40)
  assert.equal(p.nerves,80);assert.equal(p.danger,40)
  assert.equal(p.climb,2)
  m.credit(p,q);m.credit(p,r)
  r.board.effects.Schild=500
  m.defend(p,r,{item:'Müll'})
  assert.equal(p.streak,0)
  const rows=m.view().players
  rows[0].holes=0;rows[1].holes=1
  const won=awardRound(rows,'score',60000).filter(a=>a.id===p.id).map(a=>a.name)
  for(const name of ['Architekt','Eiskalt','Underdog','Nerven aus Stahl','Doppelagent','Serientäter'])assert.ok(won.includes(name),name)
  m.elapsed=30200;m.step(40);assert.equal(p.climb,0)
})
