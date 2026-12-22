// One server-owned platform per party. Times from the server clock are in
// milliseconds; integration uses seconds. The client supplies intentions only.
const EDGE=40, GAP=60, GRAVITY=1650, IMPACT_MS=260
const actions=new Set(['push','punch','burp','fart','throw','beer','pizza'])
const CRAWL=6
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi))

function player(id,x,face){
  return {id,x,y:0,face,walk:false,seq:0,act:'',hit:'',
    dir:0,moveUntil:0,vy:0,actUntil:0,hitUntil:0,safeUntil:0,
    actionAt:0,emoteAt:0,knock:0,fartTaps:[],nextBlast:0}
}

// Find a free place near the middle without moving existing players.
function spawnX(actors,width){
  const xs=actors.map(p=>p.x).sort((a,b)=>a-b)
  xs.push(width-EDGE+86)
  let left=EDGE-86, best=Infinity, widest=0, fallback=width/2
  for(const right of xs){
    if(right-left>widest){widest=right-left;fallback=(left+right)/2}
    if(right-left>=172){
      const x=clamp(width/2,left+86,right-86)
      if(Math.abs(x-width/2)<=Math.abs(best-width/2))best=x
    }
    left=right
  }
  return Number.isFinite(best)?best:clamp(fallback,EDGE,width-EDGE)
}

// Resolve touching groups in one pass. Subtracting i*GAP turns the spacing
// constraint into an ordering constraint. Merge overlapping groups at their
// mean so a whole crowd can move against a wall without jitter or piling up.
function separate(actors,width){
  const ground=actors.filter(p=>p.y<24).sort((a,b)=>a.x-b.x)
  const groups=[]
  for(let i=0;i<ground.length;i++){
    let x=ground[i].x-i*GAP,n=1
    while(groups.length&&groups.at(-1).x>x){
      const prev=groups.pop()
      x=(x*n+prev.x*prev.n)/(n+prev.n)
      n+=prev.n
    }
    groups.push({x,n})
  }
  let i=0
  const right=width-EDGE-(ground.length-1)*GAP
  for(const {x,n} of groups){
    const base=clamp(x,EDGE,right)
    for(let k=0;k<n;k++,i++)ground[i].x=base+i*GAP
  }
}

export class Brawl {
  width=1120
  actors=new Map()
  dirty=false
  beers=0
  nextDrink=0
  item={x:560,y:16,owner:null,flight:false,angle:0}

  sync(users){
    const active=new Set(users.filter(u=>u.name&&!u.game).map(u=>u.id))
    if(active.size===this.actors.size&&[...active].every(id=>this.actors.has(id)))return false
    const width=Math.max(1120,active.size*90+40)
    const shift=(width-this.width)/2
    this.width=width
    for(const [id,p] of this.actors){
      if(!active.has(id))this.actors.delete(id)
      else p.x=clamp(p.x+shift,EDGE,width-EDGE)
    }
    const actors=[...this.actors.values()]
    const fresh=!actors.length
    if(fresh)this.beers=this.nextDrink=0
    for(const id of active)if(!this.actors.has(id)){
      const x=fresh?width/2+(actors.length-(active.size-1)/2)*86:spawnX(actors,width)
      const p=player(id,x,x>width/2?-1:1)
      actors.push(p)
      this.actors.set(id,p)
    }
    separate(actors,width)
    const item=this.item
    item.x=clamp(item.x+shift,EDGE,width-EDGE)
    if(fresh)this.drop(width/2-(active.size%2)*43)
    else if(item.owner!==null&&!active.has(item.owner))this.drop(item.x)
    else if(item.owner!==null)this.carry()
    this.dirty=true
    return true
  }

  input(id,msg,now){
    const p=this.actors.get(id)
    if(!p||!msg||typeof msg!=='object'||Array.isArray(msg)||!Number.isFinite(now))return false
    const {dir,jump=false,attack=''}=msg
    if(dir!==undefined&&dir!==0&&dir!==-1&&dir!==1)return false
    if(typeof jump!=='boolean'||(attack!==''&&!actions.has(attack)))return false
    if(dir===undefined&&!jump&&!attack)return false
    if(dir!==undefined){p.dir=dir;p.moveUntil=now+450}
    if(now<p.hitUntil)return true
    // One round for the entire platform. A cooldown shared by all players
    // also prevents two simultaneous taps from buying duplicate rounds.
    if(attack==='beer'||attack==='pizza'){
      const pizza=attack==='pizza'
      if(now<this.nextDrink||pizza!==(this.beers===CRAWL))return true
      this.beers=pizza?0:this.beers+1
      this.nextDrink=now+(this.beers===CRAWL?6000:1600)
      if(this.beers===CRAWL){
        for(const actor of this.actors.values())actor.y=actor.vy=0
        separate([...this.actors.values()],this.width)
      }
      this.dirty=true
      return true
    }
    // Count individual taps even during the normal two-second emote cooldown.
    // Only the server can trigger the effect. It never deals damage or knockback.
    if(attack==='fart'&&now>=p.nextBlast){
      while(p.fartTaps.length&&now-p.fartTaps[0]>3500)p.fartTaps.shift()
      p.fartTaps.push(now)
      if(p.fartTaps.length===20){
        p.fartTaps.length=0
        p.nextBlast=now+8000
        p.act='megaFart'
        p.actUntil=now+1800
        p.emoteAt=now+2000
        p.seq++
        this.dirty=true
        return true
      }
    }
    if(jump&&this.beers<CRAWL&&!p.y&&!p.vy)p.vy=400
    if(!attack||now<p.actUntil||now<p.actionAt)return true
    const emote=attack==='burp'||attack==='fart'
    if(emote&&now<p.emoteAt)return true
    const item=this.item, pickup=attack==='throw'&&item.owner!==id
    if(pickup&&(item.owner!==null||item.flight||p.y>24||Math.abs(item.x-p.x)>70))return true

    const dirNow=now<p.moveUntil?p.dir:0
    let nearest=null, distance=Infinity
    for(const q of this.actors.values()){
      if(q===p||(dirNow&&dirNow*(q.x-p.x)<=0))continue
      const d=Math.abs(q.x-p.x)
      if(attack!=='throw'&&(d>104||Math.abs(q.y-p.y)>30))continue
      if(d<distance||(d===distance&&p.face*(q.x-p.x)>0)){nearest=q;distance=d}
    }
    p.face=dirNow||(!emote&&nearest&&Math.sign(nearest.x-p.x))||p.face
    p.act=pickup?'pickup':attack
    p.actUntil=now+(emote?700:attack==='push'?420:attack==='throw'&&!pickup?280:240)
    p.seq++
    this.dirty=true
    if(emote){
      p.emoteAt=now+2000
    }else if(pickup){
      item.owner=id
      this.carry()
    }else if(attack==='throw'){
      this.carry()
      item.owner=null
      item.flight=true
      item.angle=p.face*.25
      this.launched=true
      this.thrower=id
      this.vx=930*p.face
      this.vy=252
      p.actionAt=now+520
    }else{
      p.actionAt=now+(attack==='push'?690:480)
      if(nearest)this.hit(nearest,attack,p.face,now)
    }
    return true
  }

