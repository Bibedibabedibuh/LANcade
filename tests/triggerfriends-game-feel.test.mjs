import test from 'node:test'
import assert from 'node:assert/strict'
import {tacticalMatch as match,tacticalTick as tick,tacticalView as view,tacticalInput as input} from '../app/games/triggerfriends/tactics.mjs'

// Controlled sightlines independent of spawns and map props.
function scene(mode=3,n=2,seed=412){
  const players=Array.from({length:n},(_,i)=>({id:'s'+i,team:i%2,name:'Test'+i,avatar:i,online:true}))
  const s=match(players,seed,0,{mode,winTarget:1})
  Object.assign(s,{stage:'live',liveAt:0,until:5400,blocks:[]})
  s.map.doors=[]
  s.players.forEach((p,i)=>Object.assign(p,{x:2+4*(i%2),y:2+Math.floor(i/2)*1.1,a:(i%2)*Math.PI}))
  return s
}
function send(s,p,data){
  input(s,p,{seed:s.seed,seq:p.seq+1,tick:s.t,x:0,y:0,a:p.a,...data})
}
const own=(s,p)=>view(s,p).players.find(q=>q.id===p.id)
const impact=e=>e.type==='hit'||e.type==='out'
const hitCue=c=>['hit','armor','helmet','stab','out'].includes(c[2])
const smoke=s=>s.zones.push({x:4,y:2,radius:1,k:9,until:s.t+2})

for(const mode of [3,4]){
  test('Only the shooter receives one timestamp per visible hit, mode '+mode,()=>{
    const s=scene(mode,8),[p,q,friend]=s.players
    send(s,p,{fire:true});tick(s)
    assert(q.hp<100)
    assert.equal(own(s,p).confirmed,1)
    assert.equal(own(s,p).damage,undefined)
    assert(view(s,q).cues.some(hitCue))
    for(const client of [q,friend,null])assert(view(s,client).players.every(v=>v.confirmed===undefined))
    for(let i=0;i<8;i++){tick(s);assert.equal(own(s,p).confirmed,1)}
    tick(s)
    assert.equal(own(s,p).confirmed,undefined)
  })

  test('Eight concurrent hits stay private, no duplicate confirmation from repeated snapshots, mode '+mode,()=>{
    const s=scene(mode,8)
    for(const p of s.players)send(s,p,{fire:true})
    tick(s)
    assert.equal(s.events.filter(impact).length,8)
    for(const p of s.players){
      for(let i=0;i<3;i++){
        const markers=view(s,p).players.filter(row=>row.confirmed!=null)
        assert.deepEqual(markers.map(v=>[v.id,v.confirmed]),[[p.id,s.t]])
      }
    }
  })
}

test('100 smoke hits never disclose damage, cues or markers, including when smoke clears',()=>{
  for(let i=0;i<100;i++){
    const s=scene(3+i%2,2,1000+i),[p,q]=s.players
    smoke(s)
    q.helmet=true;q.armor=i%2?100:0
    send(s,p,{fire:true});tick(s)
    assert(q.hp<100)
    assert(view(s,q).cues.some(hitCue))
    assert.equal(view(s,p).players[1].x,undefined)
    for(let j=0;j<3;j++){
      const state=view(s,p)
      assert(!state.events.some(impact))
      assert(!state.cues.some(hitCue))
      assert(!state.players.some(row=>row.damage!=null||row.confirmed!=null))
      tick(s)
    }
    assert.equal(view(s,p).players[1].x,q.x)
  }
})

test('No signal behind a facade, outside the camera, through a window, or for a friendly hit',()=>{
  for(const kind of ['facade','zoom','window','friendly']){
    const s=scene(3,4),[p,q,ally]=s.players
    if(kind==='facade')s.blocks.push({l:5,r:7,t:2.7,b:4,clearance:.13})
    if(kind==='zoom')q.x=7
    if(kind==='window'){
      s.map.windows=1
      s.blocks.push({l:3,r:4,t:1,b:3,crate:0})
      p.guns[1]={k:4,ammo:30,stock:30};p.slot=1
    }
    if(kind==='friendly'){
      s.friendlyFire=1
      Object.assign(ally,{x:4,y:2})
    }
    send(s,p,{fire:true,zoom:kind==='zoom',cameraScale:kind==='zoom'?1.98:1});tick(s)
    assert((kind==='friendly'?ally:q).hp<100,kind)
    assert.equal(own(s,p).confirmed,undefined,kind)
    if(kind!=='friendly')assert(!view(s,p).cues.some(hitCue),kind)
  }
})

test('Grenade uses visibility at detonation, lingering fire confirms only once',()=>{
  for(const hidden of ['smoke','behind','blind','none']){
    const s=scene(),[p,q]=s.players
    if(hidden==='smoke')smoke(s)
    if(hidden==='behind')p.a=Math.PI
    if(hidden==='blind')p.flash=10
    s.grenades.push({owner:p,x:q.x,y:q.y,k:8,until:1})
    tick(s)
    assert(q.hp<100)
    assert.equal(own(s,p).confirmed,hidden==='none'?1:undefined,hidden)
    assert.equal(view(s,p).cues.some(hitCue),hidden==='none',hidden)
  }
  const s=scene(),[p,q]=s.players
  s.zones.push({owner:p,x:q.x,y:q.y,k:21,radius:2,until:60})
  for(let i=0;i<12;i++)tick(s)
  assert.equal(own(s,p).confirmed,12)
  for(let i=0;i<12;i++)tick(s)
  assert.equal(q.hp,84)
  assert.equal(own(s,p).confirmed,undefined)
})

test('Shotgun pellets share a single marker, including the last kill. Totals remain in the final report',()=>{
  const s=scene(),[p,q]=s.players
  q.x=3.1
  p.guns[1]={k:3,ammo:8,stock:20};p.slot=1
  q.hp=40
  send(s,p,{fire:true});tick(s)
  assert.equal(s.stage,'result')
  assert(s.events.filter(impact).length>1)
  assert.equal(own(s,p).confirmed,1)
  assert.equal(view(s,q).players[0].confirmed,undefined)
  assert.equal(s.feed[0].from,p.name)
  for(let i=0;i<180;i++)tick(s)
  assert.equal(s.phase,'finished')
  assert.equal(own(s,p).damage,40)
  assert.equal(own(s,p).confirmed,undefined)
})

test('DE and CS retain a private restart cause even when the cancellation packet is skipped',()=>{
  for(const task of ['plant','defuse','escort']){
    const s=scene(task==='escort'?4:3),p=s.players[task==='plant'?1:0]
    if(task==='plant')Object.assign(p,s.targets[0])
    else if(task==='escort')Object.assign(p,{x:s.civilians[0].x,y:s.civilians[0].y})
    else {s.carrier=null;s.planted={x:p.x,y:p.y};p.kit=true}
    for(let i=1;i<=42;i++){
      send(s,p,{use:true,x:i===12?1:0});tick(s)
      if(i<=12)continue
      const row=own(s,p)
      if(i<42&&(task!=='escort'||i<36)){
        assert.deepEqual(row.interruption,{reason:'Bewegung',t:12})
        assert.equal(row.work,i-12)
      }else assert.equal(row.interruption,undefined)
      assert(!view(s,null).players.some(v=>v.interruption))
    }
  }
})
