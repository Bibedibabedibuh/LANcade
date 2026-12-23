import {W,V,at,high,taken,bad,names,aim,absent,pulse,charged,updraft,landing,altitude,bottom,goal,delta,oreVisible,travel,FINAL} from './rules.js'

export const symbols=['●','▲','◆','✦','♣','♥','★','◉','■','⬟','✿','✚']
const colors=['#8bffec','#e5aaff','#ffdf49','#94bfff','#ffad64','#ffddd2','#ff775c','#61e8fc','#ebb8ff','#fff8d2','#bcff79','#ff8eb2']
export const color=p=>colors[p.slot??p.avatar]||'#fff'
// Centre of feet and midpoint of the handle (fractions of the rider sprite).
const anchors=[
  [.62,.67,.65],[.67,.70,.65],[.64,.73,.73],[.55,.72,.70],
  [.55,.70,.69],[.63,.70,.74],[.52,.62,.68],[.54,.70,.70],
  [.57,.72,.73],[.55,.68,.71],[.55,.69,.68],[.56,.68,.70]
]
const images={}
for(const id of ['moss','crack','mushroom','wood','ice','rock','metal','boost','log','cannon','gem','superOre','crown',...Object.keys(names),'pogo','ship','planet','satellite','balloon','fern','peak','cloud','stones',
  ...Array.from({length:12},(_,i)=>'rider'+i),...Array.from({length:4},(_,i)=>'world'+i),'poster']){
  const img=images[id]=new Image()
  img.src=id==='poster'?'/pogoArt.webp':'art/'+id+'.webp'
}
const clamp=v=>Math.min(1,Math.max(0,v))
function smooth(v){v=clamp(v);return v*v*(3-2*v)}
export function painter(canvas){
  const c=canvas.getContext('2d')
  let u,b,l,r,t,q,options,s,leader,previous,transfer,remaining
  const trails=new Map()
  const sparks=[]
  // Local coordinates are in metres, with Y pointing down from the viewport top.
  function sprite(id,x,y,w,h,alpha=1){
    const img=images[id]
    if(!img?.naturalWidth||alpha<=0)return
    c.save();c.globalAlpha*=alpha
    h??=w*img.naturalHeight/img.naturalWidth
    c.drawImage(img,x-w/2,y-h/2,w,h)
    c.restore()
  }
  function line(x,y,endX,endY,width,ink){
    c.beginPath();c.moveTo(x,y);c.lineTo(endX,endY)
    c.strokeStyle=ink;c.lineWidth=width;c.stroke()
  }
  function text(str,x,y,size,ink='#fff9df'){
    c.fillStyle=ink;c.font='900 '+size+'px "Segoe UI",sans-serif'
    c.textAlign='center';c.textBaseline='middle'
    c.lineWidth=.075;c.strokeStyle='#27162c';c.strokeText(str,x,y);c.fillText(str,x,y)
  }
  function glow(x,y,radius,fill){
    const g=c.createRadialGradient(x,y,0,x,y,radius)
    g.addColorStop(0,fill);g.addColorStop(1,'transparent')
    c.fillStyle=g;c.fillRect(x-radius,y-radius,radius*2,radius*2)
  }
  function background(){
    const h=altitude(b+1.25,s),sx=options.reduced?0:(q.x-W/2)/W
    const width=Math.max(r-l,(canvas.height/u)*16/9)*1.12
    const fade=[1,smooth((h-32)/16),smooth((h-73)/23),smooth((h-115)/24)]
    for(let i=0;i<4;i++){
      if(fade[i+1]===1)continue
      sprite('world'+i,W/2-sx*.34,V/2+((h-i*45)/45-.5)*1.05,width,width*9/16,fade[i])
    }
    const depth=h-1.25
    // Each prop has its own anchor altitude, depth and horizontal parallax.
    for(const [id,x,y,w,speed] of [
      ['fern',.01,0,9,.78],['fern',.95,6,9,.61],['fern',.07,20,7,.54],['fern',.98,36,8,.64],
      ['peak',.24,46,16,.21],['peak',.93,57,14,.32],['balloon',.21,72,2.4,.43],
      ['cloud',.28,78,11,.48],['cloud',.76,90,8,.32],['cloud',.08,101,12,.51],
      ['cloud',.88,111,12,.46],['cloud',.12,117,6,.47],
      ['planet',.29,139,5,.21],['satellite',.8,145,3,.44],['stones',.07,154,6,.69],['stones',.92,172,7,.58]]){
      const offset=depth-y
      if(Math.abs(offset*speed)>15)continue
      if(id==='fern'&&offset< -9)continue
      if(id==='peak'){
        const opacity=smooth((h-32)/12)*(1-smooth((h-58)/18))
        sprite(id,l+x*(r-l)-sx*speed*2,Math.max(V,canvas.height/u/2+V/2)+offset*speed*.45,w,undefined,opacity*.88)
        continue
      }
      const py=V*.55+offset*speed
      sprite(id,l+x*(r-l)-sx*speed*2,py,w,undefined,id==='fern'?smooth((offset+9)/5):.92)
    }
    c.fillStyle='#21123226';c.fillRect(l,-20,r-l,V+40)
    for(let i=0;i<42;i++){
      const x=l+((i*37.31)%(r-l)),y=((i*15.3+depth*(.04+i%4*.06)+100)%18)-2.5
      const a=options.reduced?.6:.55+.36*Math.sin(t*.042+i)
      c.globalAlpha=a;glow(x,y,i%3?.07:.14,h>95?'#d9faff':'#fff79d')
    }
    c.globalAlpha=1
    // A dotted altitude ruler marks each wrap boundary.
    for(const x of [0,W])for(let i=Math.ceil(b);i<b+V;i++){
      const y=V+b-i
      line(x,y,x+(x?-1:1)*(i%5?.09:.21),y,.038,'#fffada95')
      if(i%5===0&&i>=0&&l<-.6)text(i,x+(x?.45:-.45),y,.25)
    }
  }
  function medal(a,y){
    const danger=bad(a),img=images[a.item]
    c.save()
    c.translate(0,y)
    const fill=c.createLinearGradient(0,-.52,0,.52)
    fill.addColorStop(0,danger?'#ffb34b':'#54caff')
    fill.addColorStop(.6,danger?'#dd510c':'#0968bb')
    fill.addColorStop(1,danger?'#86200c':'#132d77')
    c.beginPath()
    if(danger){
      c.rotate(Math.PI/4)
      c.roundRect(-.46,-.46,.92,.92,.18)
      c.rotate(-Math.PI/4)
    }else c.arc(0,0,.52,0,Math.PI*2)
    c.fillStyle=fill;c.fill()
    c.strokeStyle=danger?'#60200d':'#172549';c.lineWidth=.095;c.stroke()
    c.strokeStyle=danger?'#ffde87':'#e0faff';c.lineWidth=.05;c.stroke()
    if(img.naturalWidth){
      const size=(danger?.79:.87)/Math.max(img.naturalWidth,img.naturalHeight)
      sprite(a.item,0,0,img.naturalWidth*size,img.naturalHeight*size)
    }
    c.restore()
  }
  function collect(pads,tick){
    for(const a of pads)sparks.push({x:at(a,tick),y:high(a,tick)+(a.item?.68:.46),
      start:tick,ink:a.gems?'#cbff4c':bad(a)?'#ffae50':'#7beeff'})
  }
  function pickupBursts(){
    while(sparks.length&&t-sparks[0].start>=25)sparks.shift()
    if(options.reduced||options.follow)return
    for(const {x,y,start,ink} of sparks){
      const f=clamp((t-start)/25),cy=V+b-y
      c.save()
      c.globalAlpha=1-f
      glow(x,cy,.95,ink)
      for(let i=0;i<10;i++){
        const angle=i*Math.PI/5,dx=Math.cos(angle),dy=Math.sin(angle)
        const r=.33+(1-(1-f)**2)*(i%2?.54:.86)
        line(x+r*dx,cy+r*dy,x+(r+.16)*dx,cy+(r+.16)*dy,.067,ink)
      }
      c.restore()
    }
  }
  function deck(a,x,y){
    const w=a.w,h=altitude(a.y,s),age=t-a.hit
    const off=absent(a,t),k=a.kind
    if(off&&k!=='phase')return
    const id=k==='start'?'moss':k==='step'?(h<45?'moss':h<90?'ice':h<135?'metal':'rock'):
      k==='rail'||k==='lift'?(h<90?'wood':'metal'):k==='phase'||k==='cannon'?'metal':k
    c.save();c.translate(x,y)
    if(k==='rail'||k==='lift'){
      const d=k==='rail'?a.x-at(a,t):0,dy=a.y-high(a,t)
      c.setLineDash([.1,.09])
      if(k==='rail')line(d-travel(a),.23,d+travel(a),.23,.05,'#fff9d8')
      else line(0,dy-travel(a),0,dy+travel(a),.05,'#fff9d8')
      c.setLineDash([])
    }
    const tilt=k==='mushroom'&&age<42?a.sideUp:0
    if(tilt)c.rotate(-tilt*.1)
    if(k==='crack'&&t-a.crack<27)c.translate(.045*Math.sin(t*2),0)
    if(off)c.globalAlpha=.25
    const height=k==='start'?1.65:k==='mushroom'?.8:k==='log'?.93:k==='rail'||k==='lift'?.52:Math.min(.83,w*.31)
    if(age<12&&!options.reduced)c.scale(1,1-.23*Math.sin(age*Math.PI/12))
    sprite(id,0,height*.4,w+.1,height)
    c.globalAlpha=1
    if(a.risk||a.safeRoute){
      for(const side of [-1,1]){
        const x=side*(w/2-.2)
        if(a.risk)text('!',x,.22,.33,'#ffb044')
        else text('✓',x,.23,.29,'#98fff6')
      }
    }
    if(k==='phase'){
      const left=96-pulse(a,t)
      c.setLineDash(off?[.17,.1]:[])
      line(-w/2,0,w/2,0,.12,off?'#ecd9ff':'#bc46ff')
      c.setLineDash([])
      for(let j=0;j<3;j++)line(j*.32-.4,.19,j*.32-.24,.19,.1,left>j*9?'#fff5ff':'#4b236d')
    }
    const draft=updraft(q,a)
    if(draft){
      const span=draft.half
      line(-span,0,span,0,.16,'#103a54')
      line(-span,0,span,0,.085,'#72fff4')
      const lift=options.reduced?0:.055*Math.sin(t*.12)
      for(const pos of [-.68,.68]){
        const mid=pos*span
        for(const y of [-.18,-.34]){
          line(mid-.087,y+lift,mid,y-.08+lift,.052,'#82fff4')
          line(mid,y-.08+lift,mid+.087,y+lift,.052,'#82fff4')
        }
      }
    }
    if(options.contrast&&!off)line(.06-w/2,0,w/2-.06,0,.055,'#fffddd')
    if(k==='rail'||k==='lift')text(k==='rail'?'↔':'↕',0,.23,.4)
    if(k==='log'){
      if(t-a.open<48){glow(0,0,1.1,'#68eaff');text('↑',0,-.24,.42)}
      else text('✧',.5+.09*Math.sin(t*.1),-.16,.28,'#ffd77d')
    }
    if(k==='cannon'){
      const angle=aim(a,t)
      c.save();c.rotate(angle)
      const active=q.cannon===a.id
      for(let n=0;n<(active?10:3);n++){
        const flight=(1.48+n*.32)*Math.cos(angle)/20
        const drop=10*flight**2
        const dx=drop*Math.sin(angle)
        const dy=-20*flight/Math.cos(angle)+drop*Math.cos(angle)
        line(dx,dy,dx,dy-.046,.08,active?'#ffeb8a':'#fffde6')
      }
      c.translate(0,-.57);c.rotate(-.55)
      sprite('cannon',0,0,1.35,1.36);c.restore()
      if(active){glow(0,.15,.92,'#ffb545');text('10 m',0,.25,.35)}
    }
    if(!taken(q,a)){
      const bob=options.reduced?0:.055*Math.sin(t*.073+a.id)
      if(a.superOre){
        glow(0,bob-.56,1.15,'#feff49')
        sprite('superOre',0,bob-.58,.96,1.06)
        text('+150',0,bob-1.22,.28,'#fff09f')
      }else if(oreVisible(a,s,t))for(let i=0;i<a.gems;i++){
        const dx=(i-(a.gems-1)/2)*.49
        glow(dx,bob-.48,.6,'#a1ff12')
        sprite('gem',dx,bob-.46,.44,.61)
      }
      if(a.item)medal(a,bob-.68)
    }
    c.restore()
  }
  function trail(p){
    if(options.reduced||p.dnf||p.finish!=null||p.reset||p.pipe||p.cannon||p.flow<5&&p.type!=='flow'){
      trails.delete(p.slot)
      return
    }
    const tail=trails.get(p.slot)??[]
    const intense=p.flow>=15||p.type==='flow'
    if(t-tail.at(-1)?.t>8||p.warp===t)tail.length=0
    if(tail.at(-1)?.t!==t)tail.push({x:p.x,y:p.y,t})
    while(tail.length&&t-tail[0].t>(intense?21:13))tail.shift()
    trails.set(p.slot,tail)
    c.save()
    for(let i=1;i<tail.length;i++){
      const a=tail[i-1],z=tail[i],f=i/tail.length
      if(Math.abs(z.x-a.x)>1||Math.abs(z.y-a.y)>1.5)continue
      c.globalAlpha=f*(p===q?.85:.35)
      line(a.x,V+b-a.y,z.x,V+b-z.y,f*(intense?.19:.115),color(p))
      if(intense&&i%3===0)glow(z.x+.17*Math.sin(z.t),V+b-z.y,.18,'#ffde70')
    }
    c.restore()
  }
  function crown(players){
    const to=players.find(p=>p.id===leader)
    if(!to||to.finish!=null||to.pipe||to.reset||to.cannon)return
    const from=players.find(p=>p.id===previous)
    const f=options.reduced?1:smooth((t-transfer)/24)
    let x=to.x,y=V+b-to.y-2.02
    if(from&&f<1){
      x+=(clamp(from.x/W)*W-x)*(1-f)
      y+=(Math.max(-1,Math.min(V,V+b-from.y-2))-y)*(1-f)-Math.sin(f*Math.PI)*1.6
    }
    sprite('crown',x,y,.67,.56)
    if(x<.34||x>W-.34)sprite('crown',x+(x<W/2?W:-W),y,.67,.56)
  }
  function engines(x,y,size){
    const flicker=options.reduced?1:1+.08*Math.sin(t*.53)
    const power=(.35+.65*clamp(1-remaining/FINAL))*size*flicker
    for(const dir of [-1,1]){
      const dx=x+dir*size*.29
      glow(dx,y,.18*size,'#ffbb40')
      line(dx,y,dx,y+power*.3,size*.073,'#ff8434')
      line(dx,y,dx,y+power*.22,size*.046,'#fff595')
    }
  }
  function rider(p,x,y,own){
    if(p.dnf||p.pipe||p.cannon||p.reset||p.finish!=null)return
    c.save();c.translate(x,y)
    const close=Math.abs(delta(p.x,q.x))<1.6&&Math.abs(q.y-p.y)<1.9
    if(!own)c.globalAlpha=options.opacity/100*(close?.25:.84)
    const age=t-p.launch,fast=['flow','draft','shot','super','jet','boost','head','mushroom'].includes(p.type)
    if(!options.reduced&&age>0&&p.vy>1){
      for(let j=-1;j<=1;j++){
        const d=fast?1:.45
        line(j*.21,.04,j*.32-p.vx*.028,d*(j?.8:1.3),fast?.054:.027,p.type==='draft'?'#72fff4':fast?'#ffde81dd':'#fff9e6bb')
      }
    }
    if(t-p.bump<16||t-p.warp<18||t-p.gemAt<12)glow(0,-.8,1.3,t-p.gemAt<12?'#adff4c':'#ffce87')
    if(own&&p.magnet>t&&!(p.bad==='leak'&&p.until>t)){
      c.beginPath();c.arc(0,-.6,1.5,0,Math.PI*2);c.strokeStyle='#adff9799';c.lineWidth=.03;c.stroke()
    }
    if(own){
      text(options.follow?p.name.slice(0,10):'DU',0,p.id===leader?-2.59:-2.16,options.large?.49:.36)
      if(p.id!==leader)text('▼',0,-1.86,.24,'#ffec78')
      if(charged(p,t))glow(0,-.27,.73,p.armed?'#ff971a':'#ffe77b')
    }else if(!close&&p.id!==leader)text(symbols[p.slot],0,-1.85,.32,color(p))
    c.rotate(p.vx*.019)
    if(p.vx<-.1)c.scale(-1,1)
    // Only the coil shortens on impact. The leather tread and bumper stay rigid.
    const impact=age>=0&&age<11?(1-age/11)**2:0
    const shaft=.69-(options.reduced?0:impact*.23)
    const stick=images.pogo
    if(stick.naturalWidth){
      const w=stick.naturalWidth,h=stick.naturalHeight,top=Math.round(h*.23),tip=Math.round(h*.78)
      const width=.76
      c.drawImage(stick,0,0,w,top,-width/2,-shaft,width,.15)
      c.drawImage(stick,0,top,w,tip-top,-width/2,-shaft+.145,width,shaft-.28)
      c.drawImage(stick,0,tip,w,h-tip,-width/2,-.14,width,.14)
    }
    const pic=images['rider'+p.slot]
    const [feet,hand,row]=anchors[p.slot]
    const width=Math.min(1.48,1.1*(pic.naturalWidth/pic.naturalHeight||1))
    if(own){c.shadowColor='#fff4c4';c.shadowBlur=options.large?13:5}
    sprite('rider'+p.slot,(.5-feet)*width,-shaft-.515,width,1.12)
    c.shadowBlur=0
    const gripX=(hand-feet)*width,gripY=-shaft+.045-(1-row)*1.12
    line(0,-shaft+.035,gripX,gripY,.092,'#49241a')
    line(0,-shaft+.035,gripX,gripY,.063,p.armed?'#fff567':'#bd7134')
    line(-.014,-shaft+.02,gripX-.014,gripY,.02,'#ffecb3')
    if(p.type==='jet'&&p.vy>0)sprite('jet',-.45,-.91,.54,.56)
    c.restore()
  }
  function draw(state,pads,players,focus,tick,opts){
    t=tick;q=focus;s=state.settings;options=opts
    remaining=state.end-t
    if(leader!==opts.leader){
      if(leader!=null)previous=leader
      leader=opts.leader
      transfer=previous===leader?t-24:t
    }
    const factor=Math.min(2,devicePixelRatio)
    const w=Math.round(canvas.clientWidth*factor),h=Math.round(canvas.clientHeight*factor)
    if(!w||!h)return
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    const compact=w/h<=1.25||canvas.clientHeight<=540
    u=Math.min(w/W*(compact?1:.64),h/V)
    b=bottom(q,s);l=(W-w/u)/2;r=W-l
    c.setTransform(u,0,0,u,-l*u,(h-u*V)/2)
    c.lineCap=c.lineJoin='round'
    c.fillStyle='#182434';c.fillRect(l,-30,r-l,V+60)
    background()
    c.save();c.beginPath();c.rect(0,0,W,V);c.clip()
    const shipY=V+b-goal(s)
    if(remaining<=FINAL&&shipY<=-1){
      const x=options.reduced?W/2:W/2+4*Math.sin((FINAL-remaining)/270)
      engines(x,1.18,1.84)
      sprite('ship',x,.73,1.84,1.18)
    }
    if(shipY>-1){
      for(let j=0;j<20;j++){
        line(W/2,shipY,(j+.5)*W/20,shipY+1.35,.09,'#85fff425')
      }
      if(remaining<=FINAL)engines(W/2,shipY-.05,4.52)
      sprite('ship',W/2,shipY-1.17,4.52,2.88)
      glow(W/2,shipY,.93,'#fff484')
      for(const p of players){
        if(p.finish==null||t-p.finish>=60)continue
        for(let i=0;i<Math.min(p.uranium,10);i++){
          const f=clamp((t-p.finish-i*2)/40)
          if(f<1)sprite('gem',p.x+(W/2-p.x)*f,shipY+(1-f)*(1.2+i*.14),.32,.42)
        }
      }
    }
    if(q.net)line(0,V+b-q.safeY+3,W,V+b-q.safeY+3,.075,'#84ebff')
    for(const a of pads){
      const y=V+b-high(a,t)
      if(y<-.9||y>V+1.6)continue
      const x=at(a,t)
      deck(a,x,y)
      if(x<a.w/2)deck(a,x+W,y)
      if(x>W-a.w/2)deck(a,x-W,y)
    }
    pickupBursts()
    for(const p of players)trail(p)
    if(options.landing){
      const mark=landing(q,pads,t,s)
      if(mark)text('▼',mark.x,V+b-mark.y-.2,.37)
    }
    for(const p of [...players.filter(p=>p!==q),q]){
      const y=V+b-p.y
      if(y<0||y>V+2)continue
      rider(p,p.x,y,p===q)
      if(p.x<.88||p.x>W-.88)rider(p,p.x+(p.x<W/2?W:-W),y,p===q)
    }
    crown(players)
    c.restore()
  }
  function sample(){
    if(canvas.clientWidth&&images.poster.naturalWidth)c.drawImage(images.poster,0,0,canvas.width,canvas.height)
  }
  return {draw,sample,collect,clearPickups(){
    sparks.length=0;trails.clear();leader=previous=undefined
  }}
}
