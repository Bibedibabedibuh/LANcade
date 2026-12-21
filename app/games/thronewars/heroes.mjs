import {roles,golem,hire,slots,xpSteps,strength} from '../../public/thronewars/heroes.js'
import {cell,capacity,troops} from '../../public/thronewars/world.js'
import {pay} from './economy.mjs'
import {flow} from './map.mjs'

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const round=n=>Math.round(n*100)/100
const remaining=(end,t)=>Math.max(0,Math.ceil(end-t))
export const profile=u=>u.role===8?golem:roles[u.role]??troops[u.k]

export class Heroes{
  constructor(game,options){
    this.game=game
    this.magic=options.magic!==false
    this.enabled=options.heroes!==false
    this.actors=[]
    this.effects=[]
    this.casualties=[]
  }

  own(side){return this.actors.filter(h=>h.side===side&&h.role<8)}
  find(side,id){return this.own(side).find(h=>h.id===id)}

  recruit(f,role){
    const t=this.game.t,own=this.own(f.side)
    if(!this.enabled||!f.hall)return 'Baue zuerst die Heldenhalle.'
    if(!Number.isInteger(role)||!roles[role]||roles[role].level>f.level+1||(!this.magic&&roles[role].magic))
      return 'Dieser Held ist nicht verfügbar.'
    if(f.recruit||own.length>=slots(f.level))return 'Kein freier Heldenplatz.'
    if(own.some(h=>h.role===role)||f.reviveAt[role]>t)return 'Dieser Held ist bereits im Einsatz oder gefallen.'
    if(!pay(f,hire.cost))return 'Zu wenig Gold oder Nahrung.'
    f.recruit={role,end:t+hire.time}
  }

  spawn(f,role,master){
    const game=this.game,side=f.side,stats=roles[role]??golem
    const slot=[0,1,2].find(i=>!this.own(side).some(h=>h.slot===i))
    const x=master?.x??f.x+2+(slot-1)*1.5,y=master?.y??f.y+2-(slot-1)*1.5
    const max=Math.round(stats.hp*(master?strength(master):1))
    const h={id:++game.uid,role,slot,side,x,y,home:{x,y},level:1,xp:0,hp:max,max,speed:role===4?2.9:2.35,
      way:-1,ready:0,move:-1,reload:0,locked:0,hit:-1,away:true,flight:0,
      seen:role===4?new Set():null,lastFight:-10,master,expires:master?game.t+12:Infinity}
    this.actors.push(h)
    if(!master)game.events.push(['hero',side,role,h.id])
    return h
  }

  order(f,m){
    const h=this.find(f.side,m.id),game=this.game
    if(!h)return 'Wähle einen eigenen Helden.'
    const x=m.home?h.home.x:m.x,y=m.home?h.home.y:m.y
    if(!m.home&&(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=game.n||y>=game.n))
      return 'Wähle ein Ziel auf der Karte.'
    if(!game.canStep(x,y)&&game.vision[f.side].knows(x,y))return 'Wähle Land oder eine Brücke.'
    // Resolve only the most recent click per simulation tick.
    h.escort=null;h.way=-1
    h.bank=null;h.goal={x,y}
    h.path=m.home?game.paths[f.side]:null
    h.newOrder=true
  }

  canEscort(h,f){
    return h&&!h.goal&&!h.escort&&!h.fighting&&!h.engaged&&dist(h,f)<=6
  }

