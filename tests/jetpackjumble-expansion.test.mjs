import test from 'node:test'
import assert from 'node:assert/strict'
import {race,tick,collect,collide} from '../app/games/jetpackjumble/race.mjs'
import {clearApproach} from '../app/games/jetpackjumble/specials.mjs'
import {runner,course,fly,vertical,phaseY,shape,contact,nearRadius,passage,waterLine,MAX,TOP,speed} from '../app/public/jetpackjumble/rules.js'
import {aimRocket,segments,flight,lockDistance} from '../app/public/jetpackjumble/director.js'
import {preview} from '../app/public/jetpackjumble/motion.js'
import {signals} from '../app/public/jetpackjumble/audio.js'

const pilot=(ride=0,fields={})=>({...runner({id:'local'},0),ride,until:900,...fields})
const move=(p,n,down,at=0)=>{
  p.down=down
  for(let i=1;i<=n;i++)fly(p,at+i)
  return p
}

test('thrust, lift-off, stopping and dive recovery stay in the intended ranges',()=>{
  const p=move(pilot(),6,true)
  assert.ok(p.y>=.45&&p.y<=.6)
  const q=move(pilot(0,{y:1,vy:18}),21,false)
  assert.ok(q.y-1>=2.7&&q.y-1<=3)
  const d=move(pilot(0,{y:16,vy:-17}),11,true)
  assert.ok(d.vy<0)
  assert.ok(move(d,1,true,11).vy>=0)
  const tap=move(pilot(0,{tap:true}),3,false)
  assert.ok(tap.y>.1&&tap.y<.2)
  const roof=move(pilot(0,{y:22.95,vy:18}),1,true)
  assert.ok(roof.roof&&roof.vy<0)
  const crash=pilot(0,{y:1})
  collide(crash,100)
  assert.equal(crash.guard,190)
  assert.equal(crash.vy,9)
  assert.equal(move(crash,1,true,100).x,speed(101)*.4/60)
})

test('jump buffer, spring rebound, dive slam and retained wing impulse',()=>{
  const car=pilot(1,{y:.1,vy:-15})
  move(car,1,true)
  assert.equal(car.y,0)
  assert.ok(move(car,1,false,1).vy>30)
  const high=move(pilot(1),50,true)
  const low=move(pilot(1,{tap:true}),50,false)
  assert.ok(high.y>low.y+5)
  const box=move(pilot(2,{y:.1,vy:-25}),1,false)
  assert.ok(box.spring>3)
  assert.ok(move(box,1,false,1).vy>8)
  const slam=move(pilot(2,{y:10,vy:1}),12,true)
  assert.ok(slam.vy< -12)
  assert.ok(move(pilot(3,{vy:6}),1,true).vy>move(pilot(3,{vy:-12}),1,true).vy)
  const glide=move(pilot(3,{y:12}),35,true)
  assert.ok(glide.glide)
  assert.ok(!move(glide,55,true,35).glide)
  const board=move(pilot(4),80,true)
  assert.ok(board.invert&&board.y===TOP&&board.vy===0)
})

for(let ride=0;ride<8;ride++)test('six predicted ticks follow host flight on drive '+ride,()=>{
  const p=pilot(ride,{y:7.8})
  for(let t=0;t<600;t+=6){
    const pre=structuredClone(p),down=t%42<19
    const predicted=preview(p,t,t+6,down)
    assert.deepEqual(p,pre)
    move(p,6,down,t)
    for(const k of ['y','vy','x','charge','invert','glide','phaseAt','splashAt','contactAt'])
      assert.equal(predicted[k],p[k],k)
    assert.ok(p.y>=0&&p.y<=TOP&&Number.isFinite(p.vy))
  }
})

test('a phase jump has a cooldown and no horizontal gain or cross-map slipstream',()=>{
  const p=pilot(5,{trail:[1,2,3,4]})
  move(p,1,true,59)
  assert.equal(p.x,speed(60)/60)
  assert.equal(p.y,phaseY(p,60))
  assert.equal(p.trail.length,0)
  move(p,1,false,60);move(p,1,true,61)
  assert.equal(p.phaseAt,60)
  move(p,12,false,62);move(p,1,true,74)
  assert.equal(p.phaseAt,75)
})

test('a deeper dive gives a higher jump, then the skimmer rests without splash chatter',()=>{
  function arc(depth){
    const p=pilot(6,{y:waterLine-depth})
    let peak=0,count=0
    for(let n=1;n<600;n++){
      const before={...p}
      fly(p,n)
      peak=Math.max(peak,p.y)
      if(signals(before,p,n).includes('splash'))count++
    }
    assert.ok(count<10)
    assert.equal(p.y,waterLine)
    return peak
  }
  assert.ok(arc(10)>arc(3)+3)
})

test('dragon fire clears a personal bar, never a laser or another pilot’s route',()=>{
  const g=race([{id:'a'},{id:'b'}],23)
  g.tick=1;g.items=[]
  g.hazards=[{kind:'bar',x:10,y:4.5,slope:0,phase:0}]
  const [p,q]=g.players
  collect(p,{kind:'car',ride:7},1)
  p.guard=0;p.down=true
  for(let i=0;i<42;i++)tick(g)
  assert.equal(p.burned,10)
  assert.equal(p.broken,0)
  assert.equal(q.hits,1)
  g.hazards.push({kind:'laser',x:24,y:0,phase:53})
  for(let i=0;i<42;i++)tick(g)
  assert.equal(p.broken,1)
  assert.equal(p.burned,undefined)
})

