import {heroCommand,advanceHero,maintainHero,fallenHero} from './champions.mjs'
import {cast,marching,reinforce} from './spells.mjs'
import {support,strike,impact,strength} from './abilities.mjs'
import {battleCredit,train} from './hero-levels.mjs'
import {shopAt} from './merchant.mjs'
import {bonus,shopCost,builderBusy} from '../../public/thronewars/gear.js'
import {arena,marchPath,checkSetup,distance,troops,waveTicks,unitStats,buildTicks,productionTicks,fortStages,fortBuildTicks,spells,killGold,waypointRadius,fortAttackRange} from '../../public/thronewars/kingdoms.js'
import {windupTicks} from '../../public/castle/melee.js'
import {mobRadius} from '../../public/castle/units.js'
import {acquire} from './acquire.mjs'
import {approach} from './flank.mjs'
import {treasures,announceTreasure,collectTreasure} from './treasure.mjs'

const alive=a=>a.hp>0
function freeGuard(u,p,tick){
  return u.owner===p.id&&u.kind!==5&&alive(u)&&u.to===p.castle&&
    (u.guarding||u.route.length===1)&&!u.attack&&!u.reload&&
    !(u.stunned>tick||u.engagedUntil>tick)
}
// The first two plans pair a heavy front or a support unit with a siege engine.
const plans=[[0,1,2,4],[0,1,3,4],[0,2,1,3],[2,1,2,4],[0,1,1,3],
  [0,2,2,1],[1,1,2,4],[0,2,3,4],[0,1,3,3],[0,0,1,4]]
const step=mobRadius*2+3
// A change of orders allows a fresh unit to replace an idle guard, even at capacity.
function production(units,p,plot){
  const active=units.filter(u=>u.owner===p.id&&u.plot===plot)
  const guard=active.length>=3&&active.find(u=>u.guarding&&u.to!==p.target)
  return {guard,full:active.length>=3&&!guard}
}
// Leave space for the larger hero sprite without pushing enemies out of melee reach.
function spacing(a,b){
  if(a.kind!==5&&b.kind!==5)return step
  if(a.team!==b.team)return 36
  return a.kind===5&&b.kind===5?52:43
}
const point=(p,angle,d)=>({x:p.x+Math.cos(angle)*d,y:p.y+Math.sin(angle)*d})
function nearest(items,p){
  let best,d=Infinity
  for(const a of items){
    const len=distance(a,p)
    if(len<d){best=a;d=len}
  }
  return best
}
// Like Tidewater's placement search, start at the gate and expand outwards.
// Test actual foot positions, so a full exit cannot stack an entire wave.
function freeSpot(gate,units,actor,nav){
  for(let r=0;r<=10;r++)for(let i=0;i<Math.max(1,r*6);i++){
    const p=r?point(gate,i*Math.PI/(r*3),r*step):gate
    if((!nav||nav.open(p))&&units.every(u=>distance(u,p)>=spacing(actor,u)-1))return {x:p.x,y:p.y}
  }
}

