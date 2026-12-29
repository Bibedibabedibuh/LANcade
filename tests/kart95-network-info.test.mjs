import {test} from 'node:test'
import assert from 'node:assert/strict'
import {networkMeter,networkLines} from '../app/public/kart95/network-info.js'

test('P95 needs sixty confirmations, slides and clears on change of role or reconnect',()=>{
  const m=networkMeter()
  m.frame(0,0,'driver')
  for(let i=1;i<=120;i++){
    m.sent(i,100*i)
    m.frame(i,101*i,'driver')
    m.frame(i,101*i+1,'driver')
    const sample=m.sample(101*i+2)
    assert.equal(sample.p95,i<60?undefined:i-3)
    for(const en of [false,true])assert.equal(networkLines(sample,false,en).includes('P95'),i>=60)
  }
  m.frame(120,13000,'watch')
  assert.equal(m.sample(13000).p95,undefined)
  m.frame(120,13001,'driver')
  for(let i=1;i<=65;i++)m.sent(120+i,13001+i)
  m.frame(185,13101,'driver')
  assert.equal(m.sample(13101).p95,91)
  m.reset()
  m.frame(185,13200,'driver')
  assert.equal(m.sample(13200).p95,undefined)
})

test('Only new acknowledgements refresh the age. Skipped sequences are counted once',()=>{
  const m=networkMeter()
  m.frame(99,0,'driver')
  m.sent(100,5);m.sent(101,10);m.sent(102,17)
  m.frame(101,45,'driver')
  m.frame(101,65,'driver')
  m.frame(100,70,'driver')
  assert.deepEqual(m.sample(80),{mode:'driver',status:'Stabil',age:10,delay:35,
    ackAge:35,skipped:1,open:1,queue:0})
  m.frame(102,82,'driver')
  assert.equal(m.sample(82).open,0)
  assert.equal(m.sample(82).skipped,1)
  // The heartbeat interval can exceed the response threshold while idle.
  m.frame(102,205,'driver')
  assert.equal(m.sample(210).status,'Stabil')
  assert.equal(m.sample(210).ackAge,128)
})

test('Countdown, spectator, connection replacement and rematch never inherit outstanding inputs',()=>{
  const m=networkMeter()
  m.frame(0,0,'start');m.sent(500,1);m.frame(0,490,'start')
  assert.equal(m.sample(500).status,'Start')
  m.frame(500,505,'driver');m.sent(501,506)
  assert.equal(m.sample(606).status,'Verzögert')
  m.frame(500,610,'watch')
  assert.equal(m.sample(610).open,0)
  assert.doesNotMatch(networkLines(m.sample(610),false),/Antwort|Bestätigt|Sendepuffer/)
  m.reset()
  assert.equal(m.sample(800).status,'Getrennt')
  m.frame(501,810,'driver');m.sent(502,815)
  m.frame(501,820,'driver')
  assert.equal(m.sample(820).ackAge,null)
  m.frame(502,860,'driver')
  assert.equal(m.sample(860).delay,45)
  m.reset();m.frame(0,900,'driver');m.sent(1,905);m.frame(1,950,'driver')
  assert.equal(m.sample(951).skipped,0)
})

test('A stalled ring never recycles timestamps or loses the count of pending inputs',()=>{
  const m=networkMeter()
  m.frame(0,0,'driver')
  for(let i=1;i<=2000;i++)m.sent(i,i)
  assert.equal(m.sample(2010).status,'Keine Daten')
  m.frame(1,2020,'driver')
  assert.equal(m.sample(2020).delay,null)
  assert.equal(m.sample(2020).status,'Verzögert')
  m.frame(1999,2030,'driver')
  assert.equal(m.sample(2030).skipped,1997)
  assert.equal(m.sample(2030).delay,31)
  assert.equal(m.sample(2030).open,1)
  assert.equal(m.sample(2030,65536).status,'Sendestau')
  assert.match(networkLines(m.sample(2030,70000),true),/Sendepuffer 69 KiB/)
  assert.equal(m.sample(2030,0).status,'Stabil')
})

// Keep delivery FIFO, including a burst where several snapshots arrive
// together. The input heartbeat here is 67 ms, snapshots every 49 ms.
for(const [profile,delay] of [
  ['local',()=>0],['45 ms each way',()=>45],
  ['jitter',i=>[10,80,40,120,15][i%5]],['reconnect',()=>0]
])test('Observe real sequence coverage within one snapshot interval – '+profile,()=>{
  const m=networkMeter(),events=[],inputs=[]
  m.frame(0,0,'driver')
  if(profile==='reconnect'){
    m.sent(31,1);m.reset()
    assert.equal(m.sample(300).status,'Getrennt')
    m.frame(31,301,'driver')
  }
  const base=profile==='reconnect'?31:0
  let outbound=0,inbound=0
  for(let i=1;i<=55;i++){
    const time=400+i*67
    outbound=Math.max(outbound,time+delay(i))
    const input={time,seq:base+i,outbound}
    inputs.push(input);events.push(input)
  }
  for(let i=0;i<90;i++){
    const snap=400+i*49
    inbound=Math.max(inbound,snap+delay(i))
    events.push({time:inbound,ack:inputs.findLast(a=>a.outbound<=snap)?.seq??base})
  }
  let latest=base,covered=0,late=false
  for(const e of events.sort((a,b)=>a.time-b.time)){
    if(e.seq){m.sent(e.seq,e.time);continue}
    m.frame(e.ack,e.time,'driver')
    if(e.ack<=latest)continue
    covered+=e.ack-latest-1
    latest=e.ack
    const measured=m.sample(e.time)
    assert.equal(measured.delay,e.time-inputs[latest-base-1].time)
    assert.equal(measured.ackAge,0)
    assert.equal(measured.skipped,covered)
    if(measured.delay>=100){
      assert.equal(measured.status,'Verzögert')
      late=true
    }
  }
  assert.equal(latest,base+55)
  assert.equal(late,profile==='jitter'||profile==='45 ms each way')
  m.sent(latest+1,4900);m.frame(latest+1,4949,'driver')
  assert.equal(m.sample(4949).status,'Stabil')
})
