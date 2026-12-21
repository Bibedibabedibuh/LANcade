import {aim,delta,command,charged,stable} from '../../public/hoehenrausch/rules.js'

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
  if(charged(p,t)&&!p.armed&&b.rnd()<[.025,.12,.65][level])command(p,g.pads,t,g.settings,'jump')
  if(b.launch!==p.launch){
    b.launch=p.launch
    b.pause=b.rnd()<[.18,.075,.015][level]
  }
  const ceiling=p.y+Math.max(p.vy,0)**2/40
  const target=g.pads.findLast(a=>stable(a)&&a.y<=ceiling+.001&&(!b.pause||a.y<=p.base))
  if(!target)return
  const dx=delta(target.x,p.x)-p.vx*Math.abs(p.vx)/96
  p.dir=Math.abs(dx)<[.47,.31,.16][level]?0:Math.sign(dx)
}
