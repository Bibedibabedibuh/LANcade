import {aim,delta,command,canDouble,stable,at,high,absent,taken,goal,W} from '../../public/hoehenrausch/rules.js'

// Bots only send the same three controls as a human. Re-evaluate the highest
// reachable permanent ledge when the trajectory changes (e.g. a head bounce).
export function steer(g,p,b){
  const t=g.tick,level=p.bot
  if(p.cannon){
    if(t-p.enter>18&&Math.abs(aim(g.pads[p.cannon],t))<.08)command(p,g.pads,t,g.settings,'action')
    return
  }
  if(p.stock&&t-p.pickAt>12&&p.vy<2)command(p,g.pads,t,g.settings,'action')
  if(t<(b.think||0))return
  b.think=t+[9,5,3][level]
  if(canDouble(p,t)&&p.vy<=2&&p.vy>=-4&&b.rnd()<[.24,.58,1][level])command(p,g.pads,t,g.settings,'jump')
  if(b.launch!==p.launch){
    b.launch=p.launch
    b.pause=b.rnd()<[.18,.075,.015][level]
  }
  const ceiling=p.y+Math.max(p.vy,0)**2/40
  const target=g.pads.findLast(a=>stable(a)&&a.y<=ceiling+.001&&(!b.pause||a.y<=p.base))
  if(!target)return
  let x=ceiling>=goal(g.settings)?W/2:target.x
  if(level&&target.safeRoute&&!b.pause&&target.y>p.base){
    const side=g.pads[target.id+1]
    // Choose once per fork, then aim at the predicted position of the moving ledge.
    const fork=Math.floor(target.y/15)
    if(b.fork!==fork){
      b.fork=fork
      b.risk=b.rnd()<(level===2?.75:.35)
    }
    if(b.risk&&!taken(p,side)){
      const dt=(p.vy+Math.sqrt(Math.max(0,p.vy**2+40*(p.y-side.y))))/20
      const arrival=t+Math.round(dt*60/(p.turbo>t?1.25:1))
      const dest=at(side,arrival)
      if(high(side,arrival)<=ceiling&&!absent(side,arrival)&&Math.abs(delta(dest,p.x))<=7*dt+.15)x=dest
    }
  }
  const dx=delta(x,p.x)-p.vx*Math.abs(p.vx)/96
  p.dir=Math.abs(dx)<[.47,.31,.16][level]?0:Math.sign(dx)
}