  travel(h,near){
    const game=this.game
    if(h.locked>game.t)return
    if(h.goal){
      if(h.newOrder){
        game.events.push(['move',h.side,h.role,h.id])
        h.newOrder=false
      }
      // Accept blind orders without telling the player where the river is.
      // Keep the requested point in the public order until the hero approaches.
      let goal=h.bank??h.goal
      if(!h.bank&&!game.canStep(goal.x,goal.y)){
        let best=Infinity
        for(let r=1;r<=6&&best===Infinity;r++){
          for(let x=h.goal.x-r;x<=h.goal.x+r;x++)for(let y=h.goal.y-r;y<=h.goal.y+r;y++){
            if(!game.canStep(x,y))continue
            const d=dist(h,{x,y})
            if(d<best){best=d;goal={x,y}}
          }
        }
        h.bank=goal
      }
      const d=dist(h,goal)
      if(d<.2){h.bank=null;h.goal=null;h.path=null;h.way=-1;return}
      if(d<5&&game.visible(h,goal)){
        game.walk(h,goal,[])
        if(h.move===game.t)return
        // At a river bend the sampled sight line can graze an impassable
        // corner. Step along the bridge route until the direct path clears.
      }
      h.path??=flow(game.tiles,goal.x,goal.y)
      game.advance(h,h.path,[])
    }else if(h.escort){
      const leader=game.units.find(u=>u.group===h.escort)
      if(!leader){
        h.escort=null;h.goal=h.home;h.path=game.paths[h.side];h.way=-1
      }else if(dist(h,leader)>1.2){
        if(game.visible(h,leader))game.walk(h,leader,near)
        else game.advance(h,leader.dest===leader.side?game.paths[h.side]:h.escort.raid?.path??game.paths[leader.dest],near)
      }
    }else if(h.master&&dist(h,h.master)>2&&game.visible(h,h.master))game.walk(h,h.master,near)
  }

  magicDelay(h,seconds){
    return this.game.forts[h.side].tech[2]>=3?seconds*.9:seconds
  }

  earn(h,n){
    h.xp=Math.min(280,Math.round((h.xp+n*(this.game.forts[h.side].tech[2]>=2?1.1:1))*10)/10)
    if(h.xp>=xpSteps[h.level]){
      h.level++
      const max=Math.round(profile(h).hp*(1+(h.level-1)*.1))
      h.hp+=max-h.max;h.max=max
      this.game.events.push(['level',h.side,h.role,h.level])
      this.effect(h,h,'level')
    }
  }

  effect(h,p,kind=h.role){
    this.effects.push({kind,x:round(p.x),y:round(p.y),until:this.game.t+.8})
  }

  prepare(){
    const game=this.game,{forts,t}=game
    this.effects=this.effects.filter(e=>e.until>t)
    this.actors=this.actors.filter(h=>h.expires>t)
    for(const f of forts){
      f.bonusGood=-1;f.bonusRate=0
      if(f.hp&&f.recruit&&t>=f.recruit.end){
        this.spawn(f,f.recruit.role)
        f.recruit=null
      }
    }
    for(const h of this.actors){
      const f=forts[h.side]
      if(h.role===5&&dist(f,h)<=6){
        if(t>=h.ready){
          h.good=f.stock.indexOf(Math.min(...f.stock));h.ready=t+20
          this.effect(h,h)
        }
        f.bonusGood=h.good;f.bonusRate=.15*strength(h)
        if(f.delivered>h.delivered)this.earn(h,10)
      }
      h.delivered=f.delivered
      if(h.role===4){
        const index=cell(h.x,h.y,game.n)
        if(!game.vision[h.side].explore&&!h.seen.has(index)){h.seen.add(index);this.earn(h,2)}
        if(this.magic&&t>=h.ready&&[1,2].includes(game.tiles[index])){
          h.flight=t+2;h.ready=t+this.magicDelay(h,8);this.effect(h,h)
        }
      }
    }
  }

