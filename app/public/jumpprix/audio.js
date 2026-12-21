// All effects and the syncopated backing track are local Web Audio voices.
let ctx,master,lastBeat,enabled=true,last={},round
export function unlock(){
  if(!enabled||!window.AudioContext)return
  if(!ctx){
    ctx=new AudioContext()
    master=ctx.createGain();master.gain.value=.65;master.connect(ctx.destination)
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}
export function audio(on){
  enabled=on
  if(master)master.gain.value=on?.65:0
  if(on)unlock()
}
function tone(hz,end,len=.13,gain=.08,delay=0,kind='sine'){
  if(!enabled||!ctx||ctx.state!=='running')return
  const o=ctx.createOscillator(),v=ctx.createGain(),t=ctx.currentTime+delay
  o.type=kind;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+len)
  v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(gain,t+.008);v.gain.exponentialRampToValueAtTime(.0001,t+len)
  o.connect(v);v.connect(master);o.start(t);o.stop(t+len)
}
export function sounds(s,p){
  if(round!==s.round){last={};lastBeat=null;round=s.round}
  const beat=Math.floor(s.t/60*145/30)
  if(beat!==lastBeat){
    if(s.t<0){
      if(last.count!==Math.ceil(-s.t/60)){tone(440,440,.17);last.count=Math.ceil(-s.t/60)}
    }else{
      if(!beat)for(const h of [392,494,587])tone(h,h,.46)
      const root=[98,123.47,130.81,110][(beat>>3)%4]
      if(beat%4!==2)tone(root*(beat%2?2:1),root,.15,.058,0,'triangle')
      if(beat%4===0)tone(130,38,.14,.12)
      if([2,5,7].includes(beat%8))for(const n of [4,5,6])tone(n*root,n*root,.1,.017)
      if(p.x>630)tone(root*[8,10,9,12][beat%4],root*8,.11,.027)
    }
    lastBeat=beat
  }
  const played=(id,key=p[id])=>{
    if(key==null||last[id]===key)return false
    last[id]=key;return true
  }
  if(played('jumpAt'))tone(245,710,.18,.07,0,'triangle')
  if(played('doubleAt'))tone(710,1380,.15,.058,.06)
  if(played('discovery'))[659,831,988,1319].forEach((hz,i)=>tone(hz,hz,.26,.08,i*.065,'triangle'))
  if(played('wallAt')){tone(172,65,.11,.11);tone(485,970,.12,.065,.045,'triangle')}
  if(played('chip'))tone(1050,1580,.1,.044)
  if(played('pick')){tone(670,670);tone(950,950,.14,.08,.08)}
  if(played('used'))tone(300,1200,.26)
  if(played('saved'))tone(1500,440,.23)
  if(played('hit'))tone(180,48,.24,.08,0,'sawtooth')
  if(played('bump')&&p.boost>s.t)tone(105,33,.36,.13,0,'sawtooth')
  if(played('split',p.split.at(-1))){tone(880,880);tone(880,880,.13,.06,.13)}
  if(played('finish'))[392,494,587,784].forEach((h,i)=>tone(h,h,.34,.12,i*.11))
  for(const [i,k] of Object.entries(s.switches))if(Math.abs(i*30+6-p.x)<14&&s.t<k.open+8&&played('rail'+i,k.open))tone(230,70,.15,.11,0,'triangle')
  for(const r of s.rolls)if(Math.abs(r.x-p.x)<9&&played('roll'+r.owner,r.at))for(let i=0;i<5;i++)tone(155,62,.08,.09,i*.09,'triangle')
}
