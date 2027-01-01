import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {machine,bootPad} from '../app/public/jumpprix/machine.js'
import {areaFor,travel} from '../app/public/jumpprix/territories.js'
import {startZone,zoneStep} from '../app/public/jumpprix/zones.js'

const rom=readFileSync(process.env.LANCADE_SMW_ROM||new URL('../Privatarchiv/Quellen/Super Mario World (USA).sfc',import.meta.url))
const mod=await WebAssembly.compile(readFileSync('out/jumpprix/wasm/world.wasm'))
const hash=d=>createHash('sha256').update(d).digest('hex')
const game=machine(mod,{rom,hash:d=>Buffer.from(hash(d),'hex')})
for(let n=1;n<=1990;n++)game.step(bootPad(n))
const area=areaFor('all'),r=game.ram()
const step=pad=>zoneStep(game,area,pad)
const word=i=>r[i]+256*r[i+1]
const wait=()=>{
  for(let n=0;n<200&&(r[256]!==14||r[0x13d9]!==3);n++)step(0)
  assert.equal(r[256],14)
}
const enter=id=>{
  step(travel+id)
  wait()
  for(let n=0;n<300&&r[256]!==20;n++)step(n===1?1:0)
  assert.equal(r[0x13bf],id)
  assert.equal(r[256],20)
}
const start=game.memory().slice()
function visuals(passed){
  game.memory().set(start)
  startZone(r,area)
  if(!passed)r[0x1eeb]&=127
  wait()
  for(let i=0;i<30;i++)step(0)
  const map=hash(game.video())
  assert.equal(game.video()[150*256+169],0xffefb5,'new road to Yoshi’s Island 3')
  if(passed){
    const snapshot=game.memory().slice(),actors=new Set()
    const x=word(0x1f17)-(word(0x1a)<<16>>16),y=word(0x1f19)-(word(0x1c)<<16>>16)
    for(let skin=0;skin<19;skin++){
      game.memory().set(snapshot)
      game.costume(skin);step(0)
      assert.equal(game.action(),1,'small idle pose '+skin)
      const pixels=[]
      for(let j=y-21;j<=y+9;j++)pixels.push(...game.video().slice(j*256+x-12,j*256+x+12))
      actors.add(hash(new Uint32Array(pixels)))
    }
    assert.equal(actors.size,19)
    game.memory().set(snapshot)
    step(travel+17);wait() // Soda Lake, below the ladder to Cheese Bridge
    const wake=new Set()
    for(let n=0;n<40;n++){step(0);wake.add(game.action())}
    assert.ok(wake.has(164)&&wake.has(165))
    for(let skin=0;skin<19;skin++){
      game.costume(skin);step(0)
      const crop=(game.action()-120)>>1
      assert.ok(crop>=20&&crop<=25,'half-height swimming '+skin)
      assert.equal(game.video()[127*256+128],0xffffff,'native ripple '+skin)
    }
    const climbing=new Set()
    for(let n=0;n<60;n++){
      step(n===0?16:0)
      if(n>=12&&n<46){
        assert.equal(r[0x1f13],22)
        climbing.add(game.action())
      }
    }
    assert.deepEqual([...climbing].sort(),[1,2],'keep small poses on the ladder')
    step(travel+17);wait()
    for(let i=0;i<15;i++)step(0)
    assert.ok(game.action()>=120)
    step(travel+41);wait()
    for(let i=0;i<15;i++)step(0)
    assert.equal(game.action(),1,'no ripples after travelling to dry ground')
    game.memory().set(snapshot)
    const poses=new Set()
    for(let i=0;i<32;i++){step(128);poses.add(game.action())}
    assert.deepEqual([...poses].sort(),[1,2])
    wait()
    step(1)
    for(let n=31;n>1;n--){
      assert.equal(game.action(),200+n)
      step(0)
    }
    game.memory().set(snapshot)
  }
  enter(42)
  for(let n=0;n<100;n++)step(130)
  return [map,hash(game.video())]
}
assert.deepEqual(visuals(false),visuals(true),'post-Special palette or Koopa graphics')
assert.equal(r[0x1f2e],87)
const lives=r[0xdbe]
const time=()=>{
  const stripe=[]
  for(let y=23;y<31;y++)stripe.push(...game.video().slice(y*256+152,y*256+184))
  return hash(new Uint32Array(stripe))
}
const snapshot=game.memory().slice()
function hud(frames,credit=0){
  game.memory().set(snapshot)
  game.raceTime(frames,credit);step(0)
  return time()
}
assert.equal(hud(0),hud(301,5))
assert.notEqual(hud(0),hud(61))
assert.notEqual(hud(0,5),hud(301))
assert.equal(hud(0,5),hud(61,6))
game.memory().set(snapshot)
for(let n=100;n<354;n++)step(130)
const block=r.subarray(0x9e,0xaa).indexOf(0xb9)
assert.notEqual(block,-1)
// Stand directly under the actual information box in Yoshi's Island 2.
r[148]=r[0xe4+block];r[149]=r[0x14e0+block];r[0x7b]=0
for(let n=0;n<25;n++){
  step(1)
  assert.equal(r[0x1558+block]|r[0x1426]|r[0x1b89],0)
  assert.ok(word(150)>=330)
}
assert.equal(word(150),352)
r[0x96]=20;r[0x97]=1;r[0x7d]=16
for(let n=0;n<33;n++)step(0)
assert.deepEqual([word(150),r[0x1471],r[0x1426]],[305,1,0])
step(8192);wait()
assert.equal(r[0x1f2e],87)
for(let i=0;i<30;i++)step(0)
assert.equal(game.video()[150*256+169],0xffefb5)
console.log('PASS palette, roads, walking and entry, signed TIME, solid message box and retreat')