test('all generated phrases meet the eight-drive clearance checks at stacked speed',()=>{
  const moves=new Set(),lasers=new Set(),flights=new Set(),lengths=new Set()
  for(let i=0;i<300;i++){
    const c=course(i)
    for(const [j,a] of c.hazards.entries()){
      const prev=c.hazards[j-1]
      if(a.flight)flights.add(a.flight)
      if(a.motion)moves.add(a.motion)
      if(a.formation)lasers.add(a.formation)
      if(a.slalom){
        assert.equal(a.slalom,1+(prev.slalom||0))
        if(prev.slalom)assert.notEqual(a.high,prev.high)
        if(!c.hazards[j+1]?.slalom)lengths.add(a.slalom)
      }
      if(prev?.kind==='salvo'){
        assert.equal(a.x-prev.x,12)
        assert.equal(a.high,prev.high)
      }else assert.ok(passage(a,prev))
    }
    for(const item of c.items.filter(a=>a.ride)){
      const next=c.hazards.find(a=>a.x>item.x)
      if(next)assert.ok((next.x-item.x-8)/MAX>=1.25)
    }
  }
  assert.equal(moves.size,7)
  assert.equal(lasers.size,5)
  assert.equal(flights.size,7)
  assert.deepEqual([...lengths].sort(),[3,4,5])
  assert.equal(passage({x:20,kind:'press',high:true}),false)
})

test('direction, separate rotor hubs, laser precharge, stagger and mode durations',()=>{
  const a={kind:'rotor',x:30,y:8,phase:0,period:200,direction:1,motion:'double'}
  const [left,right]=segments(shape(a,25))
  assert.ok(left.y2>left.y1&&right.y2<right.y1)
  const wall={kind:'laser',x:10,high:true,formation:'stair',notice:90,phase:0}
  const p=pilot(0,{x:10,y:2})
  assert.equal(contact(p,wall,89),undefined)
  assert.ok(contact(p,wall,90).hit)
  assert.deepEqual(segments(shape(wall,101)).map(s=>s.live),[true,false,false])
  assert.ok(segments(shape(wall,114)).every(s=>s.live))
  assert.ok(!shape(wall,160,p,'classic').live&&shape(wall,160,p,'party').live)
  assert.equal(clearApproach(p,[wall],120),false)
  assert.equal(clearApproach(p,[{...wall,x:100}],120),true)
})

test('missile tracking freezes, bounce reflects, fan spans three lanes, duds only in party',()=>{
  const a={x:100,y:5,kind:'rocket',high:true,flight:'chase',notice:81,phase:0}
  const p=pilot(0,{x:53,y:6})
  aimRocket(p,a,'party')
  p.y=17;aimRocket(p,a,'party')
  const lock=p.aim.y
  assert.ok(lock>6&&lock<17)
  p.x=a.x-lockDistance(a,'party')
  aimRocket(p,a,'party')
  assert.equal(p.aim.y,lock)
  delete p.aim
  a.flight='bounce'
  const h=x=>{const s=shape(a,0,{x});return (s.y1+s.y2)/2}
  assert.equal(h(88),0)
  assert.equal(h(79),h(97))
  a.flight='fan'
  assert.equal(segments(shape(a,0,{x:100})).length,3)
  a.flight='dud'
  assert.equal(flight(a,'classic'),'straight')
  Object.assign(p,{x:100,y:5})
  assert.equal(contact(p,a,0,'party'),undefined)
  assert.ok(contact(p,a,0,'classic').hit)
})

test('near ranges follow the silhouette while hit radii stay identical',()=>{
  const radii=new Set()
  for(let ride=0;ride<8;ride++){
    const p=pilot(ride,{x:9,y:0})
    radii.add(nearRadius(p))
    const a={kind:'bar',x:9,slope:0,y:6.25,phase:0}
    assert.ok(contact(p,a,0).hit)
    a.y+=.1
    assert.ok(!contact(p,a,0).hit)
  }
  assert.equal(radii.size,8)
})

test('complete slaloms at maximum speed with steering only, no protection or pickups',()=>{
  for(let seed=0;seed<120;seed++){
    const list=course(seed).hazards.filter(a=>a.slalom)
    for(let i=0;i<list.length;i++){
      if(list[i].slalom!==1)continue
      for(let ride=0;ride<8;ride++){
        const p=pilot(ride,{until:900-seed,x:list[i].x-46})
        let k=i
        for(let n=1;n<900;n++){
          const a=list[k]
          if(!a||k>i&&a.slalom===1)break
          const d=a.x-p.x,hi=a.high
          let down=(hi?18:5)>p.y+p.vy*.17
          if(ride===1)down=hi&&d<32
          if(ride===2)down=!hi||d>28
          if(ride===3)down=hi&&n%12===1
          if(ride===4)down=p.invert!==hi
          if(ride===5)down=hi?p.y<14.2&&phaseY(p,n)>14.2:p.y>8.8&&phaseY(p,n)<8.8
          if(ride===6)down=!hi||d>29
          if(ride===7)down=!hi
          p.x+=MAX/60
          vertical(p,n,down&&!p.held,down)
          p.held=down
          if(Math.abs(d)<10)assert.ok(!contact(p,a,n,'party')?.hit,[seed,i,ride,n].join('/'))
          if(d< -8)k++
        }
        assert.ok(k-i>=3&&k-i<=5)
      }
    }
  }
})
