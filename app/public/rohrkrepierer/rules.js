export const W=2400,H=760,G=220,HZ=60,step=2
export const BOUNTY=2
export const CLASSIC=0,LIVES=1,TEAMS=2,ROULETTE=3
export const modes=['Classic','Last Tank Standing','Team Tantrum','Weapon Roulette']
export const allies=(a,b)=>a!==b&&a.team!=null&&a.team===b.team
export function lead(players,mode){
  const active=players.filter(p=>!p.dnf)
  const [first,second]=active.sort((a,b)=>b.score-a.score)
  if(!second||first.score===second.score)return {}
  const enabled=mode===1||mode===2&&active.length>=3
  return {leader:first.slot,wanted:enabled&&first.score-second.score>=6?first.slot:undefined}
}
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
export const maps=['Funkstille','Eisbruch','Glutstrom']
export {botLevels as levels} from '../bot-levels.js'
export const colors=['#48ffe3','#ff6056','#ffd54d','#c487ff','#8dff54','#52b2ff','#ff9230','#ff73ce','#faf5db','#7c87ff','#43df82','#d9be86']
export const CRATE=8,NAPALM=9,NUKE=10,BOUNCE=11,STRIKE=12
export const SHEEP=13,BANANA=14,SQUAD=15,TELEPORT=16
export const weapons=[
  {name:'Kesselbolzen',damage:45,r:29,speed:1,color:'#ffbf68',pitch:840},
  {name:'Maulwurf',damage:32,r:56,speed:.92,color:'#ff7636',pitch:300},
  {name:'Drilling',damage:24,r:24,speed:.97,color:'#ec90ff',pitch:620},
  {name:'Pfuschfix',damage:0,r:0,speed:.56,color:'#fff594',pitch:1400},
  {name:'Hangroller',damage:58,r:48,speed:.95,color:'#ff9249',pitch:240},
  {name:'Kaskade',damage:26,r:30,speed:.95,color:'#ff67aa',pitch:760},
  {name:'Suchfunke',damage:48,r:34,speed:.97,color:'#48ffe3',pitch:1100},
  {name:'Kesselknall',damage:78,r:86,speed:.88,color:'#ff5236',pitch:115},
  {name:'Pulverkiste',damage:62,r:75},
  {name:'Napalm',damage:22,r:34,speed:.94,color:'#ff702b',pitch:485,zone:74,duration:240},
  {name:'Atombombe',damage:110,r:146,speed:.86,color:'#ddff52',pitch:90,zone:146,duration:3*HZ},
  {name:'Hüpfgranate',damage:62,r:53,speed:.91,color:'#9dff68',pitch:670},
  {name:'Luftangriff',damage:38,r:44,speed:1,color:'#71dfff',pitch:1230,zone:128,duration:108},
  {name:'Sprengschaf',damage:72,r:65,speed:.83,color:'#f9fff4',pitch:520},
  {name:'Bananenbombe',damage:32,r:42,speed:.9,color:'#ffe344',pitch:830},
  {name:'Bodentruppen',damage:5,r:0,speed:.96,color:'#b6ff78',pitch:385},
  {name:'Teleport',damage:0,r:0,speed:1,color:'#7aeaff',pitch:1060}
]
export const inventory=p=>p.special==null?[]:[p.special,...p.reserve]
export const available=(p,w)=>w===p.special||p.reserve.includes(w)
export function remoteShot(g,p){
  return g.shots.findLast(b=>b.owner===p.slot&&b.life===p.losses&&!b.trigger&&!b.split&&!b.guided&&
    (b.w===SHEEP||b.w===BANANA||b.w===6))
}
export const inZone=(z,x)=>x>=z.x-(z.left??weapons[z.w].zone)&&x<=z.x+(z.right??weapons[z.w].zone)
// Each regular delivery draws a tier first. Four in five legendary drops are air strikes.
export const tiers=[
  {name:'Common',color:'#82fa96',pool:[4,5,6,BOUNCE]},
  {name:'Epic',color:'#d78aff',pool:[NAPALM,7,SHEEP,BANANA,SQUAD]},
  {name:'Legendary',color:'#ffce4d',pool:[STRIKE,STRIKE,STRIKE,STRIKE,NUKE]}
]
export const drops=[...new Set(tiers.flatMap(r=>r.pool))]
export const rarity=w=>tiers.findIndex(r=>r.pool.includes(w))
export function pickDrop(random,legendary=false){
  const roll=legendary?1:random()
  const {pool}=tiers[roll<.55?0:roll<.9?1:2]
  return pool[Math.floor(random()*pool.length)]
}
export function ranked(players){
  const teams=new Map()
  for(const p of players){
    if(p.dnf)continue
    const key=p.team??p.slot
    if(!teams.has(key))teams.set(key,{members:[],total:0,lives:p.lives??0,exit:p.exit??0,tie:0})
    const entry=teams.get(key)
    entry.members.push(p);entry.total+=p.score
    entry.tie=Math.max(entry.tie,p.tie??0)
  }
  const compare=(a,b)=>b.lives-a.lives||b.exit-a.exit||b.total-a.total||b.tie-a.tie
  const groups=[...teams.values()].sort(compare),rows=[]
  let rank=1
  groups.forEach((group,i)=>{
    if(i&&compare(groups[i-1],group))rank=i+1
    for(const p of group.members)rows.push({...p,rank,total:group.total})
  })
  for(const p of players)if(p.dnf)rows.push({...p,rank:null,total:p.score})
  return rows
}
export const lengthFor=n=>n<=4?52:n<=8?42:36
export const ax=wind=>wind*3
export const rad=a=>a*Math.PI/180
export const CHARGE_TICKS=9
export const charge=(p,t)=>p.since==null||t-p.since<CHARGE_TICKS?p.power:clamp(Math.round((t-p.since)*100/96),10,100)
// Only an acknowledged press and a completed server tick can switch from
// repeat to charge. Local time controls the hint, never the shot strength.
export function chargePreview(p,tick,pressSeq,elapsed,stale){
  if(!stale&&p.seq>=pressSeq&&p.since!=null&&tick-p.since>=CHARGE_TICKS)
    return {since:p.since,hint:''}
  const repeat=!stale&&elapsed<(CHARGE_TICKS-1)*1000/HZ
  return {since:null,hint:repeat?'↻':'…'}
}
export const speed=(w,power)=> (55+power*5.8)*weapons[w].speed
export function muzzle(p,L,power){
  const a=rad(p.angle),c=Math.cos(a),s=Math.sin(a),v=speed(p.weapon,power)
  return {x:p.x+c*L*.71,y:p.y-L*.39-s*L*.71,vx:c*v,vy:-s*v}
}
export const col=x=>clamp(Math.floor(x/step),0,W/step-1)
export function bed(i,map){
  return Math.round(595+24*Math.sin(i*.039+map*2)+10*Math.sin(i*.071-map))
}
export function foamY(f,x){
  return f.y+(x-f.x)*f.slope
}
export function onFoam(f,x,y,t){
  const u=(x-f.x)*f.dir
  return t>=f.ready&&t<f.end&&u>=-4&&u<f.size&&y>=foamY(f,x)&&y<foamY(f,x)+10
}
export function ground(columns,foam,x,y,t){
  const a=columns[col(x)]||[H]
  for(let i=0;i<a.length;i+=2)if(y>=a[i]&&y<(a[i+1]??H+50))return true
  return foam.some(f=>onFoam(f,x,y,t))
}
export function floor(columns,foam,x,t){
  let y=columns[col(x)]?.[0]??H
  for(const f of foam)if(t>=f.ready&&t<f.end&&(x-f.x)*f.dir>=-4&&(x-f.x)*f.dir<f.size)y=Math.min(y,foamY(f,x))
  return y
}
export function surface(g,x){
  const u=g.L*.23
  const left=floor(g.columns,g.foam,x-u,g.tick),right=floor(g.columns,g.foam,x+u,g.tick)
  // The tracks rotate around their centre. On an even slope, support is
  // halfway between both wheels. A narrow lip can support one track.
  return Math.min(floor(g.columns,g.foam,x,g.tick),(left+right)/2,Math.min(left,right)+u*.8)
}
// The preview and the authoritative move use the same track support and clearance.
export function teleportLanding(g,p,x){
  const {L}=g
  if(!Number.isFinite(x)||x<L/2||x>W-L/2||Math.abs(x-p.x)<L*.5)return null
  const y=surface(g,x)
  if(Math.abs(surface(g,x-L*.35)-surface(g,x+L*.35))>L*.55)return null
  if(g.players.some(q=>q!==p&&!q.dead&&!q.dnf&&Math.abs(q.x-x)<L&&Math.abs(q.y-y)<L))return null
  return {x,y}
}
export function steer(g,p){
  const {L}=g,d=p.dir,old=p.x
  p.vx+=(0.702*L*d-p.vx)*(p.air?.045:.16)
  const limit=g.turn?.slot===p.slot&&g.turn.capacity&&['aim','escape'].includes(g.turn.stage)?g.turn.distance:Infinity
  const x=clamp(old+clamp(p.vx/HZ,-limit,limit),L*.45,W-L*.45)
  const y=surface(g,x),u=L*.35
  const slope=(surface(g,x+u)-surface(g,x-u))/(2*u)
  if(y>=p.y-L*.2&&(p.air||slope*Math.sign(p.vx)>-1.08||p.vy<0))p.x=x
  else p.vx=0
  if(!p.air&&Math.abs(slope)>1.08&&p.vy>=0&&Math.abs(p.vx)<L*.5){
    const slide=clamp(p.x+Math.sign(slope)*L*.65/HZ,L*.45,W-L*.45)
    if(surface(g,slide)>p.y)p.x=slide
  }
  const h=surface(g,p.x)
  p.vy+=G/HZ
  const ny=p.y+p.vy/HZ
  p.air=ny<h-(p.air?0:3)||p.vy<0
  if(p.air){p.y=ny;p.tilt=clamp(p.tilt+.012*Math.sign(p.vx||1),-1,1)}
  else{p.y=h;p.tilt=clamp(Math.atan(slope),-.68,.68);p.vy=0}
}
