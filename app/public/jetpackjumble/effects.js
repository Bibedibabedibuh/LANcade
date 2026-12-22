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
    glow(-2,6,6+size*10,outer)
    // The hot core stays attached to the nozzle. Outer flame trails behind.
    for(const [color,f,w] of [[outer,1,4],[inner,.74,3.2],[white,.48,1.8]]){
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
    if(now<0||(!wind&&p.boost<=now))return
    const col=wind?mint:gold
    if(reduced){line(-27,0,-12,0,3,col);return}
    const strength=Math.min(1,Math.max(p.boost-now,p.wind-now)/10)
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
  function bursts(m,X,Y,floor,me){
    if(reduced)return
    for(const e of m.events){
      const age=now-e.at,dust=e.kind==='dust',coin=e.kind==='coin'
      if(!me&&e.kind!=='impact'&&e.kind!=='wreck'&&!dust)continue
      const u=age/(dust?16:coin?17:26)
      if(u<0||u>=1)continue
      const x=X(e.x),y=dust?floor-1:Y(e.y)
      const col=({pickup:mint,coin:gold,impact:hot,wreck:gold,arc:ice,boost:gold,draft:mint})[e.kind]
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
        const r=(coin?7:12)+ease(1-(1-u)**3)*(coin?12:22)
        glow(x,y,Math.max(1,(1-u)*(coin?16:32)),col)
        if(!coin)arc(x,y,r,2.7*(1-u),col)
        for(let i=0;i<(coin?6:12);i++){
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
  return {line,arc,glow,spark,jet,rush,shield,bursts}
}
