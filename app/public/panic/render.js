import {botLevels as levels} from '../bot-levels.js'
import {scaledArt,colors,sparkle,random} from './art.js'
import {tileArt} from './tile-sets.js'
import {roomForCaption,matchBadges} from './feedback.js'
import {LOSS_MS,LAND_MS,popAt,revealAt,RISK_MS,RESCUE_MS} from './rules.js'
export {LOSS_MS}
export {levels}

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
    const moving=a.building&&!reduced.matches
    const y=moving?12+2*Math.sin(now/95):12
    box(g,x,y,w,46,9,color)
    box(g,x+3,y+3,w-6,40,7,metal?'#563d35':a.chain?'#532549':'#20385a')
    if(a.chain||metal){
      for(let j=0;j<3;j++)box(g,x+8,y+9+j*11,w*.23,7,2,color)
      label(g,metal?'⚡':'×'+a.h,x+w*.66,y+35,35,'#fff','center',w*.52)
    }else{
      const step=Math.min(16,(w-10)/a.w)
      for(let j=0;j<a.w;j++)box(g,x+(w-a.w*step)/2+j*step,y+14,step-2,18,3,color)
    }
    if(a.building)box(g,x+6,y+41,(w-12)*(moving ? .55+.45*Math.sin(now/150) : .75),3,1,'white')
  }
  if(p.overflow)label(g,'+'+p.overflow,367,49,36,'#fff','center',54)
}
// The simulation only sends widths of 3–6 cells. Share the static metalwork
// across players and layers, keeping joints and release lights independent.
const rails=new Map()
function rail(w,metal,style){
  const key=metal?-w-(style||0)*1000:w
  if(rails.has(key))return rails.get(key)
  const canvas=document.createElement('canvas')
  canvas.width=w*1.5;canvas.height=150
  const g=canvas.getContext('2d')
  g.scale(1.5,1.5)
  const steel=g.createLinearGradient(0,3,0,95)
  const stops=metal?['#fff9c5','#ffc545','#974421','#451f36','#ff9e28']:
    ['#e1faff','#95abdc','#495880','#25294b','#748bc0']
  stops.forEach((v,i)=>steel.addColorStop(i/4,v))
  const trim=metal?'#ffbf3d':'#b8c5e1'
  box(g,1,1,w-2,98,14,'#100d28')
  box(g,4,4,w-8,90,12,steel)
  box(g,13,16,w-26,67,9,trim)
  box(g,13,13,w-26,67,9,metal?'#331b36':'#1a2143')
  box(g,16,19,w-32,59,7,metal?'#532637':'#39486c')
  const cx=w/2
  for(const sign of [-1,1]){
    g.save()
    if(sign<0){g.translate(w,0);g.scale(-1,1)}
    for(let d=45;d<cx-58;d+=32){
      g.beginPath()
      if(metal){
        g.moveTo(d,72);g.lineTo(d+17,25);g.lineTo(d+33,25);g.lineTo(d+16,72)
      }else{
        g.moveTo(d,31);g.lineTo(d+13,31);g.lineTo(d+26,49)
        g.lineTo(d+13,67);g.lineTo(d,67);g.lineTo(d+13,49)
      }
      g.fillStyle=metal?'#ffb32f':'#91abd5';g.fill()
    }
    box(g,10,9,27,79,6,steel)
    for(const dy of [19,69]){
      box(g,17,dy,13,13,6,'#171632')
      box(g,19,dy+1,9,8,4,trim)
    }
    g.restore()
  }
  box(g,cx-51,8,102,80,22,steel)
  box(g,cx-44,14,88,67,17,'#12132e')
  if(metal)g.drawImage(tileArt(7,style,123),cx-41,7,82,82)
  else{
    g.shadowColor='#ff3057';g.shadowBlur=12
    for(const dx of [-24,10]){
      box(g,cx+dx,31,14,33,7,'#ff577b')
      box(g,cx+dx+3,33,8,13,4,'#ffe0dd')
    }
  }
  rails.set(key,canvas)
  return canvas
}

