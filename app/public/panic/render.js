import {sprites,colors,sparkle,random} from './art.js'
import {MAX_STOP,LOSS_MS,popAt,RISK_MS,RESCUE_MS} from './rules.js'
export {LOSS_MS}
export const levels=['Leicht','Mittel','Schwer','Profi']

export function scenery(canvas){
  const w=canvas.width=innerWidth,h=canvas.height=innerHeight
  const g=canvas.getContext('2d'),rand=random(2012)
  const sky=g.createLinearGradient(0,0,0,h)
  ;['#070e2f','#262064','#563da4','#d369ca','#311d58'].forEach((v,i)=>sky.addColorStop(i/4,v))
  g.fillStyle=sky;g.fillRect(0,0,w,h)
  for(let i=0;i<w*h/2400;i++){
    const x=rand()*w,y=rand()*h*.74
    if(i%11===0)sparkle(g,x,y,2+rand()*5,'#fff9ec')
    else{g.fillStyle=i%2?'#ada9fe':'#fff';g.fillRect(x,y,1.7,1.7)}
  }
  g.save()
  const r=Math.min(w*.1,h*.14)
  g.translate(w*.89,h*.27);g.rotate(-.43)
  const planet=g.createLinearGradient(-r,-r,r*.4,r)
  planet.addColorStop(0,'#ffb5ce');planet.addColorStop(.4,'#a175e5');planet.addColorStop(.9,'#43228c')
  g.fillStyle=planet;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill()
  g.strokeStyle='#ffafdd99';g.lineWidth=r*.11;g.beginPath();g.ellipse(0,0,r*1.65,r*.24,0,-.93,Math.PI+.93);g.stroke()
  g.restore()
  for(let i=0;i<3;i++){
    g.fillStyle=['#7b45a2','#432c7f','#191845'][i]
    g.beginPath();g.moveTo(0,h)
    for(let x=0;x<w+120;x+=60)g.lineTo(x,h*(.78+i*.056-rand()*.15))
    g.lineTo(w,h);g.fill()
  }
  g.fillStyle='#100c30';g.fillRect(0,h*.85,w,h*.15)
  g.strokeStyle='#8c5cfa66';g.lineWidth=1.5;g.beginPath()
  for(let i=-16;i<=16;i++){g.moveTo(w/2+i*w*.036,.85*h);g.lineTo(w/2+i*w*.09,h)}
  for(const y of [.85,.864,.885,.915,.96]){g.moveTo(0,h*y);g.lineTo(w,h*y)}
  g.stroke()
}

