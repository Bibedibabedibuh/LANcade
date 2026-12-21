import {flag,shadow} from './art.js'
import {paintFigure} from './models.js'
import {aim,falling} from './pose.js'
import {colors} from './world.js'
import {Ranks} from './ranks.js'

const mix=(a,b,t)=>a+(b-a)*t
const unit=t=>Math.max(0,Math.min(t,1))
const key=s=>s[7]||[s[0],s[1],s[5]].join('/')
const bash=(now,time,duration)=>now>time&&now-time<duration?Math.sin(Math.PI*(now-time)/duration):0
function line(g,colour,width,x,y,a,b){
  g.strokeStyle=colour;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()
}

function dust(g,p,ms){
  if(!p.walk)return
  for(let j=0;j<3;j++){
    const t=((ms/520+j/3+p.id*.19)%1)
    g.fillStyle='rgba(236,205,150,'+(.45*(1-t))+')'
    g.beginPath();g.arc(-Math.cos(p.angle)*(3+t*6),-1-t*3-Math.sin(p.angle)*2,.6+t*1.6,0,7);g.fill()
  }
}
function drawUnit(g,p,ms){
  const {unit:u,size,side}=p
  const pain=bash(ms,p.hit,255)
  g.save();g.translate(p.x,p.y)
  shadow(g,0,0,size*.35,size*.092)
  dust(g,p,ms)
  paintFigure(g,p,-Math.cos(p.angle)*pain*1.5,-Math.sin(p.angle)*pain*.75)
  g.restore()
  if(u[5]<u[10]||pain){
    const w=Math.min(size*.69,15),x=p.x-w/2,y=p.y-size
    g.fillStyle='#121625';g.fillRect(x-.65,y-.55,w+1.3,2.4)
    g.fillStyle='#b84826';g.fillRect(x,y,w*mix(u[5],p.before??u[5],unit(((p.hit??0)+550-ms)/550)||0)/u[10],1.3)
    g.fillStyle=pain>.6?'#fff':colors[side];g.fillRect(x,y,w*u[5]/u[10],1.3)
  }
}

function missile(g,shot,start,end,t){
  const stone=shot[6],h=stone?33:10
  const dx=end.x-start.x,dy=end.y-start.y
  const x=start.x+t*dx,y=start.y+t*dy-4*h*t*(1-t)
  if(stone){
    shadow(g,x,start.y+t*dy+8,3,1.3)
    for(let j=1;j<=4;j++){
      const a=t-.03*j
      if(a<0)break
      g.fillStyle='rgba(242,211,167,'+(.5-j*.1)+')'
      g.beginPath();g.arc(start.x+dx*a,start.y+dy*a-4*h*a*(1-a),2.8-j*.4,0,7);g.fill()
    }
    g.fillStyle='#201c29';g.beginPath();g.arc(x,y,3.8,0,7);g.fill()
    g.fillStyle='#938e85';g.fillRect(x-2.5,y-2.6,4.4,4.2)
    g.fillStyle='#fff0c1';g.fillRect(x-2,y-2.8,2,1.5)
  }else{
    g.save();g.translate(x,y);g.rotate(Math.atan2(dy-4*h*(1-2*t),dx))
    line(g,'#15141c',1.45,-8,0,1,0);line(g,'#ffdea2',.65,-7,0,0,0)
    line(g,colors[shot[5]],1.8,-8,0,-6,0)
    g.fillStyle='#fff';g.beginPath();g.moveTo(2,0);g.lineTo(-1,-1.7);g.lineTo(-1,1.7);g.fill()
    g.restore()
  }
}

function burst(g,event,t){
  const {x,y,stone,fall}=event
  const reach=stone?18:fall?12:7
  g.save();g.translate(x,y);g.globalAlpha=1-t
  if(stone||fall){
    g.strokeStyle='#ffdf98';g.lineWidth=1.6*(1-t)
    g.beginPath();g.ellipse(0,4,t*reach,t*reach*.52,0,0,7);g.stroke()
  }
  for(let i=0;i<(stone?15:8);i++){
    const a=i*2.4+x,b=reach*(.5+(i%4)*.21)*t
    g.fillStyle=i%2?'#ffbf45':'#fff7cb'
    g.fillRect(Math.cos(a)*b,Math.sin(a)*b+reach*t*(t-.85),1.6,1.6)
    if(stone||fall){
      g.fillStyle='#e7c49970';g.beginPath()
      g.arc(Math.cos(a)*b*.65,Math.sin(a)*b*.3-t*7,1+t*3,0,7);g.fill()
    }
  }
  g.restore()
}

