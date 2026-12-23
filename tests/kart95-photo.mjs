import fs from 'node:fs'
import assert from 'node:assert/strict'
import {parsePack} from '../app/games/kart95/packs.mjs'
import * as lan from '../app/games/kart95/race.mjs'
import * as native from '../app/games/kart95/simulation.mjs'
const core=process.argv.includes('--core')
const {step,botKeys,results}=core?native:lan
const makeRace=core?native.createRace:lan.makeRace
import {setExpansions,GAS,BRAKE,LEFT,RIGHT,DRIFT,classicItems,drive} from '../app/public/kart95/track.js'
import {scale,turnUnit,kartOverlap} from '../app/public/kart95/physics.js'
const out='out/kart95-snes/'
const mask={B:GAS,Y:BRAKE,L:LEFT,R:RIGHT,r:DRIFT}
const make=(profiles,mirror=false)=>makeRace(profiles.map((profile,id)=>({profile,id,driver:profile+4*id,online:true})),
 {mode:'race',mirror,track:0,cc:1,laps:5,enabled:classicItems,driftTurbo:false})
function loadPack(pack){
 const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
 const source=parsePack(fs.readFileSync(file,'utf8')).pack
 setExpansions([source])
 return source
}

const cmd=(s,mirror=false)=>[...s].reduce((v,k)=>v|(mirror&&k==='L'?RIGHT:mirror&&k==='R'?LEFT:mask[k]),0)
function move(r,s){
 const entries=s.map((a,i)=>[i,{keys:cmd(a,r.settings.mirror)}])
 step(r,new Map(r.settings.mirror?entries.reverse():entries))
}
function prep(pack,second=false){
 loadPack(pack)
 const ref=JSON.parse(fs.readFileSync(out+'duel-'+pack+'.json')).runs[second?(pack==='classic'?6:3):(pack==='classic'?3:7)]
 const {keys,end,initial,profiles,name}=ref
 const base=end-90
 const r=make(profiles)
 while(r.tick< -1)step(r,new Map())
 r.itemRandom.seed=initial[0]
 for(let j=0;j<base;j++)move(r,keys[j])
 return {base,r,keys,profiles,name,initial}
}
// Construct approaches with two lanes and different braking windows.
// Only buttons are saved. The ROM and the regular server must independently
// reach the line with those buttons. No state is injected at the branch.
function approaches(r,pack,i,second,control){
 const start=r.players[i],front=i===+second
 const offset=pack==='classic'?0:5
 const positions=control?(front?[offset+3,offset+6]:[offset-3,offset-5]):(front?[offset+4,offset+5]:[offset-4,offset-6])
 const waits=control?[2,10,20,30,38,43,49,53]:[0,6,14,24,36,46]
 const max=control?(front?185:70):(front?215:55)
 const paths=[]
 for(const side of positions){
  const guide={...r,road:{...r.road,at:s=>r.road.at(s,side)}}
  const regular={...r,road:{...r.road,at:s=>r.road.at(s,offset)}}
  const prefix=[]
  const startKart={...start}
  while(startKart.x/.4+512<900||startKart.y/.4+512>800){
   const k=botKeys({...startKart,n:2,bot:2},regular)
   const s=(k&GAS?'B':k&BRAKE?'Y':'')+(k&LEFT?'L':k&RIGHT?'R':'')
   drive(startKart,cmd(s),r.road,1)
   prefix.push(s)
   if(prefix.length>290)break
  }
  for(const wait of waits)for(let n=0;n<=max;n++){
   const p={...startKart}
   const input=prefix.slice()
   for(let j=0;j<320;j++){
    const k=botKeys({...p,n:2,bot:2},guide)
    const s=(j>=wait&&j<wait+n?'Y':'B')+(k&LEFT?'L':k&RIGHT?'R':'')
    drive(p,cmd(s),r.road,1)
    input.push(s)
    const y=p.y/.4+512
    if(y<r.road.art.finish[1]-1e-8){
     if(p.v>0)paths.push({side,n,wait,input,y:Math.floor(y+1e-8),x:Math.floor(p.x/.4+512+1e-8),t:input.length-1,v:Math.floor(p.v/scale+1e-8)})
     break
    }
   }
  }
 }
 return paths
}
function plan(pack,second){
 const {r,base,keys,profiles,name}=prep(pack,second)
 const cases=new Map()
 for(const control of [false,true]){
   const [left,right]=[0,1].map(i=>approaches(r,pack,i,second,control))
   for(const a of left)for(const b of right){
     const gap=b.t-a.t
     if(Math.abs(gap)>1||Math.abs(a.x-b.x)<10)continue
     const borrow=control&&!gap&&(base+a.t)*166%10000<100
     const kind=borrow?'borrow':gap?'gap'+gap:a.y!==b.y?'y'+Math.sign(a.y-b.y):'v'+Math.sign(a.v-b.v)
     const label=(control?'control-':'')+kind
     if(cases.has(label))continue
     const input=Array.from({length:Math.min(a.t,b.t)+1},(_,j)=>[a.input[j],b.input[j]])
     cases.set(label,{name:label,input})
   }
 }
 const data={name,profiles,base,keys:keys.slice(0,base),cases:[...cases.values()]}
 fs.writeFileSync(out+'photo'+Number(second)+'-input-'+pack+'.json',JSON.stringify(data))
}
function bumpPlan(pack,port){
 const {r,base,keys,profiles,name}=prep(pack,port)
 const savedPlan=JSON.parse(fs.readFileSync(out+'photo'+Number(port)+'-input-'+pack+'.json'))
 assert.deepEqual(savedPlan.keys,keys.slice(0,base))
 const cases=new Map()
 const clone=({road,...rest})=>({...structuredClone(rest),road})
 for(const check of [false,true]){
  const paths=check?savedPlan.cases.toReversed():savedPlan.cases
  for(const {input} of paths){
    const ahead=input.slice(0,-32)
    const start=clone(r)
    for(const s of ahead)move(start,s)
    const tail=input.slice(-32)
    for(let n=6;n<=26;n++)for(const shift of (check?[5,-5,3,-3,6,-6]:[0,1,-1,2,-2,4,-4])){
      const v=clone(start)
      const end=[]
      let touch
      for(let j=0;j<40;j++){
        const pair=(tail[j]||['B','B']).map((s,i)=>j<32-n+(i?shift:0)?s:s.replace(/[LR]/g,'')+(i===Number(port)?'L':'R'))
        move(v,pair)
        end.push(pair)
        if(touch==null&&v.players[0].contactLock===8)touch=v.tick
        if(v.players[0].duelAge!=null)break
      }
      if(v.players[0].duelAge==null)continue
      const [a,b]=v.players
      const same=a.finish!=null&&b.finish!=null
      const gap=touch==null?(kartOverlap(a,b)?0:1):touch-v.tick
      if(gap< -5||gap===1)continue
      const label=(check?'control-':'')+(same?'both':'one')+'-contact'+gap
      if(cases.has(label))continue
      const keys=ahead.concat(end)
      if(check&&JSON.stringify(keys)===JSON.stringify(cases.get(label.slice(8))?.input))continue
      cases.set(label,{name:label,input:keys})
    }
  }
 }
 console.log(pack,port,[...cases.keys()])
 fs.writeFileSync(out+'stripe'+Number(port)+'-input-'+pack+'.json',JSON.stringify({name,profiles,base,keys:savedPlan.keys,cases:[...cases.values()]}))
}
const stripe=process.argv.includes('--stripe')
const prefix=stripe?'stripe':'photo'
if(process.argv.includes('--plan')){
 for(const pack of ['classic','horizons'])for(const port of [false,true])(stripe?bumpPlan:plan)(pack,port)
 process.exit(0)
}
const before=process.argv.includes('--before')
const rows=[]
for(const pack of ['classic','horizons']){
 const source=loadPack(pack)
 const data=JSON.parse(fs.readFileSync(out+prefix+'-'+pack+'.json'))
 assert.equal(data.pack,pack)
 assert.equal(data.crc,'0x'+source.version)
 assert.equal(data.groups.length,2)
 for(const [port,g] of data.groups.entries()){
  const {keys,profiles,base,initial,cases}=g
  const inputs=JSON.parse(fs.readFileSync(out+prefix+port+'-input-'+pack+'.json'))
  assert.deepEqual(inputs.keys,keys)
  assert.equal(base,keys.length)
  assert.equal(base,g.frames.length)
  assert.equal(cases.length,inputs.cases.length)
  assert.equal(new Set(cases.map(c=>JSON.stringify(c.input))).size,cases.length)
  for(const mirror of [false,true]){
   const flip=mirror?-1:1
   const angle=d=>Math.round((d*flip+Math.PI/2)/turnUnit)<<16>>16
   const original=make(profiles,mirror)
   while(original.tick< -1)step(original,new Map())
   original.itemRandom.seed=initial[0]
   function inspect(r,frame,issues,errors,visual){
    for(const [i,p] of r.players.entries()){
     const k=frame[i]
     const check=(field,v,expected)=>{
       if(!(Math.abs(v-expected)<1e-8))issues[i+field]??=[r.tick,v,expected]
     }
     const d=Math.hypot(p.x/.4+512-k[0],p.y*flip/.4+512-k[1])
     errors.push(d)
     check('position',d,0)
     check('speed',p.v/scale,k[2])
     check('dir',angle(p.dir),k[3])
     check('heading',angle(p.heading),k[4])
     check('face',angle(p.dir+(p.faceOffset||0)*turnUnit),k[5])
     check('rack',(p.rack||0)*flip,k[6])
     check('coins',p.coins,k[8])
     check('vx',p.dx||0,k[10])
     check('vy',(p.dy||0)*flip,k[11])
     check('force',p.force||0,k[12])
     check('place',p.rank,k[13])
     check('lap',p.linePass,k[14])
     const stamp=k[15]??-1
     check('time',p.finish==null?-1:Math.round(p.finish*10),stamp)
     check('wheel',p.wheelTimer||0,k[17])
     const delta=(p.camera[3]-k[20])<<16>>16
     if(delta)visual.push([r.tick,i,delta])
    }
   }
   const head={},headErrors=[],headVisual=[]
   for(const [j,s] of keys.entries()){
    move(original,s)
    inspect(original,g.frames[j],head,headErrors,headVisual)
   }
   assert.deepEqual(head,{})
   assert.equal(headVisual.length,0)
   const {road:shared,...saved}=original
   for(const [n,{name,input,frames}] of cases.entries()){
    assert.deepEqual(inputs.cases[n],{name,input})
    const r={...structuredClone(saved),road:shared}
    const issues={},errors=[],visual=[]
    const end=input.length-1
    let touch
    assert.equal(frames.length,end+337)
    for(const [j,frame] of frames.entries()){
     move(r,input[j]??['BLr','BRr'])
     if(stripe&&touch==null&&r.players[0].contactLock===8)touch=j
     inspect(r,frame,issues,errors,visual)
    }
    const winner=r.players.find(p=>p.rank===1)
    const [a,b,c]=frames[end]
    const first=a[13]===1?0:1
    const both=a[15]!=null&&b[15]!=null
    const command=[12,15,14,17,13,19,16,18]
    const song=command.indexOf(c[5])
    const result={pack,port,name,mirror,tick:base+end,both,first,leader:frames[end-1][0][13]-1,
      y:[a[1],b[1]],v:[a[2],b[2]],stamp:[a[15],b[15]],song,driver:winner.driver,
      signed:Math.round(winner.finish*10),view:visual.length,firstView:visual[0],issues,
      max:Math.max(...errors,...headErrors),mean:[...errors,...headErrors].reduce((a,b)=>a+b,0)/(errors.length+headErrors.length)}
    rows.push(result)
    if(before)continue
    if(stripe)assert.equal(touch-end,Number(name.split('contact')[1]),name)
    // Compare the machine state even in the two cases where the
    // original corrupts the seconds word when borrowing a centisecond.
    const borrow=both&&result.tick*166%10000<100
    if(borrow){
      assert.ok(frames[end][first][15]>59999990)
      assert.deepEqual(Object.keys(issues),[first+'time'])
    }else assert.deepEqual(issues,{})
    assert.equal(winner.id,first)
    assert.equal(result.signed,result.tick*166-(both?100:0))
    assert.equal(winner.finishTick,result.tick)
    assert.deepEqual(results(r.players).places,[[first],[1-first]])
    for(const p of r.players){
      assert.equal(p.duelTime,winner.finish)
      assert.equal(p.winnerDriver,core?song:winner.driver)
      assert.equal(p.finish,p.last)
      assert.equal(p.best,Math.min(...p.splits))
      assert.equal(p.splits.length,5)
      assert.equal(p.splits.reduce((s,n)=>s+n),Math.floor(p.finish/10)*10)
    }
    const loser=r.players[1-first]
    const gap=frames.findIndex(f=>f[1-first][15]!=null)-end
    assert.ok(both?gap===0:gap===1||stripe&&gap===2)
    assert.equal(Math.round((loser.finish-winner.finish)*10),both?100:166*gap)
    if(core){
      assert.equal(song,winner.winnerDriver)
      assert.equal(visual.length,0,name)
    }else if(both&&first===1){
      // The ROM had already selected port one's victory camera and
      // song. The LAN clients must show the driver who received rank 1.
      assert.equal(song,r.players[0].driver)
      assert.ok(visual.length>0&&visual.every(([t])=>t>=result.tick+2))
      for(const [i,p] of r.players.entries()){
        const delta=(p.camera[3]-angle(p.dir))&65535
        assert.equal(delta,i===first?32768:p.cameraBias??192)
      }
    }else{
      assert.equal(song,winner.driver)
      assert.equal(visual.length,0)
    }
   }
  }
 }
}
if(core){
 console.log('PASS SNES photo camera, rank and song',prefix,rows.length,'including mirrors')
 process.exit(0)
}
const target=out+prefix+'-'+(before?'before':'comparison')+'.json'
if(before)assert.ok(!fs.existsSync(target))
fs.writeFileSync(target,JSON.stringify(rows))
if(!before){
 const current=rows.filter(r=>!r.mirror)
 if(!stripe){
  assert.equal(current.length,57)
  assert.equal(current.filter(r=>r.both).length,41)
  assert.equal(current.filter(r=>r.view).length,17)
  assert.equal(current.filter(r=>Object.keys(r.issues).length).length,2)
 }else{
  assert.equal(current.length,76)
  assert.equal(current.filter(r=>r.both).length,40)
  assert.equal(current.filter(r=>r.view).length,21)
  assert.equal(current.filter(r=>Object.keys(r.issues).length).length,3)
  assert.equal(current.filter(r=>r.name.endsWith('contact0')).length,16)
 }
 const baseline=out+prefix+'-before.json'
 const old=fs.existsSync(baseline)?JSON.parse(fs.readFileSync(baseline)):null
 const byCase=r=>[r.pack,r.port,r.name,r.mirror].join('/')
 const index=new Map(old?.map(r=>[byCase(r),r]))
 if(old)assert.equal(old.length,rows.filter(r=>!stripe||!r.name.startsWith('control')).length)
 const lines=[stripe?'# Kartkontakt auf der Ziellinie':'# Fotofinish im Zweierduell','',
  'Jeweils ROM, vorher und jetzt bei Rang und Zeit. Die Zeit steht in Zehntausendstelsekunden, auch bei ungültigem Sekundenwort. Die ROM-Kamera kann dem anderen Kart folgen. Die erste Abweichung im Rennen schließt Kamerawinkel aus. Positionsfehler in Kartenpixeln über Anfahrt und Zielphase beider Karts.','',
  '| Paket / Startgruppe / Fall | Mirror | Zielschritt | Siegerport ROM / alt / neu | Siegerzeit ROM / alt / neu | Musikport ROM | Erste Abweichung alt / neu | Erster Kamerafehler alt / neu | Mittlerer Fehler alt / neu | Maximum alt / neu |',
  '|---|---|---:|---|---|---:|---|---|---|---|']
 const port=id=>1+Math.floor(id/4)
 const first=r=>Object.values(r.issues).map(v=>v[0]).sort((a,b)=>a-b)[0]??'–'
 for(const r of rows){
  const prev=index.get(byCase(r))
  if(old&&(!stripe||!r.name.startsWith('control')))assert.ok(prev)
  if(prev)for(const key of ['pack','port','name','mirror','tick','stamp','song','first'])assert.deepEqual(prev[key],r[key])
  const both=fn=>[prev?fn(prev):'k. A.',fn(r)].join(' / ')
  lines.push('| '+[r.pack+' / '+r.port+' / '+r.name,r.mirror?'ja':'nein',r.tick,
   (r.first+1)+' / '+both(v=>port(v.driver)),r.stamp[r.first]+' / '+both(v=>v.signed),
   port(r.song),both(first),both(v=>v.firstView?.[0]??'–'),both(v=>v.mean.toExponential(4)),both(v=>v.max.toExponential(4))].join(' | ')+' |')
 }
 fs.writeFileSync(out+prefix+'-report.md',lines.join('\n')+'\n')
}
for(const control of [false,true]){
 const group=rows.filter(r=>r.name.startsWith('control')===control)
 const ok=group.filter(r=>!Object.keys(r.issues).length)
 console.log(control?'control':'main',ok.length,'/',group.length,'exact racing states,',group.filter(r=>r.view).length,'view differences, max position error',Math.max(...group.map(r=>r.max)))
}
