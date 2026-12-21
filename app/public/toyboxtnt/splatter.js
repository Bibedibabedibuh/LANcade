import {prop} from './effects.js'
import {DX,DY} from './rules.js'

// Deterministic cosmetic particles keep the same landing spots after a reconnect.
const tau=Math.PI*2
const rand=n=>{const x=Math.sin(n*17.712+3.1)*43658.54;return x-Math.floor(x)}
const pieces=['eye','eye','bone','bone','bone','bone','coil','heart','chip']
function pool(c,s,e,seed,age,full){
  // Leave the tops of intact crates and posts clear.
  c.beginPath()
  for(let y=Math.max(0,Math.round(e.y)-2);y<=Math.min(s.h-1,Math.round(e.y)+2);y++){
    for(let x=Math.max(0,Math.round(e.x)-2);x<=Math.min(s.w-1,Math.round(e.x)+2);x++){
      if(s.grid[y*s.w+x]==='.')c.rect(x-e.x-.5,y-e.y-.5,1,1)
    }
  }
  c.clip()
  const growth=full?Math.min(1,.17+age*2.15):.65
  c.scale(growth,growth)
  prop(c,'scorch',0,0,2.1,seed)
  prop(c,'spray',0,0,3.55,seed*.45)
  prop(c,'pool',0,0,1.93,seed*.23)
  if(full){
    prop(c,'spray',-.48,.26,1.63,seed)
    for(let i=0;i<15;i++){
      const a=i*2.4+seed,r=.74+rand(i+seed)*1.12
      prop(c,'drop',Math.cos(a)*r,Math.sin(a)*r,.08+rand(seed-i)*.18,a-Math.PI/2)
    }
  }
}
function walls(c,s,e,age,full){
  for(const [d,k] of e.walls.entries()){
    if(k<0||!'+#E'.includes(s.grid[k]))continue
    const x=k%s.w-e.x,y=Math.floor(k/s.w)-e.y
    const t=Math.max(0,age-.06*Math.hypot(x,y))
    if(!t)continue
    c.save()
    c.translate(x-DX[d]*.23,y-DY[d]*.23)
    prop(c,'spray',0,0,full ? .78 : .52,d*.83)
    if(full){
      c.scale(1,Math.min(1,.22+t*2))
      prop(c,'drip',0,.085,.58)
    }
    c.restore()
  }
}
function fragments(c,seed,age,violent,full){
  const count=violent?(full?138:8):full?22:5
  for(let i=0;i<count;i++){
    const a=rand(i+seed)*tau,duration=.37+rand(i*3+seed)*.67,t=Math.min(age/duration,1)
    if(t>=1&&i>8)continue
    const r=(.43+rand(i+seed+8)*(i>8?2.54:1.55))*(1-(1-t)**2)
    const x=Math.cos(a)*r,y=Math.sin(a)*r*.81
    const bounce=t<.68?Math.sin(t/.68*Math.PI):.23*Math.sin((t-.68)/.32*Math.PI)
    const z=full?bounce*(.35+duration*.88):0
    const angle=a+t*(5+i%8)
    if(i<9){
      c.fillStyle='#28080677';c.beginPath()
      c.ellipse(x,y+.08,.16,.07,0,0,tau);c.fill()
    }
    if(!violent||i===8||i>8&&i%6===0){
      prop(c,i%2?'plank':'chip',x,y-z,.14+.18*rand(i),angle)
    }else if(i<8){
      prop(c,pieces[i],x,y-z,[.33,.33,.41,.42,.45,.36,.78,.51][i],angle)
    }else{
      prop(c,'drop',x,y-z,(.07+rand(i)*.15)*(1+z*.5),a-Math.PI/2)
    }
  }
}
export function spill(c,s,e,age,gore,full,stage){
  const seed=e.k*19+e.slot*33,violent=gore&&e.blast
  c.save();c.translate(e.x+.5,e.y+.5)
  if(violent&&stage===0)pool(c,s,e,seed,age,full)
  if(violent&&stage===1)walls(c,s,e,age,full)
  if(stage===2){
    fragments(c,seed,age,violent,full)
    if(e.own&&age>.32&&age<1.6){
      c.rotate(-.08)
      c.beginPath();c.roundRect(-.76,-.88,1.52,.46,.085)
      c.lineWidth=.045;c.strokeStyle='#6d3612';c.stroke()
      const wood=c.createLinearGradient(0,-.88,0,-.42)
      wood.addColorStop(0,'#fff0c7');wood.addColorStop(1,'#e7a65a')
      c.fillStyle=wood;c.fill()
      c.textAlign='center';c.fillStyle='#4d200e';c.font='900 .26px Georgia';c.fillText('Lief doch.',0,-.56)
    }
  }
  c.restore()
}
