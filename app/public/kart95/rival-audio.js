import {soundDriver} from './drivers.js'

export const engineFamily=p=>[0,2,1,3,0,2,1,3][soundDriver(p.driver??0)]
const voice=p=>({2:'passBowser',5:'passYoshi',6:'passDK'})[soundDriver(p.driver??0)]
const seat=p=>p.id??p.n
const live=q=>q.online!==false&&!q.eliminated&&!q.dnf&&q.finish==null&&!q.ghost&&!q.rescue

// Doppler.asm and kart-apu.asm Enemy_sound. One rival channel, front
// or rear, seven distance bands and eight lateral positions. Use the
// listener's heading rather than the rotating spectator camera.
export function traffic(s,p,before,previous,wallKey){
  const events=new Map()
  let engine,pass,star
  if(s.tick<0||p.finish!=null||p.dnf||p.eliminated)return {events}
  const dt=previous?s.tick-before.tick:0
  const compare=dt>0&&dt<=15&&before.tick>=0
  const dx=Math.cos(p.dir??0),dy=Math.sin(p.dir??0)
  const lost=compare&&s.settings.mode!=='arena'&&p.rank>previous.rank
  for(const q of s.players||[]){
    if(seat(q)===seat(p)||!live(q))continue
    const x=q.x-p.x,y=q.y-p.y,d=Math.hypot(x,y)
    if(!(d<36))continue
    const side=(y*dx-x*dy)/.4
    const pan=(Math.min(7,Math.max(0,Math.floor((side+32)/8)))-3.5)/3.5
    const old=before?.players?.find(k=>seat(k)===seat(q))
    const tracked=compare&&old&&live(old)
    if(!p.rescue&&!q.water&&Math.abs(side)<32&&d<22.4&&(!engine||d<engine.d)){
      const change=tracked?(Math.hypot(old.x-previous.x,old.y-previous.y)-d)/dt:0
      const doppler=Number.isFinite(change)?Math.max(-1,Math.min(1,change/.55)):0
      const band=Math.floor(d/3.2)
      engine={d,pan,family:engineFamily(q),gain:(7-band)*.012,
        rate:(.45+Math.max(0,q.v||0)*.031)*(1+.15*doppler)}
    }
    if(q.star&&(!star||d<star.d))star={d,pan,gain:.48*(1-d/36),seat:seat(q)}
    if(!tracked)continue
    // Sub_sound.asm sound_rankdown selects the kart now one place ahead.
    if(lost&&q.rank===p.rank-1&&old.rank>previous.rank)pass=voice(q)
    function impact(slot,key,field){
      if(!key||q[field]==null||q[field]===old[field]||events.get(slot)?.d<=d)return
      events.set(slot,{key,d,pan,gain:.62*(1-d/36)})
    }
    impact('wall',wallKey(q),'wallHit')
    impact('pipe','shell','pipeHit')
    impact('enemy','kartcpu','propHit')
    impact('defense','shellhit','blockHit')
    if(q.kartHit!==p.kartHit&&q.kartHit!==q.propContact)impact('kart',q.kartSound,'kartHit')
    if(q.itemHit!==p.strike)impact('item',q.hitSound,'itemHit')
    if(q.dxClash!==p.dxClash)impact('clash','dxclash','dxClash')
    if(q.dxBoom!==p.dxBoom)impact('boom','dxboom','dxBoom')
  }
  return {engine,events,pass,star}
}
export const passSound=p=>voice(p)??'pass'
