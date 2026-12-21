import {animate} from './pose.js'
// Coordinates are in the isometric drawing plane, before camera zoom.
// Combat, discovery and travel times use the server positions exclusively.
export const cottages=[[6,68,46,4],[64,59,48,5],[86,85,42,8]]
export const hasCottage=(fort,i)=>i<2||fort?.level||fort?.facilities?.[9]
const priority=[0,5,2,3,1,4,6,7]
const sizes=[18,18,23,18,18,26,18,27]
const clamp=(v,n)=>Math.max(-n,Math.min(n,v))
const mixGuide=(old,next,t)=>old+(next-old)*t
const length=Math.hypot
const order=(a,b)=>priority[a.k]-priority[b.k]||a.id-b.id

// Reserve the opaque part of each sprite, including room for the gait.
// A spatial hash keeps unrelated skirmishes independent.
export class Spacing{
  constructor(){this.cells=new Map()}
  add(x,y,w,h){
    const box={left:x-w/2,right:x+w/2,top:y-h,bottom:y}
    for(let i=Math.floor(box.left/32);i<=Math.floor(box.right/32);i++)
      for(let j=Math.floor(box.top/32);j<=Math.floor(box.bottom/32);j++){
        const key=i+1024*j
        if(!this.cells.has(key))this.cells.set(key,[])
        this.cells.get(key).push(box)
      }
  }
  blocker(x,y,w,h){
    for(let i=Math.floor((x-w/2)/32);i<=Math.floor((x+w/2)/32);i++)
      for(let j=Math.floor((y-h)/32);j<=Math.floor(y/32);j++){
        const boxes=this.cells.get(i+1024*j)
        if(boxes)for(const b of boxes){
          if(x+w/2>b.left+.001&&x-w/2<b.right-.001&&y>b.top+.001&&y-h<b.bottom-.001)return b
        }
      }
  }
  place(p,x,y,water){
    const {w,h}=p
    let best=Infinity,bx=x,by=y
    const tryPoint=(a,b)=>{
      const cost=(a-x)**2+(b-y)**2
      if(cost>=best||water(a,b)||this.blocker(a,b,w,h))return
      bx=a;by=b;best=cost
    }
    const hit=this.blocker(x,y,w,h)
    if(!hit&&!water(x,y))best=0
    else{
      if(hit){
        tryPoint(hit.left-w/2,y);tryPoint(hit.right+w/2,y)
        tryPoint(x,hit.top);tryPoint(x,hit.bottom+h)
      }
      if(p.x!=null&&length(p.tx-x,p.ty-y)<3)tryPoint(p.x,p.y)
      // Water, a gate, or another column can obstruct several adjacent slots.
      // Search expanding rings and prefer a nearby open flank over a long jump.
      for(let r=4;r*r<best&&r<=512;r+=4){
        for(let i=-r;i<r;i+=4){
          tryPoint(x+i,y-r);tryPoint(x+r,y+i)
          tryPoint(x-i,y+r);tryPoint(x-r,y-i)
        }
      }
    }
    p.x=bx;p.y=by
    this.add(bx,by,w,h)
  }
}

function course(group,previous,home){
  // Sample a stretch of the route, ignoring small sidesteps around neighbours.
  const g=group
  g.dx=previous?.dx??g.x-(home?.x??g.x-1)
  g.dy=previous?.dy??g.y-(home?.y??g.y)
  g.origin=previous?.origin??[g.x,g.y]
  const x=g.x-g.origin[0],y=g.y-g.origin[1]
  if(length(x,y)>5){
    g.dx=x;g.dy=y;g.origin=[g.x,g.y]
  }
  if(g.enemy){
    const dx=g.enemy.x-g.x,dy=g.enemy.y-g.y
    if(!previous?.enemy||length(dx,dy)>9){g.dx=dx;g.dy=dy}
  }
  g.vertical=Math.abs(g.dy)>Math.abs(g.dx)*(previous?.vertical ? .73 : 1.28)
  g.facing=Math.abs(g.dx)>.8?Math.sign(g.dx):previous?.facing??1
}

