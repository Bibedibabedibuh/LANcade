import {train,cancel,research,develop} from './military.mjs'
import {life,trainingTime,attack,reloadTime,ramSpeed,researchCosts} from '../../public/thronewars/military.js'
import {Vision} from './vision.mjs'
import {Heroes,profile} from './heroes.mjs'
import {cell,cost,layout,marchSpeed,routeLength,terrain,random,troops,FORT,capacity,levels,upgrade,affordable,DURATION} from '../../public/thronewars/world.js'
import {flow,route} from './map.mjs'

import {Supply,estate,build,produce,report,unload,homeward} from './economy.mjs'

const dt=.05
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const round=x=>Math.round(x*100)/100
const alive=o=>o.hp>0
// Actor ids are positive. Negative ids refer to gates, zero means no target.
const actor=o=>o.id??(-1-o.side)

export class Battle{
  constructor(seed,count=4,options={}){
    const {n,starts:bases,sites}=layout(seed,count)
    this.heroes=new Heroes(this,options)
    this.n=n
    this.supply=new Supply(sites,count)
    this.rand=random(seed)
    this.tiles=terrain(seed,count)
    this.paths=bases.map(([x,y])=>flow(this.tiles,x,y))
    for(const p of sites)this.paths.push(flow(this.tiles,p.x,p.y))
    this.routes=bases.map(([x,y])=>this.paths.map(path=>route(path,x,y)))
    this.lengths=this.routes.map(routes=>routes.map(path=>round(routeLength(path,this.tiles))))
    this.roads=sites.map(({x,y})=>bases.map((_,side)=>route(this.paths[side],x,y)))
    this.destinations=[...bases,...sites.map(p=>[p.x,p.y])]
    this.duration=options.duration??DURATION
    this.t=0
    this.uid=0
    this.units=[]
    this.shots=[]
    this.impacts=[]
    this.column=0
    this.events=[]
    this.forts=bases.map(([x,y],side)=>({
      side,x,y,hp:FORT,...estate(),queue:[],second:[],ready:0,ready2:0,reload:0,damage:0,
      expedition:4+side%5,next:22+side%5*2,fallen:null,alarm:false
    }))
    for(const f of this.forts)for(const k of [0,0,0,0,0,0,0,0,3,3,3,3])this.spawn(f,k)
    this.vision=this.forts.map(f=>new Vision(this,f.side,options.vision??'open'))
  }

  spawn(f,k){
    const id=++this.uid
    const taken=new Set(this.roster(f.side).map(u=>u.slot))
    let slot=0
    while(taken.has(slot))slot++
    // Two ranks flanking the keep. Retain the same post on return.
    const row=Math.floor(slot%48/6),col=Math.floor(slot/2)%3
    const across=(slot%2?1:-1)*(2.1+col*.85)
    const down=(row%2?-1:1)*Math.ceil(row/2)*.71
    const shift=Math.floor(slot/48)*.2
    let x=f.x+across+down+shift,y=f.y-across+down-shift
    // A wide late-game formation can reach the riverbank.
    while(!this.canStep(x,y)||!this.visible(f,{x,y})){
      x=f.x+(x-f.x)*.9
      y=f.y+(y-f.y)*.9
    }
    this.units.push({id,k,slot,side:f.side,x,y,post:{x,y},hp:life(f,k),max:life(f,k),
      dest:f.side,away:false,way:-1,reload:this.rand()*.5,hit:0,move:0})
  }

  roster(side){return this.units.filter(u=>u.side===side&&alive(u))}