function box(g,x,y,w,h,r,fill){
  g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill()
}
function label(g,text,x,y,size,color,align='center',max=590){
  g.font='800 '+size+'px "Barlow Condensed",sans-serif'
  g.textAlign=align;g.fillStyle=color;g.fillText(text,x,y,max)
}
// The rail occupies the name slot, clear of the top playable row. Mini
// squares show the actual bar width, a single stack shows its layer count.
function attackRail(g,p,now){
  const width=p.overflow?322:376
  const slot=Math.min(120,width/p.warnings.length)
  for(const [i,a] of p.warnings.entries()){
    const x=20+i*slot,w=slot-7
    const metal=a.type===8
    const color=metal?'#ffbf54':a.chain?'#ff7292':'#80dfff'
    const y=a.building?12+2*Math.sin(now/95):12
    box(g,x,y,w,46,9,color)
    box(g,x+3,y+3,w-6,40,7,metal?'#563d35':a.chain?'#532549':'#20385a')
    if(a.chain||metal){
      for(let j=0;j<3;j++)box(g,x+8,y+9+j*11,w*.23,7,2,color)
      label(g,metal?'⚡':'×'+a.h,x+w*.66,y+35,35,'#fff','center',w*.52)
    }else{
      const step=Math.min(16,(w-10)/a.w)
      for(let j=0;j<a.w;j++)box(g,x+(w-a.w*step)/2+j*step,y+14,step-2,18,3,color)
    }
    if(a.building)box(g,x+6,y+41,(w-12)*(.55+.45*Math.sin(now/150)),3,1,'white')
  }
  if(p.overflow)label(g,'+'+p.overflow,367,49,36,'#fff','center',54)
}
// A single chassis spans empty columns. The seams are the layers that can
// be released on successive hits, with a separate amber trim for metal.
function barrier(g,b,offset,m,t){
  const metal=b.type===8,w=b.w*100
  const x=b.i%6*100
  let y=Math.floor(b.i/6)*100-offset
  const active=m?.indices.includes(b.i)
  if(active&&m.kind==='fall')y-=100*t
  if(active&&m.kind==='drop')y-=100*b.h*t
  const trim=metal?'#ffbf3d':'#b8c5e1'
  g.save();g.translate(x,y)
  for(let row=b.h-1;row>=0;row--){
    g.save();g.translate(0,-100*row)
    if(!row&&active&&m.kind==='pop')g.globalAlpha=.55+.4*Math.cos(16*t)
    const fill=g.createLinearGradient(0,0,0,100)
    fill.addColorStop(0,metal?'#866441':'#8496bb')
    fill.addColorStop(.4,metal?'#473752':'#495880')
    fill.addColorStop(1,metal?'#251d34':'#25294b')
    box(g,1,1,w-2,98,12,'#100d28')
    box(g,5,4,w-10,89,10,trim)
    box(g,8,10,w-16,79,9,fill)
    for(const xx of [20,w-30])for(const yy of [18,69]){
      box(g,xx,yy,11,11,6,'#161533');box(g,xx,yy,9,7,5,trim)
    }
    for(let d=46;d<w/2-52;d+=33){
      for(const sign of [-1,1]){
        const xx=sign===1?d:w-d
        g.beginPath();g.moveTo(xx,33);g.lineTo(xx+sign*13,49);g.lineTo(xx,65)
        g.lineWidth=9;g.strokeStyle=metal?trim:'#a2bbe077';g.stroke()
      }
    }
    if(metal)g.drawImage(sprites[7],w/2-40,9,80,80)
    else{
      box(g,w/2-40,26,80,47,15,'#151834')
      for(const dx of [-23,11])box(g,w/2+dx,35,12,25,6,active&&m.kind==='pop'?'#78ffd3':'#ff8294')
    }
    if(!row&&active&&m.kind==='pop')box(g,10,10,w-20,80,8,'#cfffff88')
    g.restore()
  }
  // Join layers visually so two separate attacks can be told apart.
  for(let row=1;row<b.h;row++){
    const seam=100*(1-row)
    for(const xx of [25,w-25]){
      box(g,xx-14,seam-36,28,66,8,'#171632')
      box(g,xx-10,seam-32,20,58,5,trim)
      for(const dy of [-23,9])box(g,xx-6,seam+dy,12,10,4,'#495880')
    }
  }
  g.restore()
}
const effects=new WeakMap()
function particles(g,c,p,now,age){
  let group=effects.get(c)
  if(!group||group.serial>p.serial||now<group.now){
    group={serial:0,now,bursts:[]}
    effects.set(c,group)
  }
  group.now=now
  for(const m of p.motions){
    if(m.kind!=='pop'||m.serial<=group.serial)continue
    group.serial=m.serial
    const rand=random(m.serial),bits=[]
    for(let n=0;!reduced.matches&&n<m.count;n++){
      const i=m.indices[n]
      const count=m.chain>=10?20:m.chain>=4?14:8
      for(let k=0;k<count;k++)bits.push({
        x:i%6+.5,y:Math.floor(i/6)+.5-p.rise,
        dx:(rand()-.5)*(k<8?1.8:3),dy:rand()*(k<8?-1.6:-2.2),
        color:k>=8?'#ffdf67':k%2?'white':colors[m.colors[n]],
        at:popAt(m,n+1)
      })
    }
    group.bursts.push({bits,start:now-(m.duration-m.left+age),m})
  }
  group.bursts=group.bursts.filter(f=>now-f.start<f.m.duration+500)
  let caption
  for(const fx of group.bursts){
    const elapsed=now-fx.start
    if(!reduced.matches)for(const b of fx.bits){
      const t=(elapsed-b.at)/350
      if(t<0||t>=1)continue
      sparkle(g,100*(b.x+b.dx*t),100*(b.y+b.dy*t+t*t),15*(1-t),b.color)
    }
    const m=fx.m
    if((m.chain>1||m.shock||m.count>=4||m.risk)&&(!caption||m.chain>=caption.m.chain))caption=fx
  }
  return caption
}

