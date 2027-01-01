import {W,clamp,floor,HZ,pickDrop,CRATE,rarity} from '../../public/rohrkrepierer/rules.js'

export function storeWeapon(p,w){
  if(p.special==null)p.special=w
  else p.reserve.push(w)
}

function drop(g,x,contested=false){
  g.packs.push({id:++g.serial,x,y:floor(g.columns,g.foam,x,g.tick)-335,air:true,
    end:g.tick+35*HZ,w:pickDrop(g.random,contested),contested})
}
export function roundDrops(g){
  const {number}=g.turn,rate=g.rules.turnDrops
  const tanks=g.players.filter(p=>!p.out&&!p.dnf).sort((a,b)=>a.x-b.x)
  g.packs=g.packs.filter(a=>a.wave>=number-1)
  if(!rate||!tanks.length)return
  const count=Math.ceil(tanks.length/3)+rate-1+(number>=4?1:0)
  for(let i=0;i<count;i++){
    const p=tanks[Math.floor((i+g.random())*tanks.length/count)]
    for(let j=0;j<12;j++){
      const x=j<5?clamp(p.x+(g.random()<.5?-1:1)*(50+g.random()*110),20,W-20):20+g.random()*(W-40)
      if(g.packs.some(a=>Math.abs(a.x-x)<56))continue
      drop(g,x,number>=7&&i===0)
      Object.assign(g.packs.at(-1),{wave:number,end:g.end})
      break
    }
  }
}

// Prefer a reachable, unoccupied midpoint. Keep the special parachute on the marker.
function contestedDrop(g,tanks){
  let best=Infinity,position
  for(let i=1;i<tanks.length;i++){
    const a=tanks[i-1].x,b=tanks[i].x
    if(b-a<g.L*3)continue
    for(const ratio of [.5,.43,.57]){
      const x=a+(b-a)*ratio
      if(g.packs.some(p=>Math.abs(p.x-x)<70))continue
      const slope=Math.abs(floor(g.columns,g.foam,x-18,g.tick)-floor(g.columns,g.foam,x+18,g.tick))
      const cost=Math.max(b-x,x-a)+slope*5+g.random()*60
      if(cost<best){best=cost;position=x}
    }
  }
  if(position==null)return false
  drop(g,position,true)
  return true
}

// Spread one wave across occupied sectors. Wind shifts the landing site.
export function supplies(g,event){
  const t=g.tick
  if(!g.turn&&g.end-t===30*HZ){
    const active=g.players.filter(p=>!p.dnf&&!p.dead).sort((a,b)=>a.x-b.x)
    if(!contestedDrop(g,active))drop(g,W/2,true)
    g.contestAt=Infinity
  }
  if(!g.turn&&g.end-t>10*HZ&&(t>=g.dropAt||t>=g.contestAt)){
    const tanks=g.players.filter(p=>!p.dead&&!p.dnf).sort((a,b)=>a.x-b.x)
    if(t>=g.contestAt){
      g.contestAt=g.end-t<18*HZ?Infinity:t+(contestedDrop(g,tanks)?65:3)*HZ
    }
    const count=t>=g.dropAt&&(g.roulette==null||g.end-t>22*HZ)?Math.min(tanks.length,Math.max(2,Math.ceil(tanks.length/4))):0
    if(t>=g.dropAt)g.dropAt=t+540+Math.floor(g.random()*360)
    for(let i=0;i<count;i++){
      const p=tanks[Math.floor((i+g.random())*tanks.length/count)]
      const sign=p.x<170?1:p.x>W-170?-1:g.random()<.5?1:-1
      const x=clamp(p.x+sign*(68+g.random()*80),20,W-20)
      if(g.packs.some(a=>Math.abs(a.x-x)<60))continue
      drop(g,x)
    }
  }
  g.packs=g.packs.filter(a=>{
    if(a.end<=t)return false
    if(a.air&&!a.contested)a.x=clamp(a.x+g.wind*1.35/HZ,16,W-16)
    const y=floor(g.columns,g.foam,a.x,t)-10
    a.y=Math.min(y,a.y+(a.air?(g.turn?120:50):165)/HZ)
    if(a.air&&a.y>=y){
      a.air=false
      g.events.push({id:++g.serial,t,type:'land',x:a.x,y:a.y,w:a.w})
    }
    // Test the whole track against the crate, including contact on slopes.
    const p=g.players.find(p=>{
      if(p.dead||p.dnf)return false
      const dx=a.x-p.x
      if(Math.abs(dx)>g.L*.5+14)return false
      const track=p.y+clamp(dx,-g.L*.45,g.L*.45)*Math.tan(p.tilt)
      return a.y>=track-g.L*.56-10&&a.y<=track+12
    })
    if(!p)return true
    if(g.roulette!=null){
      if(g.nextRoll==null||rarity(a.w)>=rarity(g.nextRoll))g.nextRoll=a.w
    }else storeWeapon(p,a.w)
    p.records.loot++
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
