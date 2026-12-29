import {recentContact} from './feedback.js'
import {pogoSignals} from './signals.js'
import {HZ,W,V,at,high,firstPadAtOrAbove,taken,bad,names,aim,absent,pulse,chargeLevel,canDouble,effect,updraft,landing,altitude,bottom,goal,delta,oreVisible,travel,FINAL,HATCH,DOCK,LANDING_TICKS,distance,marks,timePoints,timeRate} from './rules.js'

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
// Small transparent details for the edges of the felt diorama. They have
// their own fixed resolution so broad and narrow decks share the same scale.
function makeTrim(material,variant){
  const tile=document.createElement('canvas')
  tile.width=128;tile.height=64
  const p=tile.getContext('2d')
  p.setTransform(128,0,0,128,64,47)
  function oval(x,y,w,h,angle,ink){
    p.beginPath();p.ellipse(x,y,w,h,angle,0,Math.PI*2);p.fillStyle=ink;p.fill()
  }
  function facet(x,y,w,h,edge,lit,shade){
    p.save();p.translate(x,y);p.scale(w,h)
    p.beginPath();p.moveTo(-1,0);p.lineTo(-.64,-.67);p.lineTo(.18,-1)
    p.lineTo(.74,-.7);p.lineTo(1,-.12);p.lineTo(.21,.12);p.closePath()
    p.fillStyle=shade;p.fill()
    p.beginPath();p.moveTo(-1,0);p.lineTo(-.64,-.67);p.lineTo(.18,-1)
    p.lineTo(.74,-.7);p.lineTo(-.13,-.54);p.closePath()
    p.fillStyle=lit;p.fill()
    p.strokeStyle=edge;p.lineWidth=.11;p.stroke();p.restore()
  }
  if(material==='moss'){
    oval(0,.036,.34,.06,0,'#3b261276')
    for(let i=-2;i<=2;i++){
      const angle=i*.57+.17*Math.sin(i+variant),length=.09+.06*Math.cos(variant*5+i*4)**2
      p.save();p.rotate(angle)
      oval(0,-length*.66,.057,length,0,'#44520f')
      oval(-.006,-length*.79,.049,length*.86,0,i%2?'#8ead29':'#628821')
      oval(-.016,-length*1.1,.024,length*.51,.17,'#dfe454')
      p.restore()
    }
    if(variant%3){
      p.translate(variant%2?.1:-.1,-.136)
      for(let i=0;i<5;i++){
        p.rotate(2*Math.PI/5)
        oval(0,.06,.044,.058,0,'#a54929')
        oval(-.005,.069,.038,.045,0,variant%2?'#ff8b73':'#fff1c7')
        oval(-.011,.086,.016,.018,0,'#fff6b8')
      }
      oval(0,0,.048,.045,0,'#ea861c')
      oval(-.008,-.01,.035,.03,0,'#ffec5d')
    }
  }else if(material==='ice'){
    for(let i=-1;i<=1;i++){
      p.save();p.translate(i*.081,0);p.rotate(.48*i)
      facet(0,0,.059,.13+.11*Math.cos(variant+i*2)**2,'#f8ffff','#baf4ff','#669fcb')
      p.restore()
    }
    oval(0,.012,.22,.036,0,'#eef5ff')
  }else{
    for(let i=-1;i<=1;i++){
      const x=i*.165,h=.064+.085*Math.cos(variant+i*2)**2
      oval(x,.016,.113,.04,0,'#301d437b')
      facet(x,0,.086,h,'#ffe1c1','#baa2ad','#655476')
    }
  }
  return tile
}