  command(side,m){
    const f=this.forts[side]
    if(this.order||!f||!alive(f))return 'Diese Burg ist gefallen.'
    const vision=this.vision[side]
    if(m.type==='scout')return vision.sendScout(m.x,m.y)
    if(m.type==='hire')return this.heroes.recruit(f,m.role)
    if(m.type==='moveHero')return this.heroes.order(f,m)
    if(m.type==='build'&&m.k===5&&!this.heroes.enabled)return 'Helden sind deaktiviert.'
    if(m.type==='build')return build(f,m.k,this.t)
    if(m.type==='recall')return this.supply.recall(this,side,m.to)
    const roster=this.roster(side)
    if(m.type==='train')return train(f,roster,m,this.t)
    if(m.type==='cancelTrain')return cancel(f,m)
    if(m.type==='research')return research(f,m.branch,this.t,this.duration)
    if(m.type!=='march'||!Number.isInteger(m.to)||!this.destinations[m.to]||m.to===side)
      return 'Wähle ein Ziel.'
    if(!vision.target(m.to))return 'Ziel noch nicht entdeckt.'
    const post=this.supply.posts[m.to-this.forts.length]
    if(post){
      if(m.raid&&!vision.sees(post.x,post.y))return 'Lieferweg außer Sicht.'
      const error=this.supply.order(this,side,m.to,m.raid)
      if(error)return error
    }else if(m.raid||!alive(this.forts[m.to]))return 'Ungültiges Ziel.'
    if(!Array.isArray(m.counts)||![3,troops.length].includes(m.counts.length)||!m.counts.every(n=>Number.isInteger(n)&&n>=0&&n<=capacity(f))||!m.counts.some(Boolean))
      return 'Wähle mindestens eine Einheit.'
    if(post&&m.counts.some((n,k)=>n&&troops[k].siege))return 'Belagerungsgeräte können nur Burgen angreifen.'
    if(post&&m.counts.reduce((a,b)=>a+b)>8)return 'Bis zu acht Soldaten je Expedition.'
    if(f.alarm)return 'Deine Wache kämpft gerade am Tor.'
    const chosen=[]
    for(let k=0;k<m.counts.length;k++){
      const group=roster.filter(u=>!u.away&&u.k===k)
      if(group.length<m.counts[k])return 'Deine Wache hat sich verändert.'
      chosen.push(...group.slice(0,m.counts[k]))
    }
    const escort=this.heroes.find(side,m.hero)
    if(m.hero!=null&&!this.heroes.canEscort(escort,f))return 'Die Begleitung muss kampffrei im Burghof stehen.'
    const group={column:++this.column,assault:!post,raid:m.raid?this.supply.ambush(this,post):null}
    if(escort){escort.escort=group;escort.goal=null;escort.path=null;escort.way=-1}
    for(const u of chosen){u.dest=m.to;u.away=true;u.way=-1;u.group=group}
    this.events.push(['march',side,m.to,chosen.length])
  }

  bot(f){
    const units=this.roster(f.side)
    const vision=this.vision[f.side]
    this.heroes.bot(f)
    vision.scoutBot(f)
    // Save for the next milestone, keeping a minimum garrison during construction.
    const priority=f.side%2?[6,7]:[7,6]
    const plan=[[4,1],[0,1],[4,2],[priority[0],1],[1,1],[priority[1],1],[4,3],
      [8,1],[0,2],[1,2],[4,4],[2,1],[3,1],[10,1],[11,1],[2,2],[3,2]]
    const [next]=plan.find(([k,n])=>(k===4?f.level:k<4?f.farms[k]:f.facilities[k])<n)??[]
    const job=next==null?null:upgrade(f,next)
    if(!f.build&&job&&affordable(f.stock,job.cost))this.command(f.side,{type:'build',k:next})
    const branch=[0,1,2].sort((a,b)=>f.tech[a]-f.tech[b]||((a+f.side)%3)-((b+f.side)%3))
      .find(k=>f.tech[k]<f.level)
    if(branch!=null&&!f.research&&(f.build||!job||!f.tech[branch]&&f.level>=2)
        &&affordable(f.stock,researchCosts[f.tech[branch]]))this.command(f.side,{type:'research',branch})
    const home=units.filter(u=>!u.away)
    if(f.queue.length<2){
      const pool=[0,3]
      if(f.level)pool.push(4,1,1)
      if(f.facilities[6])pool.push(2,2)
      if(f.level>=3)pool.push(6,6)
      const siege=f.facilities[7]&&!home.some(u=>troops[u.k].siege)&&!f.queue.concat(f.second).some(i=>troops[i].siege)
      const k=siege?(f.level>=3&&this.rand()<.65?7:5):pool[Math.floor(this.rand()*pool.length)]
      if(f.alarm||home.length<9||!job||f.build||affordable(f.stock,job.cost.map((v,i)=>v+troops[k].cost[i])))
        this.command(f.side,{type:'train',k})
    }
    if(!f.alarm&&f.expedition<=this.t&&home.length>=9){
      const available=this.supply.posts.filter(p=>vision.target(p.id)&&p.owner!==f.side&&!units.some(u=>u.dest===p.id))
      available.sort((a,b)=>dist(f,a)-dist(f,b))
      const post=available[0]
      if(post){
        const raid=vision.sees(post.x,post.y)&&post.owner>=0&&this.rand()<.4
        const counts=troops.map(()=>0)
        for(const u of home.filter(u=>!troops[u.k].siege).slice(0,raid?2:4))counts[u.k]++
        this.command(f.side,{type:'march',to:post.id,counts,raid})
      }
      f.expedition=this.t+38+this.rand()*25
      return
    }
    if(f.next>this.t||f.alarm||home.length<11)return
    const targets=this.forts.filter(b=>alive(b)&&b!==f&&vision.target(b.side))
    if(!targets.length)return
    const to=targets[Math.floor(this.rand()*targets.length)].side
    const counts=troops.map((_,k)=>Math.ceil(home.filter(u=>u.k===k).length*.74))
    const escort=this.heroes.own(f.side).find(h=>h.role!==5&&this.heroes.canEscort(h,f))
    this.command(f.side,{type:'march',to,counts,hero:escort?.id})
    f.next=this.t+15+this.rand()*10
  }

