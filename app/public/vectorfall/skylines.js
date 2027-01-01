import {mix} from './rules.js'

// Rasterised once at scene creation. Coordinates are cylindrical sky pixels
// with the optical horizon near y=250. No images or network requests.
const {sin,cos,PI}=Math
export function skyline(c,sector){
  let seq=0
  const rand=()=>mix(4021+sector,seq++)/4294967296
  function fill(color,x=0,y=0,w=1024,h=512){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function poly(color,...p){
    c.fillStyle=color;c.beginPath();c.moveTo(...p[0])
    for(let i=1;i<p.length;i++)c.lineTo(...p[i])
    c.closePath();c.fill()
  }
  function grad(y,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h)
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
    return g
  }
  function disk(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,PI*2);c.fill()
  }
  function glow(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
    fill(g,x-r,y-r,r*2,r*2)
  }
  function stars(n){
    for(let i=0;i<n;i++){
      const x=rand()*1024,y=rand()*345,r=rand()
      fill(r>.94?'#f7faff':'#b8ceff88',x,y,.4+r,.4+r)
      if(r>.985)glow(x,y,6,'#afd6ff84')
    }
  }
  function range(y,amp,color,step){
    const p=[[0,512]]
    for(let x=0;x<=1024;x+=step){
      const h=y+amp*(sin(x*.033+y)*.44+cos(x*.079+y*.1)*.25+rand()*.31)
      p.push([x,h])
    }
    poly(color,...p,[1024,512])
  }
  if(sector===3){
    fill(grad(45,217,'#030d38','#112a63','#2c579d','#f69bad','#fff1ab'))
    stars(660)
    c.globalCompositeOperation='screen'
    for(let i=0;i<2;i++){
      const g=grad(0,96,'#8e35e000','#a954ec38','#16ffaa59','#65ffd7ac','#2cedfa00')
      for(let x=0;x<1024;x++){
        const y=125+i*26+sin(x*.019+i)*20+sin(x*.043+i*3)*6+22*sin(x*.009)
        c.globalAlpha=.38+rand()*.25+.28*cos(x*.21)
        c.setTransform(1,0,-.22,.78+.17*sin(x*.04),x,y-69)
        fill(g,0,0,1.3,96)
      }
    }
    c.resetTransform();c.globalAlpha=1;c.globalCompositeOperation='source-over'
    range(223,35,'#b586b0',8);range(236,39,'#687caf',8)
    range(251,27,'#356ca5',4);range(263,21,'#275278',4)
    glow(552,230,75,'#ffd7afbc')
  }else if(sector===4){
    fill(grad(68,258,'#36e9fa','#078eac','#075578','#053451','#042441'))
    for(let i=0;i<215;i++){
      const x=rand()*1100,w=1+rand()*22
      poly(grad(70,196,'#cfffff38','#45eaff00'),[x,66],[x+w,66],[x-85+2*w,285],[x-87,285])
    }
    for(let i=0;i<1300;i++){
      const x=rand()*1024,y=48+rand()*70+sin(x*.045)*9
      fill('#baffff54',x,y,rand()*13,.5+rand())
    }
    for(let i=0;i<4;i++){
      const x=120+238*i,y=150+rand()*28
      for(let j=0;j<68;j++){
        const u=rand()*88,v=y+sin(u*.064)*9+rand()*19
        poly(j%3?'#154965':'#8bd3df',[x+u,v],[x+u+4,v-1],[x+u+3,v+1])
      }
    }
    // Silhouettes at different depths above the pressure shell.
    for(const [x,y,r] of [[420,131,31],[623,157,39],[562,126,17],[774,169,22],[249,167,43]]){
      c.save();c.translate(x,y);c.scale(r,r);c.rotate(.21*sin(x))
      c.fillStyle='#063654';c.beginPath()
      c.moveTo(-1,-.34)
      c.bezierCurveTo(-.53,-.25,-.21,-.19,-.12,-.29)
      c.quadraticCurveTo(.04,-.42,.19,-.22)
      c.quadraticCurveTo(.39,-.16,1,-.44)
      c.bezierCurveTo(.62,.02,.28,.05,.05,.28)
      c.quadraticCurveTo(-.07,.43,-.55,.84)
      c.lineTo(-.035,.21);c.quadraticCurveTo(-.57,.14,-1,-.34)
      c.fill();c.restore()
    }
    range(270,32,'#06314c',8);range(290,27,'#042037',8)
  }else if(sector===5){
    fill(grad(48,220,'#543b63','#bf6063','#fa8043','#ffcc7b','#f49d50'))
    for(let i=0;i<250;i++){
      const x=rand()*1024,y=78+rand()*130,w=rand()*145
      poly(i%2?'#ffcd9442':'#cf545433',[x,y],[x+w*.49,y-rand()*5],[x+w,y-3],[x+w*.3,y+1])
    }
    glow(593,191,111,'#fff484d9');disk(593,191,20,'#fff8c4')
    for(let j=0;j<3;j++){
      const color=['#f6955c','#d9744d','#a64f3b'][j]
      for(let x=-32;x<1060;x+=27+rand()*42){
        const y=212+19*j-rand()*33,w=12+rand()*44
        poly(color,[x-38,310],[x-10,y+24],[x,y+18],[x+4,y],[x+w,y+2],[x+w+5,y+24],[x+w+29,310])
        poly('#ffe1a634',[x+4,y],[x+9,y],[x+5,y+18],[x-5,y+23],[x,y+15])
        fill('#612f3d37',x+3,y+6,w,2)
      }
      range(231+18*j,24,color,8)
    }
    fill(grad(210,105,'#ffb46400','#ffab6593','#793931'),0,210,1024,302)
  }else if(sector===6){
    fill('#03061a');glow(384,163,231,'#37245f7e');stars(1650)
    const x=789,y=351,r=232
    glow(x,y,r+39,'#5597ff');c.shadowColor='#4697ff';c.shadowBlur=15
    disk(x,y,r+4,'#47a3ff');c.shadowBlur=0;disk(x,y,r+1.6,'#e1ffff')
    const ocean=c.createRadialGradient(x,y,0,x,y,r)
    ;['#081434','#083782','#1573c7','#70ceff'].forEach((col,i)=>ocean.addColorStop([0,.66,.94,1][i],col))
    disk(x,y,r,ocean);c.save();c.clip()
    c.translate(x,y);c.rotate(-.53)
    // Curved fronts, coastal shelves and fine vapour ridges follow the limb.
    for(let i=0;i<131;i++){
      const u=rand()*460-235,v=rand()*270-246
      const cloud=i%4!==0,scale=cloud?1:1.75,phase=rand()*6.28
      c.fillStyle=cloud?'#def6ff68':'#3e907a7a'
      for(let j=0;j<20;j++){
        const a=rand()*69,b=sin(a*.12+phase)*4+sin(a*.05+phase)*5+rand()*6
        const l=u+a,h=v+b+l*l*.0014
        c.beginPath();c.ellipse(l,h,(1.6+rand()*5)*scale,(.65+rand()*1.8)*scale,l*.003,0,PI*2);c.fill()
      }
    }
    fill(grad(-177,240,'#00062700','#03051add'),-250,-177,500,500);c.restore()
  }else{
    fill(grad(59,228,'#387987','#84b8ae','#ffe7a7','#dde7b2','#798d84'))
    glow(466,169,108,'#fff4bf');disk(466,169,11,'#fffee0')
    for(let i=0;i<4;i++){
      const color=['#94b2a1','#668f81','#46786b','#244f4c'][i]
      const y=182+i*21
      range(y,53,color,8)
      for(let j=0;j<450;j++){
        const x=rand()*1024,h=y+26*sin(x*.033+y)+12*cos(x*.079+y*.1)+rand()*13
        disk(x,h,rand()*4+1,color)
        poly(color,[x-4,h+1],[x,h-12*rand()],[x+5,h+2])
      }
      fill(grad(y-27,93,'#c0f5e000','#b9ceaa55'),0,y-27,1024,220)
    }
  }
}