export function painter(canvas,onCharged){
  const c=canvas.getContext('2d')
  let u,b,l,r,t,q,options,s,leader,previous,transfer,remaining,feedback,remoteSparks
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
  // Keep the hue all the way to zero alpha. Fading to transparent black
  // produced a dark ring on the bright sky. Only the fixed FX palette is cached.
  const lights=new Map()
  const signals=pogoSignals(c,glow)
  function glow(x,y,radius,fill){
    let stamp=lights.get(fill)
    if(!stamp){
      stamp=document.createElement('canvas')
      stamp.width=stamp.height=96
      const pen=stamp.getContext('2d'),g=pen.createRadialGradient(48,48,0,48,48,48)
      const ink=fill.slice(0,7),alpha=fill.length===9?parseInt(fill.slice(7),16):255
      g.addColorStop(0,fill)
      g.addColorStop(.46,ink+Math.round(alpha*.48).toString(16).padStart(2,'0'))
      g.addColorStop(1,ink+'00')
      pen.fillStyle=g;pen.fillRect(0,0,96,96)
      lights.set(fill,stamp)
    }
    c.drawImage(stamp,x-radius,y-radius,radius*2,radius*2)
  }
  function atmosphere(h,sx){
    const forest=1-smooth((h-30)/18),night=smooth((h-82)/40)
    const sky=1-forest-night,width=r-l
    c.save()
    // Continue the painted sunbeams through the canopy. Keep all illumination
    // behind the platforms, including the low sun and the orbital backlight.
    if(forest>0){
      const x=l+width*.21-sx*.34
      c.globalAlpha=forest
      glow(x,1,6,'#ffb44d70')
      const light=c.createLinearGradient(x-3,0,x+2,-4)
      for(const [offset,alpha] of [[0,'00'],[.18,'14'],[.26,'00'],[.36,'25'],[.39,'09'],
        [.48,'02'],[.53,'26'],[.57,'20'],[.59,'02'],[.66,'00'],[.72,'19'],[1,'00']])
        light.addColorStop(offset,'#ffea94'+alpha)
      c.fillStyle=light;c.fillRect(l,-20,width,V+40)
    }
    if(sky>0){
      c.globalAlpha=sky
      glow(W/2-sx*.34,V*.76,6.6,'#ffbf6366')
      glow(l+width*.17,V*.15,8,'#ffa8c643')
    }
    if(night>0){
      c.globalAlpha=night
      glow(W/2,V*1.14,10,'#27a4ff59')
      glow(l+width*.79,1,8,'#9954ff46')
    }
    c.restore()
  }
  function background(){
    // A lap across either edge must finish at the same parallax offset.
    const h=altitude(b+1.25,s),sx=options.reduced?0:.24*Math.sin((q.x/W-.5)*Math.PI*2)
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
    c.fillStyle='#17143534';c.fillRect(l,-20,r-l,V+40)
    atmosphere(h,sx)
    const cold=smooth((h-88)/16)
    for(let i=0;i<42;i++){
      const x=l+((i*37.31)%(r-l)),y=((i*15.3+depth*(.04+i%4*.06)+100)%18)-2.5
      const a=options.reduced?.6:.55+.36*Math.sin(t*.042+i)
      const dx=x+(options.reduced?0:.23*Math.sin(t*.014+i*7))
      c.globalAlpha=a*smooth((y+2.5)/2)*smooth((15.5-y)/2)
      glow(dx,y,i%3?.07:.14,i/42<cold?'#d9faff':'#fff79d')
      if(i%6===0){
        const reach=.04+.09*a*smooth((h-95)/22)
        line(dx-reach,y,dx+reach,y,.019,'#fffada')
        line(dx,y-reach,dx,y+reach,.024,'#fffada')
      }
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
  const trims=new Map()
  function trim(a,id){
    if(id==='metal'){
      const level=options.reduced?1:.84+.16*Math.cos(t*.096+a.id)
      c.save();c.globalAlpha*=level
      for(const side of [-1,1])glow(side*a.w*.352,.48,.32,'#24efedd2')
      glow(0,.61,.41,'#77ffff88')
      c.restore()
      return
    }
    if(id!=='ice'&&id!=='rock'&&id!=='moss')return
    const variant=a.id%6,side=variant%2?1:-1
    const key=id+variant
    if(!trims.has(key))trims.set(key,makeTrim(id,variant))
    const x=side*(a.w*.32-.14*Math.sin(a.id*5))
    // The lunar sprite has a recessed rim between its two raised craters.
    c.drawImage(trims.get(key),x-.5,id==='rock'?-.303:-.386,1,.5)
    if(id==='ice'&&!options.reduced){
      const f=Math.max(0,Math.cos(t*.056+a.id))**8
      if(f>.06){
        const cy=-.14
        glow(x,cy,.21*f,'#d5ffff')
        line(x-.115*f,cy,x+.115*f,cy,.022,'#fff')
        line(x,cy-.16*f,x,cy+.16*f,.026,'#fff')
      }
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
    c.strokeStyle=danger?'#60200d':'#172549';c.lineWidth=.119;c.stroke()
    const rim=c.createLinearGradient(0,-.52,.17,.48)
    rim.addColorStop(0,'#fff8cd');rim.addColorStop(.28,danger?'#ffb441':'#7abbef')
    rim.addColorStop(.59,'#fffce7');rim.addColorStop(1,danger?'#cd6723':'#5682bc')
    c.strokeStyle=rim;c.lineWidth=.077;c.stroke()
    c.setLineDash([.038,.064]);c.strokeStyle='#39223b99';c.lineWidth=.019;c.stroke()
    c.setLineDash([])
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
  function energyStrip(half,phase,off){
    const rim=c.createLinearGradient(0,-.084,0,.092)
    rim.addColorStop(0,'#fff4cd');rim.addColorStop(.32,'#58404e')
    rim.addColorStop(.68,'#291c39');rim.addColorStop(1,'#c29a68')
    if(off)c.setLineDash([.17,.1])
    line(.08-half,0,half-.08,0,.183,rim)
    line(.08-half,0,half-.08,0,.107,phase?(off?'#dec7fa':'#ad32ff'):'#1acacb')
    if(!off)line(.09-half,-.013,half-.09,-.013,.044,phase?'#ffcaff':'#bcfff7')
    c.setLineDash([])
  }
  // Only the focused pogo casts a contact shadow. Other players can be
  // transparent and their landing hints would compete with the local one.
  let impact
  function contact(a,id,x,y){
    if(q.dnf||q.finish!=null||q.pipe||q.reset||q.cannon||t<0)return
    const height=q.y-y,dx=q.x-x
    // Older servers only send the deck's hit tick. Predictions never
    // manufacture foot events, even when landing on a busy platform.
    const landed=q.foot===undefined?q.last===a.id&&q.launch===a.hit:q.foot?.id===a.id
    const tick=q.foot?.tick??q.launch,age=t-tick
    if(height>=0&&height<.92&&(q.vy<0||landed)&&Math.abs(dx)<a.w/2){
      const shade=1-smooth(height/.92)
      c.save()
      c.translate(dx,.056)
      c.scale(Math.min(.27+.24*shade,a.w/2-Math.abs(dx)),.067+.053*shade)
      c.globalAlpha=shade
      glow(0,0,1,'#210f25f5')
      c.restore()
    }
    if(options.reduced||!landed||age<0||age>=LANDING_TICKS)return
    // Anchor to the deck at the first confirmed contact, even if a snapshot
    // arrives late. Keeping a single event bounds memory during long races.
    if(impact?.tick!==tick||impact.id!==a.id||impact.slot!==q.slot){
      const offset=q.foot?.x??(dx-q.vx*age/HZ)
      impact={tick,id:a.id,slot:q.slot,x:Math.max(-a.w/2,Math.min(a.w/2,offset))}
    }
    const f=age/LANDING_TICKS,strong=id==='boost'||id==='mushroom'||q.type==='flow'
    const ink=id==='ice'?'#dfffff':id==='moss'?'#d8ec51':id==='rock'?'#ead6fb':
      id==='metal'?'#87fcff':'#ffce61'
    c.save();c.translate(impact.x,0)
    c.globalAlpha=1-f*f
    c.save();c.scale(1,.34)
    glow(0,0,(strong?.91:.58)*(1-f),ink)
    c.restore()
    for(let i=0;i<(strong?10:6);i++){
      const side=i%2?1:-1,k=(i*17+a.id)%7
      const px=side*(.08+(.41+k*.071)*f)
      const py=-.025-(strong?1.45:1)*(.23+.04*k)*4*f*(1-f)
      line(px,py,px+side*.038,py+.068*(2*f-1),.033+.006*k,i%3?ink:'#fffbe5')
    }
    c.restore()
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
    if(k==='step')trim(a,id)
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
      energyStrip(w/2,true,off)
      for(let j=-1;j<=1;j++){
        const x=j*.31,on=left>(j+1)*9
        line(x-.075,.19,x+.075,.19,.15,'#2e163c')
        line(x-.075,.19,x+.075,.19,.093,on?'#ffdcff':'#633e74')
        if(on)glow(x,.18,.22,'#fbb2ffc0')
      }
    }
    const draft=updraft(q,a,t)
    if(draft){
      const span=draft.half
      energyStrip(span,false,false)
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
    if(k==='rail'||k==='lift'){
      line(-.13,.23,.13,.23,.33,'#f3c470')
      line(-.13,.23,.13,.23,.284,'#352338')
      text(k==='rail'?'↔':'↕',0,.23,.38)
    }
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
    if(!off)contact(a,id,x,V+b-y)
    if(!taken(q,a)){
      const bob=options.reduced?0:.055*Math.sin(t*.073+a.id)
      if(a.superOre){
        glow(0,bob-.56,1.15,'#feff49')
        sprite('superOre',0,bob-.58,.96,1.06)
        text('+150',0,bob-1.22,.28,'#fff09f')
      }else if(oreVisible(a,s,t))for(let i=0;i<a.gems;i++){
        const dx=(i-(a.gems-1)/2)*.49
        glow(dx,bob-.48,.55,'#acff18b0')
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
      // Keep the history intact for re-entry. Leave room for sparks at both edges.
      if(Math.max(z.y,a.y)<b-.3||Math.min(z.y,a.y)>b+V+.3)continue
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
    const count=own?(strong&&!extra?6:3):strong?Math.min(2,remoteSparks):0
    if(!own)remoteSparks-=count
    for(let i=0;i<count;i++){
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
    const ringAge=own&&feedback?feedback.ringAge:age
    if(extra&&ringAge<14)signals.ripple(-p.vx*age/HZ,p.y-p.base,ringAge/14)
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
    const age=t-p.launch,ready=own&&!feedback?.hold&&canDouble(p,t)
    if(!options.reduced&&age>0&&p.vy>0&&(own||!close))springWake(p,age,own)
    const recent=Math.max(1-(t-(p.warp??-Infinity))/18,
      1-(t-(p.gemAt??-Infinity))/12)
    if(recent>0){
      c.save();c.globalAlpha*=smooth(recent)
      glow(0,-.8,1.22,t-p.gemAt<12?'#adff4cba':'#ffce87ca')
      c.restore()
    }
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
    if(own&&!options.follow&&!boarding&&recentContact(p,t))signals.impact(p,t,options.reduced)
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
        const fill=Math.min(feedback?.hold ? .99 : 1,chargeLevel(p,t))
        if(fill>0&&fill<1){
          const height=coilHeight*fill,source=(tip-top)*fill
          c.drawImage(images.pogoCharged,0,tip-source,w,source,-width/2,coilTop+coilHeight-height,width,height)
        }
      }
      if(ready)springFlash(shaft)
      if(own&&!boarding&&feedback?.mark)signals.spring(feedback.mark)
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
    if(y>V+3)return
    const beam=c.createLinearGradient(0,y,0,y+2.93)
    beam.addColorStop(0,'#ddffffb0');beam.addColorStop(.45,'#60fff96b');beam.addColorStop(1,'#54efff00')
    c.save()
    c.fillStyle=beam
    for(const scale of [1.12,1.05,1,.95,.79,.53]){
      c.globalAlpha=scale===1?.59:.22
      c.beginPath();c.moveTo(x-.78*scale,y-.1);c.lineTo(x+.78*scale,y-.1)
      c.lineTo(x+HATCH*scale,y+2.93);c.lineTo(x-HATCH*scale,y+2.93);c.closePath()
      c.fill()
    }
    const clock=options.reduced?0:t
    for(let i=0;i<3;i++){
      const f=((clock%90+90)/90+i/3)%1
      c.globalAlpha=.6*Math.sin(f*Math.PI)
      c.beginPath();c.ellipse(x,y+2.8*(1-f),HATCH-(HATCH-.73)*f,.16-.06*f,0,0,2*Math.PI)
      c.strokeStyle='#93fff9';c.lineWidth=.024;c.stroke()
    }
    if(!options.reduced)for(let i=0;i<18;i++){
      const f=(t*.013+i*.387)%1
      c.globalAlpha=Math.sin(f*Math.PI)
      glow(x+(1.45-.77*f)*Math.cos(i*13.4),y+2.78*(1-f),.066,'#e3ffff')
    }
    c.restore()
    for(const dir of [-1,1]){
      line(x+dir*.76,y,x+dir*HATCH,y+2.9,.038,beam)
      for(let i=0;i<2;i++){
        const cy=y+1.75+i*.28-(options.reduced?0:.1*Math.sin(t*.15))
        const cx=x+dir*.88
        line(cx-.13,cy,cx,cy-.1,.055,'#bfffff')
        line(cx+.13,cy,cx,cy-.1,.055,'#bfffff')
      }
    }
    sprite('ship',x,y-1.17,4.52,2.88)
    if(timeRate(s)&&y>-.5&&q.finish==null){
      const bonus=timePoints(s,t)
      const labelY=Math.max(.56,y-.95)
      line(x+2.9,labelY,x+5.25,labelY,.76,'#1c1738ed')
      text('⏳ +'+bonus,x+4.08,labelY,.41,'#ffe184')
    }
    for(const dir of [-1,1])glow(x+dir*1.31,y-.57,.52,'#ffc34c99')
    glow(x,y,1.28,'#65ffed')
    c.save();c.translate(x,y);c.scale(1,.22)
    glow(0,0,1.55,'#acffff');c.restore()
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
  function landingMarker(x,y){
    c.save()
    for(const [ink,width] of [['#291633',.105],['#fff4a8',.054]]){
      for(const d of [-1,1]){
        line(x+d*.12,y-.04,x+d*.34,y-.04,width,ink)
        line(x+d*.34,y-.04,x+d*.4,y-.14,width,ink)
      }
    }
    text('▼',x,y-.23,.33,'#fff4a8')
    c.restore()
  }
  function draw(state,pads,players,focus,tick,opts,signal){
    t=tick;q=focus;s=state.settings;options=opts
    feedback=signal;remoteSparks=4
    // Trigger once per recharge, not at every bounce or on both wrap copies.
    if(chargeSlot!==q.slot){
      chargeSlot=q.slot;charging=false;flashAt=edgeAt=-Infinity;lastX=q.x
    }
    if(chargeLevel(q,t)<1){
      // A server snapshot can briefly rewind the predicted frame.
      if(t>flashAt)charging=true
    }else if(charging&&!feedback?.hold&&canDouble(q,t)){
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
    // Search nominal heights with clearance for the full lift stroke (0.64 m).
    const liftMargin=.65
    for(let i=firstPadAtOrAbove(pads,b-1.6-liftMargin);i<pads.length;i++){
      const a=pads[i]
      if(a.y>b+V+.9+liftMargin)break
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
      if(mark)landingMarker(mark.x,V+b-mark.y)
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
    charging=false;flashAt=-Infinity;impact=undefined
  }}
}
