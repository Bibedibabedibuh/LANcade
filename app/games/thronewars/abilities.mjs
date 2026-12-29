import {distance,troops,infantryPair} from '../../public/thronewars/kingdoms.js'

// Keep one expiry per strength so weaker effects resume after a stronger one ends.
export function enchant(unit,effect,power,until){
  const strengths=(unit[effect]??=new Map())
  strengths.set(power,Math.max(strengths.get(power)||0,until))
}
export function strength(unit,effect,tick){
  const strengths=unit[effect]
  if(!strengths)return 0
  let best=0
  for(const [power,until] of strengths){
    if(until<=tick)strengths.delete(power)
    else best=Math.max(best,power)
  }
  return best
}

function flash(w,u,symbol){
  u.symbol=symbol
  u.showUntil=w.tick+8
}

function neighbour(w,source,team,radius){
  let best
  for(const u of w.units){
    if(u===source||!u.hp||u.team===team)continue
    const d=distance(u,source)
    if(d<radius){best=u;radius=d}
  }
  return best
}

export function support(w,u){
  if(w.tick<u.nextCast)return
  const allies=w.units.filter(v=>v!==u&&v.hp&&v.team===u.team&&distance(v,u)<=205)
  if(u.race===0){
    const patient=allies.filter(v=>v.hp<v.max&&v.healedAt!==w.tick).sort((a,b)=>(b.max-b.hp)-(a.max-a.hp))[0]
    if(!patient)return
    w.heal(patient,u.power)
    patient.healedAt=w.tick
    flash(w,u,'✚')
  }else{
    // Reserve haste for actual fighting, including an ally defending a gate.
    const engaged=v=>!!(v.attack||v.reload||v.engagedUntil>w.tick)
    const fighters=allies.filter(v=>v.hasteUntil<=w.tick&&
      (engaged(v)||w.units.some(t=>t.hp&&t.team!==u.team&&distance(t,v)<=Math.max(98,v.range))))
      .sort((a,b)=>Number(engaged(b))-Number(engaged(a))||distance(a,u)-distance(b,u)).slice(0,2)
    if(!fighters.length)return
    for(const v of fighters){
      v.hasteUntil=w.tick+40
      v.haste=u.power
    }
    flash(w,u,'↑')
  }
  u.nextCast=w.tick+60
  w.cues?.push(['support',u.id])
}

// Only the contact frame triggers a swing, a charge or a projectile.
export function strike(w,u,t){
  w.cues?.push(['strike',u.id])
  const fury=1+strength(u,'fury',w.tick)/100
  const curse=1-strength(u,'curse',w.tick)/100
  const spec=troops[u.kind],base=Math.round(u.damage*fury*curse)
  if(u.kind===5){
    if(u.range>100)w.shoot(u,t,base,u.owner,'arrow')
    else w.hit(t,base,u.owner,false,u.team,u)
    return
  }
  if(spec.projectile){
    let damage=base
    if(u.kind===1&&!u.race&&!t.owners&&distance(u,t)>spec.range){
      damage=Math.round(damage*1.4)
      flash(w,u,'◎')
    }
    const type=u.kind===4?(u.race?'stone':'bolt'):u.kind===1&&u.race?'axe':'arrow'
    w.shoot(u,t,damage,u.owner,type,u.kind===4&&u.race?14:spec.projectile)
    return
  }
  let damage=base
  if(!t.owners){
    // At contact, one nearby friendly infantryman is enough. Never stack by head count.
    const paired=u.kind===0&&t.kind===2&&w.units.some(v=>v!==u&&v.kind===0&&v.team===u.team&&
      v.hp>0&&distance(v,t)<=infantryPair.radius)
    if(u.kind===0&&u.race&&!u.struck.has(t.id)){
      u.struck.add(t.id)
      damage=Math.round(damage*1.5)
      flash(w,u,'+50%')
    }
    if(paired){
      damage=Math.round(damage*(1+infantryPair.bonus/100))
      flash(w,u,'⚔')
    }
    if(u.kind===2&&!u.race&&!u.charged){
      u.charged=true
      t.stunned=w.tick+15
      t.attack=0;t.victim=null
      flash(w,u,'⚡')
    }
    if(u.kind===2&&u.race&&++u.hits%3===0){
      const other=neighbour(w,t,u.team,75)
      if(other)w.hit(other,damage,u.owner,false,u.team,u)
      flash(w,u,'✹')
    }
  }
  w.hit(t,damage,u.owner,false,u.team,u)
}

export function impact(w,s){
  const {target:t,owner,damage,type}=s
  const point=s.aim??t
  w.cues?.push(['impact',s.projectile??type,Math.round(point.x),Math.round(point.y)])
  const team=s.team??w.players[owner]?.team
  const factor=!t.owners?1:type==='bolt'?5:type==='stone'?4:1
  const direct=type!=='stone'||t.owners||distance(point,t)<=32
  if(direct)w.hit(t,damage*factor,owner,true,team,s.attacker??s.source)
  if(type==='axe'&&!t.owners){
    const other=neighbour(w,t,team,94)
    if(other){
      w.shoot(t,other,Math.round(damage/3),owner,'bounce',32)
      w.shots.at(-1).attacker=s.source
    }
  }
  if(type==='stone'){
    // A castle's centre sits behind its walls. Include guards standing at the gate.
    const radius=t.owners?165:84
    const nearby=w.units.filter(v=>(v!==t||!direct)&&v.hp&&v.team!==team&&distance(v,point)<=radius)
    // Bound splash damage even when several armies meet at one gate.
    nearby.sort((a,b)=>distance(a,point)-distance(b,point))
    for(const v of nearby.slice(0,3)){
      w.hit(v,Math.round(damage/3),owner,false,team,s.source)
      flash(w,v,'✹')
    }
  }
}