  hit(p,kind,dir,now){
    if(now<p.safeUntil)return
    p.act=''
    p.actUntil=0
    p.hit=kind
    p.hitUntil=now+IMPACT_MS
    p.safeUntil=now+850
    p.seq++
    p.knock=p.knockLeft=dir*(kind==='push'?104:kind==='throw'?78:55)
    if(kind!=='push'&&!p.y&&this.beers<CRAWL)p.vy=190
    if(kind==='push')p.face=-dir
    p.walk=false
  }

  drop(x){
    Object.assign(this.item,{x:clamp(x,EDGE,this.width-EDGE),y:16,owner:null,flight:false,angle:0})
    this.thrower=null
  }

  carry(){
    const p=this.actors.get(this.item.owner)
    this.item.x=p.x+p.face*23
    this.item.y=p.y+(this.beers===CRAWL?20:32)
  }

  fly(dt,now){
    const item=this.item
    item.x+=this.vx*dt
    item.y+=(this.vy-GRAVITY*dt/2)*dt
    this.vy-=GRAVITY*dt
    item.angle+=Math.sign(this.vx)*dt*15
    if(item.x<=16||item.x>=this.width-16||item.y<=16)return this.drop(item.x)
    for(const p of this.actors.values()){
      if(p.id===this.thrower||Math.abs(item.x-p.x)>34||item.y<p.y-6||item.y>p.y+60)continue
      this.hit(p,'throw',Math.sign(this.vx),now)
      this.drop(p.x)
      break
    }
  }

  step(dt,now){
    let changed=this.dirty
    this.dirty=false
    if(!this.actors.size)return changed
    if(!Number.isFinite(dt)||dt<=0||!Number.isFinite(now))return changed
    if(this.nextDrink&&now>=this.nextDrink){this.nextDrink=0;changed=true}
    dt=Math.min(.06,dt)
    const actors=[...this.actors.values()]
    let moving=false
    for(const p of actors){
      if(p.act&&now>=p.actUntil){p.act='';changed=true}
      const dir=now<p.moveUntil?p.dir:0
      p.before=p.x
      if(p.hit){
        // Ease the knockback to a stop, independent of how fast inputs arrive.
        const remaining=clamp((p.hitUntil-now)/IMPACT_MS,0,1)
        // Give the palms time to reach the target before the shove peaks.
        const t=p.hit==='push'?Math.min(1,remaining*1.24):remaining
        const next=p.knock*t*t
        p.x+=p.knockLeft-next
        p.knockLeft=next
        if(!remaining){p.hit='';changed=true}
      }else if(dir){
        if(p.face!==dir&&!p.act){p.face=dir;changed=true}
        const speed=this.beers===CRAWL?83:260+this.beers*(13*Math.sin(now*.008)-9)
        p.x+=speed*dir*dt
      }
      p.x=clamp(p.x,EDGE,this.width-EDGE)
      if(p.y||p.vy){
        p.y+=(p.vy-GRAVITY*dt/2)*dt
        p.vy-=GRAVITY*dt
        if(p.y<=0)p.y=p.vy=0
        changed=moving=true
      }
      if(p.before!==p.x)moving=true
      const walk=!!dir&&!p.y&&!p.hit
      if(p.walk!==walk){p.walk=walk;changed=true}
    }
    if(moving){
      separate(actors,this.width)
      if(actors.some(p=>Math.round(p.x)!==Math.round(p.before)))changed=true
    }
    if(this.item.owner!==null)this.carry()
    if(this.item.flight){
      // Show the release even if an adjacent player is hit on the first step.
      if(this.launched)this.launched=false
      else this.fly(dt,now)
      changed=true
    }
    return changed
  }

  frame(){
    const {x,y,owner,flight,angle}=this.item
    return {type:'brawl',width:this.width,beers:this.beers,drinkCooling:!!this.nextDrink,
      item:{x:Math.round(x),y:Math.round(y),owner,flight,angle:+angle.toFixed(2)},
      players:Array.from(this.actors.values(),p=>({
        id:p.id,x:Math.round(p.x),y:Math.round(p.y),face:p.face,walk:p.walk,act:p.act,seq:p.seq,hit:p.hit
      }))}
  }
}
