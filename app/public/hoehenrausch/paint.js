import {at,absent,available,remaining,WINDOW,SPRING_HALF,wrap,delta,GOAL} from './rules.js'
const ink='#0b1b25',cream='#fff9dc',mint='#62ffe2',gold='#ffd276',red='#ff7652'
const palette=['#ff7155','#65e8ff','#ff9cca','#b8a2ff','#ffda4c','#a8f663','#ff995c','#fcfbf2','#51efcb','#deb583','#c2b9ff','#ebff83']
export const symbols=['●','▲','✦','■','◆','✚','⬟','○','»','✖','▼','=']
export const color=p=>parent.PARTY.playerColor(p.id)||palette[p.avatar]||palette[p.slot]||gold
const brass=['#fff5b4','#efad48','#99521d','#ffdf85','#88411a']
const green=['#58c2b8','#125a5a','#092c36']
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))

export function painter(canvas){
  const c=canvas.getContext('2d')
  function shade(y,h,stops=brass){
    const g=c.createLinearGradient(0,y,0,y+h)
    stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s))
    return g
  }
  function fill(bg,edge,w){
    if(bg){c.fillStyle=bg;c.fill()}
    if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
  }
  function box(x,y,w,h,r,bg,edge,l=2){
    c.beginPath();c.roundRect(x,y,w,h,r);fill(bg,edge,l)
  }
  function dot(x,y,r,bg,edge,w=2){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);fill(bg,edge,w)
  }
  function line(points,col,w=2){
    c.beginPath()
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    fill(null,col,w)
  }
  function text(str,x,y,size,col=cream){
    c.font='bold '+size+'px Barlow, sans-serif'
    c.textAlign='center';c.fillStyle=col;c.fillText(str,x,y)
  }
  function tag(str,x,y,col=cream,size=20){
    c.font='bold '+size+'px Barlow, sans-serif'
    const w=16+c.measureText(str).width
    box(x-w/2,y-size,w,size+8,7,'#071c22ef',col,1.3)
    text(str,x,y+1,size,col)
  }
  function robot(p,x,y,t,me,scale=1,still=false,label='DU'){
    c.save();c.translate(x,y);c.scale(scale,scale)
    const col=color(p),edge=me?cream:ink,v=still?0:p.vy
    const bob=still?0:Math.sin(t*.25+p.slot)*2
    const squash=still||t<p.launch?0:clamp(1-(t-p.launch)/7,0,1)
    c.scale(1+squash*.13,1-squash*.15)
    c.rotate(clamp(p.vx*.028,-.2,.2))
    const metal=shade(-51,34)
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1)
      const foot=-4+sign*bob
      line([8,-16,11,foot,17,foot],edge,10)
      line([8,-16,11,foot,17,foot],gold,6)
      const hand=-28+clamp(v,-12,10)+sign*bob
      line([12,-21,28,hand],edge,8)
      line([12,-21,28,hand],gold,4)
      dot(29,hand,5.5,col,edge,2.4)
      c.restore()
    }
    box(-14,-29,28,21,6,shade(-29,21),edge,me?4:2)
    box(-10,-21,20,10,3,col)
    dot(0,-16,4,gold,ink,1.5)
    line([0,-48,0,-59+bob],gold,4)
    dot(0,-60+bob,5.5,col,edge)
    box(-22,-50,44,28,11,metal,edge,me?4:2)
    box(-19,-47,38,22,9,col)
    box(-16,-42,32,15,7,ink)
    line([-10,-45,-1,-45],cream,2)
    for(const sign of [-1,1]){
      dot(sign*22,-34,5,metal,ink,1.4)
      box(sign*7-2+p.vx*.26,-39,4.6,t>=0&&(t+p.slot*41)%202<4?2:9,2,cream)
    }
    if(p.slot%3===1)box(-12,-54,24,7,3,metal,ink,1.5)
    if(p.slot%3===2)line([-9,-50,-15,-57,0,-52,15,-57,9,-50],gold,3)
    if(me){
      tag(label,0,-82,cream,17)
      line([-5,-70,0,-66,5,-70],cream,3)
      if(v<0)for(const d of [-1,1]){
        line([41*d,-52,41*d,-16],cream,2)
        line([47*d,-65,47*d,-37],cream,2)
      }
    }else{
      const k=x>603?-43:43
      dot(k,-34,13,ink)
      text(symbols[p.slot],k,-27,20,col)
    }
    c.restore()
  }
  function pad(a,t,x,y,reduced,contrast,viewer){
    const spring=a.kind==='spring',rail=a.kind==='rail',glass=a.kind==='glass'
    const lit=available(a,t,viewer),r=a.w*30,age=t-(a.hit??-1000),crack=t-(a.crack??-1000)
    const hot=glass&&crack>=0&&crack<27
    const accent=glass?red:rail?gold:lit?mint:spring?gold:cream
    c.save();c.translate(x,y)
    if(absent(a,t)){
      if(!reduced&&crack<56){
        const f=crack-27
        c.globalAlpha=1-f/29
        for(let i=0;i<8;i++){
          c.save()
          c.translate((i-3.5)*(r/4+f*.42),.13*f*f+(i%3)*f*.6)
          c.rotate(f*.11*(i%2?1:-1))
          box(-8,0,16,11,2,shade(0,11),red)
          c.restore()
        }
      }
      c.restore();return
    }
    if(spring&&lit&&!reduced){
      c.save();c.scale(1,.46)
      const glow=c.createRadialGradient(0,0,0,0,0,175)
      glow.addColorStop(0,'#2effccbd');glow.addColorStop(1,'#00ffc200')
      box(-180,-180,360,360,0,glow)
      c.restore()
    }
    if(rail)for(const d of [-1,1]){
      for(let j=0;j<4;j++)dot(d*(r+7+j*7),10,1.8,gold)
      line([d*(r+33),2,d*(r+41),10,d*(r+33),18],gold,4)
    }
    if(a.kind==='flag'){
      line([-r+12,0,-r+12,-42],gold,4)
      box(-r+13,-42,30,18,3,gold,ink)
      line([-r+6+13,-34,-r+23,-30,-r+30,-38],ink,3)
    }
    if(!reduced&&age>=0&&age<18){
      c.scale(1,1+Math.sin(age*.45)*.24*(1-age/18))
      for(let j=0;j<6;j++){
        const dx=(j-2.5)*age*2,dy=-age*(j%3+2)+.09*age**2
        dot(dx,dy,3*(1-age/18),accent)
      }
    }
    for(const d of [-1,1]){
      const x=d*(r-21)
      dot(x,19,12,shade(7,24),ink)
      dot(x,20,5,ink);dot(x,20,2.5,gold)
    }
    box(-r,0,r*2,22,9,shade(0,22),ink)
    box(-r+7,5,r*2-14,11,4,glass?'#9d3624':rail?'#a35237':shade(5,11,green))
    line([-r+7,0,r-7,0],contrast||spring?cream:accent,contrast?7:4)
    for(const d of [-1,1])dot(d*(r-11),10,4,shade(6,8),ink,1.4)
    line([-27,10,27,10],gold,1)
    line([-6,10,0,7,6,10,0,13,-6,10],accent,2)
    if(spring){
      const middle=SPRING_HALF*60
      box(-middle,-5,middle*2,13,4,accent,ink,2)
      for(const d of [-1,1]){
        for(const n of [24,39])line([d*n-5,4,d*n,-1,d*n+5,4],ink,2.4)
      }
      for(const d of [-1,1]){
        const x=d*34
        for(let j=0;j<3;j++){
          c.beginPath();c.ellipse(x,24+j*(lit?5:7),13,4,0,0,Math.PI*2)
          fill(null,lit?mint:gold,2.6)
        }
      }
      dot(0,14,20,ink,lit?mint:gold,3)
      for(const j of lit?[5,14,23]:[9,18])line([-10,j+4,0,j-3,10,j+4],accent,3.5)
      if(lit){
        box(-50,43,100,7,3,ink)
        box(-49,44,98*remaining(a,t)/WINDOW,5,2,mint)
      }
    }
    if(glass){
      for(const u of [-20,14])line([u,-1,u-6,9,u+6,12,u-1,24],ink,4)
      if(hot)box(-r,26,2*r*(1-crack/27),5,2,red)
    }
    c.restore()
  }
  function sample(ms,reduced){
    c.clearRect(0,0,600,310);c.lineCap='round'
    const t=reduced?10:ms*.06,f=t%66
    pad({w:3.6,kind:'spring',charge:t-22},t,300,247,reduced)
    pad({w:2.6,kind:'step'},t,104,155,reduced)
    pad({w:2.6,kind:'rail'},t,495,120,reduced)
    robot({avatar:4,slot:0,vy:11-f/3,vx:0,launch:t-f},300,247-f*(66-f)*.12,t,false,1.55,reduced)
  }
  // The side train runs off the simulation clock. It never obscures a
  // landing edge and is disconnected from the actual contact geometry.
  function gear(x,y,angle,n){
    c.save()
    c.translate(x,y)
    const r=n*3,metal=shade(-r,r*2)
    c.rotate(angle)
    for(let i=0;i<n;i++){
      c.rotate(2*Math.PI/n)
      box(-5,-r-6,10,9,1,metal,ink,1)
    }
    dot(0,0,r-2,ink,metal,6)
    dot(0,0,r-8,null,gold,1)
    for(let i=0;i<6;i++){
      c.rotate(Math.PI/3)
      line([0,0,0,r-8],metal,6)
    }
    dot(0,0,10,metal,ink)
    dot(0,0,4,ink)
    c.restore()
  }
  let camera,previous,who
  function draw(state,pads,players,focus,t,options){
    const {reduced,contrast,large,opacity}=options
    const dt=clamp(t-previous,0,6)
    const target=Math.min(166,Math.max(-2,focus.y-7.8))
    if(previous==null||t<previous||who!==focus.id||Math.abs(camera-target)>9)camera=target
    else{
      const desired=clamp(camera,target-.65,target+1.25)
      camera+=(desired-camera)*(1-Math.pow(.78,dt))
    }
    previous=t;who=focus.id
    const Y=h=>1080-(h-camera)*60
    c.setTransform(canvas.width/720,0,0,canvas.height/1080,0,0)
    c.clearRect(0,0,720,1080)
    c.lineJoin=c.lineCap='round'
    box(60,0,600,1080,0,'#031e221f')
    if(!reduced){
      c.save()
      c.globalAlpha=.72
      const offset=(camera*14+1080)%1080
      for(const y of [offset-1080,offset,offset+1080]){
        line([690,y+214,690,y+321],'#b48339',4)
        gear(690,y+245,t*.008,8)
        gear(690,y+289,-t*.008*8/6,6)
      }
      c.restore()
    }
    for(let d of [60,660])line([d,0,d,1080],'#ffe5ab77',1.5)
    for(let j=Math.max(0,Math.floor(camera*2));j<=(camera+18)*2;j++){
      const y=Y(j/2)
      for(const d of [-1,1])line([360+d*300,y,360+d*(j%6?294:286),y],'#fff4c977',2)
      if(j%6===0&&j<=360){
        box(0,y-16,59,32,5,'#071d20e0')
        text(j/2+' m',29,y+6,18)
      }
    }
    if(Y(GOAL)<1100){
      const y=Y(GOAL)
      for(let j=0;j<40;j++)for(let row=0;row<2;row++)box(60+j*15,y+row*15,15,15,0,(j+row)%2?gold:ink)
      tag('GIPFEL   ·   180 m',360,y-12,gold,26)
    }
    c.save();c.beginPath();c.rect(60,0,600,1080);c.clip()
    for(const a of pads){
      const y=Y(a.y)
      if(y< -150||y>1140)continue
      const x=60+at(a,t)*60
      for(const off of [-600,0,600])if(Math.abs(x+off-360)<a.w*30+352)pad(a,t,x+off,y,reduced,contrast,focus.id)
    }
    const above=[],below=[],groups=[]
    for(const p of [...players.filter(p=>p.id!==focus.id),focus]){
      const me=p.id===focus.id
      if(!me&&(p.dnf||t<=0))continue
      const y=Y(p.y),x=60+wrap(p.x)*60
      if(!me&&(y<26||y>1100)){(y<26?above:below).push(p);continue}
      const crowded=Math.abs(delta(p.x,focus.x))<1.4&&Math.abs(p.y-focus.y)<1.6
      if(!me){
        const group=groups.find(g=>Math.abs(delta(g.x,p.x))<.94&&Math.abs(g.y-p.y)<.82)
        if(group){group.n++;continue}
        groups.push({x:p.x,y:p.y,n:1})
      }
      c.globalAlpha=me?1:(crowded?.26:opacity/100)
      for(const off of [-600,0,600])if(Math.abs(x+off-360)<360){
        const age=t-p.springAt,resonance=p.boostAt===p.springAt
        if(!reduced&&age>=0&&age<36){
          const length=Math.min(resonance?122:95,age*10)*(1-age/36)
          const trail=resonance?mint:gold
          for(const d of [-1,1]){
            const foot=x+off+d*12
            line([foot,y,foot-p.vx*length/12,y+length],trail,7*(1-age/36))
            dot(foot-p.vx*length/10,y+length*1.2,3*(1-age/36),trail)
          }
        }
        robot(p,x+off,y,t,me,me?(large?1.38:1.13):.98,reduced,p.id===parent.PARTY.id?'DU':p.name.slice(0,10))
      }
      c.globalAlpha=1
    }
    for(const g of groups)if(g.n>1){
      const shift=delta(g.x,focus.x)<0?-1:1
      tag('+'+(g.n-1),clamp(60+60*g.x+shift*53,84,636),Y(g.y)-51,gold,16)
    }
    c.restore()
    for(const group of [above,below])if(group.length){
      group.sort((a,b)=>Math.abs(a.y-focus.y)-Math.abs(b.y-focus.y))
      const q=group[0]
      tag((group===above?'▲ ':'▼ ')+q.name.slice(0,10)+' · '+Math.round(Math.abs(q.y-focus.y))+' m'+(group.length>1?'  +'+(group.length-1):''),360,group===above?30:1063)
    }
  }
  return {draw,sample}
}
