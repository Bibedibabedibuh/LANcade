import {W,G,ax,clamp,speed,surface,rad,inZone,remoteShot,TELEPORT,inventory,SHEEP,BANANA,allies} from '../../public/rohrkrepierer/rules.js'

// Deliberately coarse samples. A miss changes the next estimate, never the shot in flight.
function plan(g,p,q,w){
  const level=p.bot,dir=Math.sign(q.x-p.x)||1
  let best=Infinity,angle=46,power=60
  for(let i=0;i<5+level*4;i++){
    const a=20+i*58/(4+level*4),c=Math.cos(rad(a)),s=Math.sin(rad(a))
    for(let k=18;k<=100;k+=6-level*2){
      const vx=c*speed(w,k)*dir,vy=s*speed(w,k)
      const y=p.y-g.L*(.39+.71*s),x=p.x+dir*g.L*.71*c
      const disc=vy*vy+2*G*(q.y-g.L*.24-y)
      if(disc<0)continue
      const t=(vy+Math.sqrt(disc))/G
      let err=Math.abs(x+vx*t+ax(g.wind)*t*t*.5-q.x-clamp(q.vx*t*level*.38,-60,60))+t*2
      if(err>=best)continue
      for(let f=.1;f<.96;f+=.1){
        const dt=f*t
        if(y-vy*dt+G*dt*dt*.5>surface(g,x+vx*dt+ax(g.wind)*dt*dt*.5)){err+=80;break}
      }
      if(err<best){best=err;angle=a;power=k}
    }
  }
  const noise=()=>2*g.random()-1
  p.goal=clamp((dir>0?angle:180-angle)+noise()*[9,5,2.5][level],0,180)
  p.want=clamp(Math.round(power+noise()*[9,5,2.5][level]),10,100)
}
export function bot(g,p,act){
  const l=p.bot,t=g.tick
  if(p.think<=t){
    p.think=t+[48,30,18][l]
    const zone=g.zones.find(z=>inZone(z,p.x))
    const remote=remoteShot(g,p)
    if(remote&&remote.vy>0){
      const reach=remote.w===SHEEP?56:remote.w===BANANA?130:260
      remote.trigger=g.players.some(q=>q!==p&&!allies(p,q)&&!q.dnf&&!q.dead&&Math.hypot(q.x-remote.x,q.y-remote.y)<reach)
    }
    const danger=!!zone||g.shots.some(b=>{
      if(b.owner===p.slot||allies(p,g.players[b.owner])||b.w===TELEPORT)return false
      for(let u=.05;u<.55;u+=.1)if(Math.hypot(b.x+b.vx*u-p.x,b.y+b.vy*u+G*u*u/2-p.y)<38)return true
      return false
    })
    if(danger&&g.random()<[.23,.55,.83][l])act(g,p,'shield')
    if(p.moveUntil<=t||danger){
      const downhill=surface(g,p.x+35)>surface(g,p.x-35)?1:-1
      p.dir=zone?Math.sign(p.x-zone.x)||downhill:danger?downhill:g.random()<.73?0:g.random()<.5?1:-1
      const supply=g.packs.find(a=>!a.air&&Math.abs(a.x-p.x)<145)
      if(!danger&&supply)p.dir=Math.sign(supply.x-p.x)
      if(p.x<45)p.dir=1
      if(p.x>W-45)p.dir=-1
      p.moveUntil=t+30+Math.round(g.random()*63)
    }
    if(p.since==null&&t>=p.lock&&t>=(p.observe??0)){
      const candidates=g.players.filter(q=>q!==p&&!allies(p,q)&&!q.dnf&&!q.dead&&q.safe<=t)
      const q=candidates.sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[g.random()<.6?0:Math.floor(g.random()*candidates.length)]
      if(!q)return
      const arsenal=inventory(p).filter(w=>w!==TELEPORT)
      if(!arsenal.length)arsenal.push(0,0,1,2)
      p.weapon=arsenal[Math.floor(g.random()*arsenal.length)]
      if(g.sudden||g.roulette!=null){
        p.weapon=g.roulette??0;plan(g,p,q,p.weapon)
      }else if(inventory(p).includes(TELEPORT)&&surface(g,p.x-48)<p.y-28&&surface(g,p.x+48)<p.y-28){
        p.weapon=TELEPORT;p.goal=p.x<W/2?74:106;p.want=54
      }else if(l>0&&(danger||surface(g,p.x+p.dir*26)<p.y-22)&&g.random()<.4){
        p.weapon=3;p.goal=p.dir<0?172:8;p.want=22
      }else plan(g,p,q,p.weapon)
      act(g,p,'down')
    }
  }
  if(p.since!=null&&t>=p.lock&&Math.abs(p.goal-p.angle)<3&&t-p.since>=p.want*.96){
    // Keep the planned strength if aiming takes longer than charging.
    p.since=t-Math.ceil(p.want*.96)
    act(g,p,'up')
    p.observe=t+[198,150,116][l]+Math.floor(g.random()*27)
  }
}
