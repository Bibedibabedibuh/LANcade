import {PX,PY,courseFor,solid,height,foeX,foeY} from '../../public/jumpprix/course.js'

// $00:FEA8. The recomp banks the two extended sprite slots separately for
// each player. An impact puff releases its slot immediately.
export function shoot(s,p,dir=p.input.dir||p.facing||1){
  if(!p.flower||p.riding||p.carry||p.climbing||p.shot===s.t)return
  let slot=9
  while(s.fireballs.some(r=>r.owner===p.slot&&r.slot===slot&&r.burst==null))slot--
  if(slot<8)return
  p.shot=s.t;p.shotDir=dir
  s.fireballs.push({id:p.slot+'-'+s.t,owner:p.slot,slot,at:s.t,
    x:p.x+dir*4/PX,y:p.y+16/PY,dir,vy:-48})
}

// $02:A0AC. Chucks take five fire hits independently of their stomp
// counter. The other vulnerable actors become shared, collectible $21 coins.
export function burn(s,a,x,y){
  if(a.kind==='buzzy'||a.kind==='lotus')return
  if(a.kind==='chuck'||a.kind==='pitcher'){
    a.fireHits=(a.fireHits||0)+1
    if(a.fireHits<5)return
  }else{
    s.drops.push({item:'fireCoin',x,y,v:0,vy:48,at:s.t,end:s.t+300})
  }
  s.dead[a.id]=s.t
}
// $03:B56C sprite clipping 00 and 0D relative to the actor's feet.
// The fireball stretches 12 pixels above and 7 below its ground probe.
function overlaps(r,x,y,chuck=false){
  const dx=(r.x-x)*PX,dy=(r.y-y)*PY
  return chuck?dx>=-14&&dx<=13&&dy>=-8&&dy<=27:
    Math.abs(dx)<=12&&dy>=-9&&dy<=20
}
function contact(s,r,b){
  // $02:A547 uses a 12x19 box, centred on the eight-pixel projectile.
  for(const a of s.actors||b.foes){
    if(s.dead[a.id]!=null||a.hidden||a.age===0)continue
    const x=s.actors?a.x:foeX(a,s.t,s),y=s.actors?a.y:foeY(a,x)
    if(!overlaps(r,x,y,a.kind==='pitcher'||a.kind==='chuck'))continue
    burn(s,a,x,y)
    return true
  }
  for(const shells of [s.loose,s.rolls])for(const [i,a] of shells.entries()){
    if(a.at>s.t||!overlaps(r,a.x,a.y))continue
    if(a.kind!=='buzzy'){
      shells.splice(i,1)
      s.drops.push({item:'fireCoin',x:a.x,y:a.y,v:0,vy:48,at:s.t,end:s.t+300})
    }
    return true
  }
  return false
}
function impact(s,r,p){
  r.burst=s.t;p.fireImpact=s.t
  return true
}

// Like $02:9FAF, X moves in whole pixels, Y in sixteenths. The ground
// probe is at the bottom centre. A second consecutive solid probe pops it.
const rebound=[0,72,64,56,48,40,32,24,16]
const nudge=[0,5,3,2,2,2,2,2,2]
function advance(s,c,r){
  if(r.burst!=null)return s.t-r.burst<10
  const p=s.players[r.owner]
  if(!p||p.out||p.reset>s.t||r.x<0||r.x>c.length||r.y< -3.2||
     Math.abs(r.x-p.x)*PX>176||Math.abs(r.y-p.y)*PY>224)return false
  const b=c.blockAt(r.x)
  if(((s.t^r.slot)&3)===0&&contact(s,r,b))return impact(s,r,p)
  r.vy=Math.max(-48,r.vy-4)
  let touch=false
  for(const a of b.parts){
    if(r.x<a.a||r.x>=a.z||!solid(s,a,p))continue
    const h=height(s,a,r.x),depth=(h-r.y)*PY
    if(depth<0)continue
    const tile=['bonus','turn','coin','crate'].includes(a.kind)
    if(tile&&depth>=16||a.bottom!=null&&r.y<a.bottom)continue
    if(!tile&&!['cliff','floor','pipe'].includes(a.kind)&&depth>4)continue
    if(r.touch)return impact(s,r,p)
    const rise=(height(s,a,Math.min(a.z,Math.max(a.a,r.x+r.dir*3/PX)))-h)*PY
    const slope=4-Math.max(-4,Math.min(3,Math.round(rise)))
    r.vy=rebound[slope];r.y+=nudge[slope]/PY;touch=true
    break
  }
  r.touch=touch
  r.x+=r.dir*3/PX;r.y+=r.vy/(16*PY)
  return true
}
export function fireballs(s){
  for(const p of s.players){
    if(!p.flower||p.out||p.finish!=null||p.reset>s.t||!p.spin||p.riding||p.carry)continue
    // $00:D5F0 starts the counter at $0C or $1C. Fire on the
    // fourth spin tick and then on every sixteenth, alternating sides.
    if(p.doubleAt===s.t)p.fireSpin=p.facing===-1?28:12
    if(p.fireSpin==null||p.shot===s.t)continue
    p.fireSpin=(p.fireSpin+1)&31
    if(!(p.fireSpin&15))shoot(s,p,p.fireSpin?1:-1)
  }
  if(s.fireballs.length){
    const c=courseFor(s)
    s.fireballs.sort((a,b)=>a.owner-b.owner||b.slot-a.slot)
    s.fireballs=s.fireballs.filter(r=>advance(s,c,r))
  }
}
