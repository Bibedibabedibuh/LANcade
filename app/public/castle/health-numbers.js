import {flightHeight,unitSize} from './units.js'

const lifetime=2210
// Fixed visual window from the first impact, even during sustained fire.
const burstMs=400
const clamp=v=>Math.max(0,Math.min(1,v))

// Preserve chronological order. In crowds, keep the latest local hit
// and fill the remaining visible slots with the newest other events.
export class HealthNumbers{
 stacks=new Map()
 pending=new Map()
 update(tick,rows,previous,now,heroes=[],owners,slot){
  if(this.tick===tick)return
  this.tick=tick

  const ids=new Set(heroes.map(h=>h.id))
  const changes=[]
  for(const [index,row] of (rows??[]).entries()){
   const [id,damage,healing]=row
   if(ids.has(id)&&healing===1&&row[3]==null){
    const sum=this.pending.get(id)??{tick,count:0}
    this.pending.set(id,sum)
    if(++sum.count===10){changes.push([id,0,sum.count]);this.pending.delete(id)}
    if(damage)changes.push([id,damage,0])
   }else changes.push([id,damage,healing,row[3],row[4],owners?.[index]])
  }
  for(const [id,sum] of this.pending){
   if(!ids.has(id)){this.pending.delete(id);continue}
   if(tick-sum.tick>=100){changes.push([id,0,sum.count]);this.pending.delete(id)}
  }
  for(const [id,damage,healing,x,y,owner] of changes){
   let stack=this.stacks.get(id)
   if(!stack||now-stack.latest>=stack.duration){
    stack={lines:[]}
    this.stacks.set(id,stack)
   }
   stack.latest=now
   stack.enemy ||= owner!=null||previous.get(id)?.role!=null
   stack.duration=ids.has(id)?1100:stack.crowded?900:lifetime
   const lines=stack.lines
   while(lines.length&&now-lines[0].start>=stack.duration)lines.shift()
   if(damage){
    const mine=owner!=null&&owner===slot
    const hit=lines.findLast(line=>line.damage&&now-line.start<burstMs)
    if(hit){
     hit.damage+=damage
     hit.text='−'+hit.damage
     hit.mine ||= mine
    }else lines.push({start:now,damage,text:'−'+damage,color:'#ff6461',mine})
   }
   if(healing)stack.lines.push({start:now,text:'+'+healing,color:'#75ff93'})
   if(ids.has(id)&&stack.lines.length>3)stack.lines.splice(0,stack.lines.length-3)
   while(stack.enemy&&lines.length>3){
    stack.crowded=true
    stack.duration=900
    const mine=lines.findLastIndex(line=>line.mine)
    const heal=lines.findLastIndex(line=>line.text.startsWith('+'))
    // Prefer the latest local hit and the latest heal alongside the newest value.
    lines.splice(lines.findIndex((_,i)=>i!==mine&&i!==heal),1)
   }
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
   const ground=screen?.y??(p.ground-top)*k
   const base=ground-(p.ground-p.y+p.size+p.clearance)*k-font*.76
   if(x<0||x>c.canvas.width||ground<0||base>c.canvas.height)continue
   const step=font*(id===null?.91:1.05)
   const below=base-(lines.length-1)*step<font+5
   const bottom=below?ground+font+step*(lines.length-1):base
   const offset=Math.min(0,c.canvas.height-font-bottom)
   const slide=reduced.matches?0:1-clamp((now-stack.latest)/125)
   for(let i=0;i<lines.length;i++){
    const line=lines[i],rank=lines.length-1-i,age=now-line.start
    const rise=reduced.matches?0:5*clamp(age/1700)
    const y=bottom+offset-rank*step-rise+(rank?step*.25*slide:0)
    if(y<-font||y>c.canvas.height+font)continue
    const size=font*(rank?18/22:1)
    c.font='700 '+size+'px Grenze,Georgia,serif'
    c.lineWidth=Math.max(3,size*.15)
    c.globalAlpha=clamp(age/120)*clamp((stack.duration-age)/600)*(line.mine?1:Math.max(.26,1-rank*.28))
    const half=(c.measureText?.(line.text).width??size*line.text.length)/2
    const margin=half+size*.7
    const center=Math.max(margin,Math.min(c.canvas.width-margin,x))
    c.strokeText(line.text,center,y+1)
    c.fillStyle=line.color
    c.fillText(line.text,center,y)
    if(line.mine){
     const px=center-half-size*.38
     c.beginPath()
     c.moveTo(px-size*.16,y-size*.22);c.lineTo(px+size*.1,y);c.lineTo(px-size*.16,y+size*.22)
     c.closePath();c.stroke();c.fillStyle='#fff4bc';c.fill()
    }
   }
  }
  c.restore()
 }
}
