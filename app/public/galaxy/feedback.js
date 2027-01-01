import {W,H,pilotColor,upgradeName,upgradeValue,upgradeLimit} from './rules.js'
import {rect,glow} from './art.js'
import {jets,rollX} from './hulls.js'
import {hudBox,label} from './pixels.js'

const gold='#ffbe50',mint='#70ffc3',ice='#f2fbff'
function spark(c,x,y,size,color){
  x=Math.round(x);y=Math.round(y)
  glow(c,x,y,size*2,color)
  const n=Math.round(size)
  rect(c,x-n,y,2*n+1,1,ice)
  rect(c,x,y-n,1,2*n+1,ice)
  rect(c,x-1,y-1,3,3,'#ffffff')
}
export function installed(c,p,w,{slot,level,t}){
  const color=slot===5?'#56eaff':gold
  const size=3+4*Math.sin(t*5.7)
  c.save()
  c.globalAlpha=Math.min(1,(.55-t)*4)
  const drone=w.trail[level-1]
  if(slot===3&&drone)spark(c,drone.x,drone.y,size,mint)
  else if(slot===5)spark(c,p.x,p.y,size*1.6,color)
  else{
    const [x,y]=[[jets[p.ship],12],[6,-10],[3,12],[0,6],[12,1]][slot]
    for(const d of [-1,1])spark(c,p.x+rollX(x*d,y,p.bank||0),p.y+y,size,color)
  }
  c.restore()
}
export function upgradeHintText(w){
  const {slot,points,recovered,weapon}=w.hint
  if(points)return 'VOLLAUSBAU +'+points
  const base=slot===1?1:0
  const level=upgradeValue(w,slot)+base,total=upgradeLimit(slot)+base
  const name=upgradeName(w,slot).toUpperCase()
  if(!recovered&&!weapon&&level>=total)return name+' · MAX'
  const prefix=recovered?'GEBORGEN · ':weapon?'WAFFE +1 · ':''
  return prefix+name+' '+(recovered||weapon?level:level+1)+'/'+total
}
export function upgradeHint(c,w,x,disabled=false){
  const {t,recovered,weapon}=w.hint
  const color=recovered||weapon?mint:disabled?'#c8cbd0':gold
  const text=upgradeHintText(w)
  const width=text.length*6.4+14
  x=Math.max(width/2+13,Math.min(W-width/2-13,x))
  c.save()
  c.globalAlpha=Math.min(1,(1.25-t)*4)
  hudBox(c,x-width/2,321,width,16,'#071323ee')
  hudBox(c,x-width/2,336,width,1,color)
  label(c,text,x,333,color,10,'center')
  c.restore()
}
export function salvageLabel(c,item,w){
  const text=upgradeName(w,item.slot).toUpperCase()+' '+Math.ceil(item.left)+'s'
  const width=text.length*4.4+4
  const color=item.left<2?gold:mint
  hudBox(c,item.x-width/2,item.y+11,width,12,'#071323ea')
  label(c,text,item.x,item.y+20,color,8,'center',4.4)
}
export function attackFlight(c,p,rows,flight,sending,dx){
  const other=rows.find(a=>a.slot===flight.slot)
  if(!other)return
  const color=pilotColor(sending?p:other)
  const edgeX=Math.max(15-dx,Math.min(W-15-dx,other.x))
  const edgeY=flight.ahead?0:H-18
  const ship=sending?flight:p
  const t=flight.t
  // Arc into the visible playfield when both endpoints are under the HUD.
  const bow=flight.ahead?Math.max(0,116-ship.y*.58):-Math.max(0,80-(H-ship.y)*.55)
  // The receiving end converges on the moving pilot, even during a jump.
  for(let i=12;i>=0;i--){
    const u=t-i*.014
    if(u<0)continue
    const r=sending?u:1-u
    const x=Math.round(ship.x+(edgeX-ship.x)*r+Math.sin(Math.PI*r)*(ship.x>W/2?-27:27))
    const y=Math.round(ship.y+(edgeY-ship.y)*r+bow*Math.sin(Math.PI*r))
    if(i===0){
      glow(c,x,y,17,color)
      rect(c,x-4,y-3,9,7,color)
      rect(c,x-3,y-4,7,9,color)
      spark(c,x,y,6,color)
    }else{
      const n=1+Math.floor((12-i)/4)
      rect(c,x-n,y-n,2*n,2*n,color)
    }
  }
}
export function scrap(c,id,x,y,time){
  const spin=time*5+id
  glow(c,x,y,12,'#f34c2688')
  for(let i=1;i<=5;i++)rect(c,x+Math.round(3*Math.sin(spin+i))-1,y-3*i,2,2,i<3?gold:'#a85035')
  c.save()
  c.translate(x,y)
  c.rotate(Math.round(spin*4)*Math.PI/12)
  rect(c,-6,-5,12,10,'#311e25')
  rect(c,-4,-7,8,14,'#5d3839')
  rect(c,-5,-4,9,8,'#976652')
  rect(c,-4,-5,6,2,'#ffb750')
  rect(c,-3,-2,7,5,'#342b36')
  rect(c,-2,-1,6,2,'#ff6432')
  rect(c,1,-1,2,2,'#fff2a1')
  rect(c,-5,2,3,3,'#c7a28a')
  c.restore()
}
