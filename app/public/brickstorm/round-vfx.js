import {FEVER_MS,CHANCE_MS,COMEBACK_MS,RISE_INTERVAL,RISE_MS} from './pieces.js'
import {W,H,S,hash,clamp,line,shape,glow,star,sides,fringe,chevron} from './vfx-art.js'

// Live inside the well, behind the active piece and its landing outline.
// Simulation time keeps both sides of the duel in sync even at bot speed.
function flame(g,x,y,h,sway,color){
  g.beginPath()
  g.moveTo(x,y+10)
  g.bezierCurveTo(x-19,y,x+sway-16,y-h*.54,x+sway-3,y-h)
  g.bezierCurveTo(x+sway-6,y-h*.54,x+12,y-h*.5,x+9,y-h*.24)
  g.quadraticCurveTo(x+15,y-h*.35,x+17,y-h*.52)
  g.bezierCurveTo(x+18,y-h*.22,x+16,y+5,x,y+10)
  g.fillStyle=color
  g.fill()
}
function fever(g,t,h){
  sides(g,()=>{
    fringe(g,'#fb303c',25)
    glow(g,4,h-16,95,'#fb3219')
    for(let i=0;i<6;i++){
      const y=h+24-(i*124+t*104)%744
      if(y<0)continue
      const a=i*4+t*6
      const length=62+19*Math.sin(a)
      const sway=7+6*Math.cos(a)
      glow(g,5,y-15,37,'#ff630e')
      flame(g,4,y,length,sway,'#ff381ed9')
      flame(g,0,y,length*.72,sway*.7,'#ff9b0c')
      flame(g,-6,y,length*.44,sway*.55,'#fff7ad')
    }
    for(let i=0;i<21;i++){
      const u=(hash(i)+t*(.24+hash(i+1)*.19))%1
      const x=6+hash(23+i)*29+4*Math.sin(u*19+i)
      const y=h-u*h,r=1+hash(i+6)*2
      if(i%5===0)star(g,x,y,r*2.7,'#fffcae')
      else shape(g,i%2?'#ff8b38':'#ffeb6d',x-r,y,x+1,y-4*r,x+r,y,x,y+r)
    }
  })
}

// Two feathered emblems mark the rescue window. On success they take off
// from the playable floor, even when several solid rows have already risen.
function wing(g,y,open){
  g.save()
  g.translate(12,y)
  glow(g,0,0,52,'#00edbc')
  g.rotate(-open*.35)
  for(let i=0;i<4;i++){
    const x=17+i*7,d=-46+i*17
    shape(g,'#064953',-6,16,x+2,d-2,x-1,d+13,1,22)
    shape(g,i%2?'#55ffc5':'#acfff2',-3,16,x,d,x-3,d+12,1,19)
    line(g,'#ffffff',1.6,0,16,x-2,d+4)
  }
  g.restore()
  star(g,14,y+16,12,'#fcfff5')
}
function comeback(g,p,h,motion){
  const success=!!p.anim.comeback
  const u=success?1-p.anim.comeback/COMEBACK_MS:1-p.chance.ms/CHANCE_MS
  const t=motion?clamp(u):.4
  const lift=success?1-(1-t)**2:0
  if(success)g.globalAlpha*=clamp((1-t)*4)
  const base=h-2*S
  sides(g,()=>{
    const y=success?h-42-lift*(h-82):Math.min(h-40,H*.56)+7*Math.sin(t*21)
    const water=g.createLinearGradient(0,base,0,h)
    water.addColorStop(0,'#52ffd541')
    water.addColorStop(1,'#00edac08')
    g.fillStyle=water;g.fillRect(0,base,W/2,2*S)
    line(g,'#53ffce',3,2,h-5,2,base+11,13,base,44,base)
    line(g,'#cefff5',2,3,h-S,16,h-S)
    if(success){
      const tail=g.createLinearGradient(0,y,0,y+215)
      tail.addColorStop(0,'#affff4');tail.addColorStop(1,'#00ff9e00')
      g.fillStyle=tail;g.fillRect(5,y+14,4,208)
      for(let i=0;i<20;i++){
        const a=(hash(i)+t*1.6)%1
        star(g,10+hash(i+12)*47,y+200*a,6*(1-a),'#abfff1')
      }
    }else{
      const x=6+9*Math.sin(t*15)**2
      line(g,'#5dffd4',2,4,base,4,base-85)
      star(g,5,base-85*(t*5%1),x*.7,'#edffff')
    }
    wing(g,y,lift)
    if(!success)for(let i=0;i<2;i++){
      const cy=y+40+i*17
      const lit=i<p.chance.rows
      shape(g,'#072c37',14,cy-9,23,cy,14,cy+9,5,cy)
      shape(g,lit?'#83ffe2':'#166a6d',14,cy-6,20,cy,14,cy+6,8,cy)
    }
  })
}

