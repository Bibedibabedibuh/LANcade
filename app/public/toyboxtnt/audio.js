import {finale} from './rules.js'
let ctx,master
export function unlock(){
  if(!window.AudioContext)return
  if(!ctx){
    ctx=new AudioContext()
    master=ctx.createGain();master.gain.value=.28
    const limiter=ctx.createDynamicsCompressor()
    master.connect(limiter).connect(ctx.destination)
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
export function audio(s,previous){
  if(!s.events||!previous||s.seed!==previous.seed||previous.round!==s.round||s.phase==='finished')return
  const heard=new Set()
  for(const e of s.events){
    if(e.t<=previous.t||heard.has(e.kind))continue
    heard.add(e.kind)
    switch(e.kind){
      case 'plant':tone(450,90,.16);break
      case 'push':tone(140,310,.16,.19,0,'triangle');break
      case 'take':tone(510,640,.11);tone(760,1020,.14,.26,.08);break
      case 'gate':tone(950,230,.06);tone(740,190,.05,.22,.07);break
      case 'blast':
        tone(215,31,.46,.95,0,'triangle')
        for(let i=0;i<Math.min(6,s.events.filter(v=>v.t===e.t&&v.kind==='blast').length);i++)
          tone(115+i*42,43,.22,.33,i*.04,'sawtooth')
        break
      case 'out':
        for(let i=0;i<7;i++)tone(180+i*83,75,.14,.2,i*.037)
        if(e.own)tone(210,66,.57,.17,.22,'sawtooth')
        break
    }
  }
  if(s.bombs.some(b=>[42,24,12].some(n=>b.at-s.t<=n&&b.at-previous.t>n))){
    tone(1120,790,.04,.16);tone(1400,950,.04,.15,.062)
  }
  if(s.t>=finale(s)&&previous.t<finale(s))for(let i=0;i<3;i++)tone(480,380,.24,.32,i*.28,'triangle')
  if(s.t<=0&&Math.floor(previous.t/60)!==Math.floor(s.t/60))tone(500,400,.15)
  if(previous.t<0&&s.t>=0)tone(620,1100,.23)
}
