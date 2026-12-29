import {finale} from './rules.js'
import {vices} from './items.js'
let ctx,master
export function unlock(){
  if(!window.AudioContext)return
  if(!ctx){
    ctx=new AudioContext()
    master=ctx.createGain();master.gain.value=.28
    const limiter=ctx.createDynamicsCompressor()
    if(globalThis.LANcadeAudio?.effects!==false)master.connect(limiter).connect(ctx.destination)
  }
  if(ctx.state==='suspended')ctx.resume()
}
function tone(hz,end,len,volume=.28,delay=0,wave='sine'){
  if(!ctx||ctx.state!=='running')return
  const t=ctx.currentTime+delay,osc=ctx.createOscillator(),g=ctx.createGain()
  osc.type=wave;osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(end,t+len)
  g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(volume,t+.005)
  g.gain.exponentialRampToValueAtTime(.001,t+len)
  osc.connect(g).connect(master);osc.start(t);osc.stop(t+len)
}
// Short, pitched toy calls. Separate contours for each of the twelve animals.
const calls=[[780,1300,2],[450,340,2],[245,410,2],[890,580,3],[610,1020,1],[190,260,2],
  [820,360,3],[210,110,1],[150,70,2],[520,730,3],[1380,930,2],[1170,1590,3]]
function call(p){
  const [a,b,n]=calls[p.avatar]
  for(let i=0;i<n;i++)tone(a+i*23,b,.115,.22,.07+i*.107,'triangle')
}
let lastPersonal=-Infinity
function personal(){
  if(!ctx||ctx.state!=='running'||ctx.currentTime-lastPersonal<.12)return false
  lastPersonal=ctx.currentTime
  return true
}
export function denied(){
  if(personal())tone(265,115,.085,.096,0,'triangle')
}
function pickup(e,local){
  if(local&&!personal())return
  const volume=local ? .19 : .25
  if(e.capped){tone(250,160,.12,volume);return}
  const notes=vices.includes(e.item)?[880,1100]:e.item==='skull'?[410,245,183]:
    ['life','refill','full','time'].includes(e.item)?[523,659,784,1047]:
    ['heart','suit','bombPass','wallPass'].includes(e.item)?[392,587,784]:
    ['kick','roll','glove','speed'].includes(e.item)?[660,880]:
    ['magnet','remote','decoy'].includes(e.item)?[740,554,988]:[494,659]
  notes.forEach((v,i)=>tone(v,v*1.04,.15,volume,.073*i,'triangle'))
}
export function audio(s,previous,ownPickup){
  if(!s.events||!previous||s.seed!==previous.seed||previous.round!==s.round||s.phase==='finished')return
  const heard=new Set()
  for(const e of s.events){
    if(e.t<=previous.t||heard.has(e.kind))continue
    heard.add(e.kind)
    switch(e.kind){
      case 'plant':tone(940,240,.044,.27,0,'triangle');tone(310,88,.13,.32,.034);break
      case 'pass':tone(840,290,.14);call(s.players[e.slot]);break
      case 'cheer':call(s.players[e.slot]);break
      case 'push':tone(140,310,.16,.19,0,'triangle');break
      case 'take':pickup(ownPickup??e,!!ownPickup);break
      case 'gate':tone(610,145,.055,.32,0,'triangle');tone(350,110,.045,.18,.06);break
      case 'throw':tone(920,330,.52,.21);break
      case 'comeback':for(const [i,n] of [392,494,587,784].entries())tone(n,n,.18,.32,i*.06,'triangle');break
      case 'blast':
        tone(215,31,.46,.95,0,'triangle')
        tone(94,35,.58,.96,.04)
        for(let i=0;i<Math.min(6,s.events.filter(v=>v.t===e.t&&v.kind==='blast').length);i++)
          tone(115+i*42+(e.k%4)*19,43,.22,.33,i*.064,i%2?'triangle':'sawtooth')
        break
      case 'out':
        for(let i=0;i<7;i++)tone(180+i*83,75,.14,.2,i*.037)
        if(e.own)tone(210,66,.57,.17,.22,'sawtooth')
        break
    }
  }
  if(s.showdown&&s.phase==='play'){
    const step=s.t>=finale(s)?9:12
    const beat=Math.floor((s.t-s.showdown.start)/step)
    if(!previous.showdown||beat!==Math.floor((previous.t-s.showdown.start)/step)){
      const n=[110,165,220,165,110,165,262,220,98,147,196,147,104,156,208,156][beat%16]
      tone(n,n,.19,.3,0,'triangle')
      if(beat%2===0)tone(135,45,.13,.32)
      if(beat%4===3)tone(n*4,n*4,.09,.11)
    }
  }
  if(s.phase==='play'&&s.t>=0&&(s.hot?[s.hot]:s.bombs).some(b=>!b.remote&&
      [480,420,360,300,240,180,120,90,64,42,24,12,5].some(n=>b.at-s.t<=n&&b.at-previous.t>n))){
    tone(1120,790,.04,.16);tone(1400,950,.04,.15,.062)
  }
  if(s.hot&&s.hot.at-s.t<=60&&s.hot.at-previous.t>60&&s.players.filter(p=>p.alive).length===2)
    tone(380,85,.13,.55,0,'triangle')
  if(s.t>=finale(s)&&previous.t<finale(s))for(let i=0;i<3;i++)tone(480,380,.24,.32,i*.28,'triangle')
  if(s.t<=0&&Math.floor(previous.t/60)!==Math.floor(s.t/60))tone(500,400,.15)
  if(previous.t<0&&s.t>=0)tone(620,1100,.23)
}
