import {pipeContact,flatten,unit} from '../../public/kart95/physics.js'
import {cancelDrift} from '../../public/kart95/track-core.js'
import {hit} from './items.mjs'

// Super Circuit uses actor-specific protected contacts. Record the
// actual impact pose, not the spawn tile of a moving actor.
function starContact(p,o,record,previous,tick){
  if(o.type===146){
    record(previous?'break':'crack')
  }else{
    if(![3,6,8,10,12,128,129,130,134,135,138,142,152,156,160,161,163].includes(o.type))return
    const rider=o.type===3
    const factor=rider||o.type===129?1.5:o.type===130?1/256:0
    record('knock',{x:rider?p.x:o.x,y:rider?p.y:o.y,lift:o.lift,
      dx:(p.dx||0)*unit*factor,dy:(p.dy||0)*unit*factor,
      frame:o.frame+(rider?4:0),flip:!!o.flip})
  }
  p.poleTick=tick
  p.poleSound=[6,8,10,12,129,134,146,152].includes(o.type)?'shell':'shellhit'
}

// Only contact changes cross the network. A late joiner can reconstruct
// everything else from the course, variant and tick.
export function circuitContact(r,p,actors){
  if(p.rescue||p.ghost||p.water||p.waterExit||p.crush||p.feather||p.hopZ>=1024||p.rampZ>=1024)return
  const road=r.road,strong=p.star||p.mega||p.rocket
  for(const o of actors){
    const dx=o.x-p.x,dy=o.y-p.y
    if(!o.solid&&!o.trigger&&!(strong&&o.repel)||dx*dx+dy*dy>o.radius**2)continue
    if(o.type===138&&(road.surface(p.x,p.y)!==42||Math.max(Math.abs(dx),Math.abs(dy))>=14.4||p.air))continue
    const previous=road.actorEvents[o.index]
    if(previous?.tick===r.tick||previous?.kind==='knock')continue
    function record(kind,extra){
      road.actorEvents={...road.actorEvents,[o.index]:{kind,tick:r.tick,...extra}}
    }
    if(p.star){
      starContact(p,o,record,previous,r.tick)
      continue
    }
    if(o.trigger){record('flight');continue}
    if(strong){
      if([3,6,8,10,12,128,130,134,138,142,146,152,156,160,161,163].includes(o.type))
        record('knock',{dx:Math.cos(p.dir)*.32,dy:Math.sin(p.dir)*.32})
      continue
    }
    if(p.shield||p.contactLock||p.spin||p.impact)continue
    const oldPipe=p.pipeHit
    switch(o.type){
      case 3:
        if(p.shyTicks||p.air)continue
        p.shyTicks=390;p.shyIndex=o.index
        record('rider',{driver:p.n})
        break
      case 129:
        if(o.crushing){p.pipeHit=(p.pipeHit||0)+1;cancelDrift(p);flatten(p,r.tick&1)}
        else pipeContact(p,[o],true)
        break
      case 134:
        pipeContact(p,[o])
        if(p.contactLock)record('umbrella',{open:!previous?.open})
        break
      case 138:
        if(p.grabTicks)continue
        record('bite')
        cancelDrift(p)
        p.v=p.dx=p.dy=p.force=p.boost=p.snesBoost=0
        p.grabTicks=92;p.grabX=o.x;p.grabY=o.y;p.shield=152;p.spin=33
        break
      case 143:
        if(p.itemGuard||p.air)continue
        cancelDrift(p)
        p.mini=Math.max(240,p.mini||0)
        p.zappedAt=r.tick;p.lightning=p.shockPending=p.shellLoss=true
        p.boost=p.snesBoost=0;p.spin=1;p.shield=45
        break
      case 146:
        record(previous?'break':'crack')
        pipeContact(p,[o])
        break
      case 163:
        if(p.hauntTicks)continue
        record('haunt',{driver:p.n})
        p.hauntTicks=90
        break
      case 130:case 132:case 151:case 162:
        if(!hit(p))continue
        break
      case 128:case 142:case 156:case 161:
        if(p.air)continue
        cancelDrift(p)
        p.spin=21;p.shield=65;p.v*=.55;p.boost=p.snesBoost=0
        p.coins=Math.max(0,p.coins-1)
        break
      default:
        pipeContact(p,[o])
        if(!p.contactLock)continue
    }
    // Preserve the HUD impact stamp, but the pipe already has its own sound.
    if(oldPipe!==p.pipeHit)p.propContact=r.tick
    p.kartHit=r.tick;p.kartSound='kartcpu'
    p.hitSide=Math.sign(dy*Math.cos(p.dir)-dx*Math.sin(p.dir))
    return
  }
}
