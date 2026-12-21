import {troops,maxHealth,production,upgrade,affordable,loads} from '../../public/thronewars/world.js'
import {facilities} from '../../public/thronewars/military.js'
import {flow} from './map.mjs'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const round=n=>Math.round(n*1e6)/1e6

export function estate(){
  return {facilities:Array(12).fill(0),tech:[0,0,0],research:null,endgame:false,
    stock:[90,75,45,70],farms:[0,0,0,0],level:0,hall:false,recruit:null,reviveAt:Array(8).fill(0),build:null,delivered:0,loot:0}
}
export function pay(f,price){
  if(!affordable(f.stock,price))return false
  f.stock=f.stock.map((n,k)=>round(n-price[k]))
  return true
}

export function build(f,k,t){
  if(f.build)return 'Der Bautrupp ist beschäftigt.'
  if(!Number.isInteger(k)||k<0||(k>5&&!facilities[k]))return 'Ungültiges Gebäude.'
  if(k===5&&f.level<1||facilities[k]?.level>f.level+1)return 'Zuerst das Schloss ausbauen.'
  const job=upgrade(f,k)
  if(!job)return 'Höchste Stufe erreicht.'
  if(!pay(f,job.cost))return 'Zu wenig Rohstoffe.'
  f.build={k,end:t+job.time}
}

export function produce(f,t,dt,events){
  for(let k=0;k<4;k++)f.stock[k]=Math.min(300,round(f.stock[k]+production(f,k)*dt/60))
  if(f.build&&t>=f.build.end){
    const {k}=f.build
    const max=maxHealth(f)
    if(k===4)f.level++
    else if(k===5)f.hall=true
    else if(facilities[k])f.facilities[k]++
    else f.farms[k]++
    f.hp+=maxHealth(f)-max
    f.build=null
    events.push(['built',f.side,k])
  }
}

export function report(f,t){
  return {hp:f.hp,max:maxHealth(f),facilities:f.facilities,tech:f.tech,
    research:f.research&&{branch:f.research.branch,left:Math.ceil(f.research.end-t)},level:f.level,
    hall:f.hall,recruit:f.recruit&&{role:f.recruit.role,left:Math.ceil(f.recruit.end-t)},
    revive:f.reviveAt.map(end=>Math.max(0,Math.ceil(end-t))),bonusGood:f.bonusGood,bonusRate:f.bonusRate,
    stock:f.stock.map(Math.floor),farms:f.farms,build:f.build&&{k:f.build.k,left:Math.ceil(f.build.end-t)},
    delivered:f.delivered,loot:f.loot}
}

export function homeward(u){
  u.dest=u.side;u.way=-1;u.station=null
}

export function unload(f,group,events){
  if(!group?.loot)return
  const {k,amount}=group.loot
  const received=Math.min(amount,300-Math.floor(f.stock[k]))
  f.stock[k]=Math.min(300,round(f.stock[k]+received))
  f.loot+=received;group.loot=null
  events.push(['loot',f.side,k,Math.floor(received)])
}

// The post and its home route outlive individual soldiers. An already loaded
// wagon keeps its original owner even when the flag changes hands.
export class Supply{
  constructor(sites,offset){
    this.posts=sites.map((p,i)=>({...p,id:offset+i,owner:-1,ticks:0,contested:false,guards:0}))
    this.carts=[]
    this.serial=0
    this.ambushes=new Map()
  }

  order(game,side,to,raid){
    const post=this.posts[to-game.forts.length]
    if(!post||post.owner===side)return 'Eigene Wachen lassen sich nicht verstärken.'
    if(game.units.some(u=>u.side===side&&u.dest===to))return 'Es ist bereits ein Heer dorthin unterwegs.'
    if(raid&&post.owner<0)return 'Hier fährt noch kein feindlicher Karren.'
  }

