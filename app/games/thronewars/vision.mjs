import {troops} from '../../public/thronewars/military.js'
import {cell} from '../../public/thronewars/world.js'
import {scoutRadius} from '../../public/thronewars/heroes.js'
import {flow} from './map.mjs'
import {homeward} from './economy.mjs'

const circles=new Map()
function reveal(mask,n,unit,radius){
  const x=Math.round(unit.x),y=Math.round(unit.y)
  if(!circles.has(radius)){
    const r=Math.floor(radius),rows=[]
    for(let i=-r;i<=r;i++)rows.push([i,Math.floor(Math.sqrt(radius*radius-i*i))])
    circles.set(radius,rows)
  }
  for(const [dy,w] of circles.get(radius)){
    const row=y+dy
    if(row>=0&&row<n)mask.fill(1,row*n+Math.max(0,x-w),row*n+Math.min(n,x+w+1))
  }
}

// A complete, independently decodable map on each revision. Two bytes per run.
// 0 is unknown, 1..5 remember terrain, bit 3 indicates live vision.
function encode(known,lit){
  const bytes=Buffer.allocUnsafe(2*known.length)
  let length=0
  for(let i=0;i<known.length;){
    const value=known[i]|(lit[i]<<3)
    let end=i+1
    while(end<known.length&&end-i<255&&(known[end]|(lit[end]<<3))===value)end++
    bytes[length++]=end-i;bytes[length++]=value
    i=end
  }
  return bytes.toString('base64',0,length)
}

export class Vision{
  constructor(game,side,mode){
    this.game=game;this.side=side;this.mode=mode
    this.explore=mode==='explore'
    this.known=Buffer.alloc(game.tiles.length,this.explore?0:1)
    this.lit=Buffer.alloc(game.tiles.length)
    this.temp=Buffer.alloc(game.tiles.length)
    this.last=[];this.frontier=[];this.revision=0;this.nextTrip=0
    this.discovered=this.explore?0:game.tiles.length
    this.update()
  }

  sees(x,y){return this.mode==='open'||!!this.lit[cell(x,y,this.game.n)]}
  knows(x,y){return !!this.known[cell(x,y,this.game.n)]}
  target(id){return this.knows(...this.game.destinations[id])}

  update(){
    if(this.mode==='open')return
    const {game,side}=this,{n,forts,units,heroes,supply}=game,f=forts[side]
    const lit=this.temp.fill(0)
    if(f.hp){
      const tier=f.tech[2],guard=tier>=4?10:8
      const extra=(tier>=1?2:0)+(tier>=2&&!heroes.enabled?2:0)+(tier>=3&&(!heroes.enabled||!heroes.magic)?2:0)
      reveal(lit,n,f,15+f.level+extra)
      // Only the single designated scout in hero-free exploration gets a
      // wider view. Regular armies and returning scouts retain field vision.
      for(const u of units)if(u.side===side)reveal(lit,n,u,u.station!=null?guard:u.scout?18:u.k===7?8:6)
      for(const p of supply.posts)if(p.owner===side)reveal(lit,n,p,guard)
      for(const h of heroes.actors)if(h.side===side)reveal(lit,n,h,scoutRadius(h))
    }
    game.destinations.forEach(([x,y],id)=>{
      if(lit[cell(x,y,n)])this.last[id]=Math.floor(game.t)
    })
    if(this.lit.equals(lit)&&this.revision)return
    this.temp=this.lit;this.lit=lit
    this.revision++;this.encoded=null
    if(!this.explore)return
    const scout=heroes.actors.find(h=>h.side===side&&h.role===4)
    let found=0,charted=0
    for(let i=0;i<lit.length;i++)if(lit[i]&&!this.known[i]){
      this.known[i]=game.tiles[i]+1
      found++
      if(scout&&Math.hypot(i%n-Math.round(scout.x),Math.floor(i/n)-Math.round(scout.y))<=scoutRadius(scout))charted++
    }
    if(charted){
      scout.exploration=(scout.exploration??0)+charted
      heroes.earn(scout,Math.floor(scout.exploration/8))
      scout.exploration%=8
    }
    this.discovered+=found
    if(found&&!heroes.enabled)this.frontier=this.borders(f)
  }