  canStep(x,y){
    return x>=0&&x<this.n-.5&&y>=0&&y<this.n-.5&&this.tiles[cell(x,y,this.n)]!==3
  }

  visible(a,b){
    const n=Math.ceil(dist(a,b)*3)
    for(let i=1;i<n;i++)if(this.tiles[cell(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,this.n)]===3)return false
    return true
  }

  walk(u,goal,neighbors){
    let dx=goal.x-u.x,dy=goal.y-u.y
    const d=Math.hypot(dx,dy)
    if(d<.12)return
    dx/=d;dy/=d
    // Separate files of soldiers along the same route without pushing them
    // back across a bridge entrance or into water.
    let sx=0,sy=0
    for(const v of neighbors){
      if(u===v)continue
      const x=u.x-v.x,y=u.y-v.y,q=x*x+y*y
      if(q>.25||q===0)continue
      const scale=(.5/Math.sqrt(q)-1)*2.5
      sx+=x*scale;sy+=y*scale
    }
    let penalty=cost[this.tiles[cell(u.x,u.y,this.n)]]
    if(u.role===4)penalty=u.flight>this.t?1:1+(penalty-1)/2
    let speed=u.speed??u.group?.speed??troops[u.k].speed
    if(u.group?.assault&&!u.fighting)speed=marchSpeed(speed,true)
    if(u.away&&u.dest===u.side&&!u.scout&&this.forts[u.side].tech[0]>=4)speed*=4/3
    const step=speed*dt/penalty
    const len=Math.max(1,Math.hypot(sx,sy)/.75)
    for(const avoid of [1,0]){
      const ax=dx+sx/len*avoid,ay=dy+sy/len*avoid
      const s=step/Math.hypot(ax,ay)
      const x=u.x+ax*s,y=u.y+ay*s
      if(this.canStep(x,y)){u.x=x;u.y=y;u.move=this.t;return}
    }
    u.way=-1
  }

  advance(u,path,neighbors){
    const N=this.n
    if(u.way<0||Math.hypot(u.way%N-u.x,Math.floor(u.way/N)-u.y)<.2)
      u.way=path[cell(u.x,u.y,N)]
    if(u.way>=0)this.walk(u,{x:u.way%N,y:Math.floor(u.way/N)},neighbors)
  }

  march(u,neighbors){
    if(u.scout)return this.vision[u.side].travel(u,neighbors)
    const f=this.forts[u.dest]
    if(u.away&&u.dest===u.side&&dist(u,f)<3.7){
      unload(f,u.group,this.events)
      u.away=false;u.way=-1;u.group=null
    }
    if(!u.away){this.walk(u,u.post,neighbors);return}
    if(!f){
      const post=this.supply.posts[u.dest-this.forts.length],raid=u.group.raid
      if(raid){
        if(dist(u,raid)>1)this.advance(u,raid.path,neighbors)
        return
      }
      if(u.station==null&&dist(u,post)<=1.6)this.supply.arrive(u,post)
      if(u.station!=null){this.walk(u,u.guard,neighbors);return}
    }
    this.advance(u,this.paths[u.dest],neighbors)
  }

