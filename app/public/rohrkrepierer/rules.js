export const W=2400,H=760,G=220,HZ=60,step=2
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
export const maps=['Funkstille','Eisbruch','Glutstrom']
export const levels=['Rekrut','Richtschütze','Alter Hase']
export const colors=['#48ffe3','#ff6056','#ffd54d','#c487ff','#8dff54','#52b2ff','#ff9230','#ff73ce','#faf5db','#7c87ff','#43df82','#d9be86']
export const CRATE=8,NAPALM=9,NUKE=10,BOUNCE=11,STRIKE=12
export const SHEEP=13,BANANA=14,SQUAD=15
export const weapons=[
  {name:'Kesselbolzen',delay:156,damage:45,r:29,speed:1,color:'#ffbf68',pitch:840},
  {name:'Maulwurf',delay:294,damage:32,r:56,speed:.92,color:'#ff7636',pitch:300},
  {name:'Drilling',delay:330,damage:24,r:24,speed:.97,color:'#ec90ff',pitch:620},
  {name:'Pfuschfix',delay:360,damage:0,r:0,speed:.56,color:'#fff594',pitch:1400},
  {name:'Hangroller',delay:0,damage:58,r:48,speed:.95,color:'#ff9249',pitch:240,weight:3},
  {name:'Kaskade',delay:0,damage:26,r:30,speed:.95,color:'#ff67aa',pitch:760,weight:3},
  {name:'Suchfunke',delay:0,damage:48,r:34,speed:.97,color:'#48ffe3',pitch:1100,weight:3},
  {name:'Kesselknall',delay:0,damage:78,r:86,speed:.88,color:'#ff5236',pitch:115,weight:3},
  {name:'Pulverkiste',damage:62,r:75},
  {name:'Napalm',delay:0,damage:22,r:34,speed:.94,color:'#ff702b',pitch:485,weight:3,zone:74,duration:240},
  {name:'Atombombe',delay:0,damage:110,r:146,speed:.86,color:'#ddff52',pitch:90,weight:1,zone:146,duration:108},
  {name:'Hüpfgranate',delay:0,damage:62,r:53,speed:.91,color:'#9dff68',pitch:670,weight:3},
  {name:'Luftangriff',delay:0,damage:38,r:44,speed:1,color:'#71dfff',pitch:1230,weight:3,zone:128,duration:108},
  {name:'Sprengschaf',delay:0,damage:72,r:65,speed:.83,color:'#f9fff4',pitch:520,weight:3},
  {name:'Bananenbombe',delay:0,damage:32,r:42,speed:.9,color:'#ffe344',pitch:830,weight:3},
  {name:'Bodentruppen',delay:0,damage:5,r:0,speed:.96,color:'#b6ff78',pitch:385,weight:3}
]
export const inventory=p=>p.special==null?[]:[p.special,...p.reserve]
export const available=(p,w)=>w===p.special||p.reserve.includes(w)
// Repeated entries are the draw weights. The crate blast is never ammunition.
export const drops=weapons.flatMap((w,i)=>Array(w.weight||0).fill(i))
export function ranked(players){
  const list=players.map(p=>({...p})).sort((a,b)=>Number(!!a.dnf)-Number(!!b.dnf)||b.score-a.score||a.slot-b.slot)
  list.forEach((p,i)=>p.rank=p.dnf?null:i&&p.score===list[i-1].score?list[i-1].rank:i+1)
  return list
}
export const lengthFor=n=>n<=4?52:n<=8?42:36
export const ax=wind=>wind*3
export const rad=a=>a*Math.PI/180
export const charge=(p,t)=>p.since==null||t-p.since<9?p.power:clamp(Math.round((t-p.since)*100/96),10,100)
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
export function steer(g,p){
  const {L}=g,d=p.dir,old=p.x
  p.vx+=(0.702*L*d-p.vx)*(p.air?.045:.16)
  const x=clamp(old+p.vx/HZ,L*.45,W-L*.45)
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