export class Battlefield{
  constructor(project){
    this.project=project
    this.ranks=new Ranks(project)
    this.shots=new Map()
    this.hits=[]
    this.fallen=new Map()
  }
  point(id,x,y,launch=false){
    if(id<0){
      const base=this.ranks.centres.get(id)
      if(base)return {x:base.x-(launch?36:20),y:base.y-(launch?56:10)}
    }
    const p=this.ranks.actors.get(id)
    if(p?.x!=null)return {x:p.x,y:p.y-p.size*.48}
    if(x!=null){
      const [a,b]=this.project(x,y)
      return {x:a,y:b-8}
    }
  }
  update(state,land,ms){
    const actors=this.ranks.actors
    const next=new Map()
    for(const s of state.shots){
      const id=key(s),old=this.shots.get(id)
      if(!old){
        const p=actors.get(s[7])
        const to=this.point(s[8],s[2],s[3])
        aim(p,to.x,to.y+8,ms)
      }
      next.set(id,{s,from:old?.s[4]??0,start:old?.start??this.point(s[7],s[0],s[1],true)})
    }
    for(const [src,dst,kind,fall] of state.impacts){
      const from=this.point(src),to=this.point(dst)
      const attacker=actors.get(src),target=actors.get(dst)
      if(!kind&&to)aim(attacker,to.x,to.y+8,ms)
      if(fall&&target?.x!=null&&!this.fallen.has(dst)){
        this.fallen.set(dst,{...target,fell:ms+60})
      }
      if(target){
        target.hit=ms+85;target.before=target.unit?.[5]
      }
      const shot=this.shots.get(src)
      if(kind&&shot&&to)next.set('end'+src,{...shot,from:shot.s[4],end:to})
      if(to)this.hits.push({...to,from:kind?null:from,stone:kind===2||attacker?.k===5,fall,
        start:ms+85,duration:kind===2?550:fall?470:275})
    }
    this.shots=next
    this.ranks.update(state,land)
    // A revived soldier retains their id. Disappearance into fog never creates a casualty.
    for(const id of this.fallen.keys())if(this.ranks.actors.has(id))this.fallen.delete(id)
  }
  draw(g,ms,alpha,inside,layer,close){
    for(const [id,body] of this.fallen){
      const p=falling(body,ms)
      if(p.phase>=1){this.fallen.delete(id);continue}
      if(inside(p.x,p.y))layer(p.y-.5,()=>{
        g.save()
        g.globalAlpha=unit((1-p.phase)*4)
        shadow(g,p.x,p.y,p.size*.37,p.size*.09)
        paintFigure(g,p,p.x,p.y)
        g.restore()
      })
    }
    const actors=this.ranks.frame(ms,alpha,inside,close)
    for(const p of actors)if(!p.hero)layer(p.y,()=>{
      if(p.unit)drawUnit(g,p,ms)
      if(p.cart){
        shadow(g,p.x,p.y,13,3)
        paintFigure(g,p,p.x,p.y)
        flag(g,p.x-Math.cos(p.angle)*8,p.y-10,p.cart[1],ms)
      }
    })
    return actors
  }
  effects(g,ms,alpha){
    for(const {s,from,start,end} of this.shots.values()){
      if(end&&alpha>=1)continue
      missile(g,s,start,end??this.point(s[8],s[2],s[3]),mix(from,end?1:s[4],alpha))
    }
    this.hits=this.hits.filter(e=>ms<e.start+e.duration)
    for(const e of this.hits){
      const t=(ms-e.start)/e.duration
      if(t<0)continue
      if(e.from&&t<.62){
        const angle=Math.atan2(e.from.y-e.y,e.from.x-e.x)
        g.save();g.translate(e.x,e.y);g.rotate(angle);g.globalAlpha=1-t/.62
        g.beginPath();g.moveTo(4,-8);g.quadraticCurveTo(-5,0,5,9)
        g.strokeStyle='#fff3b1';g.lineWidth=2;g.stroke();g.restore()
      }
      burst(g,e,t)
    }
  }
}
