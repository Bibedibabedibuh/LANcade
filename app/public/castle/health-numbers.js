import {flightHeight,unitSize} from './units.js'

const lifetime=2210
const clamp=v=>Math.max(0,Math.min(1,v))

// One ordered stack per target. Even two changes in a single frame
// occupy distinct lines. The last row is closest to the sprite.
export class HealthNumbers{
 stacks=new Map()
 pending=new Map()
 update(tick,rows,previous,now,heroes=[]){
  if(this.tick===tick)return
  this.tick=tick

  const ids=new Set(heroes.map(h=>h.id))
  const changes=[]
  for(const row of rows??[]){
   const [id,damage,healing]=row
   if(ids.has(id)&&healing===1&&row[3]==null){
    const sum=this.pending.get(id)??{tick,count:0}
    this.pending.set(id,sum)
    if(++sum.count===10){changes.push([id,0,sum.count]);this.pending.delete(id)}
    if(damage)changes.push([id,damage,0])
   }else changes.push(row)
  }
  for(const [id,sum] of this.pending){
   if(!ids.has(id)){this.pending.delete(id);continue}
   if(tick-sum.tick>=100){changes.push([id,0,sum.count]);this.pending.delete(id)}
  }
  for(const [id,damage,healing,x,y] of changes){
   let stack=this.stacks.get(id)
   if(!stack||now-stack.latest>=stack.duration){
    stack={lines:[]}
    this.stacks.set(id,stack)
   }
   stack.latest=now
   stack.duration=ids.has(id)?1100:lifetime
   if(damage)stack.lines.push({start:now,text:'−'+damage,color:'#ff6461'})
   if(healing)stack.lines.push({start:now,text:'+'+healing,color:'#75ff93'})
   if(ids.has(id)&&stack.lines.length>3)stack.lines.splice(0,stack.lines.length-3)
   if(x!=null){
    const old=previous.get(id)??{}
    const size=unitSize(old,old.slot!=null?0:old.owner!=null?2:1)
    const lift=old.role==='air'?flightHeight:0
    stack.fallen={x,y:y-lift,ground:y,size,clearance:0}
   }else stack.fallen=null
  }
 }
 draw(c,view,now){
  if(!this.stacks.size)return
  const {depth,poses,scale,left,top,reduced}=view
  c.save()
  c.resetTransform()
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  c.strokeStyle='#110c0a'
  for(const [id,stack] of this.stacks){
   const p=stack.fallen??poses.get(id)
   if(!p||now-stack.latest>=stack.duration){
    this.stacks.delete(id)
    continue
   }
   const {lines}=stack
   while(lines.length&&now-lines[0].start>=stack.duration)lines.shift()
   const screen=depth?.project(p.x,p.ground)
   const k=screen?.k??scale
   const x=screen?.x??(p.x-left)*k
   const font=Math.max(16,Math.min(26,22*k))
   const base=(screen?.y??(p.ground-top)*k)-(p.ground-p.y+p.size+p.clearance)*k-font*.76
   if(x<-60||x>c.canvas.width+60||base<-font)continue
   const step=font*(id===null?.91:1.05)
   const slide=reduced.matches?0:1-clamp((now-stack.latest)/125)
   for(let i=0;i<lines.length;i++){
    const line=lines[i],rank=lines.length-1-i,age=now-line.start
    const rise=reduced.matches?0:5*clamp(age/1700)
    const y=base-rank*step-rise+(rank?step*.25*slide:0)
    if(y<-font||y>c.canvas.height+font)continue
    const size=font*(rank?18/22:1)
    c.font='700 '+size+'px Grenze,Georgia,serif'
    c.lineWidth=Math.max(3,size*.15)
    c.globalAlpha=clamp(age/120)*clamp((stack.duration-age)/600)*Math.max(.26,1-rank*.28)
    c.strokeText(line.text,x,y+1)
    c.fillStyle=line.color
    c.fillText(line.text,x,y)
   }
  }
  c.restore()
 }
}