// Keep the cursor and occupied rows free. On a tall stack the compact
// callout takes the score slot, leaving danger and incoming attacks visible.
function feedback(g,p,fx,now,age){
  const saved=p.rescue&&!p.danger&&p.rescue.left>age?p.rescue:null
  if(!fx&&!saved)return
  const m=fx?.m,chain=saved?0:m.chain
  const elapsed=saved?RESCUE_MS-saved.left+age:now-fx.start
  const duration=saved?RESCUE_MS:m.duration+500
  const color=saved?'#78ffd1':chain>=10?'#ffdf67':chain>=7?'#ff89ed':chain>=5?'#ffc769':chain>=3?'#81efff':'#ffed76'
  const title=saved?'GERETTET!':chain>=10?'PANEL PANIC!':chain>=7?'UNGLAUBLICH!':
    chain>=5?'FANTASTISCH!':chain>1?'KETTE ×'+chain:m.shock?'SCHOCK!':m.count>=4?m.count+'er KOMBO':'RISIKO +'+m.risk
  const bonus=saved?saved.bonus:m.bonus
  const details=[]
  if(chain>=5)details.push('KETTE ×'+chain)
  if(!saved&&m.risk&&!title.startsWith('RISIKO'))details.push('RISIKO +'+m.risk)
  if(bonus)details.push('STOPP +'+seconds(bonus))
  const motion=!reduced.matches
  const pulse=motion&&chain>=5?Math.max(0,1-elapsed/320):0
  g.save()
  g.globalAlpha=Math.min(1,(duration-elapsed)/300)
  if((chain>=3||saved)&&!p.danger){
    let rim=color
    if(motion&&chain>=7){
      const y=1450-(elapsed%1150)*1.45
      rim=g.createLinearGradient(0,y-330,0,y+330)
      const wave=chain>=10?['#ff699f','#ffdb52','#fff','#68ffeb','#9d80ff']:[color,'#99faff','#fff','#99faff',color]
      wave.forEach((v,i)=>rim.addColorStop(i/4,v))
    }
    g.strokeStyle=rim;g.lineWidth=7+3*pulse
    g.shadowColor=color;g.shadowBlur=8+14*pulse
    g.beginPath();g.roundRect(5,5,610,1310,22);g.stroke()
    g.shadowBlur=0
  }
  if(!saved||saved.close){
    if(p.y>=3&&!/[1-9]/.test(p.cells.slice(0,18))){
      g.translate(310,181)
      g.scale(1+pulse*.09,1+pulse*.09)
      g.shadowColor='#250f3e';g.shadowBlur=8
      label(g,title,0,9,73,color,'center',516)
      if(details.length)label(g,details.join(' · '),0,61,42,'#abfff1','center',540)
    }else if(!p.warnings?.length){
      box(g,320,7,288,59,15,'#222054')
      label(g,title,464,51,43,color,'center',274)
    }
  }
  g.restore()
}

// Warn only the stacks that are approaching the ceiling. The pulse follows
// simulation time so it freezes with a paused round.
const reduced=globalThis.LANcadeMotion
function bounce(p,now,moving){
  const lift=Array(6).fill(0)
  if(reduced.matches||p.out)return lift
  for(let x=0;x<6;x++){
    let i=x
    while(i<18&&p.cells[i]==='0')i+=6
    if(i>=18||moving[i])continue
    const height=2-Math.floor(i/6)+p.rise
    const period=height>=2?310:490
    const phase=((now+x*22)%period)/period
    lift[x]=Math.min(14,7*height)*Math.max(0,1-((phase-.34)/.34)**2)
  }
  return lift
}
const seconds=ms=>(Math.ceil(ms/100)/10).toFixed(1).replace('.',',')+' s'

