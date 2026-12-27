import {W,V,at,high,taken,bad,names,aim,absent,pulse,chargeLevel,canDouble,effect,updraft,landing,altitude,bottom,goal,delta,oreVisible,travel,FINAL,HATCH,DOCK,distance,marks} from './rules.js'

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
for(const id of ['moss','crack','mushroom','wood','ice','rock','metal','boost','log','cannon','gem','superOre','crown',...Object.keys(names),'pogo','pogoCharged','ship','planet','satellite','balloon','fern','peak','cloud','stones',
  ...Array.from({length:12},(_,i)=>'rider'+i),...Array.from({length:4},(_,i)=>'world'+i),'poster']){
  const img=images[id]=new Image()
  img.src=id==='poster'?'/pogoArt.webp':'art/'+id+'.webp'
}
const clamp=v=>Math.min(1,Math.max(0,v))
function smooth(v){v=clamp(v);return v*v*(3-2*v)}
// Each dot stays on the exact altitude. Spread only the connected badges,
// so twelve simultaneous starts and finishes remain individually readable.
export function courseMap(canvas,s,players,focus){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,2)
  if(!w||!h)return
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  }
  const c=canvas.getContext('2d')
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h)
  const ship=Number.isFinite(goal(s))
  const height=ship?goal(s):Math.max(distance(s),...players.map(p=>30*Math.ceil(p.best/3000)))
  const x=w*.5,top=w*.87,base=h-w*.63,span=base-top
  const size=Math.min(w*.405,span/6*.94)
  const y=m=>base-clamp(m/height)*span
  function stroke(a,b,d,e,width,ink){
    c.beginPath();c.moveTo(a,b);c.lineTo(d,e);c.lineWidth=width;c.strokeStyle=ink;c.stroke()
  }
  function dot(x,y,r,ink){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=ink;c.fill()
  }
  c.lineCap='round'
  stroke(x,top,x,base,w*.19,'#351f2bf2')
  stroke(x,top,x,base,w*.075,'#f8cb9080')
  stroke(x,y(focus.y),x,base,w*.075,'#ffda67')
  for(const m of marks(s))stroke(x-w*.1,y(m),x+w*.1,y(m),2,'#fff3d4')
  if(images.moss.naturalWidth)c.drawImage(images.moss,w*.08,base+w*.11,w*.88,w*.29)
  if(ship&&images.ship.naturalWidth)c.drawImage(images.ship,0,0,w,w*.64)
  if(!ship){
    c.font='900 '+w*.36+'px "Segoe UI Symbol",sans-serif'
    c.fillStyle='#ffecac';c.textAlign='center';c.fillText('◷',w/2,top-w*.19)
  }
  const pins=players.map(p=>({p,at:y(p.finish!=null?height:p.y),x:w*(p.slot%2?.79:.21)}))
  for(const side of [0,1]){
    const lane=pins.filter(a=>a.p.slot%2===side).sort((a,b)=>a.at-b.at||a.p.slot-b.p.slot)
    // Merge overlapping groups and centre each group on its mean altitude.
    const groups=[]
    for(const pin of lane){
      let g={pins:[pin],start:pin.at}
      while(groups.length&&groups.at(-1).start+groups.at(-1).pins.length*size>g.start){
        const all=groups.pop().pins.concat(g.pins)
        const mean=all.reduce((total,a)=>total+a.at,0)/all.length
        g={pins:all,start:mean-(all.length-1)*size/2}
      }
      groups.push(g)
    }
    let prev=top-size
    for(const g of groups)for(const [i,pin] of g.pins.entries())
      prev=pin.y=Math.max(prev+size,g.start+i*size)
    let next=base+size
    for(const pin of lane.reverse()){
      next=pin.y=Math.min(pin.y,next-size)
      stroke(x,pin.at,pin.x,pin.y,1.3,color(pin.p))
      dot(x,pin.at,size*.13,color(pin.p))
    }
  }
  c.font='700 '+size*.57+'px "Segoe UI Symbol",sans-serif'
  c.textAlign='center';c.textBaseline='middle'
  for(const {p,x,y} of pins){
    const me=p.id===focus.id
    c.globalAlpha=p.dnf||!p.online?.45:1
    dot(x,y,size*.49,me?'#fff5b4':'#31182b')
    dot(x,y,size*.42,me?'#ffcd48':'#482b38')
    c.fillStyle=me?'#32172a':color(p)
    c.fillText(symbols[p.slot],x,y)
  }
  c.globalAlpha=1
}
export function painter(canvas,onCharged){
  const c=canvas.getContext('2d')
  let u,b,l,r,t,q,options,s,leader,previous,transfer,remaining
  const trails=new Map()
  const sparks=[]
  let chargeSlot,charging=false,flashAt=-Infinity,lastX,edgeAt=-Infinity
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
  }
  function ruler(){
    for(const x of [0,W])for(let i=Math.ceil(b);i<b+V;i++){
      const y=V+b-i
      line(x,y,x+(x?-1:1)*(i%5?.09:.21),y,.038,'#fffada95')
      if(i%5===0&&i>=0&&l<-.6&&(!x||canvas.clientWidth/canvas.clientHeight>1.25))text(i,x+(x?.24:-.24),y,.205)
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
  // The ruler marks the physics boundary. Keep a little space beyond it
  // for the whole rider and fade both copies continuously across the seam.
  function across(x,draw){
    const edge=Math.min(x,W-x),span=.48
    if(edge>=span)return draw(x)
    const fade=smooth((span-edge)/(2*span))
    c.save()
    const alpha=c.globalAlpha
    c.globalAlpha=alpha*Math.sqrt(fade)
    draw(x+(x<W/2?W:-W))
    c.globalAlpha=alpha*Math.sqrt(1-fade)
    draw(x)
    c.restore()
  }
  function crown(players){
    const to=players.find(p=>p.id===leader)
    if(!to||to.finish!=null||to.pipe||to.reset||to.cannon)return
    const from=players.find(p=>p.id===previous)
    const f=options.reduced?1:smooth((t-transfer)/24)
    let x=to.x,y=V+b-to.y-2.02
    if(from&&f<1){
      x=(x+delta(from.x,x)*(1-f)+W)%W
      y+=(Math.max(-1,Math.min(V,V+b-from.y-2))-y)*(1-f)-Math.sin(f*Math.PI)*1.6
    }
    across(x,pos=>sprite('crown',pos,y,.67,.56))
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
  // Tapered, backlit strokes fan out from the brass spring. Animation uses
  // simulation ticks so the same jump reads the same way on every client.
  function springWake(p,age,own){
    const extra=p.type==='double',wind=p.type==='draft'
    const strong=p.type&&p.type!=='hop'
    const light=wind?'#91fff7':extra?'#b8faff':'#fff3ad'
    const rim=wind?'#18dcb8':extra?'#45adff':'#ffab31'
    const speed=clamp(p.vy/(strong&&!extra?14:10))
    const size=smooth(age/5)*(.48+.52*speed)
    const length=(extra?1.26:strong?1.48:.83)*size
    c.save()
    c.globalAlpha*=smooth(p.vy/4)*smooth(age/3)*(own?1:.66)
    c.transform(1,0,-p.vx*.052,1,0,0)
    glow(0,.045,strong?.4:.27,rim+'ac')
    const ink=c.createLinearGradient(0,0,0,length)
    ink.addColorStop(0,'#ffffea')
    ink.addColorStop(.28,light)
    ink.addColorStop(.7,rim+'d0')
    ink.addColorStop(1,rim+'00')
    for(let i=-1;i<=1;i++){
      const start=i*.106,end=i*(strong?.38:.31)*size
      const h=length*(i?.69+.06*i:1)
      const w=(i?.038:.065)*(strong?1.26:1)
      const bend=(start+end)*.5+i*.05
      c.beginPath()
      c.moveTo(start-w,.015)
      c.quadraticCurveTo(bend-w,h*.28,end,h)
      c.quadraticCurveTo(bend+w,h*.28,start+w,.015)
      c.quadraticCurveTo(start,-.045,start-w,.015)
      c.strokeStyle=rim+'65';c.lineWidth=.024;c.stroke()
      c.fillStyle=ink;c.fill()
    }
    if(own||strong)for(let i=0;i<(strong?6:3);i++){
      const f=(age/21+i*.37+p.slot*.13)%1
      const x=(i%2?1:-1)*(.13+.29*f)*(i===2?.35:1)
      const y=length*(.19+f*.9)
      const r=(strong?.072:.055)*Math.sin(f*Math.PI)
      glow(x,y,r*2.35,rim+'bd')
      c.beginPath()
      c.moveTo(x,y-r*1.6);c.lineTo(x+r*.36,y-r*.33);c.lineTo(x+r,y)
      c.lineTo(x+r*.36,y+r*.28);c.lineTo(x,y+r*1.6);c.lineTo(x-r*.36,y+r*.28)
      c.lineTo(x-r,y);c.lineTo(x-r*.36,y-r*.33);c.closePath()
      c.fillStyle='#fffef1';c.fill()
    }
    c.restore()
    if(extra&&age<14){
      const f=age/14
      c.save()
      c.globalAlpha*=(1-f)**2
      c.beginPath();c.ellipse(-p.vx*age/60,p.y-p.base,.17+.62*f,.05+.17*f,0,0,Math.PI*2)
      c.lineWidth=.075;c.strokeStyle=light;c.stroke()
      c.restore()
    }
  }
  function chargedSpring(shaft){
    const pulse=options.reduced?0:Math.sin(t*.105)
    c.save()
    c.translate(0,-shaft/2)
    const radius=.63+.035*pulse
    const aura=c.createRadialGradient(0,0,0,0,0,radius)
    aura.addColorStop(0,'#e6ffff')
    aura.addColorStop(.32,'#14dfffdc')
    aura.addColorStop(.65,'#126aff60')
    aura.addColorStop(1,'#126aff00')
    c.fillStyle=aura;c.fillRect(-radius,-radius,2*radius,2*radius)
    // In high contrast mode also signal readiness by shape.
    if(options.contrast)for(const side of [-1,1]){
      const x=side*.333
      c.beginPath()
      for(const row of [-1,1]){
        const y=row*.065-.024*pulse
        c.moveTo(x-.094,y+.035)
        c.lineTo(x,y-.038)
        c.lineTo(x+.094,y+.035)
      }
      c.lineWidth=.121;c.strokeStyle='#073047';c.stroke()
      c.lineWidth=.068;c.strokeStyle='#22f2ff';c.stroke()
      c.lineWidth=.027;c.strokeStyle='#ecffff';c.stroke()
    }
    c.restore()
  }
  function springFlash(shaft){
    const age=t-flashAt
    if(options.reduced||age<0||age>=12)return
    const strength=smooth((age+1)/3)*(1-smooth((age-3)/9))
    c.save()
    c.translate(0,-shaft/2)
    c.globalAlpha*=strength
    c.globalCompositeOperation='lighter'
    glow(0,0,.54,'#acefff')
    c.scale(.44+.25*strength,.24)
    c.beginPath()
    c.moveTo(-1,0)
    c.quadraticCurveTo(0,-.08,0,-1)
    c.quadraticCurveTo(0,-.08,1,0)
    c.quadraticCurveTo(0,.08,0,1)
    c.quadraticCurveTo(0,.08,-1,0)
    c.fillStyle='#fff';c.fill()
    c.restore()
  }
  function rider(p,x,y,own,boarding=false){
    if(p.dnf||p.pipe||p.cannon||p.reset||p.finish!=null&&!boarding)return
    c.save();c.translate(x,y)
    const close=Math.abs(delta(p.x,q.x))<1.6&&Math.abs(q.y-p.y)<1.9
    if(!own)c.globalAlpha*=options.opacity/100*(close&&!boarding?.25:.84)
    const age=t-p.launch,ready=own&&canDouble(p,t)
    if(!options.reduced&&age>0&&p.vy>0)springWake(p,age,own)
    if(t-p.bump<16||t-p.warp<18||t-p.gemAt<12)glow(0,-.8,1.3,t-p.gemAt<12?'#adff4c':'#ffce87')
    if(own&&p.magnet>t&&!(p.bad==='leak'&&p.until>t)){
      c.beginPath();c.arc(0,-.6,1.5,0,Math.PI*2);c.strokeStyle='#adff9799';c.lineWidth=.03;c.stroke()
    }
    if(own&&!boarding){
      if(x>=0&&x<W){
        const label=options.follow?p.name.slice(0,10):'DU',font=options.large?.49:.36
        c.font='900 '+font+'px "Segoe UI",sans-serif'
        const margin=c.measureText(label).width/2+.1
        text(label,Math.max(l+margin-x,Math.min(0,r-margin-x)),p.id===leader?-2.59:-2.16,font)
        if(p.id!==leader)text('▼',0,-1.86,.24,'#ffec78')
      }
    }else if(!boarding&&!close&&p.id!==leader)text(symbols[p.slot],0,-1.85,.32,color(p))
    c.rotate(p.vx*.019)
    if(p.vx<-.1)c.scale(-1,1)
    // Only the coil shortens on impact. The leather tread and bumper stay rigid.
    const impact=age>=0&&age<11?(1-age/11)**2:0
    const shaft=.69-(options.reduced?0:impact*.23)
    if(ready)chargedSpring(shaft)
    const stick=ready&&images.pogoCharged.naturalWidth?images.pogoCharged:images.pogo
    if(stick.naturalWidth){
      const w=stick.naturalWidth,h=stick.naturalHeight,top=Math.round(h*.23),tip=Math.round(h*.78)
      const width=.76,coilTop=-shaft+.145,coilHeight=shaft-.28
      c.drawImage(stick,0,0,w,top,-width/2,-shaft,width,.15)
      c.drawImage(stick,0,top,w,tip-top,-width/2,coilTop,width,coilHeight)
      c.drawImage(stick,0,tip,w,h-tip,-width/2,-.14,width,.14)
      // Reveal the same portion of the blue coil even as the spring compresses.
      if(own&&!ready&&images.pogoCharged.naturalWidth&&!effect(p,t,'rubber')){
        const fill=chargeLevel(p,t)
        if(fill>0&&fill<1){
          const height=coilHeight*fill,source=(tip-top)*fill
          c.drawImage(images.pogoCharged,0,tip-source,w,source,-width/2,coilTop+coilHeight-height,width,height)
        }
      }
      if(ready)springFlash(shaft)
    }
    const slot=own&&!options.follow&&globalThis.lcPersonal?.avatar?lcPersonal.avatar-1:p.slot
    const pic=images['rider'+slot]
    const [feet,hand,row]=anchors[slot]
    const width=Math.min(1.48,1.1*(pic.naturalWidth/pic.naturalHeight||1))
    if(own){c.shadowColor='#fff4c4';c.shadowBlur=options.large?13:5}
    sprite('rider'+slot,(.5-feet)*width,-shaft-.515,width,1.12)
    c.shadowBlur=0
    const gripX=(hand-feet)*width,gripY=-shaft+.045-(1-row)*1.12
    line(0,-shaft+.035,gripX,gripY,.092,ready?'#09359a':'#49241a')
    line(0,-shaft+.035,gripX,gripY,.063,ready?'#83f5ff':'#bd7134')
    line(-.014,-shaft+.02,gripX-.014,gripY,.02,ready?'#ffffff':'#ffecb3')
    if(p.type==='jet'&&p.vy>0)sprite('jet',-.45,-.91,.54,.56)
    c.restore()
  }
  function dock(y,players){
    const x=W/2
    // Keep the distant ship on screen until its real hull comes into view.
    if(remaining<=FINAL&&y<2.6){
      c.save()
      c.globalAlpha=1-smooth((y+.5)/3.1)
      const pos=options.reduced?x:x+4*Math.sin((FINAL-remaining)/270)*c.globalAlpha
      engines(pos,1.18,1.84)
      sprite('ship',pos,.73,1.84,1.18)
      c.restore()
    }
    if(y< -3)return
    const beam=c.createLinearGradient(0,y-.45,0,y+2.9)
    beam.addColorStop(0,'#eaffffde');beam.addColorStop(.4,'#67ffed70');beam.addColorStop(1,'#52dfff10')
    c.beginPath();c.moveTo(x-.76,y-.5);c.lineTo(x+.76,y-.5)
    c.lineTo(x+HATCH,y+2.9);c.lineTo(x-HATCH,y+2.9);c.closePath()
    c.fillStyle=beam;c.fill()
    for(const dir of [-1,1]){
      line(x+dir*.76,y-.5,x+dir*HATCH,y+2.9,.032,'#97fff5b0')
      for(let i=0;i<2;i++){
        const cy=y+1.75+i*.28-(options.reduced?0:.1*Math.sin(t*.15))
        const cx=x+dir*.88
        line(cx-.13,cy,cx,cy-.1,.055,'#bfffff')
        line(cx+.13,cy,cx,cy-.1,.055,'#bfffff')
      }
    }
    sprite('ship',x,y-1.17,4.52,2.88)
    glow(x,y,.95,'#65ffed')
    c.beginPath();c.ellipse(x,y,.82,.13,0,0,Math.PI*2)
    c.fillStyle='#ddfffb';c.fill()
    for(const p of players){
      if(p.finish==null||t-p.finish>=DOCK)continue
      const f=smooth((t-p.finish)/DOCK)
      c.save()
      c.translate(p.x+(x-p.x)*f,y+1.4*(1-f))
      c.globalAlpha=1-smooth((f-.52)/.48)
      c.scale(1-.84*f,1-.84*f)
      rider(p,0,0,p===q,true)
      c.restore()
      if(options.reduced)continue
      for(let i=0;i<Math.min(p.uranium,8);i++){
        const v=clamp((t-p.finish-i*2)/28)
        if(v<1)sprite('gem',p.x+(x-p.x)*v,y+(1-v)*(1.2+i*.14),.32,.42)
      }
    }
  }
  function warp(){
    // At a sideways crossing, frame both ends of the passage without
    // obscuring the landing lane with the full portal effect.
    if(Math.abs(q.x-lastX)>W/2&&!(t-q.warp<26)&&!q.reset)edgeAt=t
    lastX=q.x
    if(!options.reduced&&t-edgeAt<15){
      c.save()
      c.globalAlpha=1-smooth((t-edgeAt)/15)
      for(const x of [0,W]){
        c.save();c.translate(x,V+b-q.y-.8);c.scale(.34,1)
        glow(0,0,2.1,'#73ffe9a8')
        c.beginPath();c.arc(0,0,1.22+.025*(t-edgeAt),0,Math.PI*2)
        c.lineWidth=.06;c.strokeStyle='#bcffffaa';c.stroke()
        c.restore()
      }
      c.restore()
    }
    const f=(t-q.warp)/26
    if(!(f>=0&&f<1))return
    const x=q.x,y=V+b-q.y-.8,span=Math.max(r-l,V)
    c.save();c.translate(x,y)
    c.globalAlpha=(1-smooth(f))*(options.reduced?.16:1)
    const wash=c.createRadialGradient(0,0,.8,0,0,span*.52)
    wash.addColorStop(0,'#53ffef00');wash.addColorStop(.46,'#48dcff62');wash.addColorStop(1,'#7720ddcc')
    c.fillStyle=wash;c.fillRect(l-x,-canvas.height/u,r-l,canvas.height*2/u)
    if(!options.reduced){
      for(let i=0;i<48;i++){
        c.rotate(2.4)
        const d=1.25+span*((i*.317+f*.65)%1)
        line(d,0,d*(1.12+i%4*.09),0,.012+i%3*.009,i%2?'#eaffff99':'#b08cffad')
      }
      for(let i=0;i<3;i++){
        const radius=1+(f+.13*i)**2*span
        c.beginPath();c.arc(0,0,radius,0,Math.PI*2)
        c.strokeStyle=['#aaffffde','#b58aff90','#73fff650'][i]
        c.lineWidth=.055+i*.024;c.stroke()
      }
    }
    c.restore()
  }
  // Sample the world before drawing the local rider and instruments. Downsampling
  // more vertically gives a directional blur without a full-frame CSS filter.
  const smear=document.createElement('canvas'),blur=smear.getContext('2d')
  function jetSpeed(){
    if(options.reduced||q.type!=='jet'||q.vy<=0||q.finish!=null)return
    const power=smooth((t-q.launch)/9)*smooth(q.vy/5)
    if(!power)return
    const w=canvas.width,h=canvas.height
    const sw=Math.min(w,Math.ceil((r-l)*16)),sh=Math.min(h,Math.ceil(h/u*7))
    if(smear.width!==sw||smear.height!==sh){smear.width=sw;smear.height=sh}
    blur.drawImage(canvas,0,0,sw,sh)
    c.save();c.resetTransform()
    c.globalAlpha=.73*power;c.drawImage(smear,0,0,w,h)
    c.globalAlpha=.17*power
    for(const step of [-2,2,-1,1])c.drawImage(smear,0,step*u*.09*power,w,h)
    c.restore()
  }
  function draw(state,pads,players,focus,tick,opts){
    t=tick;q=focus;s=state.settings;options=opts
    // Trigger once per recharge, not at every bounce or on both wrap copies.
    if(chargeSlot!==q.slot){
      chargeSlot=q.slot;charging=false;flashAt=edgeAt=-Infinity;lastX=q.x
    }
    if(chargeLevel(q,t)<1){
      // A server snapshot can briefly rewind the predicted frame.
      if(t>flashAt)charging=true
    }else if(charging&&canDouble(q,t)){
      charging=false;flashAt=t
      onCharged?.(q)
    }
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
    u=Math.min(compact?w/(W+2.8):w/W*.672,h/V)
    b=bottom(q,s);l=(W-w/u)/2;r=W-l
    c.setTransform(u,0,0,u,-l*u,(h-u*V)/2)
    c.lineCap=c.lineJoin='round'
    c.fillStyle='#182434';c.fillRect(l,-30,r-l,V+60)
    background()
    c.save();c.beginPath();c.rect(0,0,W,V);c.clip()
    dock(V+b-goal(s)-1.4,players)
    if(q.net)line(0,V+b-q.safeY+3,W,V+b-q.safeY+3,.075,'#84ebff')
    for(const a of pads){
      const y=V+b-high(a,t)
      if(y<-.9||y>V+1.6)continue
      const x=at(a,t)
      deck(a,x,y)
    }
    c.restore()
    c.save();c.beginPath();c.rect(l,0,r-l,V);c.clip()
    for(const p of players){
      if(p===q)continue
      trail(p)
      const y=V+b-p.y
      if(y>=0&&y<=V+2)across(p.x,pos=>rider(p,pos,y,false))
    }
    c.restore()
    jetSpeed()
    warp()
    c.save();c.beginPath();c.rect(l,0,r-l,V);c.clip()
    ruler()
    pickupBursts()
    trail(q)
    if(options.landing){
      const mark=landing(q,pads,t,s)
      if(mark)text('▼',mark.x,V+b-mark.y-.2,.37)
    }
    across(q.x,pos=>rider(q,pos,V+b-q.y,true))
    crown(players)
    c.restore()
  }
  function sample(){
    if(canvas.clientWidth&&images.poster.naturalWidth)c.drawImage(images.poster,0,0,canvas.width,canvas.height)
  }
  return {draw,sample,collect,clearPickups(){
    sparks.length=0;trails.clear();leader=previous=chargeSlot=undefined
    charging=false;flashAt=-Infinity
  }}
}