function slots(g,home,land){
  const n=g.members.length
  const rest=g.guard&&!g.enemy&&home
  const bridge=!rest&&land.crossings.find(([x,y,down,d])=>{
    const dx=g.x-x,dy=g.y-y
    // Include both approaches but ignore a nearby road running parallel to the river.
    return Math.abs(dx)<(d+5)*8&&Math.abs(dy)<(d+5)*4&&
      Math.abs(dx+(down?-2:2)*dy)<(d+6)*8
  })
  const scale=Math.min(1,Math.sqrt(30/n))*(bridge ? .74 : 1)
  const size=Math.max(...g.members.map(p=>sizes[p.k]))*scale
  const wide=size*.94+1,deep=size+1
  let files=rest?Math.max(6,Math.ceil(Math.sqrt(n))):Math.min(8,Math.ceil(Math.sqrt(n)))
  if(bridge)files=Math.max(1,Math.ceil(Math.sqrt(n/2)))
  const ranks=Math.ceil(n/files)
  let cx=g.x,cy=g.y
  const vertical=g.vertical&&!bridge
  let sign=Math.sign(vertical?g.dy:g.dx)||1
  if(bridge){
    // Project the head of the column onto the actual road across the river.
    const [x,y,down]=bridge,slope=down ? .5 : -.5
    const along=(g.dx+g.dy/slope)/2
    sign=Math.sign(along)||g.facing
    cx=x+((g.x-x)+(g.y-y)/slope)/2
  }
  const pitch=vertical?deep:wide
  if(bridge&&g.enemy){
    const [x,y,down]=bridge
    const foe=x+((g.enemy.x-x)+(g.enemy.y-y)/(down ? .5 : -.5))/2
    sign=Math.sign(foe-cx)||sign
    const offset=Math.max(0,ranks*pitch-Math.abs(foe-cx))/2
    cx-=sign*offset
  }else if(g.enemy){
    // Leave space for the opposing front rank and keep ranged ranks behind it.
    const delta=vertical?g.dy:g.dx
    const gap=Math.max(0,ranks*pitch/2-Math.abs(delta)/2)
    if(vertical)cy-=sign*gap
    else cx-=sign*gap
  }
  // At the home gate turn the whole rank around the keep, instead of
  // sending each file through its walls and waiting for it to get unstuck.
  if(home&&!rest&&!bridge&&!g.enemy){
    const left=home.x-cx,up=home.y-cy
    const rx=(vertical?files:ranks)*wide/2,ry=(vertical?ranks:files)*deep/2
    if(left>-rx&&left<106+rx&&up>-ry&&up<95+ry){
      if(left>up){
        cy=home.y+12+ry
      }else cx=home.x+11+rx
    }
  }
  g.members.sort(order)
  g.members.forEach((p,i)=>{
    const row=Math.floor(i/files),file=i%files
    const side=file-(Math.min(files,n-row*files)-1)/2
    const ahead=sign*((ranks-1)/2-row)
    p.size=sizes[p.k]*scale
    p.w=p.size*(p.k===0 ? .81 : .93)+.6
    p.h=p.size*.95+1
    p.face=rest?1:bridge?sign:g.facing
    p.bridge=!!bridge
    if(rest){
      p.tx=home.x+13+file*wide
      p.ty=home.y+6-file*1.45+(row<2?row:1-row)*deep
    }else if(bridge){
      const [x,y,down]=bridge
      // One file on the deck. Fill the bank in rows, ordered front to back.
      const head=cx+sign*(ranks-1)*wide/2
      const single=Math.max(0,Math.ceil((sign*(head-x)+(bridge[3]+2)*8)/wide))
      const queue=i-single
      const lane=queue<0?0:queue%files-(Math.min(files,n-i+queue%files)-1)/2
      p.tx=head-sign*wide*(queue<0?i:single+Math.floor(queue/files))
      p.ty=y+(p.tx-x)*(down ? .5 : -.5)-3+lane*deep
    }else if(vertical){
      p.tx=cx+side*wide+ahead*clamp(g.dx/Math.abs(g.dy),.6)*pitch
      p.ty=cy+ahead*deep
    }else{
      p.tx=cx+ahead*wide
      p.ty=cy+side*deep+ahead*clamp(g.dy/(Math.abs(g.dx)||1),.6)*pitch
    }
  })
}