function barrier(g,b,offset,m,t,px,style,tile){
  const metal=b.type===8,w=b.w*100
  const x=b.i%6*100
  let y=Math.floor(b.i/6)*100-offset
  const active=m?.indices.includes(b.i)
  if(active&&m.kind==='fall')y-=100*t
  if(active&&m.kind==='drop')y-=100*b.h*t
  const trim=metal?'#ffbf3d':'#b8c5e1'
  const plate=scaledArt(rail(w,metal,style),px)
  g.save();g.translate(x,y)
  for(let row=b.h-1;row>=0;row--){
    g.save();g.translate(0,-100*row)
    g.drawImage(plate,0,0,w,100)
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
  if(active&&m.kind==='pop'){
    const elapsed=m.duration-m.left
    const flash=elapsed<m.flash
    const glow=reduced.matches ? .35 : .36+.25*Math.cos(elapsed*.018)
    for(let row=0;row<b.h;row++){
      const top=-100*row
      if(flash){
        g.globalAlpha=glow
        box(g,3,3+top,w-6,94,12,'#fff')
        g.globalAlpha=1
        continue
      }
      // The server sweeps across the entire board from right to left.
      // A zero removes the cover to expose the intact plate underneath.
      const left=m.indices.indexOf(b.i-row*6)-m.count
      for(let col=0;col<b.w;col++){
        const x=col*100,n=left-col
        const color=m.revealed[n]
        if(color){
          if(color!=='0'){
            box(g,x,top,100,100,0,'#0a0c28')
            g.drawImage(tile(+color),x,top,100,100)
          }
          const age=elapsed-revealAt(m,n)
          if(age<100&&!reduced.matches){
            g.globalAlpha=.5*(1-age/100)
            box(g,x+3,top+3,94,94,12,'#fff')
            g.globalAlpha=1
          }
          continue
        }
        const next=n===m.revealed.length
        box(g,x+1,top+1,98,98,10,next?'#fff':trim)
        box(g,x+5,top+6,90,90,8,metal?'#572e38':'#263962')
        box(g,x+9,top+10,82,73,6,metal?'#a4562d':'#50699f')
        box(g,x+12,top+11,76,5,2,trim)
        const mark=next?'#fff':metal?'#ffda67':'#a2e8ff'
        if(row){
          for(const dy of [33,52])box(g,x+26,top+dy,48,10,3,mark)
        }else sparkle(g,x+50,top+48,next?30:20,mark)
      }
    }
  }
  g.restore()
}
// Attach the count to its group, even when another match, a warning or a
// rescue owns the caption. Prefer empty space, then a locked group member.
function showBadges(g,p,m,elapsed,used){
  if(elapsed<0||elapsed>=m.first)return
  const badges=matchBadges(m)
  if(!badges.length)return
  const run=m.indices.slice(0,m.count)
  const cursor=p.y*6+p.x
  const free=i=>i>=0&&i!==cursor&&i!==cursor+1&&!used.has(i)&&Math.floor(i/6)>=p.rise
  const above=run.map(i=>i-6).filter(i=>free(i)&&+p.cells[i]===0&&i>=18)
  const places=above.concat(run.filter(free))
  const t=elapsed/m.first
  g.save()
  g.globalAlpha=Math.min(1,(1-t)*5)
  for(const badge of badges){
    const i=places.shift()
    if(i===undefined)break
    used.add(i)
    const x=(i%6)*100+50,y=(Math.floor(i/6)-p.rise)*100+50
    const offset=reduced.matches?0:Math.round(9*(1-Math.min(1,t*3))**2)
    const color=badge.startsWith('×')?'#7bffcf':'#ffce57'
    g.save()
    g.translate(x,y+offset)
    box(g,-48,-44,96,88,17,'#120b32')
    box(g,-43,-39,86,75,13,color)
    box(g,-37,-33,74,63,9,'#231942')
    label(g,badge,0,20,64,color,'center',70)
    g.restore()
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
    const rand=random(m.serial),bits=[],rings=[]
    for(let n=0;!reduced.matches&&n<m.count;n++){
      const i=m.indices[n]
      const count=m.chain>=10?20:m.chain>=4||m.count>=6?14:8
      const x=i%6+.5,y=Math.floor(i/6)+.5-p.rise,at=popAt(m,n+1)
      rings.push({x,y,at,color:colors[m.colors[n]]})
      for(let k=0;k<count;k++)bits.push({
        x,y,at,
        dx:(rand()-.5)*(k<8?1.8:3),dy:rand()*(k<8?-1.6:-2.2),
        color:k>=8?'#ffdf67':k%2?'white':colors[m.colors[n]]
      })
    }
    group.bursts.push({bits,rings,start:now-(m.duration-m.left+age),m})
  }
  group.bursts=group.bursts.filter(f=>now-f.start<f.m.duration+500)
  let caption
  for(const fx of group.bursts){
    const elapsed=now-fx.start
    // Trace the next tile, then let its rim dissolve on the actual pop beat.
    // The vacant centre leaves the face and the incoming tile unobstructed.
    if(!reduced.matches)for(const ring of fx.rings){
      const dt=elapsed-ring.at
      if(dt< -150||dt>=195)continue
      const t=Math.max(0,dt/195)
      const r=dt<0?46:32+24*t*(2-t)
      g.globalAlpha=dt<0?(1+dt/150)*.95:1-t
      g.lineWidth=dt<0?6:9-6*t
      g.strokeStyle=dt<0?'#ffffdd':ring.color
      g.beginPath();g.roundRect(100*ring.x-r,100*ring.y-r,2*r,2*r,19+25*t);g.stroke()
      g.globalAlpha=1
    }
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
    if(roomForCaption(p)){
      g.translate(310,181)
      g.scale(1+pulse*.09,1+pulse*.09)
      const flares=chain>=3||saved||m.shock
      if(flares){
        for(const side of [-1,1]){
          sparkle(g,side*251,-15,21,color)
          sparkle(g,side*269,-41,8,'#fff')
        }
      }
      const span=flares?440:516
      label(g,title,0,15,73,'#080620','center',span)
      label(g,title,0,9,73,color,'center',span)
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

function cursor(g,pref,x,y){
  g.lineJoin='round'
  for(const [color,width] of [['#140b33',20],[['white','#89ffee','#ffcf4e'][pref.cursor||0],11]]){
    g.beginPath();g.roundRect(x,y,196,96,14);g.strokeStyle=color;g.lineWidth=width;g.stroke()
  }
  for(const dx of [0,196])for(const dy of [0,96])box(g,x+dx-10,y+dy-10,20,20,5,'#fff16e')
}

// Draw on the seam of the submitted pair, independently of the cursor.
// Status is conveyed by shape as well as colour, including with motion off.
function swapMark(g,mark,offset){
  const {index,status,age,duration}=mark
  const pending=status==='pending',success=status==='swapped'
  g.save()
  g.translate(index%6*100+100,Math.floor(index/6)*100+50-offset)
  g.lineJoin=g.lineCap='round'
  if(!pending&&!reduced.matches){
    const impulse=success?30:40
    g.globalAlpha=Math.min(1,(duration-age)/(duration-impulse))
  }
  const color=pending?'#fff5b0':success?'#71ffdb':'#ff8295'
  for(const [ink,width] of [['#120c31',16],[color,8]]){
    g.strokeStyle=ink
    g.lineWidth=width
    g.beginPath()
    if(pending){
      for(const x of [-1,1])for(const y of [-1,1]){
        g.moveTo(x*69,y*42);g.lineTo(x*91,y*42);g.lineTo(x*91,y*23)
      }
    }else{
      g.moveTo(-17,success?-1:0)
      if(success)g.lineTo(-5,12)
      g.lineTo(17,success?-13:0)
    }
    g.stroke()
  }
  if(pending&&age>=250){
    box(g,-25,-11,50,22,10,'#120c31')
    for(const x of [-13,0,13])box(g,x-4,-4,8,8,4,color)
  }
  g.restore()
}

function makeGrid(columns,rows){
  const paths=[new Path2D(),new Path2D()]
  for(let y=0;y<rows;y++)for(let x=0;x<columns;x++)
    paths[(x+y)%2].rect(x*100+1,y*100+1,98,98)
  return paths
}
const boardGrid=makeGrid(6,14),previewGrid=makeGrid(12,3)
function grid(g,pref,offset,paths=boardGrid){
  if(pref.grid===2)return
  g.save()
  g.translate(0,-offset)
  g.fillStyle='#111333';g.fill(paths[0])
  g.fillStyle='#16193f';g.fill(paths[1])
  g.restore()
}

// Show the player's actual tile, grid and cursor choices without starting a board.
export function drawPreview(canvas,pref){
  const g=canvas.getContext('2d')
  const scale=canvas.height/300
  g.save()
  g.fillStyle=pref.grid===1?'#516398':'#0a0c28'
  g.fillRect(0,0,canvas.width,canvas.height)
  g.translate(canvas.width/2,0)
  g.scale(scale,scale)
  g.translate(-600,0)
  grid(g,pref,0,previewGrid)
  g.translate(300,0)
  const tiles=[0,2,1,5,7,0,4,3,5,9,4,2]
  for(const [i,id] of tiles.entries()){
    if(!id)continue
    const x=i%6*100,y=i<6?100:200
    g.drawImage(tileArt(id,pref.block,100*scale),x,y,100,100)
  }
  cursor(g,pref,202,102)
  g.restore()
}

// Logical board coordinates are in hundredths of a tile. The final 40 units
// show the next row, with the whole row visible as the stack rises.
export function draw(canvas,p,now,age,main,loss=p.out&&!p.quit?LOSS_MS:null,mark=null){
  const lost=loss!==null
  shake(canvas,loss)
  const cssWidth=canvas.clientWidth
  const width=Math.round(cssWidth*Math.min(devicePixelRatio,2))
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
  const compact=cssWidth<180
  const miniature=cssWidth<130&&canvas.classList.contains('other')&&!canvas.closest('.finale')
  const px=width/6.2
  const pref=globalThis.lcPersonal||{}
  const tile=id=>tileArt(id,pref.block,px,miniature)
  const alert=lost||p.out?'':p.freeze?'Stopp · '+seconds(p.freeze):p.danger?'Gefahr! '+seconds(p.grace-p.danger):
    p.riskRows&&!p.warnings?.length?'Risiko ×'+p.riskRows+' · '+seconds(p.riskLeft):''
  const title=p.cpuLevel===undefined||compact?p.name:p.name+' · '+levels[p.cpuLevel]
  if(!lost&&!p.out&&p.warnings?.length){
    attackRail(g,p,now)
    const status=alert||(p.arrival?'↓ '+seconds(p.arrival):p.warnings[0].building?'Aufbau':'↓')
    label(g,status,598,51,43,p.danger?'#ff8596':'#ffdf67','right',190)
  }else if(miniature&&cssWidth>=60){
    const pad=Math.max(28,Math.round(3200/cssWidth))
    label(g,title,pad,63,74,accent,'left',420-2*pad)
    label(g,p.score,620-pad,63,69,'#ffdf67','right',185)
  }else{
    label(g,main&&alert?alert:title,22,55,compact?63:46,main&&alert?'#ffcd72':accent,'left',390)
    label(g,p.score,598,55,compact?58:45,'#ffdf67','right',185)
  }
  g.save();g.translate(10,70);g.beginPath();g.rect(0,0,600,1240);g.clip()
  const offset=p.rise*100
  g.fillStyle=pref.grid===1?'#516398':'#0a0c28';g.fillRect(0,0,600,1240)
  grid(g,pref,offset)
  const moving=Array(72)
  if(!lost)for(const m of p.motions){
    if(m.kind!=='hover')for(let n=m.cleared??0;n<m.indices.length;n++)moving[m.indices[n]]=m
  }
  const jump=lost?Array(6).fill(0):bounce(p,now,moving)
  const settle=!lost&&!reduced.matches&&p.impact?Math.max(0,p.impact.left-age)/LAND_MS:0
  const remaining=m=>Math.max(0,m.left-age)/m.duration
  const cleared=loss>=LOSS_MS
  for(let i=0;!cleared&&i<78;i++){
    const id=+(i<72?p.cells[i]:p.next[i-72])
    if(!id||id===6||id===8)continue
    let x=i%6*100,y=Math.floor(i/6)*100-offset,s=100
    const m=moving[i]
    if(m){
      const t=remaining(m)
      if(m.kind==='swap')x+=100*Math.max(0,(t*4-1)/3)*(m.indices[0]===i?1:-1)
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
        g.globalAlpha=flashing ? .82+.16*Math.cos(elapsed*.018) : .68
      }
    }else if(i<72&&jump[i%6]){
      // Compress the top tile slightly so the warning never hides it.
      const dy=jump[i%6]
      y-=Math.min(dy,Math.max(0,y))
      if(i<6){s-=dy*.55;x+=(100-s)/2}
    }
    if(i>=72)g.globalAlpha=.54
    if(lost){g.save();tumble(g,i,loss,false)}
    const squash=settle&&(!m||m.kind==='land')&&p.impact.indices.includes(i)?
      13*settle*Math.sin((1-settle)*Math.PI*2):0
    g.drawImage(tile(id),x,y+squash,s,s-squash)
    if(lost)g.restore()
    g.globalAlpha=1
    if(m?.kind==='pop'){
      const elapsed=m.duration-m.left+age
      const marked=elapsed>=m.flash
      const glow=reduced.matches?0:(1+Math.cos(elapsed*.018))*.5
      g.beginPath();g.roundRect(x+4,y+4,s-8,s-8,14)
      g.strokeStyle=marked?'#fff5b4':'#fff'
      g.lineWidth=marked?5:3+glow*3;g.stroke()
      if(!marked&&glow){
        g.fillStyle='rgba(255,255,255,'+(.32*glow)+')'
        g.fill()
      }
    }
  }
  // The earlier beats leave a short-lived blocked gap. Keep it visibly
  // distinct from a free cell until the group releases on the final beat.
  if(!cleared&&!lost)for(const m of p.motions)if(m.kind==='pop'){
    for(let n=0;n<m.cleared;n++){
      const i=m.indices[n],x=i%6*100,y=Math.floor(i/6)*100-offset
      box(g,x+5,y+5,90,90,14,'#ffe39124')
      sparkle(g,x+50,y+50,13,'#fff1c8')
    }
  }
  if(!cleared)for(const block of p.blocks){
    g.save()
    if(lost)tumble(g,block.i,loss,true)
    const m=moving[block.i]
    const dy=m?0:Math.max(...jump.slice(block.i%6,block.i%6+block.w))
    barrier(g,block,offset+dy,m,m?remaining(m):0,px,pref.block,tile)
    g.restore()
  }
  g.fillStyle='#08051b99';g.fillRect(0,1200,600,40)
  if(!lost&&p.freeze){
    g.fillStyle='#6bf5ff';g.fillRect(0,1200,600*p.freeze/Math.max(p.freeze,p.stopPeak??0),12)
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
  if(!lost&&!p.out&&p.online&&!miniature&&pref.chains!==false){
    const used=new Set()
    for(const m of p.motions)if(m.kind==='pop'&&(m.count>=4||m.chain>1))
      showBadges(g,p,m,m.duration-m.left+age,used)
  }
  if(!p.out&&!lost)cursor(g,pref,p.x*100+2,p.y*100-offset+2)
  if(mark&&main&&p.online&&!p.out&&!lost)swapMark(g,mark,offset)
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
  if(main&&!lost&&!p.out&&p.online&&!p.practice)
    feedback(g,p,pref.chains===false&&fx?.m?.chain>1?null:fx,now,age)
}