export class War{
  constructor(seed,slots,options){
    const error=checkSetup(slots)
    if(error)throw new Error(error)
    this.land=options.land??0
    this.heroOffset=seed%3
    this.treasure=treasures(seed)
    this.map=arena(seed,slots,options.grouped)
    this.forts=this.map.castles.map(f=>({...f,hp:f.max,level:1,expansion:null,reload:0,shield:0,wardReady:0}))
    this.byId=new Map(this.forts.map(f=>[f.id,f]))
    this.players=slots.map((s,id)=>({...s,id,gold:150,bounty:0,damage:0,kills:0,cooldowns:Object.fromEntries(Object.keys(spells).map(id=>[id,0])),
      target:this.nextEnemy(s),plots:[null,null,null,null]}))
    // Alternate the opening advantage independently of hero (%3) and plan (%10).
    // Outlying lanes need their own front line and siege, as heroes use the centre.
    const opening=Math.floor(seed/30)%2
    this.plans=slots.map((s,i)=>{
      const {owners}=this.byId.get(s.castle)
      const seat=owners.indexOf(i)
      const path=this.map.flanks[i]
      if(path){
        const centre=this.map.paths[s.castle][this.players[i].target]
        if(path[1]!==centre[1])return plans[0]
        // The first builder supports the heroes. A second one supplies either
        // a mixed or a heavy front. Both teams get the same choice per map.
        if(seat===0)return plans[1]
        return plans[opening?3:0]
      }else if(owners.length>=3&&seat<2){
        // Cover both roles when three or more builders share the same exit.
        return plans[(owners[0]+opening+seat)%2]
      }
      return plans[i<2?(i+opening)%2:(seed+i*7)%plans.length]
    })
    this.tick=0
    this.end=options.duration*10
    this.uid=0
    this.units=[]
    this.shots=[]
  }
  nextEnemy(p){
    return nearest(this.forts.filter(f=>alive(f)&&f.team!==p.team),this.byId.get(p.castle))?.id??p.castle
  }
  flagReserves(p){
    return this.units.filter(u=>freeGuard(u,p,this.tick))
  }
  setTarget(p,to){
    if(p.target===to)return
    p.target=to
    p.dispatched=0
    if(to===p.castle)return
    // The flag reaches reserves at their own gate. Orders in the field still
    // require a courier, including troops returning along a road.
    for(const u of this.flagReserves(p)){
      u.route=marchPath(this.map,p)
      u.way=1
      u.to=to
      u.guarding=false
      u.recalled=this.tick+24
      p.dispatched++
    }
  }
  command(side,m){
    const p=this.players[side]
    if(!p||this.order||!alive(this.byId.get(p.castle)))return 'Keine aktive Burg.'
    if(m.type==='target'){
      const f=this.byId.get(m.to)
      if(!f||!alive(f))return 'Ziel nicht verfügbar.'
      this.setTarget(p,f.id)
      return
    }
    if(m.type==='hero')return heroCommand(this,p,m)
    if(m.type==='spell')return cast(this,p,m)
    const home=this.byId.get(p.castle)
    if(m.type==='fortify'){
      const next=fortStages[home.level]
      if(!next||m.level!==home.level+1)return 'Diese Ausbaustufe ist nicht verfügbar.'
      if(home.expansion)return 'Die Burg wird bereits ausgebaut.'
      if(builderBusy(p,home,this.tick))return 'Der Baumeister arbeitet noch.'
      if(p.gold<next.cost)return 'Zu wenig Gold.'
      p.gold-=next.cost
      home.expansion={builder:p.id,ready:this.tick+fortBuildTicks}
      return
    }
    if(m.type==='shop'){
      if(home.shop)return 'Diese Burg hat bereits einen Händler oder baut ihn gerade.'
      if(builderBusy(p,home,this.tick))return 'Der Baumeister arbeitet noch.'
      if(p.gold<shopCost)return 'Zu wenig Gold.'
      p.gold-=shopCost
      home.shop={builder:p.id,ready:this.tick+buildTicks}
      return
    }
    const i=m.plot
    if(!Number.isInteger(i)||i<0||i>=4)return 'Ungültiger Bauplatz.'
    const b=p.plots[i]
    if(m.type==='sell'&&b&&b.ready<=this.tick){
      p.gold+=troops[b.kind].cost*b.level/2
      p.plots[i]=null
      return
    }
    const upgrade=m.type==='upgrade'
    if(upgrade){
      if(!b||b.level!==1||b.upgrading)return 'Kein weiterer Ausbau möglich.'
    }else if(m.type!=='build'||b||!Number.isInteger(m.kind)||!troops[m.kind])return 'Bauauftrag ungültig.'
    if(builderBusy(p,home,this.tick))return 'Der Baumeister arbeitet noch.'
    const cost=troops[upgrade?b.kind:m.kind].cost
    if(p.gold<cost)return 'Zu wenig Gold.'
    p.gold-=cost
    const ready=this.tick+buildTicks
    if(upgrade)Object.assign(b,{ready,upgrading:true})
    else p.plots[i]={kind:m.kind,level:1,ready}
  }
  bot(p,difficulty,computerSeat){
    const easy=difficulty===0,hard=difficulty===2
    const home=this.byId.get(p.castle)
    const plot=p.plots.indexOf(null)
    const next=fortStages[home.level]
    const built=p.plots.filter(b=>b?.level===2).length
    if(computerSeat&&next&&!home.expansion&&built>=home.level&&p.gold>=next.cost){
      this.command(p.id,{type:'fortify',level:home.level+1})
    }else if(plot===2&&!p.heroUnlocked&&!easy){
      // Bring the hero into short rounds before saving up for siege engines.
      const first=troops[p.plots[0].kind].cost<=troops[p.plots[1].kind].cost?0:1
      if(p.gold>=troops[p.plots[first].kind].cost)this.command(p.id,{type:'upgrade',plot:first})
    }else if(plot>=0){
      let kind=this.plans[p.id][plot]
      if(hard){
        // Build a firing line behind infantry, then counter ranged troops
        // with heavy infantry or sustain the line with a support unit.
        if(plot===3){
          const enemy=this.units.filter(u=>u.team!==p.team&&u.hp)
          kind=enemy.filter(u=>u.range>100).length*2>=enemy.length?2:3
        }else kind=plot===0?0:1
      }
      // React only to visible heavy troops marching on this gate. Keep the
      // original plans intact for later builds, stand-ins and other lanes.
      if(computerSeat&&!easy&&plot===1&&p.plots[0].kind===0&&
        this.units.some(u=>u.kind===2&&u.team!==p.team&&u.to===home.id&&alive(u)))kind=0
      if(p.gold>=troops[kind].cost)this.command(p.id,{type:'build',kind,plot})
    }else if(computerSeat&&p.hero&&!home.shop){
      if(p.gold>=shopCost)this.command(p.id,{type:'shop'})
    }else{
      const i=p.plots.findIndex(b=>b.level===1)
      if(i>=0&&p.gold>=troops[p.plots[i].kind].cost)this.command(p.id,{type:'upgrade',plot:i})
    }
    const danger=this.units.some(u=>u.team!==p.team&&distance(u,home)<350)
    if(computerSeat&&!easy){
      const target=this.byId.get(p.target)
      if(this.tick>=p.cooldowns.rush&&this.units.some(u=>u.owner===p.id&&marching(u,this.tick)&&distance(u,home)<180))
        cast(this,p,{spell:'rush'})
      if(this.tick>=p.cooldowns.exhaust&&target.team!==p.team&&!(target.exhaustReady>this.tick)&&
          this.units.some(u=>u.owner===p.id&&u.to===target.id&&distance(u,target)<550))
        cast(this,p,{spell:'exhaust',to:target.id})
    }
    const siege=hard&&danger&&this.units.some(u=>u.team!==p.team&&u.kind===4&&distance(u,home)<=u.range+105)
    if(danger&&this.tick>=home.wardReady&&(siege||home.hp<home.max*(easy ? .5 : .8))){
      cast(this,p,{spell:'ward',to:home.id})
    }
    if(this.tick%(hard?50:300)===1||!alive(this.byId.get(p.target))){
      const next=danger&&home.hp<home.max*.55?home.id:this.nextEnemy(p)
      if(next!==p.target)cast(this,p,{spell:'courier',from:p.target,to:next})
      this.setTarget(p,next)
    }
  }
  spawnPoint(gate,p,hero=false){
    return freeSpot(gate,this.units,{kind:hero?5:0,team:p.team},hero?this.navigation:null)
  }
  produce(p){
    const base=this.byId.get(p.castle)
    if(!alive(this.byId.get(p.target)))this.setTarget(p,this.nextEnemy(p))
    p.plots.forEach((b,plot)=>{
      // Each completed building has its own cycle, independent of income.
      if(!b||this.tick<=b.ready||(this.tick-b.ready)%productionTicks!==0)return
      const {guard,full}=production(this.units,p,plot)
      if(full)return
      if(guard)this.units.splice(this.units.indexOf(guard),1)
      const spot=this.spawnPoint(base.gate,p)
      if(!spot)return
      p.firstTrained??=this.tick
      const spec=troops[b.kind],stats=unitStats(b.kind,p.race,b.level)
      // Orders belong to this unit from here on. Changing the flag never edits a march.
      this.units.push({...spot,id:++this.uid,owner:p.id,team:p.team,home:p.castle,to:p.target,
        kind:b.kind,race:p.race,plot,level:b.level,...stats,hp:stats.max,row:spec.row[p.race],
        struck:new Set(),blocked:false,charged:false,hits:0,stunned:0,hasteUntil:0,engagedUntil:0,nextCast:0,
        route:marchPath(this.map,p),way:1,angle:Math.atan2(base.gate.y-base.y,base.gate.x-base.x),
        reload:0,walk:0,attack:0})
      reinforce(base,this.units.at(-1),this.tick)
    })
  }
  awardGold(owner,amount,target){
    const p=this.players[owner]
    p.gold+=amount
    p.bounty+=amount
    this.cues?.push(['bounty',owner,Math.round(target.x),Math.round(target.y),amount])
  }
  // Keep each effective change, even if a heal and a hit cancel in one snapshot.
  changeHealth(unit,delta){
    if(!delta)return
    unit.hp+=delta
    this.cues?.push(['health',unit.id,Math.round(unit.x),Math.round(unit.y),delta])
  }
  heal(unit,amount){
    if(amount>0&&alive(unit)&&unit.hp<unit.max)this.changeHealth(unit,Math.min(amount,unit.max-unit.hp))
  }
  hit(target,damage,owner,projectile=false,team=this.players[owner]?.team,attacker){
    if(!alive(target))return
    if(target.paceUntil&&team!==target.team)target.paceUntil=0
    if(target.owners){
      if(target.shield>this.tick)damage=Math.ceil(damage/2)
    }else if(projectile&&target.kind===0&&!target.race&&!target.blocked){
      target.blocked=true
      target.symbol='Block';target.showUntil=this.tick+8
      damage=Math.ceil(damage/2)
    }
    const armor=target.kind===5?bonus(this.players[target.owner].hero,'armor'):0
    damage=Math.round(damage*(100-strength(target,'guard',this.tick))*(100-armor)/10000)
    const dealt=Math.min(target.hp,damage)
    if(target.owners){
      target.hp-=dealt
      if(dealt)this.cues?.push(['fortDamage',target.id,dealt])
    }else this.changeHealth(target,-dealt)
    if(dealt&&attacker&&!target.owners&&!attacker.owners&&attacker.team!==target.team){
      target.attacker=attacker.id
      target.retaliateUntil=this.tick+60
    }
    if(target.owners){
      this.players[owner].damage+=dealt
      if(!target.hp){target.fallen=this.tick;target.expansion=null}
    }else if(!target.hp){
      this.cues?.push(['fallen',target.id])
      if(team!=null&&team!==target.team){
        const reward=target.kind===5?killGold.hero:killGold.unit
        if(owner!=null){
          this.players[owner].kills++
          this.awardGold(owner,reward,target)
        }else if(attacker?.owners){
          // Rotate indivisible coins across the garrison, including on the next kill.
          const ids=attacker.owners
          attacker.coinIndex??=0
          for(let i=0;i<Math.min(reward,ids.length);i++){
            const id=ids[(attacker.coinIndex+i)%ids.length]
            this.awardGold(id,Math.ceil((reward-i)/ids.length),target)
          }
          attacker.coinIndex=(attacker.coinIndex+reward)%ids.length
        }
      }
    }
    battleCredit(this,target,team,dealt)
  }
  shoot(from,target,damage,owner,type='arrow',speed=38){
    const projectile=type==='bounce'?'axe':type==='stone'?'shell':type==='bolt'?'siegeBolt':
      from.kind===5?[null,'ice','magic',null,'death','axe'][from.hero]:
      from.kind===3?(from.race?'lightning':'magic'):type
    // Lobbed stones keep their landing point even if the victim moves or falls.
    const aim=type==='stone'?{x:target.x,y:target.y}:target
    this.shots.push({x:from.x,y:from.y,target,aim,damage,owner,type,projectile,source:from,
      age:0,steps:Math.max(1,Math.ceil(distance(from,target)/speed)),team:this.players[owner]?.team??from.team})
  }
  advance(u){
    if(u.kind===5)return advanceHero(this,u)
    const dest=this.byId.get(u.to)
    const spec=troops[u.kind]
    if(u.stunned>this.tick)return
    if(u.kind===3)support(this,u)
    const path=u.route
    const melee=u.kind===0||u.kind===2
    const enemy=acquire(this,u,melee?144:u.range)
    const fortRange=fortAttackRange(u.kind,u.range)
    const fort=dest.team!==u.team&&alive(dest)&&distance(u,dest)<=fortRange?dest:null
    const returning=enemy&&enemy.id===u.attacker&&u.retaliateUntil>this.tick
    const victim=u.kind===4&&fort&&!returning?fort:enemy||fort
    if(victim){
      u.engagedUntil=this.tick+2
      u.paceUntil=0
      if(victim.paceUntil)victim.paceUntil=0
    }
    u.guarding=false
    if(u.reload)u.reload=Math.max(0,u.reload-(u.hasteUntil>this.tick?100+u.haste:100))
    if(u.attack){
      if(--u.attack===0){
        const t=u.victim
        u.victim=null
        if(alive(t)&&distance(u,t)<=(t.owners?fortRange:u.range+6))strike(this,u,t)
      }
      return
    }
    if(victim&&distance(u,victim)<=(victim.owners?fortRange:u.range)){
      u.angle=Math.atan2(victim.y-u.y,victim.x-u.x)
      if(!u.reload){
        u.victim=victim
        u.attack=windupTicks(u.row,u.hasteUntil>this.tick)
        u.reload=spec.reload*100
      }
      return
    }
    let goal=enemy
    if(!goal){
      while(u.way<path.length&&distance(u,path[u.way])<waypointRadius)u.way++
      goal=path[u.way]
      if(!goal){
        // A fallen target ends the original mission. Surviving troops then return.
        if(!alive(dest)&&u.home!==u.to){
          const home=u.home
          u.route=this.map.paths[u.to][home];u.to=home;u.way=1
          if(!alive(this.byId.get(home)))u.hp=0
          return
        }
        if(dest.team===u.team){u.guarding=true;u.paceUntil=0;return}
        goal=dest
      }
    }
    u.angle=Math.atan2(goal.y-u.y,goal.x-u.x)
    const charge=enemy&&u.kind===2&&!u.race&&!u.charged
    const pace=u.paceUntil&&u.paceUntil>=this.tick?spells[u.pace].speed:1
    const d=Math.min(spec.speed*(charge?1.8:pace),distance(goal,u))
    if(melee&&enemy)return approach(this,u,goal,d)
    u.x+=Math.cos(u.angle)*d
    u.y+=Math.sin(u.angle)*d
    u.walk+=d
  }
  separate(){
    for(let i=0;i<this.units.length;i++){
      const a=this.units[i]
      for(let j=0;j<i;j++){
        const b=this.units[j],dx=a.x-b.x,dy=a.y-b.y
        const min=spacing(a,b)
        if(Math.abs(dx)>=min||Math.abs(dy)>=min)continue
        const d=Math.hypot(dx,dy)
        if(d>=min)continue
        const gap=(min-d)/2,x=d?dx/d*gap:gap,y=d?dy/d*gap:0
        if(a.kind!==5||this.navigation.open({x:a.x+x,y:a.y+y})){a.x+=x;a.y+=y}
        if(b.kind!==5||this.navigation.open({x:b.x-x,y:b.y-y})){b.x-=x;b.y-=y}
      }
    }
  }
  step(bots=[],computerSeats=bots){
    if(this.order)return
    this.tick++
    announceTreasure(this)
    for(const f of this.forts)if(f.expansion?.ready<=this.tick&&alive(f)){
      const max=fortStages[f.level].hp*f.owners.length
      // Preserve the health fraction, including damage taken during construction.
      f.hp=Math.max(1,Math.round(f.hp*max/f.max))
      f.max=max
      f.level++
      f.expansion=null
    }
    for(const p of this.players){
      if(!alive(this.byId.get(p.castle)))continue
      for(const b of p.plots)if(b?.upgrading&&b.ready<=this.tick){
        b.level=2;b.upgrading=false;p.heroUnlocked=true
      }
      // Disconnected human seats keep the standard stand-in, regardless of lobby history.
      const difficulty=computerSeats[p.id]?p.difficulty??1:1
      const interval=[50,10,5][difficulty]
      const thinking=this.tick%interval===1&&(difficulty!==0||this.tick>waveTicks)
      if(bots[p.id]&&thinking)this.bot(p,difficulty,computerSeats[p.id])
      maintainHero(this,p,bots[p.id]&&thinking,computerSeats[p.id])
      if(this.tick%waveTicks===0)p.gold+=25
      this.produce(p)
    }
    if(this.tick%waveTicks===0)train(this)
    for(const f of this.forts)if(alive(f)){
      if(f.reload){f.reload--;continue}
      const target=nearest(this.units.filter(u=>u.team!==f.team&&alive(u)),f)
      if(target&&distance(f,target)<246){
        if(target.paceUntil)target.paceUntil=0
        this.cues?.push(['defend',f.id])
        this.shoot(f,target,fortStages[f.level-1].damage,null)
        f.reload=Math.max(2,12-f.owners.length)
      }
    }
    for(const u of this.units)if(alive(u))this.advance(u)
    // A rebounding axe creates a separate shot. Do not lose it when removing the first.
    const flying=this.shots
    this.shots=[]
    for(const s of flying){
      if(!alive(s.target)&&s.type!=='stone')continue
      if(++s.age>=s.steps){impact(this,s);continue}
      this.shots.push(s)
    }
    for(const u of this.units)if(u.kind===5){
      if(!alive(this.byId.get(u.home)))u.hp=0
      if(!u.hp)fallenHero(this,u)
    }
    this.units=this.units.filter(alive)
    this.separate()
    collectTreasure(this)
    for(const u of this.units)if(u.kind===5)this.players[u.owner].hero.shop=shopAt(this,u)
    for(const p of this.players)if(!alive(this.byId.get(p.target)))this.setTarget(p,this.nextEnemy(p))
    const remaining=new Set(this.forts.filter(alive).map(f=>f.team))
    if(remaining.size<=1||this.tick>=this.end)this.finish()
  }
  finish(){
    const scores=new Map()
    for(const f of this.forts){
      const team=scores.get(f.team)||{hp:0,max:0,survived:0}
      team.hp+=f.hp;team.max+=f.max
      team.survived=Math.max(team.survived,f.fallen??Infinity)
      scores.set(f.team,team)
    }
    const compare=(i,j)=>{
      const a=scores.get(this.players[i].team),b=scores.get(this.players[j].team)
      return b.hp*a.max-a.hp*b.max||(a.survived===b.survived?0:b.survived-a.survived)
    }
    this.order=this.players.map(p=>p.id).sort(compare)
    this.places=this.order.map(i=>1+this.order.findIndex(j=>compare(i,j)===0))
  }
  snapshot(){
    return {type:'state',tick:this.tick,end:this.end,order:this.order,places:this.places,chest:this.treasure.point,
      forts:this.forts.map(({id,hp,max,level,expansion,shield,wardReady,shop,exhaustUntil,exhaustReady,fallen})=>({id,hp,max,level,expansion,shield,wardReady,shop,exhaustUntil,exhaustReady,fallen})),
      players:this.players.map(p=>({...p,full:p.plots.map((b,i)=>!!b&&production(this.units,p,i).full)})),
      units:this.units.map(u=>[u.id,u.owner,u.row,Math.round(u.x),Math.round(u.y),Math.round(u.angle*100),Math.floor(u.walk),u.attack,u.hp,u.to,
        u.kind,u.level,u.max,marching(u,this.tick),u.stunned>this.tick?'✦':u.showUntil>this.tick?u.symbol:u.recalled>this.tick?'➜':u.hasteUntil>this.tick?'↑':'',u.hero,u.pulse,
        u.skillRadius,u.levelled,u.paceUntil>this.tick?u.pace:null]),
      shots:this.shots.map(s=>[Math.round(s.x),Math.round(s.y),s.projectile,Math.round(s.aim.x),Math.round(s.aim.y),
        s.age,s.steps,s.source.owners?54:22,s.target.owners?42:16])}
  }
}
