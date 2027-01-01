import {W,HZ,clamp,floor,ground,SQUAD,allies} from '../../public/rohrkrepierer/rules.js'

const height=(g,x)=>floor(g.columns,g.foam,x,g.tick)
export function deploy(g,b){
  const x=clamp(b.x,30,W-30)
  const units=Array.from({length:5},(_,i)=>{
    const u=x+(i-2)*13
    return {x:u,y:height(g,u),ammo:3,ready:g.tick+22+i*5,moving:false}
  })
  g.squads.push({id:b.id,owner:b.owner,units,end:g.tick+(g.turn?5:18)*HZ,dir:Math.sign(b.vx)||1})
}

function visible(g,u,p){
  const dx=p.x-u.x,dy=p.y-g.L*.28-(u.y-10)
  const steps=Math.ceil(Math.hypot(dx,dy)/3)
  for(let i=1;i<steps;i++){
    if(ground(g.columns,g.foam,u.x+dx*i/steps,u.y-10+dy*i/steps,g.tick))return false
  }
  return true
}

export function advanceSquads(g,hits,event){
  g.squads=g.squads.filter(s=>{
    if(g.tick>=s.end)return false
    const centre=s.units[Math.floor(s.units.length/2)]
    let target,nearest=Infinity
    for(const p of g.players){
      if(p.slot===s.owner||allies(p,g.players[s.owner])||p.dead||p.dnf||p.safe>g.tick)continue
      const d=Math.hypot(p.x-centre.x,p.y-centre.y)
      if(d<nearest){nearest=d;target=p}
    }
    if(target)s.dir=Math.sign(target.x-centre.x)||s.dir
    s.target=target?.slot
    for(const [i,u] of s.units.entries()){
      const dx=target?target.x-u.x:0
      const inRange=target&&Math.hypot(dx,target.y-u.y)<=115
      const clear=inRange&&visible(g,u,target)
      // Keep a compact line, closing in on a crest if it blocks the shot.
      const goal=target?target.x-s.dir*(clear?65:12)+(i-(s.units.length-1)/2)*13:u.x
      const step=clamp(goal-u.x,-106/HZ,106/HZ)
      u.x=clamp(u.x+step,4,W-4)
      const y=height(g,u.x)
      u.y+=clamp(y-u.y,-3,4)
      u.moving=Math.abs(step)>.1
      if(!clear||Math.abs(y-u.y)>2||!u.ammo||u.ready>g.tick)continue
      u.ammo--;u.ready=g.tick+52
      hits.push({id:++g.serial,w:SQUAD,owner:s.owner,target:target.slot})
      event(g,'pulse',g.players[s.owner],u.x,u.y-10,{tx:target.x,ty:target.y-g.L*.28})
    }
    return s.units.some(u=>u.ammo>0)
  })
}