// Time since elimination is shared by the main view, thumbnail and zoom.
const SHAKE_MS=290
function shake(canvas,ms){
  if(ms!==null&&ms<SHAKE_MS){
    const force=(1-ms/SHAKE_MS)**.7
    canvas.style.translate=2.7*force*Math.sin(ms*.116)+'% '+.65*force*Math.sin(ms*.159)+'%'
  }else if(canvas.style.translate)canvas.style.translate=''
}
function tumble(g,i,ms,block){
  const x=i%6,y=Math.floor(i/6)
  // Release the bottom rows first. A solid barrier drops in one piece.
  const delay=(12-y)*10+(x*19+y*13)%47
  const t=Math.max(0,ms-SHAKE_MS-delay)/1000
  const drift=((i*31)%17-8)*t
  g.translate(drift*7,2500*t*t)
  if(!block){
    g.translate(x*100+50,y*100+50)
    g.rotate(drift*.17)
    g.translate(-x*100-50,-y*100-50)
  }
}

// Logical board coordinates are in hundredths of a tile. The final 40 units
// show the next row, with the whole row visible as the stack rises.
import {tileDetail} from '../personal-preview.js'
export function draw(canvas,p,now,age,main,loss=p.out&&!p.quit?LOSS_MS:null){
  const lost=loss!==null
  shake(canvas,loss)
  const width=Math.round(canvas.clientWidth*Math.min(devicePixelRatio,2))
  if(!width)return
  const height=Math.round(width*1320/620)
  if(canvas.width!==width||canvas.height!==height){
    canvas.width=width;canvas.height=height
  }
  const g=canvas.getContext('2d')
  g.setTransform(width/620,0,0,height/1320,0,0)
  const accent=lost||p.danger?'#ff5367':main?'#64ffd9':'#b199ff'
  box(g,0,0,620,1320,26,accent)
  box(g,5,5,610,1310,23,'#222054')
  const compact=canvas.clientWidth<180
  const alert=lost||p.out?'':p.freeze?'Stopp · '+seconds(p.freeze):p.danger?'Gefahr! '+seconds(p.grace-p.danger):
    p.riskRows&&!p.warnings?.length?'Risiko ×'+p.riskRows+' · '+seconds(p.riskLeft):''
  const title=p.cpuLevel===undefined||compact?p.name:p.name+' · '+levels[p.cpuLevel]
  if(!lost&&!p.out&&p.warnings?.length){
    attackRail(g,p,now)
    const status=alert||(p.arrival?'↓ '+seconds(p.arrival):p.warnings[0].building?'Aufbau':'↓')
    label(g,status,598,51,43,p.danger?'#ff8596':'#ffdf67','right',190)
  }else{
    label(g,main&&alert?alert:title,22,55,compact?63:46,main&&alert?'#ffcd72':accent,'left',390)
    label(g,p.score,598,55,compact?58:45,'#ffdf67','right',185)
  }
  g.save();g.translate(10,70);g.beginPath();g.rect(0,0,600,1240);g.clip()
  g.fillStyle='#0a0c28';g.fillRect(0,0,600,1240)
  const pref=globalThis.lcPersonal||{}
  const offset=p.rise*100
  if(pref.grid===1){g.fillStyle='#516398';g.fillRect(0,0,600,1240)}
  if(pref.grid!==2)for(let i=0;i<78;i++){
    const x=i%6*100,y=Math.floor(i/6)*100-offset
    g.fillStyle=(i+Math.floor(i/6))%2?'#15173b':'#111233'
    g.fillRect(x+1,y+1,98,98)
  }
  const moving=Array(72)
  if(!lost)for(const m of p.motions){
    if(m.kind!=='hover')for(let n=m.cleared??0;n<m.indices.length;n++)moving[m.indices[n]]=m
  }
  const jump=lost?Array(6).fill(0):bounce(p,now,moving)
  const remaining=m=>Math.max(0,m.left-age)/m.duration
  const cleared=loss>=LOSS_MS
  for(let i=0;!cleared&&i<78;i++){
    const id=+(i<72?p.cells[i]:p.next[i-72])
    if(!id||id===6||id===8)continue
    let x=i%6*100,y=Math.floor(i/6)*100-offset,s=100
    const m=moving[i]
    if(m){
      const t=remaining(m)
      if(m.kind==='swap')x+=100*t*(m.indices[0]===i?1:-1)
      if(m.kind==='fall')y-=100*t
      if(m.kind==='drop')y-=200*t
      if(m.kind==='pop'){
        const elapsed=m.duration-m.left+age
        const until=popAt(m,m.indices.indexOf(i)+1)-elapsed
        // Keep the symbol legible until its own beat. Only the server can
        // open a gap, even if a network snapshot arrives a little late.
        s=reduced.matches?100:100*Math.min(1,Math.max(.55,until/40))
        x+=(100-s)/2;y+=(100-s)/2
        const flashing=elapsed<popAt(m,0)&&!reduced.matches
        g.globalAlpha=flashing ? .8+.19*Math.cos(elapsed*.018) : .72
      }
    }else if(i<72&&jump[i%6]){
      // Compress the top tile slightly so the warning never hides it.
      const dy=jump[i%6]
      y-=Math.min(dy,Math.max(0,y))
      if(i<6){s-=dy*.55;x+=(100-s)/2}
    }
    if(i>=72)g.globalAlpha=.54
    if(lost){g.save();tumble(g,i,loss,false)}
    g.drawImage(sprites[id],x,y,s,s)
    tileDetail(g,pref,x,y,s,Number(id))
    if(lost)g.restore()
    g.globalAlpha=1
  }
  if(!cleared)for(const block of p.blocks){
    g.save()
    if(lost)tumble(g,block.i,loss,true)
    const m=moving[block.i]
    const dy=m?0:Math.max(...jump.slice(block.i%6,block.i%6+block.w))
    barrier(g,block,offset+dy,m,m?remaining(m):0)
    if(m?.revealed){
      const start=m.indices.indexOf(block.i)-m.count
      for(let x=0;x<block.w;x++){
        const color=m.revealed[start+x]
        if(color)g.drawImage(sprites[color],(block.i%6+x)*100,Math.floor(block.i/6)*100-offset,100,100)
      }
    }
    g.restore()
  }
  g.fillStyle='#08051b99';g.fillRect(0,1200,600,40)
  if(!lost&&p.freeze){
    g.fillStyle='#6bf5ff';g.fillRect(0,1200,600*p.freeze/MAX_STOP,12)
  }
  if(!lost&&p.danger){
    g.save()
    g.globalAlpha=reduced.matches ? .24 : .19+.14*Math.cos(now/75)
    g.fillStyle='#ff3e62'
    for(let x=0;x<6;x++)if(p.cells[x]!=='0')g.fillRect(x*100,0,100,190)
    g.restore()
    g.fillStyle=accent;g.fillRect(0,0,600*(1-p.danger/p.grace),12)
  }else if(!lost&&p.riskRows){
    g.fillStyle='#ffbf44';g.fillRect(0,1224,600*p.riskLeft/RISK_MS,10)
  }
  const fx=main&&!lost&&!p.out&&p.online?particles(g,canvas,p,now,age):null
  if(!p.out&&!lost){
    const x=p.x*100+2,y=p.y*100-offset+2
    g.lineJoin='round'
    for(const [color,width] of [['#140b33',20],[['white','#89ffee','#ffcf4e'][pref.cursor||0],11]]){
      g.beginPath();g.roundRect(x,y,196,96,14);g.strokeStyle=color;g.lineWidth=width;g.stroke()
    }
    for(const dx of [0,196])for(const dy of [0,96])box(g,x+dx-10,y+dy-10,20,20,5,'#fff16e')
  }
  if(lost||p.out||!p.online){
    if(lost)g.globalAlpha=Math.min(1,Math.max(0,(loss-650)/250))
    g.fillStyle='#0e0828a8';g.fillRect(0,0,600,1240)
    label(g,lost?'Aus!':p.quit?'Aufgegeben':'Offline',300,615,96,'#ffcb71')
  }
  g.restore()
  if(canvas.dataset.role==='rival'&&!lost){
    g.beginPath();g.roundRect(7,7,606,1306,21)
    g.strokeStyle='#ff415d';g.lineWidth=7;g.stroke()
  }
  if(main&&!lost&&!p.out&&p.online&&(pref.chains!==false||!(fx?.m?.chain>1)))feedback(g,p,fx,now,age)
}