function finale(g,t,compact){
  const wave=(1+Math.sin(t*2.8))/2
  sides(g,()=>{
    glow(g,15,14,87,'#873dfa')
    line(g,'#ffe27c',2,2,115,2,45,13,34,32,34,46,3,100,3)
    line(g,'#bc7eff',2,6,93,6,51,19,38,34,38,49,7,76,7)
    if(!compact){
      // A laurel with a travelling gold reflection on each side.
      for(let i=0;i<8;i++){
        const y=53+i*13,x=7+(7-i)*.8
        shape(g,i%2?'#f4ae39':'#ffe38b',4,y+11,x+7,y-6,x+5,y+4,4,y+15)
        line(g,'#fff3b7',1,5,y+10,x+6,y-4)
      }
      star(g,6,44+(t*43%117+117)%117,8,'#ffffe4')
      line(g,'#ffcf6a',2,2,H-76,2,H-23,23,H-2,66,H-2)
      line(g,'#c098ff',2,6,H-52,6,H-25,25,H-6,43,H-6)
      star(g,13,H-13,7+wave*3,'#ffea94')
    }
    g.save()
    g.translate(22,20)
    if(compact)g.scale(.83,.83)
    glow(g,0,0,27,'#ffa016')
    shape(g,'#602e4b',-20,-10,-8,-3,0,-16,8,-3,20,-10,14,12,-14,12)
    shape(g,'#ffd259',-18,-8,-7,0,0,-14,7,0,18,-8,12,8,-12,8)
    shape(g,'#fff49c',-18,-8,-7,0,0,-14,0,5,-12,8)
    line(g,'#fff4bf',3,-12,10,12,10)
    shape(g,'#ad45f6',0,-5,4,1,0,6,-4,1)
    star(g,0,-13,4+4*wave,'#ffffff')
    g.restore()
  })
}

function sudden(g,p,h,motion,compact){
  const t=motion?clamp(1-p.riseIn/RISE_INTERVAL):.67
  const impact=p.rise?.solid&&motion
  const pulse=impact?1:t*t
  const y=Math.min(H-3,h)
  const haze=g.createLinearGradient(0,y-54,0,y+8)
  haze.addColorStop(0,'#ff103800');haze.addColorStop(1,'#ff103877')
  g.fillStyle=haze;g.fillRect(0,y-54,W,62)
  // Two warning rails converge exactly as the floor moves.
  line(g,'#510d29',7,0,y,W,y)
  line(g,'#f53047',4,0,y,W,y)
  sides(g,()=>{
    const end=W*t/2
    line(g,'#fff5b9',2.5,0,y,end,y)
    glow(g,end,y,15+12*pulse,'#ff4420')
    star(g,end,y,8,'#fffcec')
    glow(g,6,y,54+55*pulse,'#ff1541')
    if(!compact){
      fringe(g,'#fc1238',18)
      for(let i=0;i<3;i++){
        const top=y-174-i*195
        if(top<60)break
        line(g,'#ff334d',2,1,top+42,7,top+36,7,top-36,1,top-42)
        for(let j=0;j<3;j++)chevron(g,15,top+15-j*15,8,j<=t*3?'#ff7b76':'#b21e42',-1)
      }
    }
    for(let i=0;i<3;i++){
      const cy=y-19-i*16
      const hot=t*3>=i||impact
      chevron(g,16,cy,13,'#580524',-1)
      chevron(g,16,cy,10,hot?'#ffef9a':'#e92847',-1)
    }
    if(impact)for(let i=0;i<16;i++){
      const flight=1-p.rise.time/RISE_MS
      const x=hash(i)*W/2,dy=hash(i+2)*67*flight
      line(g,i%2?'#ff845f':'#fff3ae',2,x,y-dy,x+3,y-dy*.7)
    }
  })
}

export function drawRoundEffects(g,p,motion,rise,full=true){
  const duel=p.finalTime!=null,death=p.riseIn!=null
  const rescue=p.chance||p.anim.comeback
  if(!duel&&!death&&!rescue&&!p.fever)return
  const h=H-S*(p.floor-(p.rise?.solid?rise:0))
  const busy=!full||p.chaos||p.anchor||p.reflect||Object.keys(p.effects).some(k=>k!=='Schutz')
  g.save()
  g.scale(g.canvas.width/W,g.canvas.height/H)
  g.lineJoin=g.lineCap='round'
  if(p.fever){
    const t=motion?(FEVER_MS-p.fever)/1000:1.2
    g.globalAlpha=(busy||rescue||death ? .45 : 1)*(motion?clamp(p.fever/420):1)
    fever(g,t,h)
  }
  if(duel){
    g.globalAlpha=busy ? .68 : 1
    finale(g,motion?p.finalTime/1000:0,busy||death||p.fever||rescue)
  }
  if(death){
    g.globalAlpha=1
    sudden(g,p,h,motion,busy||rescue||p.fever)
  }
  if(rescue){
    g.globalAlpha=1
    comeback(g,p,h,motion)
  }
  g.restore()
}