  shoot(a,b,amount){
    this.shots.push({a,b,x:a.x,y:a.y,amount,travel:Math.max(.15,dist(a,b)/9),age:0})
  }

  step(bots=[]){
    if(this.order)return
    this.t=round(this.t+dt)
    const damage=[]
    this.heroes.prepare()
    for(const f of this.forts){
      if(!alive(f))continue
      produce(f,this.t,dt,this.events)
      develop(this,f)
      for(const [line,clock] of [[f.queue,'ready'],[f.second,'ready2']]){
        if(line.length&&this.t>=f[clock]){
          this.spawn(f,line.shift())
          if(line.length)f[clock]=round(this.t+trainingTime(f,line[0]))
        }
      }
      let nearest=null,r=5.8
      for(const units of [this.units,this.heroes.actors])for(const u of units)
        if(u.side!==f.side&&dist(f,u)<r){nearest=u;r=dist(f,u)}
      f.alarm=r<4.2
      if(nearest&&this.t>=f.reload){
        this.shoot(f,nearest,levels[f.level].shot+3*f.facilities[11]);f.reload=this.t+1.6
      }
      if(bots[f.side]&&Math.round(this.t*20)%10===0)this.bot(f)
    }

    // Recompute group speed after casualties or research, including on the way home.
    for(const u of this.units)if(u.group)u.group.speed=Infinity
    for(const u of this.units)if(u.group)
      u.group.speed=Math.min(u.group.speed,u.k===5?ramSpeed(this.forts[u.side]):troops[u.k].speed)

    // Local spatial buckets keep searches bounded even with twelve full armies.
    const combatants=this.units.concat(this.heroes.actors)
    const buckets=new Map()
    const bucket=u=>Math.floor(u.x/10)+Math.floor(u.y/10)*32
    for(const u of combatants){
      u.engaged=false;u.buff=0
      const id=bucket(u)
      if(!buckets.has(id))buckets.set(id,[])
      buckets.get(id).push(u)
    }
    this.heroes.abilities(combatants,damage)
    // Long-range engines can fire from beyond the normal guard leash.
    // Defenders make a sortie if there is no closer threat.
    const bombardments=this.units.filter(u=>u.k===7&&u.dest!==u.side&&dist(u,this.forts[u.dest])<=8)
    const fronts=new Map(), actions=[]
    for(const u of combatants){
      const spec=profile(u),f=this.forts[u.dest],id=bucket(u)
      let target=null,r=spec.reach+1.4
      const close=[]
      const station=u.station==null?null:this.supply.posts[u.station-this.forts.length]
      u.fighting=false
      u.opponent=0
      if(u.goal){this.heroes.travel(u,close);continue}
      for(const offset of [-33,-32,-31,-1,0,1,31,32,33]){
        for(const v of buckets.get(id+offset)||[]){
          const dx=Math.abs(v.x-u.x),dy=Math.abs(v.y-u.y)
          if(dx<.5&&dy<.5)close.push(v)
          if(v.side===u.side||dx>r||dy>r)continue
          const d=Math.hypot(dx,dy)
          if(d>=r||d<spec.min||(!u.away&&dist(v,f)>5.8))continue
          if(station&&dist(v,station)>3.4)continue
          if((!spec.ranged||d>spec.reach)&&!this.visible(u,v))continue
          target=v;r=d
        }
      }
      if(!target&&!u.away&&u.role==null&&!spec.siege){
        for(const v of bombardments)if(v.dest===u.side&&this.visible(u,v)){
          target=v;r=dist(u,v);break
        }
      }
      if(f&&u.dest!==u.side&&(!target||spec.siege)){
        const range=dist(u,f)
        if(range<=spec.reach+(spec.min?0:1.3)&&range>=(spec.min??0))target=f
        else if(u.k===5&&range<6)target=null
      }
      if(!target){
        if(u.role!=null)this.heroes.travel(u,close)
        else this.march(u,close)
        continue
      }
      if(target.id)target.engaged=true
      u.fighting=true
      u.opponent=actor(target)
      u.way=-1
      if(target.id&&r>spec.reach){this.walk(u,target,close);continue}
      const key=(u.side*this.n+Math.floor((target.y+4)/8))*this.n+Math.floor((target.x+4)/8)
      if(target.id&&u.role==null){
        fronts.set(key,(fronts.get(key)||0)+1)
      }
      if(this.t>=u.reload)actions.push([u,target,key])
    }
    for(const [u,v,key] of actions){
      const spec=profile(u)
      const n=fronts.get(key)||1
      const bonus=u.k===0&&v.k===2?2:u.k===2&&(v.k===1||v.k===6)?1.5:1
      const power=u.role!=null?spec.damage:
        (v.id?attack(this.forts[u.side],u.k)*bonus*Math.min(1,.5+5/n):spec.wall)*(1+u.buff)
      if(u.role!=null)u.locked=this.t+.2
      if(spec.reach>2)this.shoot(u,v,power)
      else {
        u.struck=this.t
        u.swing=(v.x-v.y>=u.x-u.y?1:-1)
        damage.push([u,v,power])
      }
      u.reload=this.t+(u.role!=null?spec.reload??1.6:reloadTime(this.forts[u.side],u.k))/(u.slowEnd>this.t?1-u.slow:1)
    }
    this.shots=this.shots.filter(s=>{
      s.age+=dt
      if(s.age<s.travel)return true
      if(alive(s.b))damage.push([s.a,s.b,s.amount,s.a.k===7?2:1])
      return false
    })
    for(const [a,b,amount,projectile=0] of damage){
      const armor=b.k===4&&(a.k===1||!a.id)?2:0
      const d=b.id?this.heroes.shield(b,Math.max(0,amount-armor)):amount
      if(!b.id)this.forts[a.side].damage+=Math.min(b.hp,d)
      b.hp=Math.max(0,b.hp-d)
      b.hit=this.t
      // Only transient presentation data. Damage, aim and travel remain authoritative.
      this.impacts.push([actor(a),actor(b),projectile,!b.hp,a.x,a.y,b.x,b.y])
    }
    for(const f of this.forts)if(!alive(f)&&f.fallen===null){
      f.fallen=this.t;f.queue=[];f.second=[];f.build=null;f.research=null
      this.events.push(['fall',f.side])
    }
    this.heroes.finish()
    this.units=this.units.filter(u=>alive(u)&&alive(this.forts[u.side]))
    for(const u of this.units)if(this.forts[u.dest]&&!alive(this.forts[u.dest]))homeward(u)
    this.supply.tick(this)
    for(const v of this.vision)v.update()
    const left=this.forts.filter(alive)
    if(left.length<=1||this.t>=this.duration){
      const compare=(a,b)=>a.fallen!==b.fallen?(b.fallen??Infinity)-(a.fallen??Infinity):
        a.fallen!==null?0:b.hp-a.hp||b.damage-a.damage
      const ranked=[...this.forts].sort(compare)
      this.order=ranked.map(f=>f.side)
      this.places=ranked.map(f=>1+ranked.findIndex(other=>compare(f,other)===0))
    }
  }