export class Ranks{
  constructor(project){
    this.project=project
    this.groups=new Map()
    this.actors=new Map()
  }
  update(state,land){
    const groups=new Map(),actors=new Map(),centres=new Map()
    const position=(x,y)=>{
      const [a,b]=this.project(x,y)
      return {x:a,y:b}
    }
    const actor=(id,x,y)=>{
      const p=this.actors.get(id)??{id}
      const {x:tx,y:ty}=position(x,y)
      Object.assign(p,{tx,ty,fromX:p.tx??tx,fromY:p.ty??ty})
      actors.set(id,p)
      return p
    }
    for(const [side,f] of state.forts.entries())if(f.hp){
      centres.set(-1-side,position(f.x,f.y))
    }
    this.posts=state.posts.filter(site=>!site.hidden).map(site=>({...position(site.x,site.y),owner:site.owner,id:site.id}))
    this.forts=state.forts
    for(const h of state.heroes){
      const p=actor(h.id,h.x,h.y)
      Object.assign(p,{hero:h,size:29,w:26,h:31})
      centres.set(h.id,position(h.x,h.y))
    }
    for(const cart of state.carts){
      const p=actor('cart'+cart[0],cart[3],cart[4])
      // Keep returning wagons on the road to the right of the guard towers.
      const gate=centres.get(-1-cart[1])
      const mine=this.posts.find(s=>s.id===cart[5])
      if(gate&&mine&&Math.abs(mine.x-gate.x)<12&&Math.abs(mine.y-gate.y+80)<12){
        // The short supply route from above the keep follows the bend around
        // its towers. Progress still comes from the server's actual journey.
        const t=Math.max(0,Math.min(1,(p.ty-mine.y)/(gate.y-mine.y)))
        p.tx=gate.x+15+17*t+34*Math.sin(Math.PI*t)
        p.ty=mine.y+14+t*(gate.y-mine.y-5)
      }else if(gate&&p.tx>gate.x-26&&p.tx<gate.x+58&&p.ty<gate.y&&p.ty>gate.y-100){
        p.tx=Math.max(p.tx,gate.x+28)
      }
      if(p.x==null){p.fromX=p.tx;p.fromY=p.ty}
      Object.assign(p,{cart,size:34,w:32,h:23})
    }
    for(const u of state.units){
      const [id,side,k,x,y,,,,,,,column]=u
      const p=actor(id,x,y)
      Object.assign(p,{unit:u,k,side})
      const key=column||-1-side
      if(!groups.has(key))groups.set(key,{side,guard:!column,x:0,y:0,members:[]})
      const g=groups.get(key)
      g.members.push(p);g.x+=p.tx;g.y+=p.ty
      centres.set(id,g)
    }
    for(const g of groups.values()){
      g.x/=g.members.length;g.y/=g.members.length
    }
    for(const [key,g] of groups){
      const home=centres.get(-1-g.side)
      const fighter=g.members.find(p=>p.unit[12]&&centres.has(p.unit[12]))
      if(fighter)g.enemy=centres.get(fighter.unit[12])
      course(g,this.groups.get(key),home)
      slots(g,home,land)
      const site=!g.enemy&&!g.guard&&this.posts.find(p=>p.owner===g.side&&length(p.x-g.x,p.y-g.y)<16)
      if(site){
        // Station the guards beside the mine entrance. Leave the haul road open.
        const side=home&&site.x<home.x?-1:1
        g.members.forEach((p,i)=>{
          const row=Math.floor(i/2)
          p.tx=site.x+side*(34+(i%2)*19+row*4)
          p.ty=site.y-19-(i%2)*2+row*23
          p.face=side
        })
      }
      for(const p of g.members)if(p.x==null){p.fromX=p.tx;p.fromY=p.ty}
    }
    this.groups=groups;this.actors=actors;this.centres=centres
    this.ordered=[...actors.values()].sort((a,b)=>Number(!!a.unit)-Number(!!b.unit)||(a.unit&&b.unit?order(a,b):0))
    const [ox,oy]=this.project(0,0),n=Math.sqrt(land.ground.length)
    this.water=(x,y)=>{
      const col=Math.round((x-ox)/16+(y-oy)/8),row=Math.round((y-oy)/8-(x-ox)/16)
      if(col<0||col>=n||row<0||row>=n)return true
      const tile=land.ground[col+n*row]
      return tile===3||tile===255
    }
  }
  frame(ms,alpha,inside,detail=true){
    const dt=Math.max(0,Math.min(80,ms-(this.last??ms)))
    this.last=ms
    const boxes=new Spacing(),active=[]
    for(const [id,p] of this.centres)if(id<0&&inside(p.x,p.y)){
      if(!detail){boxes.add(p.x,p.y+6,53,22);continue}
      boxes.add(p.x-48,p.y+3,115,40)
      for(const [i,[x,y,w]] of cottages.entries()){
        if(hasCottage(this.forts[-1-id],i))boxes.add(p.x+x,p.y+y-6,w*.77,w*.36)
      }
    }
    for(const p of this.ordered){
      const x=p.fromX+(p.tx-p.fromX)*alpha,y=p.fromY+(p.ty-p.fromY)*alpha
      if(!inside(x,y)){p.x=p.y=p.guideX=p.guideY=null;continue}
      const dx=x-(p.x??x),dy=y-(p.y??y)
      const distance=length(dx,dy)
      const t=Math.min(1,dt*(.04+.003*distance)/(distance||1))
      p.a=x-dx*(1-t);p.b=y-dy*(1-t)
      if(p.bridge){
        // Keep the crossing in single file. Give the leading troops priority
        // over sideways avoidance when passing the stone parapets.
        const u=Math.min(1,dt/180)
        p.guideX=mixGuide(p.guideX??p.x??x,x,u)
        p.guideY=mixGuide(p.guideY??p.y??y,y,u)
        p.a=p.guideX;p.b=p.guideY
      }else p.guideX=p.guideY=null
      active.push(p)
    }
    // Distribute crowd pressure across both neighbours before fitting the
    // exact footprints. Keep the hero or cart on its commanded line.
    for(let pass=0;pass<3;pass++){
      const grid=new Map()
      let free=true
      for(const p of active){
        const index=Math.floor(p.a/36)+Math.floor(p.b/36)*1024
        for(const offset of [-1025,-1024,-1023,-1,0,1,1023,1024,1025]){
          const bucket=grid.get(index+offset)
          if(!bucket)continue
          for(const q of bucket){
            const dx=q.a-p.a,dy=q.b-q.h/2-p.b+p.h/2
            const sx=(p.w+q.w)/2-Math.abs(dx),sy=(p.h+q.h)/2-Math.abs(dy)
            if(sx<=0||sy<=0)continue
            free=false
            const split=p.unit&&!q.unit?1:.5
            if(sx<sy){
              const d=(Math.sign(dx)||1)*(sx+.05)
              p.a-=split*d;q.a+=(1-split)*d
            }else{
              const d=(Math.sign(dy)||1)*(sy+.05)
              p.b-=split*d;q.b+=(1-split)*d
            }
          }
        }
        if(!grid.has(index))grid.set(index,[])
        grid.get(index).push(p)
      }
      if(free)break
    }
    // Let carts emerge directly from the entrance before reserving the
    // building footprint for the stationed troops.
    for(const p of active)if(p.cart){
      p.oldX=p.x;p.oldY=p.y
      boxes.place(p,p.a,p.b,this.water)
    }
    for(const site of this.posts)if(inside(site.x,site.y)){
      boxes.add(site.x,site.y+6,detail?43:28,detail?21:15)
    }
    for(const p of active)if(!p.cart){
      p.oldX=p.x;p.oldY=p.y
      boxes.place(p,p.a,p.b,p.hero?.flying?()=>false:this.water)
    }
    for(const p of active){
      const target=p.unit?.[12]
      animate(p,ms,dt,p.x-(p.oldX??p.x),p.y-(p.oldY??p.y),
        target<0?this.centres.get(target):this.actors.get(target))
    }
    return active.sort((a,b)=>a.y-b.y)
  }
}
