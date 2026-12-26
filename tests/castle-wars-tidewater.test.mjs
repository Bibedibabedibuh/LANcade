import test from 'node:test'
import assert from 'node:assert/strict'
import {War} from '../app/games/thronewars/war.mjs'
import {formation,productionTicks} from '../app/public/thronewars/kingdoms.js'
import {acquire} from '../app/games/thronewars/acquire.mjs'
import {impact,strike,support} from '../app/games/thronewars/abilities.mjs'
import {warSounds} from '../app/public/thronewars/war-audio.js'
import {battleMusic} from '../app/public/castle/music.js'
import {sampleNames} from '../app/public/castle/samples.js'
import {projectiles} from '../app/public/castle/projectiles.js'

function match(){
  const w=new War(419,formation(4,2,false),{duration:360,grouped:true,land:0})
  w.cues=[]
  const unit=(id,kind,x)=>{
    const p=w.players[id]
    p.plots[0]={kind,level:1,ready:w.tick-productionTicks}
    w.produce(p)
    p.plots[0]=null
    return Object.assign(w.units.at(-1),{x,y:500})
  }
  return {w,unit}
}

test('Reichweite vor Priorität, Zielfokus bei kleinen Verschiebungen und Gegenwehr',()=>{
  const {w,unit}=match(),a=unit(0,0,500),b=unit(1,0,535),c=unit(3,3,548)
  assert.equal(acquire(w,a,98),b)
  c.x=538
  assert.equal(acquire(w,a,98),b)
  strike(w,c,a)
  impact(w,w.shots.shift())
  assert.equal(acquire(w,a,98),c)
  c.hp=0
  assert.equal(acquire(w,a,98),b)
  b.x=680
  assert.equal(acquire(w,a,98),undefined)
})

test('Schamanen warten auf Feindkontakt und Heiler verteilen ihre Hilfe',()=>{
  const {w,unit}=match(),shaman=unit(1,3,500),axe=unit(1,0,523)
  support(w,shaman)
  assert.equal(shaman.nextCast,0)
  const a=unit(0,3,590),b=unit(0,3,615),x=unit(2,0,559),y=unit(2,0,640)
  support(w,shaman)
  assert.equal(axe.hasteUntil,40)
  x.hp-=100;y.hp-=15
  support(w,a);support(w,b)
  assert.equal(x.hp,x.max-64)
  assert.equal(y.hp,y.max)
})

test('Ein Stein bleibt auf Kurs, auch wenn das ursprüngliche Ziel ausweicht oder fällt',()=>{
  const {w,unit}=match(),catapult=unit(1,4,500),a=unit(0,0,710),b=unit(2,0,730),friend=unit(1,0,750)
  strike(w,catapult,a)
  const shot=w.shots.shift()
  a.x+=200
  assert.equal(shot.aim.x,710)
  assert.equal(shot.projectile,'shell')
  impact(w,shot)
  assert.equal(a.hp,a.max)
  assert.equal(b.hp,b.max-6)
  assert.equal(friend.hp,friend.max)
  assert.deepEqual(w.cues.slice(-2),[['impact','shell',710,500],['health',b.id,730,500,-6]])
  a.hp=0;w.shots.push(shot)
  for(const u of w.units)u.stunned=100
  for(let i=0;i<shot.steps;i++)w.step()
  assert.equal(w.shots.length,0)
  assert.equal(b.hp,b.max-12)
})

test('Alle zehn Truppentypen nutzen lokale Klangdateien und passende Flugbahnen',()=>{
  for(const race of [0,1])for(let kind=0;kind<5;kind++){
    const {w,unit}=match(),a=unit(race,kind,550),b=unit(1-race,0,590)
    const old=structuredClone(w.snapshot()),sounds=[]
    const engine=warSounds({play:id=>sounds.push(id),announce:id=>sounds.push(id)})
    const room={side:race,watch:true},view={scene:{},byId:w.byId}
    engine.frame(null,old,room,view)
    w.tick=2
    strike(w,a,b)
    if(w.shots.length){
      const shot=w.shots.shift()
      assert.ok(projectiles[shot.projectile])
      impact(w,shot)
    }
    const now={...w.snapshot(),cues:w.cues}
    engine.frame(old,now,room,view)
    assert.equal(sounds[0],'hcapture')
    assert.ok(sounds.length>=2)
    assert.ok(sounds.every(id=>id==='sword'||sampleNames.includes(id)),sounds.join())
    const count=sounds.length
    engine.frame(now,now,room,view)
    assert.equal(sounds.length,count)
  }
  assert.deepEqual([0,1,2,3,4,5].map(battleMusic),['alliance','alliance','horde','horde','alliance','horde'])
})

test('Anmeldungen mitten im Kampf spielen weder einen alten Treffer noch die Startfanfare ab',()=>{
  const {w}=match(),played=[]
  const fx=warSounds({play:id=>played.push(id),announce:id=>played.push(id)})
  w.tick=342
  const room={side:0},view={scene:{},byId:w.byId}
  const join={...structuredClone(w.snapshot()),cues:[['impact','shell',40,40]]}
  fx.frame(null,join,room,view)
  assert.deepEqual(played,[])
  w.command(0,{type:'build',kind:0,plot:0})
  w.tick++
  const started=structuredClone(w.snapshot())
  fx.frame(join,started,room,view)
  w.tick+=50
  fx.frame(started,w.snapshot(),room,view)
  assert.deepEqual(played,['constrct','pswrkdon'])
})
