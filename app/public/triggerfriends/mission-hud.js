import {box,dot,weapon,tau} from './field.js'
import {equipment,cone,shotPattern,settleTicks} from './operations.js'
import {deadlineHint,interruptionTicks} from './hud-events.js'
import {hitMarker} from './hit-marker.js'

const amber='#ffce72',ivory='#fff4d9',team=['#9dcef8','#ffac76'],panel='#111510d9'
const routes={
  Sandstorm:['Promenade','Doppeltor','Südgasse'],
  Bellavista:['Weingut','Piazza','Treppen'],
  Reactor:['Kühlschleuse','Turbinenhalle','Südflügel'],
  'Lost Temple':['Norddamm','Stufenaltar','Süddamm'],
  Freight:['Gleis 01','Güterbahnhof','Gleis 05'],
  Warehouse:['Nordlager','Verladung','Südlager'],
  Headquarters:['Nordbüros','Empfang','Südbüros'],
  Mercato:['Nordbrücke','Marktplatz','Südbrücke'],
  Airlift:['Gate 03','Kabine','Gate 04'],
  Homestead:['Obstgarten','Veranda','Landsitz']
}
export function locationName(m,p){
  const at=q=>Math.hypot(p.x-q.x,p.y-q.y)<3.3
  const site=m.targets.findIndex(at)
  if(site>=0)return (m.rescue?'Geisel ':'Platz ')+('AB'[site])
  if(m.rescue&&at(m.exit))return 'Evakuierung'
  if(p.x<m.W*.105||p.x>m.W*.895)return ((p.x<m.W*.5)===m.rescue?'CT':'T')+'-Start'
  return routes[m.name]?.[p.y<m.H*.36?0:p.y>m.H*.64?2:1]??m.name
}
function text(c,value,x,y,size,color=ivory,align='center',limit=960){
  c.font='bold '+size+'px Arial, sans-serif'
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=color
  c.fillText(value,x,y,limit)
}
function radar(c,m,s,p,big){
  const r=big?215:60,x=big?480:75,y=big?240:76
  c.save()
  dot(c,x,y,r+2,'#0e1410ec','#cec498a6',1)
  dot(c,x,y,r,'#111812')
  c.clip();c.translate(x,y)
  const z=big?1.59*r/m.W:3.85
  c.scale(z,z);c.translate(big?-m.W/2:-p.x,big?-m.H/2:-p.y)
  box(c,0,0,m.W,m.H,'#53604c')
  for(const [x,y,w,h] of m.beams)box(c,x-w/2,y-h/2,w,h,'#20291f')
  m.doors.forEach(([x,y,w],i)=>{if(!(s.open>>i&1))box(c,x-w/2,y-.15,w,.3,'#ccc193')})
  m.crates.forEach(([x,y],i)=>{if(!(s.broken>>i&1))box(c,x-.5,y-.5,1,1,'#30392c')})
  for(const [i,q] of m.targets.entries())text(c,m.rescue?'H':'AB'[i],q.x,q.y,13/z,amber)
  if(m.rescue)text(c,'E',m.exit.x,m.exit.y,13/z,'#88ffc5')
  for(const q of s.civilians)dot(c,q.x,q.y,3/z,ivory,'#293527',1/z)
  for(const q of s.marks)dot(c,q.x,q.y,3/z,'#ff573f','#401615',1/z)
  for(const q of s.players)if(q.id!==p.id&&q.alive&&q.x!=null&&q.team===p.team)
    dot(c,q.x,q.y,3.3/z,team[q.role],'#0a1111',1/z)
  for(const q of [s.planted,s.loose,s.players.find(q=>q.id===s.carrier)])if(q?.x!=null)
    dot(c,q.x,q.y,6/z,null,s.planted?'#ff6043':amber,1.5/z)
  c.translate(p.x,p.y);c.rotate(p.a)
  c.beginPath();c.moveTo(0,0);c.arc(0,0,9,-cone,cone);c.fillStyle='#fffdba32';c.fill()
  c.scale(1/z,1/z)
  c.beginPath();c.moveTo(7,0);c.lineTo(-4,-4);c.lineTo(-2,0);c.lineTo(-4,4);c.closePath()
  c.fillStyle='white';c.fill()
  c.restore()
  c.save();c.translate(x,y)
  for(let i=0;i<36;i++){box(c,r-4,0,i%9?3:6,.76,i%9?'#ffefbf71':ivory);c.rotate(tau/36)}
  c.restore()
  text(c,'N',x,y-r+8,8,ivory)
  if(!big){
    box(c,13,141,124,17,panel)
    text(c,locationName(m,p),75,150,10,amber)
  }
}
function equipmentStrip(c,s,p,history,bindings){
  // Fade back to the compact HUD without waiting for another server event.
  const age=s.t-history.swap
  if(!(age>=0&&age<90))return
  c.save()
  c.globalAlpha=Math.min(1,(90-age)/22)
  for(const [j,g] of [...p.guns,p.utility.length?{k:p.utility[0]}:null].entries()){
    if(!g)continue
    const y=287+j*28,active=j===p.slot
    box(c,802,y,145,26,active?'#64491aed':panel)
    if(active)box(c,802,y,3,26,amber)
    text(c,bindings[j===3?'throw':'slot'+j]??j+1,816,y+13,11,amber,'center',24)
    c.save();c.translate(849,y+13);c.scale(39,26);weapon(c,g.k);c.restore()
    text(c,equipment[g.k].name,939,y+13,10,active?amber:ivory,'right',67)
  }
  c.restore()
}
import {sight} from '../personal-preview.js'
export function sights(c,me,s,history,x,y,locked){
  if(s.stage==='result'){
    hitMarker(c,s.t,me.confirmed,x,y)
    return
  }
  const zoom=me.zoom
  const pattern=shotPattern(me,equipment[me.weapon])
  const gap=Math.min(32,3+Math.tan(pattern.spread)*Math.hypot(x-480,y-240))
  const hurt=s.t-history.damage
  if(hurt>=0&&hurt<22){
    c.save()
    c.globalAlpha=(1-hurt/22)*.45
    const edge=c.createRadialGradient(480,240,150,480,240,530)
    edge.addColorStop(0,'#9b150000');edge.addColorStop(1,'#c73d26')
    box(c,0,0,960,480,edge)
    c.restore()
  }
  c.save();c.translate(x,y)
  if(globalThis.lcPersonal&&!zoom)sight(c,lcPersonal,gap,locked?'#aafa52':null)
  else {
  const ink=locked?'#aafa52':'#c3ff80'
  for(let i=0;i<4;i++){
    c.rotate(Math.PI/2)
    box(c,gap-1,-1.45,8,2.9,'#06100ae0')
    box(c,gap,-.65,6,1.3,ink)
    if(zoom){
      box(c,15,-.65,16,1.3,'#151c14ed')
      for(let j=0;j<3;j++)box(c,16+j*6,-1.9,.85,3.8,ivory)
    }
  }
  dot(c,0,0,.94,ivory)
  }
  if(me.weapon===5&&me.still<settleTicks){
    c.beginPath();c.arc(0,0,22,-Math.PI/2,-Math.PI/2+tau*me.still/settleTicks)
    c.lineWidth=2;c.strokeStyle=amber;c.stroke()
    text(c,'HALTEN',0,35,10,amber)
  }
  if(me.loading>s.t){
    const duration=equipment[me.weapon]?.reload
    if(duration){
      const start=-Math.PI/2
      c.beginPath();c.arc(0,0,18,start,start+tau*Math.max(0,1-(me.loading-s.t)/duration))
      c.strokeStyle=amber;c.lineWidth=1.6;c.stroke()
    }
  }
  c.restore()
  hitMarker(c,s.t,me.confirmed,x,y)
}
function status(c,p,s,history,bindings){
  const g=p.guns[p.slot],w=equipment[g.k],loading=p.loading>s.t
  const hp=p.hp<=25?'#ff7755':amber
  box(c,13,430,185,38,panel)
  box(c,23,447,17,5,hp);box(c,29,441,5,17,hp)
  text(c,p.hp,48,451,26,hp,'left')
  box(c,102,437,1,24,'#fff3c144')
  c.beginPath()
  for(const [x,y] of [[115,442],[119,440],[123,444],[127,440],[131,442],[129,448],[130,458],[116,458],[117,448]])c.lineTo(x,y)
  c.closePath();c.fillStyle=p.armor?amber:'#aa9c78';c.fill()
  text(c,p.armor,139,451,26,p.armor?amber:'#aa9c78','left')
  for(const [x,n,col] of [[13,p.hp,hp],[107,p.armor,amber]]){
    box(c,x,466,91,2,'#655940');box(c,x,466,.91*Math.max(0,Math.min(n,100)),2,col)
  }
  if(s.t-history.damage<44){
    for(const [x,from,to] of [[13,history.hp,p.hp],[107,history.armor,p.armor]])
      if(from>to)box(c,x+.91*to,466,.91*(from-to)*(1-(s.t-history.damage)/44),2,'#ff553b')
  }
  box(c,13,403,90,23,panel);text(c,'$ '+p.cash,21,415,16,amber,'left')
  const gear=[p.helmet?'HELM':'',p.kit?'KIT':''].filter(Boolean).join('   ')
  if(gear){box(c,107,403,91,23,panel);text(c,gear,152,415,10)}
  box(c,746,430,201,38,panel)
  box(c,746,466,201,2,'#655940')
  if(p.slot!==2)box(c,746,466,201*(loading?1-(p.loading-s.t)/w.reload:g.ammo/w.mag),2,amber)
  c.save();c.translate(787,441)
  c.scale(p.slot===0?51:68,34);weapon(c,g.k);c.restore()
  text(c,w.name,788,459,10,ivory,'center',78)
  if(loading)text(c,'LADEN  '+((p.loading-s.t)/60).toFixed(1),886,450,14,amber)
  else if(p.slot!==2){
    text(c,g.ammo,881,451,27,g.ammo<=w.mag*.2?'#ff8853':amber,'right')
    text(c,'/ '+g.stock,888,453,16,amber,'left',50)
    for(let i=0;i<3;i++)box(c,831+i*4,444,2.4,11,amber)
  }else text(c,'NAHKAMPF',890,450,13,amber)
  if(p.utility.length){
    box(c,753,405,194,21,panel)
    text(c,(bindings.throw??'4')+'  '+equipment[p.utility[0]].name,760,416,10,ivory,'left',93)
    for(const [i,k] of p.utility.entries()){
      c.save();c.translate(863+i*16,416);c.scale(17,19);weapon(c,k);c.restore()
      if(!i)box(c,856,423,14,1.5,amber)
    }
    text(c,'Halten & zielen',911,416,9,amber,'center',69)
  }
}
function actionHint(c,s,p,id,prefs){
  const key=prefs.useKey||'E',mine=p.id===id&&p.alive
  const task=mine&&s.stage==='live'&&p.task
  const reason=mine&&prefs.missionHelp&&s.stage==='live'&&p.interruption?.reason
  const hint=p.id!==id?'Beobachten · '+p.name:
    task==='Waffe aufnehmen'?key+' antippen · Waffe aufnehmen':
    task?key+' halten · '+task:
    p.buyUntil>s.t?'[ '+(prefs.shopKey||'B')+' ]  Nachkaufen · '+Math.ceil((p.buyUntil-s.t)/60)+' s':
    p.id===s.carrier?key+' am Ziel halten':s.mode===4&&!p.role?'Geiseln zu EVAC bringen':
    '[ '+(prefs.bindings?.map??'M')+' ]  Karte      [ '+(prefs.bindings?.ranks??'Tab')+' ]  Team'
  const assist=prefs.missionHelp&&task&&task!=='Waffe aufnehmen'
  const extra=reason?(p.work?'Neustart · ':'Abbruch · ')+reason:assist&&!p.work?'Stehen bleiben und nicht schießen':''
  box(c,332,444,296,23,panel)
  text(c,hint,480,456,12,task?amber:ivory,'center',285)
  if(extra){
    // Keep the new progress ring and countdown unobstructed during a retry.
    const y=p.work?391:430
    c.save()
    if(reason&&!globalThis.LANcadeMotion?.matches)c.globalAlpha*=Math.min(1,(interruptionTicks-(s.t-p.interruption.t))/9)
    box(c,332,y-12,296,24,panel)
    text(c,extra,480,y,13,reason?'#ffbb90':ivory,'center',285)
    c.restore()
  }
  if(!p.work||!task)return
  const deadline=deadlineHint(s,p),ink=deadline==='ZU SPÄT'?'#ff8b73':amber
  if(deadline){
    box(c,385,406,190,38,panel)
    text(c,deadline,532,425,14,ink,'center',74)
    box(c,490,414,1,22,'#fff3c144')
  }
  if(assist){
    if(!deadline)box(c,425,406,110,38,panel)
    c.save()
    if(deadline)c.translate(-40,0)
    c.lineWidth=4
    c.strokeStyle='#665e49'
    c.beginPath();c.arc(448,425,12,0,tau);c.stroke()
    c.strokeStyle=ink
    c.beginPath();c.arc(448,425,12,-tau/4,tau*(p.work/p.total-.25));c.stroke()
    c.restore()
  }else{
    box(c,390,439,180,4,panel)
    box(c,390,439,180*p.work/p.total,4,ink)
  }
  text(c,(Math.ceil((p.total-p.work)/6)/10).toFixed(1).replace('.',',')+' s',(assist?495:480)-(deadline?40:0),425,13,ivory)
}
export function hud(c,s,p,id,map,big,history={},prefs={}){
  const left=Math.max(0,Math.ceil((s.until-s.t)/60)),clock=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0')
  const ct=s.players.find(q=>!q.role)?.team??0
  box(c,366,9,228,33,panel)
  for(const i of [0,1]){
    const x=366+151*i,players=s.players.filter(q=>q.role===i)
    const n=players.filter(q=>q.alive).length
    box(c,x,9,77,2,team[i])
    text(c,i?'T':'CT',x+(i?56:21),22,12,team[i])
    text(c,s.score[ct^i],x+(i?17:60),27,21,team[i])
    const step=Math.min(6,39/players.length)
    for(let j=0;j<players.length;j++)box(c,x+(i?56:21)+(j-players.length/2)*step,32,step-1,4,j<n?team[i]:'#605f57')
  }
  text(c,clock,480,27,19,left<=10||s.planted?'#ff7755':amber)
  if(s.friendlyFire){
    box(c,586,10,46,19,panel)
    text(c,'FF AN',609,20,11,'#ffb075')
  }
  const msg=s.stage==='result'?s.reason:s.stage==='buy'?'KAUFPHASE   [ '+(prefs.shopKey||'B')+' ]':s.planted?'BOMBE AKTIV':map.rescue?'GEISELN   '+s.rescued+' / 2':s.carrier===id?'DU TRÄGST DIE BOMBE':s.loose?'BOMBE VERLOREN':p.role?'BOMBE PLATZIEREN':'PLÄTZE SICHERN'
  box(c,379,43,202,18,'#11150fbd')
  text(c,'R'+s.round+'    /    '+msg,480,53,10,s.planted?'#ff9870':ivory,'center',194)
  if(s.t-s.radio.t<145&&s.stage!=='buy'){
    box(c,13,367,180,20,panel)
    text(c,'FUNK   /   '+s.radio.text.toUpperCase(),20,378,10,'#c7e9bc','left',167)
  }
  box(c,764,10,109,35,'#11150fb5')
  text(c,map.name.toUpperCase(),866,23,12,ivory,'right')
  text(c,(map.rescue?'CS':'DE')+'    /    '+(p.role?'T':'CT'),866,37,10,team[p.role],'right')
  s.feed.filter(f=>s.t-f.t<260).forEach((v,i)=>{
    const y=61+22*i
    const ink=name=>team[s.players.find(q=>q.name===name)?.role]??ivory
    box(c,707,y-10,240,20,panel)
    text(c,v.from,805,y,11,ink(v.from),'right',92)
    c.save();c.translate(826,y);c.scale(27,20);weapon(c,v.weapon);c.restore()
    text(c,(v.head?'⊕ ':'')+v.to,847,y,11,ink(v.to),'left',94)
  })
  if(p.guns){
    const bindings=prefs.bindings||{}
    status(c,p,s,history,bindings)
    if(!big)equipmentStrip(c,s,p,history,bindings)
    if(s.stage==='live')actionHint(c,s,p,id,prefs)
  }
  if(big)box(c,0,0,960,480,'#050b0a7d')
  radar(c,map,s,p,big)
}
