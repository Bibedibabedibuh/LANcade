import {ease,blend} from './motion.js'

const tau=Math.PI*2
const gold='#ffcb39',mint='#62ffe2',ice='#53ceff',rose='#ff5685',hot='#ff6725',white='#fffeed'
const palette=[[hot,gold],['#ff374a','#ffbd42'],['#158eff',mint],['#aa38fc','#ff86fa']]

// All emitters use simulation time and stable phase offsets. No random numbers
// are consumed during painting and no particles survive a change of race.
export function effects(c,now,{from,to,progress},reduced){
  const [outer,inner]=palette[from].map((col,i)=>blend(col,palette[to][i],progress))
  function line(a,b,x,y,width,color){
    c.strokeStyle=color;c.lineWidth=width
    c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke()
  }
  function arc(x,y,r,width,color,start=0,end=tau){
    c.strokeStyle=color;c.lineWidth=width
    c.beginPath();c.arc(x,y,r,start,end);c.stroke()
  }
  function glow(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color+'c0');g.addColorStop(.45,color+'48');g.addColorStop(1,color+'00')
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  }
  function spark(x,y,r,color){
    line(x-r,y,x+r,y,.8,color);line(x,y-r,x,y+r,.8,color)
    c.fillStyle=white;c.fillRect(x-.65,y-.65,1.3,1.3)
  }
  function jet(x,y,power,slot,me){
    if(power<.06)return
    const age=now+slot*7
    const size=(me?1:.66)*power
    const length=(reduced?14:24+Math.sin(age*1.23)*2+Math.cos(age*.78)*2)*size
    c.save()
    c.translate(x,y)
    const flame=me&&globalThis.lcPersonal?.flame
    const tint=flame===1?'#4ed4ff':flame===2?'#e961ff':outer
    glow(-2,6,6+size*10,tint)
    // The hot core stays attached to the nozzle. Outer flame trails behind.
    for(const [color,f,w] of [[tint,1,4],[flame?'#e4faff':inner,.74,3.2],[white,.48,1.8]]){
      const h=length*f,bend=h*.36
      c.fillStyle=color;c.beginPath();c.moveTo(-w,0)
      c.quadraticCurveTo(-w-1,h*.45,-bend,h)
      c.quadraticCurveTo(w+1,h*.44,w,0)
      c.fill()
    }
    if(!reduced&&me)for(let j=0;j<10;j++){
      const u=((age+j*11)%23)/23
      const x=-u*u*15+Math.sin(j*8)*u*9,y=length*(.4+u)
      line(x,y,x-2*u,y+3*(1-u),1.6-u,j%3?outer:inner)
    }
    c.restore()
  }
  function rush(p,me){
    const wind=p.wind>now
    const end=Math.max(p.drive,p.route,p.adrenaline,p.boost,p.wind,p.turbo)
    if(now<0||end<=now)return
    const col=wind?mint:p.drive>now||p.adrenaline>now?hot:p.route>now?ice:gold
    if(reduced){line(-27,0,-12,0,3,col);return}
    const strength=Math.min(1,(end-now)/10)
    c.save()
    c.globalAlpha*=strength
    glow(-14,0,18,col)
    for(let i=0;i<(me?7:3);i++){
      const u=((now+i*7)%17)/17,y=Math.sin(i*17+1)*12
      const x=-12-u*(me?45:24)
      const g=c.createLinearGradient(x-15,y,x,y)
      g.addColorStop(0,col+'00');g.addColorStop(1,col)
      line(x-15,y,x,y,.6+1.4*(1-u),g)
    }
    c.restore()
  }
  function shield(p){
    if(now<0||(!p.shield&&p.guard<=now))return
    // Keep the post-hit grace period distinct from an intact shield.
    if(!p.shield&&p.shieldPop){
      for(let i=0;i<4;i++)arc(0,0,20,1,mint+'aa',i*tau/4,i*tau/4+.34)
      return
    }
    const col=p.shield?ice:mint,r=p.ride?26:21
    c.save()
    if(!p.shield)c.globalAlpha*=Math.min(1,(p.guard-now)/12)
    arc(0,0,r,1,col+'ac')
    if(!reduced){
      const g=c.createRadialGradient(0,0,r*.56,0,0,r)
      g.addColorStop(0,col+'00');g.addColorStop(1,col+'55')
      c.fillStyle=g;c.fill()
      for(let j=0;j<3;j++){
        const a=now*.046+j*tau/3
        arc(0,0,r,1.35,white,a,a+.55)
      }
    }
    c.restore()
  }
  // Positions and ages come from the host, so dense coin rows can produce
  // several separate glints in one update without duplicating them next frame.
  function glitter(item,at,X,Y){
    const u=(now-at)/19
    if(u<0||u>=1)return
    const x=X(item.x),y=Y(item.y)
    c.save()
    c.globalAlpha*=1-u*u
    glow(x,y,10*(1-u)+2,gold)
    for(let i=0;i<(reduced?3:7);i++){
      const a=i*2.4+item.y*.71+at*.11
      const r=reduced?9:4+(9+i%3*4)*(1-(1-u)**3)
      spark(x+Math.cos(a)*r,y+Math.sin(a)*r,(1-u)*2+1,i%2?white:gold)
    }
    c.restore()
  }
  function pop(event,X,Y){
    const u=(now-event.at)/32
    if(u<0||u>=1)return
    const x=X(event.x),y=Y(event.y)
    c.save()
    c.globalAlpha*=(1-u)**1.4
    for(let i=0;i<(reduced?8:24);i++){
      const a=i*tau/(reduced?8:24)+event.at*.01
      const r=reduced?22:20+(10+i%6*4)*(1-(1-u)**3)
      const dx=x+Math.cos(a)*r,dy=y+Math.sin(a)*r+(reduced?0:u*u*17)
      const col=[ice,white,mint][i%3]
      if(i%3===0)arc(x,y,r,2.4*(1-u),col,a,a+.18*(1-u))
      else if(i%3===1)spark(dx,dy,3*(1-u),col)
      else{
        glow(dx,dy,6,ice)
        arc(dx,dy,1.5+u*2,1.1,col)
      }
    }
    c.restore()
  }
  function bursts(m,X,Y,floor,me){
    if(reduced)return
    for(const e of m.events){
      if(e.kind==='coin')continue // HUD flight only. World glitter uses the pickup position.
      const age=now-e.at,dust=e.kind==='dust'
      if(!me&&e.kind!=='impact'&&e.kind!=='wreck'&&!dust)continue
      const u=age/(dust?16:26)
      if(u<0||u>=1)continue
      const x=X(e.x),y=dust?floor-1:Y(e.y)
      const col=({pickup:mint,impact:hot,wreck:gold,arc:ice,boost:gold,draft:mint})[e.kind]
      c.save()
      c.globalAlpha*=(1-u*u)*(me?1:.54)
      if(dust){
        for(let i=0;i<8;i++){
          const dx=(i%2?-1:1)*(7+u*(8+i*3)*e.strength)
          const h=(4+i%3*3)*Math.sin(Math.PI*u)*e.strength
          const size=(1-u)*2+1
          c.fillStyle=i%2?'#9bbcdcbd':'#e0f6ff99'
          c.fillRect(x+dx,y-h-size,size*2,size)
        }
      }else{
        const hit=e.kind==='impact'||e.kind==='wreck'
        const r=12+ease(1-(1-u)**3)*22
        glow(x,y,Math.max(1,(1-u)*32),col)
        arc(x,y,r,2.7*(1-u),col)
        for(let i=0;i<12;i++){
          const angle=i*2.4+e.at*.1,b=Math.cos(angle),d=Math.sin(angle)
          const radius=r*(.55+(i%4)*.17)
          const a=x+b*radius,h=y+d*radius+(hit?32*u*u:0)
          if(e.kind==='wreck'&&i%3===0){
            c.save();c.translate(a,h);c.rotate(i+u*9)
            c.fillStyle='#19273f';c.fillRect(-3,-2,6,5)
            c.fillStyle=i%2?'#b9dfff':gold;c.fillRect(-2,-1,4,2)
            c.restore()
          }else if(hit)line(a,h,a-b*6,h-d*6,2*(1-u),i%2?gold:hot)
          else spark(a,h,2.6*(1-u),i%2?white:col)
        }
      }
      c.restore()
    }
  }
  return {line,arc,glow,spark,jet,rush,shield,glitter,pop,bursts}
}
