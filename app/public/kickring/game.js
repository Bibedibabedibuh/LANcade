const TAU=Math.PI*2, hypot=Math.hypot, cos=Math.cos,sin=Math.sin, clamp=(x,l,h)=>Math.max(l,Math.min(x,h))
const names=['Blitz','Vulkan','Tiger','Phantom','Frost','Kobra','Nova','Orkan','Polar','Komet','Falke','Titan']
const colors=['#3496ff','#ff4348','#ffce21','#c371ff','#36f5de','#ff822e','#ff71b0','#a2ef36','#f5f8ff','#614dff','#3ed76e','#b57143']
export const MAX_TEAMS=names.length
export const POWER_CHARGE=.54
// Fixed wire order: one controllable player, followed by the automatic keeper.
const TEAM_SIZE=2
// Use whole milliseconds on the wire and seconds in the simulation.
const TACKLE_STUN_MS=Object.freeze([820,1300,1900])
export const CLASSIC_GOAL_MS=2050, SHORT_GOAL_MS=1050
function ballStart(index,count){
 if(count==1)return {x:0,y:0}
 let a=index*TAU/count+(count==3?Math.PI/6:0)
 return {x:24*cos(a),y:24*sin(a)}
}
function newBall(index,count){
 return {...ballStart(index,count),index,vx:0,vy:0,owner:-1,last:-1,prev:-1,from:-1,blocked:-1,retakeAt:0,pow:0,reb:0,shot:-1,age:0,wait:0}
}
const sizes=['Klein','Mittel','Groß'],obstacleTypes=['Aus','Poller','Flipper']
function arena(n,size=1,obstacles=0){
 let scale=[.80,1,1.30][size]
 let r=(n==2?370:n==3?184:n==4?320:324+(n-5)*16)*scale
 let h=n==2?245*scale:r*Math.tan(Math.PI/n),g=n==2?82:n==3?73:n==4?69:62
 let sides=[],v=[]
 for(let i=0;i<(n==2?4:n);i++){
  let a=n==2?i*Math.PI/2:Math.PI/2+i*TAU/n,x=cos(a),y=sin(a)
  let d=n==2&&i%2?h:r,w=n==2&&i%2?r:h
  let s={x,y,d,w,scale,t:n==2?[1,-1,0,-1][i]:i}
  sides.push(s); v.push(at(s,-w))
 }
 let factor=n>=8 ? .75 : [0,0,.65,.52,.44,.64,.72,.74][n]
 let posts=obstacles?v.map(p=>({x:p.x*(n==2?.33:factor),y:p.y*factor,
  r:(n>=7?18:23)*Math.sqrt(scale),electric:obstacles==2})):[]
 return {sides,v,g,r,scale,posts,goals:Array.from({length:n},(_,i)=>sides.find(s=>s.t==i))}
}
function at(s,u=0,z=0){return {x:s.x*(s.d-z)-s.y*u,y:s.y*(s.d-z)+s.x*u}}
function lateral(s,p){return -s.y*p.x+s.x*p.y}
function depth(s,p){return s.d-s.x*p.x-s.y*p.y}
function vec(a,b){let x=b.x-a.x,y=b.y-a.y,d=hypot(x,y)||.001;return {x:x/d,y:y/d,d}}
function dist(a,b){return hypot(b.x-a.x,b.y-a.y)}
function lineup(s){return at(s,0,s.d*.5)}
const mult=t=>1+Math.floor(t.c/2)
function empty(){return {x:0,y:0,a:false,run:false}}
class Match{
 constructor(roster,sec,size=1,obstacles=0,ballCount=1,stunMs=TACKLE_STUN_MS[0],goalMs=CLASSIC_GOAL_MS){
  this.ballCount=ballCount
  this.goalMs=goalMs===SHORT_GOAL_MS?SHORT_GOAL_MS:CLASSIC_GOAL_MS
  this.firstGoal=true
  this.step=0
  this.contacts=[]
  this.clashPriority=new Map()
  this.stunMs=TACKLE_STUN_MS.includes(stunMs)?stunMs:TACKLE_STUN_MS[0]
  this.teams=roster.map(({name,id,botLevel})=>({name,id,botLevel:id===-1?(botLevel??1):undefined,c:0,pts:0,cd:0,goals:0,conceded:0,hits:0,saves:0}))
  this.n=roster.length;this.ar=arena(this.n,size,obstacles);this.time=sec;this.clock=0;this.ev=[];this.serial=0
  this.reset();this.delay=2.5
 }
 reset(){
  let again=!!this.goal
  this.p=[];this.goal=null;this.freeze=0
  this.balls=Array.from({length:this.ballCount},(_,i)=>newBall(i,this.ballCount))
  this.b=this.balls[0]
  if(again){let a=Math.random()*TAU;this.b.vx=cos(a)*162;this.b.vy=sin(a)*162}
  this.teams.forEach((t,k)=>{
   let s=this.ar.goals[k]; t.cd=0;t.old=empty();t.charge=0;t.request=null;t.ack=null
   for(let i=0;i<TEAM_SIZE;i++){
    let keeper=i===1
    let home=keeper?at(s,0,15):lineup(s)
    this.p.push({...home,home,k,i,keeper,id:this.p.length,vx:0,vy:0,dx:-s.x,dy:-s.y,stun:0,dash:0,immune:0,hold:0,no:0,shot:0})
   }
  })
 }
 event(type,p,k,extra=0,detail){
  const event=[++this.serial,type,Math.round(p.x),Math.round(p.y),k,extra]
  if(detail!=null)event.push(detail)
  this.ev.push(event)
  if(this.ev.length>12)this.ev.shift()
  // Keep the entire contact burst for six broadcasts, even if a snapshot is skipped.
  if(type==='dash'||type==='hit')this.contacts.push({event,until:this.step+12})
 }
 add(k,num){
  const t=this.teams[k],before=t.c
  t.c=Math.min(4,before+num)
  return t.c-before
 }
 target(p,x,y){
  let best=Infinity,goal
  for(let s of this.ar.goals)if(s.t!=p.k){
   let a=vec(p,at(s)),cost=a.d-(a.x*x+a.y*y)*480
   if(cost<best){best=cost;goal=s}
  }
  return goal
 }
 held(p){return this.balls.find(b=>b.owner===p.id)}
 releasePossession(b){
  if(b.owner<0)return
  const p=this.p[b.owner]
  p.hold=0
  this.teams[p.k].charge=0
  b.owner=-1
 }
 touch(k,b=this.b){if(b.last!=k){b.prev=b.last;b.last=k}}
 launch(p,d,speed,power,shot,b){
  this.touch(p.k,b)
  Object.assign(b,{owner:-1,vx:d.x*speed,vy:d.y*speed,from:p.id,age:0,pow:power,shot})
  p.no=.26;p.shot=.22;p.dx=d.x;p.dy=d.y
  this.teams[p.k].charge=0
 }
 kick(p,input,charge,skill=1){
  let b=this.held(p),s=this.target(p,input.x,input.y)
  if(!b)return
  let keeper=this.p[TEAM_SIZE*s.t+1],side=lateral(s,keeper)>0?-1:1
  if(Math.abs(lateral(s,keeper))<5)side=Math.random()<.5?-1:1
  let u=side*this.ar.g*(skill===0?Math.random()*1.14:skill===2?.73+.07*Math.random():.52+.22*Math.random())
  let d=vec(b,at(s,u,-4)),power=charge>=POWER_CHARGE
  this.launch(p,d,power?1080:650+charge*360,power?1:0,s.t,b)
  if(power){this.event('super',p,p.k);if(this.ballCount==1)this.freeze=.32}
  this.event('kick',p,p.k)
 }
 bash(p,x,y){
  let t=this.teams[p.k];if(t.cd>0||p.stun>0)return
  let best=110,aim
  for(let m of this.p)if(m.k!=p.k&&!m.keeper&&m.stun<=0){
   let d=vec(p,m)
   if(d.d<best&&(!(x||y)||d.x*x+d.y*y>.66)){best=d.d;aim=d}
  }
  if(aim){x=aim.x;y=aim.y}
  else if(!x&&!y){let d=vec(p,this.nearest(p));x=d.x;y=d.y}
  p.dx=x;p.dy=y;p.dash=.215;p.vx=x*595;p.vy=y*595;t.cd=1.35
  this.event('dash',p,p.k)
  return this.serial
 }
 clash(p,m){
  // Both lunges are active and both players are vulnerable. Less remaining
  // dash time means an earlier start. Never resolve a tie by roster order.
  let first=p.dash<m.dash
  if(p.dash===m.dash){
   const pair=p.k+':'+m.k
   first=this.clashPriority.get(pair)??(Math.random()<.5)
   this.clashPriority.set(pair,!first)
  }
  if(first)this.hit(p,m)
  else this.hit(m,p)
 }
 hit(p,m){
  let b=this.held(m),t=this.teams[p.k],v=this.teams[m.k],before=mult(v)
  // Keep the original 630 ms grace period after getting back up.
  m.stun=this.stunMs/1000;m.immune=(this.stunMs+630)/1000
  m.dash=0;m.vx=p.dx*625;m.vy=p.dy*625
  if(b){
   this.launch(m,{x:p.dx,y:p.dy},205,0,-1,b);this.touch(p.k,b)
  }
  v.c=0;v.charge=0
  this.add(p.k,1);t.hits++;this.event('hit',m,p.k,before,m.k);this.freeze=Math.max(this.freeze,before>1?.17:.051)
 }
 score(s,b=this.b){
  if(b.wait>0)return
  this.releasePossession(b)
  let k=b.last==s.t?b.prev:b.last,points=0,reb=b.reb>0&&k!=b.rebounder&&k>=0&&b.last==k
  if(k>=0){
   let t=this.teams[k];if(reb)this.add(k,2)
   points=mult(t);t.pts+=points;t.goals++;t.c=0
  }
  this.teams[s.t].conceded++
  this.teams[s.t].pts--
  let goal={k,against:s.t,points,reb,u:clamp(lateral(s,b),-this.ar.g+8,this.ar.g-8)}
  this.event('goal',b,k,points)
  if(this.ballCount==1){
   // The active goal carries its own duration, including after a reconnect.
   goal.duration=(this.firstGoal?CLASSIC_GOAL_MS:this.goalMs)/1000
   this.firstGoal=false
   this.goal=goal;this.delay=goal.duration
  }
  else Object.assign(b,{goal,wait:1.15,owner:-1,pow:0,reb:0,shot:-1,vx:0,vy:0})
 }
 wall(p,r,ball){
  for(let o of this.ar.posts){
   let x=p.x-o.x,y=p.y-o.y,limit=o.r+r
   if(x*x+y*y>=limit*limit)continue
   let len=hypot(x,y)
   if(len){x/=len;y/=len}else{x=1;y=0}
   p.x=o.x+x*(limit+.01);p.y=o.y+y*(limit+.01)
   let impact=-(p.vx*x+p.vy*y)
   if(impact<=0)continue
   let held=ball&&p.owner>=0
   if(held)continue
   let bounce=ball?.87:p.stun?.62:0
   if(o.electric&&(ball||impact>60))bounce=ball?1.32:1.04
   let impulse=(1+bounce)*impact
   p.vx+=x*impulse;p.vy+=y*impulse
   if(ball){
    let f=Math.min(1,1240/(hypot(p.vx,p.vy)||1));p.vx*=f;p.vy*=f
    p.shot=-1;p.pow=0
   }else if(p.dash>0){
    p.dash=0
   }
   if(impact>90&&(ball||o.electric||impact>300)){
    this.event(o.electric?'zap':'bump',o,ball?p.last:p.k)
   }
  }
  for(let s of this.ar.sides){
   let z=depth(s,p),u=Math.abs(lateral(s,p))
   if(z>=r)continue
   if(ball&&s.t>=0&&u<this.ar.g-4){if(z<0){this.score(s,p);return}continue}
   p.x-=s.x*(r-z);p.y-=s.y*(r-z)
   let speed=p.vx*s.x+p.vy*s.y
   if(speed>0){
    let f=speed*(ball?1.82:p.stun>0?1.6:1)
    p.vx-=s.x*f;p.vy-=s.y*f
    if(ball){
     if(s.t>=0&&Math.abs(u-this.ar.g)<19&&speed>150){p.reb=3.5;p.rebounder=p.last;this.event('post',p,s.t,0,p.index)}
     p.pow=0;p.shot=-1
    }
   }
  }
 }
 steer(p,dest){
  let d=vec(p,dest),near=Infinity,turn=null
  for(let o of this.ar.posts){
   let x=o.x-p.x,y=o.y-p.y,z=x*d.x+y*d.y,lat=x*d.y-y*d.x
   let clear=o.r+16
   if(z<=0||z>=near||z>d.d||z>clear+60||Math.abs(lat)>=clear)continue
   let side=lat>=0?1:-1
   let forward=Math.max(2,z-clear*.52),offset=side*(clear+5-Math.abs(lat))
   let len=hypot(forward,offset)
   turn={x:(d.x*forward-d.y*offset)/len,y:(d.y*forward+d.x*offset)/len,d:d.d}
   near=z
  }
  return turn||d
 }
 move(p,x,y,speed,dt){
  if(p.stun>0){p.vx*=1-dt*4.8;p.vy*=1-dt*4.8}
  else if(p.dash<=0){
   let f=Math.min(1,dt*17)
   p.vx+=(x*speed-p.vx)*f;p.vy+=(y*speed-p.vy)*f
   if((x||y)&&p.shot<=0){let length=hypot(x,y);p.dx=x/length;p.dy=y/length}
  }
  p.x+=dt*p.vx;p.y+=dt*p.vy;this.wall(p,12,false)
 }
 nearest(p,options=this.live){
  let best=null,range=Infinity
  for(let b of options||this.balls){
   let d=dist(p,b)
   if(d<range){best=b;range=d}
  }
  return best||{x:0,y:0,vx:0,vy:0,owner:-1}
 }
 threat(s,keeper){
  let best=this.nearest(keeper),eta=Infinity
  for(let b of this.live){
   let out=b.vx*s.x+b.vy*s.y
   if(out<=0)continue
   let t=depth(s,b)/out
   if(t<eta&&t<1&&Math.abs(lateral(s,b)+(b.vy*s.x-b.vx*s.y)*t)<=this.ar.g+8){eta=t;best=b}
  }
  return best
 }
 update(dt,inputs){
  if(this.ended)return
  this.step++
  while(this.contacts.length&&this.contacts[0].until<=this.step)this.contacts.shift()
  if(this.delay>0){
   this.delay-=dt
   if(this.delay<=0&&this.goal){this.reset();this.delay=.72}
   else if(this.delay<=0){
    // Keep movement at every kickoff, but consume actions from the countdown.
    for(const t of this.teams){
     const input=inputs[t.id]
     if(!input)continue
     input.tap=input.shotTap=input.tackle=false
     input.press=0
     delete input.probe
     t.old.a=input.a
    }
   }
   return
  }
  if(this.freeze>0){this.freeze-=dt;return}
  this.clock+=dt;this.time=Math.max(0,this.time-dt)
  if(!this.time){this.ended=true;return}
  for(let b of this.balls){
   if(b.wait>0){
    b.wait-=dt
    if(b.wait<=0){
     let a=Math.random()*TAU
     Object.assign(b,newBall(b.index,this.ballCount),{goal:null,vx:cos(a)*162,vy:sin(a)*162})
     this.event('restart',b,-1)
    }
   }
   b.age+=dt;b.reb-=dt
  }
  this.live=this.balls.filter(b=>!b.wait)
  for(let p of this.p){
   for(let prop of ['stun','dash','immune','no','shot'])p[prop]=Math.max(0,p[prop]-dt)
   p.hold=this.held(p)?p.hold+dt:0
  }
  this.teams.forEach((t,k)=>{
   let start=TEAM_SIZE*k,s=this.ar.goals[k],p=this.p[start],input=inputs[t.id]
   t.cd=Math.max(0,t.cd-dt)
   let possession=this.held(p)
   if(!possession)t.charge=0
   if(input){
    if(input.probe&&!input.probe.step){
     input.probe.step=this.step
     input.probe.applied=performance.now()
    }
    let dashId=0
    if(p.stun<=0){
     if(input.shotTap)t.request=this.clock+.20
     if(t.request<this.clock)t.request=null
     if(possession){
      if(input.a||input.shoot){t.charge+=dt;if(t.charge>.95)this.kick(p,input,t.charge)}
      else if(t.charge>0||input.tap||t.request)this.kick(p,input,t.charge)
      t.request=null
     }else if(input.tackle||(input.a&&!t.old.a)||input.tap){
      t.request=null;dashId=this.bash(p,input.x,input.y)||0
     }
    }
    if(input.press){
     t.ack=[input.press,dashId]
     input.press=0
    }
    t.old={...input};input.tap=input.shotTap=input.tackle=false
    this.move(p,input.x,input.y,(input.run?246:195)*(possession?.88:1),dt)
   }else{
    t.old=empty()
    // Only the outfield player changes. Keepers and disconnected humans keep their usual rules.
    const skill=t.botLevel??1,easy=skill===0,hard=skill===2
    let dest=p.home,sp=133
    if(possession){
     let goal=this.target(p,0,0);dest=at(goal,0,35);sp=149
     const range=dist(p,dest)
     const pressed=hard&&this.p.some(m=>!m.keeper&&m.k!==k&&m.stun<=0&&dist(m,p)<96)
     const release=hard?(pressed||range<100?.15:POWER_CHARGE):
      (this.n>=6?.25:.34)+Math.min(.85,range/(this.n>=6?730:570))+(easy?.22:0)
     if(p.hold>=release){
      const power=hard?p.hold>=POWER_CHARGE:Math.random()<(easy?.04:this.n>=6?.30:.16)
      this.kick(p,empty(),power?.61:.18,skill)
     }
    }else if(this.live.length){
     const b=hard?this.threat(s,p):this.nearest(p),owner=this.p[b.owner]
     const lead=easy?0:hard?clamp(dist(p,b)/650,.08,.28):.10
     dest={x:b.x+b.vx*lead,y:b.y+b.vy*lead};sp=158
     if(hard&&owner&&owner.k!==k&&depth(s,b)<s.d){
      const cover=at(s,0,45)
      dest={x:b.x*.72+cover.x*.28,y:b.y*.72+cover.y*.28}
     }else if(!easy&&this.n>=5&&depth(s,b)>s.d+50&&dist(p,b)>205){
      dest={x:b.x*.45+p.home.x*.55,y:b.y*.45+p.home.y*.55}
     }
     if(!t.cd&&p.stun<=0){
      let victim=owner||this.p.find(m=>m.k!=k&&!m.keeper&&dist(m,p)<60&&!m.immune)
      const rate=easy?.5:hard?(owner===victim?4.5:.08):owner===victim?1.38:.18
      if(victim&&dist(victim,p)<94&&(!hard||!victim.immune)&&Math.random()<dt*rate){
       let d=vec(p,victim);this.bash(p,d.x,d.y);t.cd=2.8
      }
     }
    }
    let d=this.steer(p,dest);this.move(p,d.x,d.y,Math.min(sp,d.d*6),dt)
   }
   let keeper=this.p[start+1],b=this.threat(s,keeper),u=lateral(s,b),out=b.vx*s.x+b.vy*s.y,z=depth(s,b)
   if(out>130&&z<215)u+=lateral(s,{x:b.vx,y:b.vy})*z/out
   else u*=.34
   let reach=this.ar.g-12,d=vec(keeper,at(s,clamp(u,-reach,reach),15))
   this.move(keeper,d.x,d.y,Math.min(this.n==2?112:this.n>=6?134:158,d.d*9),dt)
  })
  for(let i=0;i<this.p.length;i++){
   let p=this.p[i];if(p.keeper)continue
   for(let j=i+1;j<this.p.length;j++){
    let m=this.p[j];if(m.keeper)continue
    let d=vec(p,m)
    if(d.d<31&&m.k!=p.k){
     const a=p.dash>0&&!m.immune,b=m.dash>0&&!p.immune
     if(a&&b)this.clash(p,m)
     else if(a)this.hit(p,m)
     else if(b)this.hit(m,p)
    }
    if(d.d<24&&!p.stun&&!m.stun){
     let f=(24-d.d)*.5
     p.x-=f*d.x;p.y-=f*d.y;m.x+=f*d.x;m.y+=f*d.y
    }
   }
   this.wall(p,12,false)
  }
  for(let b of this.live)this.advanceBall(b,dt)
 }
 advanceBall(b,dt){
  if(b.owner>=0){
   let p=this.p[b.owner]
   b.x=p.x+p.dx*16;b.y=p.y+p.dy*16;b.vx=p.vx;b.vy=p.vy
   this.wall(b,7,true);if(this.goal||b.wait)return
   for(let m of this.p)if(m.k!=p.k&&m.keeper&&dist(m,b)<22){this.save(m,b);break}
  }else{
   for(let i=0;i<2;i++){
    b.x+=b.vx*dt/2;b.y+=b.vy*dt/2;this.wall(b,7,true)
    if(this.goal||b.wait)return
    for(let m of this.p){
     if(m.stun||m.no&&b.from==m.id||dist(m,b)>(m.keeper?21:17))continue
     if(m.id===b.blocked&&this.clock<b.retakeAt)continue
     if(m.keeper){this.save(m,b);break}
     if(this.held(m))continue
     if(b.shot>=0&&b.last==m.k&&b.age<.42)continue
     if(b.shot>=0&&m.k!=b.shot&&m.k!=b.last&&hypot(b.vx,b.vy)>270&&depth(this.ar.goals[b.shot],m)<175){
      const gain=this.add(m.k,2)
      this.teams[m.k].saves++;this.event('save',m,m.k,0,gain)
     }else if(b.pow&&m.k!=b.last&&!m.dash){
      m.vx=b.vx*.45;m.vy=b.vy*.45;m.stun=.49;m.immune=1;b.pow=0;this.event('blast',m,m.k);continue
     }
     this.touch(m.k,b);b.owner=m.id;b.blocked=-1;b.shot=-1;b.pow=0;m.dash=0;m.hold=0
     break
    }
    if(b.owner>=0)break
   }
   let f=Math.max(0,1-dt*(.53+59/(hypot(b.vx,b.vy)||1)))
   b.vx*=f;b.vy*=f
  }
 }
 save(p,b=this.b){
  let s=this.ar.goals[p.k],v=Math.random()*.95-.475
  // A save at a dribbler's feet would otherwise be picked up again on the
  // very next tick. Leave other players and all other balls immediately free.
  b.blocked=b.owner;b.retakeAt=this.clock+.14
  this.releasePossession(b)
  b.from=p.id
  b.reb=3.5;b.rebounder=b.last
  Object.assign(b,{owner:-1,shot:-1,pow:0,vx:-s.x*355-s.y*v*350,vy:-s.y*355+s.x*v*350})
  p.no=.27;p.shot=.25;this.event('post',p,p.k,0,b.index)
 }
 tackleBlock(k){
  if(this.delay>0||this.ended)return 'wait'
  const p=this.p[k*TEAM_SIZE]
  if(p.stun>0)return 'stun'
  if(this.held(p))return 'ball'
  return this.teams[k].cd>0?'cooldown':''
 }
 frame(){
  let balls=this.balls.map(b=>[b.x|0,b.y|0,b.owner,b.pow,b.reb>0,b.last,b.shot,+b.wait.toFixed(3),b.goal,b.rebounder])
  const ev=this.ev.slice(-6)
  // The merged wire list stays ordered and each event ID occurs exactly once.
  for(let i=this.contacts.length-1;i>=0;i--){
   const {event}=this.contacts[i]
   if(event[0]<ev[0][0])ev.unshift(event)
  }
  return {time:this.time,delay:this.delay,goal:this.goal,ev,end:this.ended,
   b:balls[0],balls,
   p:this.p.map(p=>[p.x|0,p.y|0,Math.round(p.dx*10),Math.round(p.dy*10),Math.round(p.stun*60),Math.round(p.dash*60),Math.round(hypot(p.vx,p.vy)),Math.round(p.shot*60)]),
   teams:this.teams.map((t,k)=>({id:t.id,name:t.name,botLevel:t.botLevel,f:0,c:t.c,a:0,pts:t.pts,cd:+t.cd.toFixed(2),
    block:this.tackleBlock(k),ack:t.ack,charge:+t.charge.toFixed(2),goals:t.goals,conceded:t.conceded,hits:t.hits,saves:t.saves}))}
 }
}

// One set of rules and dimensions for the LAN server and the browser renderer.
export { TAU, hypot, cos, sin, clamp, names, colors, TEAM_SIZE, TACKLE_STUN_MS, ballStart, sizes,
  obstacleTypes, arena, at, depth, dist, lineup, mult, empty, Match }