  abilities(combatants,damage){
    const game=this.game,{t}=game
    for(const h of [...this.actors]){
      if(h.master)continue
      const allies=[],enemies=[]
      for(const v of combatants){
        if(v===h||Math.abs(h.x-v.x)>7||dist(h,v)>6)continue
        if(v.side===h.side)allies.push(v)
        else enemies.push(v)
      }
      if(enemies.length||h.engaged||h.fighting){
        if(t-h.lastFight>8)h.revived=false
        h.lastFight=t
        if(t>=(h.nextXp??0)){this.earn(h,4);h.nextXp=t+2}
      }
      const power=strength(h)
      if(h.role===0){
        for(const v of allies)if(v.role==null&&dist(h,v)<=4)v.buff=Math.max(v.buff,.15*power)
      }
      if(h.ready>t)continue
      if(h.role===1&&enemies.some(v=>dist(h,v)<=4)){
        for(const v of enemies)if(dist(h,v)<=4){
          if(t>=v.slowEnd||!(v.slow>.2*power)){v.slow=.2*power;v.slowEnd=t+4}
        }
        h.ready=t+12;this.effect(h,h)
      }
      if(h.role===2){
        const wounded=allies.filter(v=>!troops[v.k]?.siege&&v.hp>0&&dist(h,v)<=4&&v.hp<(v.max??profile(v).hp))
        const v=wounded.sort((a,b)=>a.hp/profile(a).hp-b.hp/profile(b).hp)[0]
        if(v){
          v.hp=Math.min(v.max??profile(v).hp,v.hp+8*power)
          h.ready=t+4;this.effect(h,v);this.earn(h,5)
        }
      }
      if(h.role===6&&enemies.length){
        this.spawn(game.forts[h.side],8,h)
        h.ready=t+this.magicDelay(h,30);this.effect(h,h)
      }
      if(h.role===7){
        for(const center of enemies){
          const group=enemies.filter(v=>dist(center,v)<=2.5)
          if(group.length<3)continue
          for(const v of group)damage.push([h,v,15*power])
          h.ready=t+this.magicDelay(h,10);this.effect(h,center);break
        }
      }
    }
  }

  shield(v,d){
    const h=this.actors.find(a=>a.role===3&&a.side===v.side&&a!==v&&a.ready<=this.game.t&&dist(a,v)<=2)
    if(!h)return d
    h.ready=this.game.t+3;this.effect(h,v);this.earn(h,4)
    return Math.max(0,d-8*strength(h))
  }

  finish(){
    const game=this.game,{t,forts,units}=game
    this.casualties=this.casualties.filter(c=>c.until>=t&&forts[c.unit.side].hp)
    if(this.magic)for(const unit of units)if(!unit.hp&&!troops[unit.k].siege)this.casualties.push({unit,until:t+5})
    for(const h of this.actors){
      const f=forts[h.side]
      if(!f.hp){f.recruit=null;continue}
      if(!h.hp&&!h.master){
        f.reviveAt[h.role]=t+60
        game.events.push(['lost',h.side,h.role])
      }
      if(!h.hp||h.role!==2||!this.magic||h.revived)continue
      const loss=this.casualties.find(({unit:v})=>v.side===h.side&&dist(h,v)<=4)
      if(!loss||game.roster(h.side).length+f.queue.length+f.second.length>=capacity(f))continue
      const fallen=loss.unit
      this.casualties.splice(this.casualties.indexOf(loss),1)
      if(!units.includes(fallen)){
        // A later revival may not reclaim a station, a reused slot or lost loot.
        game.spawn(f,fallen.k)
        const replacement=units.at(-1)
        replacement.x=fallen.x;replacement.y=fallen.y
        replacement.away=true;replacement.hp=Math.ceil(replacement.max/2)
      }else fallen.hp=Math.ceil(fallen.max/2)
      h.revived=true;h.lastFight=t;this.effect(h,fallen);this.earn(h,10)
    }
    this.actors=this.actors.filter(h=>h.hp&&forts[h.side].hp&&(!h.master||h.master.hp))
  }

  bot(f){
    if(!this.enabled||f.level<1)return
    if(!f.hall){
      if(!f.build)this.game.command(f.side,{type:'build',k:5})
      return
    }
    if(f.recruit||this.own(f.side).length>=slots(f.level))return
    const count=f.level===1?4:f.level===2||!this.magic?6:8
    for(let i=0;i<count;i++){
      const role=(f.side+i)%count
      if(!this.recruit(f,role))break
    }
  }

  snapshot(){
    const {t}=this.game
    return {effects:this.effects,heroes:this.actors.map(h=>({
      id:h.id,side:h.side,role:h.role,x:round(h.x),y:round(h.y),hp:Math.ceil(h.hp),max:h.max,
      level:h.level,xp:h.xp,goal:h.goal,escort:!!h.escort,fighting:h.fighting||h.engaged,
      ready:remaining(h.ready,t),flying:h.flight>t,hit:t-h.hit<.2,moving:t-h.move<.11,attacking:t<h.locked
    }))}
  }
}