enter(41)
const song=r[0xdda]
const stun=()=>game.read(Buffer.alloc(199))[198]
for(let n=0;n<200&&!stun();n++)step(130)
assert.ok(song)
assert.deepEqual([r[0x1dfb],r[0xdda]],[0,song])
const x=word(148)
const checkpoint=game.memory().slice()
for(let i=180;i>0;i--){
  assert.equal(stun(),i)
  assert.equal(word(148),x)
  assert.equal(r[0xdbe],lives)
  step(131)
  assert.deepEqual([r[0x1dfb],r[0xdda]],[0,song])
}
assert.equal(stun(),0)
for(let n=0;n<20;n++)step(130)
assert.ok(word(148)>x)
game.memory().set(checkpoint)
assert.equal(stun(),180)
step(8192);wait()
assert.equal(stun(),0)
console.log('PASS nonlethal contact, 180 locked frames, recovery and checkpoint replay')

enter(42)
// Compare the actual stereo output with an uninterrupted run from the
// same snapshot. A valid song number alone does not mean the SPC is playing.
function checkRetryMusic(cause,trigger,midwayX){
  const before=game.memory().slice(),song=r[0xdda],level=r[0x13bf]
  assert.ok(song>0 && song<0x40)
  let restarted=false
  function listen(){
    return Array.from({length:160},()=>{
      const count=step(0)
      if(!restarted&&r[256]===15){
        restarted=true
        if(cause==='crush')assert.equal(r[0x77]&0x1c,0x1c)
      }
      assert.equal(r[0xdda],song)
      return game.audio(count).slice()
    })
  }
  const uninterrupted=listen()
  assert.equal(restarted,false)
  for(const mid of [0,1]){
    game.memory().set(before)
    r[0x13ce]=mid
    restarted=false
    trigger()
    const retry=listen()
    assert.ok(restarted,cause+' did not trigger a retry')
    assert.deepEqual([r[256],r[0x13bf],word(148),r[0xdbe]],[20,level,mid?midwayX:16,lives])
    // Allow <1 ms of sample phase drift, but no silence, seek or restart.
    for(const start of [0,32,64,96,128]){
      let best=0
      for(let offset=-30;offset<=30;offset++){
        let aa=0,bb=0,ab=0
        for(let i=start;i<start+32;i++){
          const a=uninterrupted[i],b=retry[i]
          for(let j=60;j<a.length-60;j+=5){
            const x=a[j],y=b[j+2*offset]
            aa+=x*x;bb+=y*y;ab+=x*y
          }
        }
        if(aa&&bb)best=Math.max(best,ab/Math.sqrt(aa*bb))
      }
      assert.ok(best>.9,cause+' music at frame '+start+' midway='+mid+' correlation='+best)
    }
  }
  game.memory().set(before)
  console.log('PASS continuous music at start and midway after '+cause)
}
for(let n=0;n<45;n++)step(0)
checkRetryMusic('crush',()=>{
  // Put a moving Layer 2 ceiling above the floor and let the game detect
  // the two-sided collision, without forcing a death state.
  r[0x5b]=0x80;r[0x28]=244;r[0x29]=255
  for(let i=0;i<16;i++){
    const tile=0xe300+23*16+i
    r[tile]=0x30;r[tile+65536]=1
  }
},2320)
for(let n=0;n<45;n++)step(0)
checkRetryMusic('pit fall',()=>{r[0x97]=2;r[0x96]=12},2320)
for(const mid of [0,1,1]){
  r[0x13ce]=mid
  r[0x97]=2;r[0x96]=12
  for(let n=0;n<40&&r[256]===20;n++)step(0)
  assert.equal(r[256],15)
  for(let n=0;n<300&&r[256]!==20;n++)step(0)
  assert.deepEqual([r[256],r[0x13bf],word(148),r[0xdbe]],[20,42,mid?2320:16,lives])
}
console.log('PASS respawns from start and midway, no life deduction')
step(8192);wait()
enter(37)
for(let n=0;n<560;n++)step(0)
// Drop into Iggy's first lava pool, with the original collision routine.
checkRetryMusic('lava',()=>{r[0x94]=224},1808)
r[0x94]=224
for(let n=0;n<60&&r[256]===20;n++)step(0)
assert.equal(r[256],15)
for(let n=0;n<770;n++)step(0)
assert.deepEqual([r[256],r[0x13bf],word(148),word(150),r[0xdbe]],[20,37,16,352,lives])
console.log('PASS lava restarts the same castle')