  ambush(game,post){
    const key=post.id+'-'+post.owner
    if(!this.ambushes.has(key)){
      const path=game.roads[post.id-game.forts.length][post.owner]
      // Stay outside tower range on a short supply road when possible.
      const home=game.forts[post.owner]
      let mid=Math.floor(path.length/2)
      while(mid>1&&Math.hypot(path[mid][0]-home.x,path[mid][1]-home.y)<6.5)mid--
      const [x,y]=path[mid]
      this.ambushes.set(key,{x,y,path:flow(game.tiles,x,y),victim:post.owner})
    }
    return this.ambushes.get(key)
  }

  recall(game,side,to){
    const post=this.posts[to-game.forts.length]
    if(!Number.isInteger(to)||!post||post.owner!==side)return 'Das ist nicht deine Wache.'
    if(post.contested||game.units.some(u=>u.side!==side&&distance(u,post)<3.2))
      return 'Die Wache ist im Kampf gebunden.'
    post.recall=true
  }

  arrive(u,post){
    u.station=post.id
    const a=2.4*u.id
    u.guard={x:post.x+Math.cos(a)*1.12,y:post.y+Math.sin(a)*1.12}
    u.way=-1
  }

  tick(game){
    const {units,forts,events,t}=game
    const fighters=new Set()
    for(const u of units){
      if((u.fighting||u.engaged)&&u.group)fighters.add(u.group)
      if(!u.away||!u.group?.raid||u.dest===u.side)continue
      const group=u.group
      if(!group.until&&distance(u,group.raid)<1)group.until=t+34
      if(group.spent||group.until<=t||!forts[group.raid.victim].hp)homeward(u)
    }
    for(const p of this.posts){
      const guards=units.filter(u=>u.station===p.id)
      const side=guards[0]?.side??-1
      const clash=guards.some(u=>u.side!==side||u.fighting||u.engaged)||
        (side>=0&&units.some(u=>u.side!==side&&distance(u,p)<2.6))
      if(p.recall){
        p.recall=false
        if(clash)events.push(['blocked',p.owner,p.id])
        else {
          for(const u of units)if(u.side===p.owner&&u.dest===p.id)homeward(u)
          guards.length=0
        }
      }
      const owner=guards.length?(clash?(guards.some(u=>u.side===p.owner)?p.owner:-1):side):-1
      if(owner!==p.owner){
        events.push(['flag',owner,p.id,p.owner])
        p.owner=owner;p.ticks=0
      }
      p.contested=clash
      p.guards=guards.filter(u=>u.side===owner).length
      if(owner<0||clash)continue
      if(++p.ticks===400){
        p.ticks=0
        this.carts.push({id:++this.serial,side:owner,site:p.id,k:p.k,x:p.x,y:p.y,way:-1,speed:1.55})
        events.push(['depart',owner,p.id])
      }
    }

    this.carts=this.carts.filter(c=>{
      const f=forts[c.side]
      if(!f.hp)return false
      c.speed=1.55*(f.tech[0]>=2?1.2:1)
      game.advance(c,game.paths[c.side],[])
      const raider=units.find(u=>!troops[u.k].siege&&u.away&&u.side!==c.side&&u.station==null&&u.group&&!u.group.spent&&
        !fighters.has(u.group)&&distance(c,u)<1.45&&game.visible(c,u))
      if(raider){
        const group=raider.group
        group.spent=true
        group.loot={k:c.k,amount:Math.floor(loads[c.k]/2)}
        events.push(['raid',raider.side,c.side,c.k])
        if(group.raid)for(const u of units)if(u.group===group)homeward(u)
        return false
      }
      if(distance(c,f)>1.5)return true
      const received=Math.min(loads[c.k],300-Math.floor(f.stock[c.k]))
      f.stock[c.k]=Math.min(300,round(f.stock[c.k]+received))
      f.delivered+=received
      events.push(['delivery',c.side,c.k,Math.floor(received)])
      return false
    })
  }
  snapshot(){
    return {
      posts:this.posts.map(p=>({id:p.id,k:p.k,x:p.x,y:p.y,owner:p.owner,contested:p.contested,guards:p.guards,left:20-Math.floor(p.ticks/20)})),
      carts:this.carts.map(c=>[c.id,c.side,c.k,round(c.x),round(c.y),c.site])
    }
  }
}