  snapshot(){
    return {type:'state',t:this.t,order:this.order,places:this.places,events:this.events.splice(0),
      impacts:this.impacts.splice(0),
      forts:this.forts.map(f=>{
        const ready=f.queue.length?f.ready:Infinity,ready2=f.second.length?f.ready2:Infinity
        const next=Math.min(ready,ready2)
        return {...report(f,this.t),hp:Math.ceil(f.hp),damage:round(f.damage),queue:[...f.queue,...f.second],left:Number.isFinite(next)?round(next-this.t):0,
          ready:[f.ready,f.ready2],second:f.second.length,secondReady:ready2<ready,alarm:f.alarm,damage:f.damage}
      }),
      ...this.supply.snapshot(),...this.heroes.snapshot(),
      units:this.units.map(u=>[u.id,u.side,u.k,round(u.x),round(u.y),Math.ceil(u.hp),u.away?u.dest:-1,
        this.t-u.hit<.2&&u.hit>0,this.t-u.move<.11,this.t-u.struck<.2?u.swing:0,Math.ceil(u.max),
        u.away?(u.group?.column??-u.id):0,u.opponent||0]),
      shots:this.shots.map(s=>[round(s.x),round(s.y),round(s.b.x),round(s.b.y),round(s.age/s.travel),s.a.side,s.a.k===7,actor(s.a),actor(s.b)])}
  }
}
