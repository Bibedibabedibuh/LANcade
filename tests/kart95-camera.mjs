// Run build/kart95-snes.py --camera with both packs.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,GAS,LEFT,RIGHT,DRIFT} from '../app/public/kart95/track.js'
import {alignTrialStart} from './kart95-trial-start.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {coefficients,cameraPose,scanline} from '../app/public/kart95/camera.js'

const dir='out/kart95-snes/',rows=[]
const signed=v=>v>=32768?v-65536:v
const lines=[24,30,36,47,63,80,93,100,107]
for(const pack of ['classic','horizons']){
  const source=parsePack(readFileSync((process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95','utf8')).pack
  setExpansions([source])
  const data=JSON.parse(readFileSync(dir+'camera-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,'0x'+source.version)
  const raw=readFileSync(dir+'camera-'+pack+'.bin')
  assert.equal(raw.length,49152)
  for(const [i,n] of coefficients.entries())assert.equal(n,raw.readInt16LE(i*2))
  assert.equal(data.runs.length,pack==='classic'?37:31)
  assert.equal(data.runs.filter(r=>r.name==='start').length,20)
  for(const mirror of [false,true])for(const {index,name,inputs,before,frames} of data.runs){
    const r=makeRace([{id:0,driver:0,profile:0,online:true}],
      {track:index,mode:'trial',mirror,cc:1,laps:5,enabled:0,driftTurbo:false})
    r.tick=0
    alignTrialStart(r)
    const p=r.players[0],flip=mirror?-1:1,issues={}
    const buttons={B:GAS,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT,r:DRIFT}
    const command={keys:0},commands=new Map([[0,command]])
    let prev=before,count=0,first,sum=0,max=0,error=0,peak=0,poses=0
    for(const [n,keys] of inputs)for(let t=0;t<n;t++){
      command.keys=[...keys].reduce((v,k)=>v|buttons[k],0)
      step(r,commands)
      const ref=frames[r.tick-1],pose=cameraPose(p,mirror)
      const check=(key,old,now)=>{if(!(Math.abs(now-old)<1e-8))issues[key]??=[r.tick,old,now]}
      check('x',signed(ref[9]),p.x/.4+512)
      check('y',signed(ref[10]),p.y*flip/.4+512)
      if(name.startsWith('charge-')||name.startsWith('wall-')||name==='circle'){
        check('speed',ref[11],p.v*912/26)
        check('steer',ref[19],p.rack*flip)
        check('charge',ref[14],p.snesCharge||0)
        check('boost',ref[17]===18?ref[15]:0,p.snesBoost||0)
        check('armed',ref[16],p.snesReady?64:0)
        check('force',ref[18],Math.floor(p.force))
      }
      check('angle',prev[4],p.camera[2]<<16>>16)
      const {cx,cy,h,vScroll,a,b,c,d}=pose
      ;[cx,cy,h,vScroll].forEach((value,i)=>check('register'+i,prev[i],value))
      ;[a,b,c,d].forEach((value,i)=>check('matrix'+i,ref[5+i],0x4000+value*2))
      poses+=Number([4,6,10].includes(ref[13]))
      for(const y of lines){
        const [A,B,C,D]=ref.slice(5,9).map(addr=>raw.readInt16LE(addr-0x4000+2*(y-24)))
        const [tx,ty,dx,dy]=scanline(pose,y,[])
        for(const x of [16,128,240]){
          // Calculate PPU coordinates directly from registers, without
          // referring to the renderer or reusing its angle lookup.
          const point=(k,m,n)=>prev[k]+(Math.floor(m*(prev[2]-prev[0])/64)*64+
            Math.floor(n*(prev[3]-prev[1])/64)*64+Math.floor(n*(y+1)/64)*64+m*x)/256
          const u=point(0,A,B),v=point(1,C,D)
          // Original 480x270 renderer at the centre of each SNES pixel.
          const row=(y+.5)*270/112-.5
          if(row<72){check("horizon",0,Math.hypot(u-tx-dx*(x-128),v-ty-dy*(x-128)));continue}
          const z=62*(100-22.6)*270/112/(row+1-22.6*270/112)
          const right=(x-128)*z/272
          const yaw=p.dir*flip
          const ex=p.x/.4+512+(z-62)*Math.cos(yaw)-right*Math.sin(yaw)
          const ey=p.y*flip/.4+512+(z-62)*Math.sin(yaw)+right*Math.cos(yaw)
          const delta=Math.hypot(u-ex,v-ey)
          if(delta>1e-8)first??=r.tick
          sum+=delta;max=Math.max(max,delta);count++
          const diff=Math.hypot(u-tx-dx*(x-128),v-ty-dy*(x-128))
          error+=diff;peak=Math.max(peak,diff)
          check('projection',0,diff)
        }
      }
      prev=ref
    }
    assert.equal(r.tick,frames.length)
    rows.push({pack,mirror,index,course:r.road.name,name,frames:r.tick,poses,count,first,mean:sum/count,max,now:error/count,peak,issues})
  }
}
writeFileSync(dir+'camera-comparison.json',JSON.stringify(rows,null,2))
const baseline=existsSync(dir+'camera-baseline.json')?JSON.parse(readFileSync(dir+'camera-baseline.json')):[]
const report=['# Kamera und Originalschub','',
  'Abstände auf der Streckenkarte in Kartenpixeln. Pro Frame gibt es 24 Vergleichspunkte in den acht Bodenzeilen, die schon der alte Renderer enthielt. Die erste neue Zeile 24 wird separat geprüft. Der erste Fehler bezieht sich auf die Projektion, die erste Positionsabweichung auf das Kart.','',
  '[Classic](camera-classic.json) · [Horizons](camera-horizons.json) · [Neuer Lauf](camera-comparison.json)'+(baseline.length?' · [Alte Simulation und Projektion](camera-baseline.json)':''),'',
  '| Strecke | Manöver | Mirror | Frames | Kart vorher ab | Projektion vorher ab | Vorher Ø / max | Alte Projektion mit neuer Fahrphysik Ø / max | Jetzt Ø / max | Erste Abweichung jetzt |',
  '|---|---|---|---:|---:|---:|---:|---:|---:|---:|']
const fmt=(x,y)=>[x,y].map(n=>n.toFixed(5).replace('.',',')).join(' / ')
for(const r of rows){
  const old=baseline.find(o=>o.pack===r.pack&&o.mirror===r.mirror&&o.index===r.index&&o.name===r.name)
  if(old)assert.equal(old.frames,r.frames)
  const pos=Math.min(old?.issues.x?.[0]??Infinity,old?.issues.y?.[0]??Infinity)
  const now=Math.min(...Object.values(r.issues).map(v=>v[0]))
  report.push('| '+[r.course,r.name,r.mirror?'ja':'nein',r.frames,Number.isFinite(pos)?pos:'–',old?.first??'–',
    old?fmt(old.mean,old.max):'–',fmt(r.mean,r.max),fmt(r.now,r.peak),Number.isFinite(now)?now:'–'].join(' | ')+' |')
}
writeFileSync(dir+'camera-report.md',report.join('\n')+'\n')
const bad=rows.filter(s=>Object.keys(s.issues).length)
for(const row of bad.filter(s=>!s.mirror))console.log(row.course,row.name,row.issues)
console.log(rows.length,'runs,',bad.length,'differences')
assert.equal(bad.length,0)