  // Offer only explored land on the edge. Ranking never examines hidden terrain.
  borders(f){
    const {n}=this.game,points=[]
    for(let i=0;i<this.known.length;i++){
      if(!this.known[i]||this.known[i]===4)continue
      const x=i%n,y=Math.floor(i/n)
      let unknown=0
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[2,0],[-2,0],[0,2],[0,-2]]){
        const a=x+dx,b=y+dy
        if(a>=0&&b>=0&&a<n&&b<n&&!this.known[b*n+a])unknown++
      }
      if(!unknown)continue
      const sector=Math.round(Math.atan2(y-f.y,x-f.x)*4/Math.PI+8)%8
      const score=Math.hypot(y-f.y,x-f.x)+unknown
      if(!points[sector]||points[sector].score<score)points[sector]={x,y,score}
    }
    return points.filter(Boolean).map(({x,y})=>[x,y])
  }

  sendScout(x,y){
    const {game,side}=this,f=game.forts[side]
    if(!this.explore||game.heroes.enabled||!this.frontier.some(([a,b])=>x===a&&y===b))
      return 'Wähle eine markierte Erkundungsstelle.'
    if(f.alarm)return 'Deine Wache kämpft gerade am Tor.'
    if(game.units.some(u=>u.side===side&&u.scout))return 'Ein Späher ist bereits unterwegs.'
    const home=game.roster(side).filter(u=>!u.away&&!troops[u.k].siege)
    const u=home.find(v=>v.k===2)??home[0]
    if(!u)return 'Keine Wache im Hof verfügbar.'
    u.scout={x,y,path:flow(game.tiles,x,y)}
    u.away=true;u.way=-1;u.dest=-2
    game.events.push(['scout',side])
  }

  travel(u,near){
    const {game}=this
    if(Math.hypot(u.x-u.scout.x,u.y-u.scout.y)<.8){
      u.scout=null;homeward(u)
      game.events.push(['survey',u.side])
    }else game.advance(u,u.scout.path,near)
  }

  // Bots choose exploration directions from their own memory, never from the
  // hidden list of castles or resource sites.
  scoutBot(f){
    const {game,side}=this
    if(!this.explore||game.t<this.nextTrip||f.alarm)return
    this.nextTrip=game.t+3
    const n=game.n
    // Sweep towards the opposite bank in a duel, then patrol in a broad arc
    // around the centre. This uses only the map bounds and our starting point.
    const mid=(n-1)/2,dx=f.x-mid,dy=f.y-mid
    // Send scouts around the ring in one direction. Opposing pairs would
    // otherwise repeatedly meet on the same bridge before seeing a castle.
    const direction=game.forts.length===3&&side===2?-1:1
    const angle=game.forts.length===2?Math.PI:direction*2*Math.PI/Math.max(4,game.forts.length)
    const tx=mid+dx*Math.cos(angle)-dy*Math.sin(angle)
    const ty=mid+dx*Math.sin(angle)+dy*Math.cos(angle)
    const priority=(x,y)=>Math.hypot(x-tx,y-ty)
    if(game.forts.some(other=>other.side!==side&&other.hp&&this.target(other.side)))return
    if(!game.heroes.enabled){
      const p=this.frontier.slice().sort((a,b)=>priority(...a)-priority(...b))[0]
      if(p&&game.roster(side).filter(u=>!u.away).length>4)this.sendScout(...p)
      return
    }
    const hero=game.heroes.own(side).find(h=>!h.goal&&!h.escort&&!h.fighting)
    if(!hero)return
    if(!this.knows(tx,ty)&&tx>=0&&ty>=0&&tx<n-1&&ty<n-1){
      game.heroes.order(f,{id:hero.id,x:Math.round(tx),y:Math.round(ty)})
      return
    }
    let closest=Infinity,goal
    for(let j=0;j<48;j++){
      const x=Math.floor(game.rand()*n),y=Math.floor(game.rand()*n)
      const d=Math.hypot(hero.x-x,hero.y-y)
      if(!this.knows(x,y)&&d<closest){goal={x,y};closest=d}
    }
    if(goal)game.heroes.order(f,{id:hero.id,...goal})
  }

  project(raw,revision){
    const {side,game}=this,ended=!!raw.order,all=ended||this.mode==='open'
    const live=(x,y)=>all||this.sees(x,y)
    const forts=raw.forts.map((b,i)=>{
      const [x,y]=game.destinations[i]
      if(i===side)return {...b,x,y}
      if(!ended&&!this.knows(x,y))return {hidden:true}
      if(!live(x,y))return {x,y,fog:true,last:this.last[i],...(b.hp?{}:{hp:0})}
      const {hp,max,level}=b
      const result=ended?{stock:[b.stock[0]],damage:b.damage,delivered:b.delivered,loot:b.loot}:{}
      return {x,y,hp,max,level,...result}
    })
    const posts=raw.posts.map(p=>{
      const {x,y,k,id}=p
      if(!ended&&!this.knows(x,y))return {hidden:true}
      return live(x,y)?p:{id,x,y,k,fog:true,last:this.last[id]}
    })
    const inbound=Array(forts.length).fill(0)
    const units=[]
    for(const u of raw.units){
      if(u[1]===side){units.push(u.slice());continue}
      if(!live(u[3],u[4]))continue
      if(u[6]===side)inbound[u[1]]++
      const copy=u.slice()
      copy[6]=null
      units.push(copy)
    }
    const heroes=raw.heroes.filter(h=>h.side===side||live(h.x,h.y)).map(h=>{
      if(h.side===side)return h
      const {goal,escort,xp,ready,...visible}=h
      return visible
    })
    // Name a formation by its first visible member, never by order number or destination.
    const columns=new Map(),visibleIds=new Set()
    forts.forEach((f,i)=>{if(!f.hidden&&!f.fog)visibleIds.add(-1-i)})
    for(const h of heroes)visibleIds.add(h.id)
    for(const u of units)visibleIds.add(u[0])
    for(const u of units){
      if(u[11]){
        if(!columns.has(u[11]))columns.set(u[11],u[0])
        u[11]=columns.get(u[11])
      }
      if(!visibleIds.has(u[12]))u[12]=0
    }
    const impacts=[]
    for(const [a,b,kind,fallen,x,y,tx,ty] of raw.impacts){
      if(live(x,y)&&live(tx,ty))impacts.push([a,b,kind,fallen])
    }
    const carts=raw.carts.filter(c=>c[1]===side||live(c[3],c[4])).map(c=>{
      const p=posts[c[5]-forts.length]
      return c[1]===side||(!p.hidden&&!p.fog)?c:c.slice(0,5)
    })
    const events=[]
    for(const e of raw.events){
      const [kind,i,to,old]=e
      if(kind==='fall'||i===side||kind==='raid'&&to===side)events.push(e)
      else if(kind==='flag'&&old===side)events.push([kind,-1,to,old])
      else if(kind==='flag'&&!posts[to-forts.length].hidden&&!posts[to-forts.length].fog)events.push(e)
    }
    const result={type:'state',t:raw.t,order:raw.order,places:raw.places,events,forts,posts,units,heroes,carts,inbound,
      impacts,
      shots:raw.shots.filter(([x,y,a,b])=>live(x,y)&&live(a,b))
        .map(s=>visibleIds.has(s[7])?s:[...s.slice(0,7),0,s[8]]),
      effects:raw.effects.filter(e=>live(e.x,e.y))}
    if(!all){
      result.revision=this.revision
      if(revision!==this.revision)result.fog=this.encoded??=encode(this.known,this.lit)
      if(this.explore){
        result.explored=Math.floor(1000*this.discovered/this.known.length)/10
        result.frontier=raw.forts[side].hp?this.frontier:[]
        const scout=game.units.find(u=>u.side===side&&u.scout)
        if(scout)result.scout=[scout.scout.x,scout.scout.y]
      }
    }
    return result
  }
}
