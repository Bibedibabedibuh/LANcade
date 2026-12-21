import {W,clamp,floor,HZ,drops,CRATE} from '../../public/rohrkrepierer/rules.js'

// Spread one wave across occupied sectors. Wind shifts the landing site.
export function supplies(g,event){
  const t=g.tick
  if(t>=g.dropAt){
    g.dropAt=t+540+Math.floor(g.random()*360)
    const tanks=g.players.filter(p=>!p.dead&&!p.dnf).sort((a,b)=>a.x-b.x)
    const count=Math.min(tanks.length,Math.max(2,Math.ceil(tanks.length/4)))
    for(let i=0;i<count;i++){
      const p=tanks[Math.floor((i+g.random())*tanks.length/count)]
      const sign=p.x<170?1:p.x>W-170?-1:g.random()<.5?1:-1
      const x=clamp(p.x+sign*(68+g.random()*80),20,W-20)
      if(g.packs.some(a=>Math.abs(a.x-x)<60))continue
      g.packs.push({id:++g.serial,x,y:floor(g.columns,g.foam,x,t)-335,air:true,end:t+2100,w:drops[Math.floor(g.random()*drops.length)]})
    }
  }
  g.packs=g.packs.filter(a=>{
    if(a.end<=t)return false
    if(a.air)a.x=clamp(a.x+g.wind*1.35/HZ,16,W-16)
    const y=floor(g.columns,g.foam,a.x,t)-10
    a.y=Math.min(y,a.y+(a.air?50:165)/HZ)
    if(a.y>=y)a.air=false
    // Test the whole track against the crate, including contact on slopes.
    const p=g.players.find(p=>{
      if(p.dead||p.dnf)return false
      const dx=a.x-p.x
      if(Math.abs(dx)>g.L*.5+14)return false
      const track=p.y+clamp(dx,-g.L*.45,g.L*.45)*Math.tan(p.tilt)
      return a.y>=track-g.L*.56-10&&a.y<=track+12
    })
    if(!p)return true
    if(p.special==null)p.special=a.w
    else p.reserve.push(a.w)
    event(g,'loot',p,a.x,a.y,{w:a.w,queued:p.reserve.length>0})
    return false
  })
}

export function detonate(g,b,impacts){
  const i=g.packs.findIndex(a=>Math.abs(a.x-b.x)<=15&&Math.abs(a.y-b.y)<=12)
  if(i<0)return false
  const [a]=g.packs.splice(i,1)
  impacts.push({...b,x:a.x,y:a.y,w:CRATE})
  return true
}
