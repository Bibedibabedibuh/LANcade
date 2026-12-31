// Tuning shared by lobby, authoritative simulation and HUD.
export const options={
  winTarget:['Rundensiege',[1,3,5,7,9,13],5],
  roundTime:['Einsatzdauer',[45,60,90,120,180],90],
  buyTime:['Kaufzeit',[5,10,15,20,30],10],
  switchAt:['Seitenwechsel',[0,1,2,3,4,5,6,8,12],4],
  fuse:['Bombentimer',[20,25,30,35,40,45,60],35],
  plantTime:['Platzieren',[2,3,4,5],3],
  defuseTime:['Entschärfen',[4,6,8,10,12],8]
}
export const defaults=Object.fromEntries(Object.entries(options).map(([k,v])=>[k,v[2]]))
export const roles=['Counter-Terroristen','Terroristen']
export const calls=['Echo','Viper','Blitz','Frost','Delta','Falke','Kobra','Ghost','Nova','Rook','Onyx','Hawk']
export const equipment=[
  ['USP',0,12,16,12,.022,70],['Desert Eagle',650,7,33,23,.016,96],
  ['MP5',1200,30,11,5,.037,72],['M870',1500,8,10,32,.17,128],
  ['M4A1',2200,30,18,9,.019,116],['Scout',2600,5,76,62,.009,138],
  ['Weste + Helm',600],['Entschärfungskit',400],['Splittergranate',300],['Rauchgranate',200],['Blendgranate',200],
  ['Glock 17',0,12,16,12,.022,70],['P90',2200,50,13,5,.048,145],
  ['MAC-10',1050,30,10,4,.063,103],['AK-47',2200,30,18,9,.019,116],
  ['FAMAS',2050,25,18,6,.03,112],['AUG',3400,30,22,7,.015,143],
  ['AWP',4750,10,83,96,.008,175],['XM1014',2350,7,7,24,.175,151],
  ['M249',2800,100,14,7,.095,270],['Kampfmesser',0,1,40,28,0,0],
  ['Brandgranate',400],['Helm',350]
].map(([name,price,mag,damage,gap,spread,reload],id)=>({name,price,mag,damage,gap,spread,reload,id,slot:id===20?2:id<2||id===11?0:1}))
export const blastRadius={8:4,9:2.55,10:8,21:2.55}
export const shotCount=id=>id===3||id===18?8:1
// Keep historic model IDs for rendering, sounds and arcade pickups. Only
// the active catalogue can be bought, including via rebuy or a package.
export const rifle=role=>role?14:4
export const primaries=role=>[2,3,rifle(role),5,19]
export const utilities=[9,10,21]
export const catalogue=(mode,role)=>[...primaries(role),6,...(mode===3&&!role?[7]:[]),...utilities]
export const settleTicks=15
export function shotPattern(p,w){
  const heat=p.heat||0,k=w.id,run=p.moving
  const movement=run?(p.quiet?.25:1):0
  const steady=(p.crouch?.65:1)*(p.zoom?.55:1)
  let spread=w.spread,range=13,kick=0
  if(k===20)return {angle:p.a,spread:0,range:1.5}
  if(k===2){
    range=10;spread+=.056*movement+.004*heat
  }else if(k===3){
    return {angle:p.a,spread:spread+.033*movement,range:6}
  }else if(k===4||k===14){
    range=16
    const recoil=Math.max(0,heat-2)
    spread+=.15*movement+.006*heat+.023*recoil
    kick=Math.sin(heat*2.15)*recoil*.012
  }else if(k===5){
    range=19
    spread+=.23*Math.max(0,1-(run?0:p.still??settleTicks)/settleTicks)
  }else if(k===19){
    range=15
    spread+=.23*movement-(run?0:.0085*heat)
  }else spread+=.14*movement+.013*heat
  return {angle:p.a+kick,spread:spread*steady,range}
}
export function rangeMultiplier(k,d){
  return k===2?1-Math.max(0,Math.min(4,d-6))*.15:1
}
function shopDeadline(s,p){
  if(!p?.alive)return 0
  if(s.stage==='buy')return s.until
  if(s.stage!=='live')return 0
  // Clients receive only their own eligibility. The server recomputes
  // distance from the centre of both spawn rows for every order.
  if(!s.map)return p.buyUntil||0
  const left=p.role===Number(s.mode===3)
  return s.t<s.buyUntil&&Math.hypot(p.x-(left?3:s.map.W-3),p.y-s.map.H/2)<=2.5?s.buyUntil:0
}
export const shopOpen=(s,p)=>s.t<shopDeadline(s,p)
export function available(s,p,k,replace=false){
  if(!shopOpen(s,p)||!catalogue(s.mode,p.role).includes(k)||p.cash<equipment[k].price)return false
  if(k===6)return p.armor<100
  if(k===7)return !p.kit
  if(utilities.includes(k))return !p.utility.length||replace&&!p.utility.includes(k)
  return p.guns[1]?.k!==k
}
// Wall rectangles use their top-left corner. Each operation has its own routes,
// landmarks, materials, doorways, cover and objective positions.
const plans=[
  ['Sandstorm','Über die lange Promenade, durch das Doppeltor oder von Süden durch die Gassen.',0,3,1,[45,6,46,22],
    '6,4,9,4 9,11,4,7 6,21,10,3 17,13,6,2 18,17,5,6 18,0,3,5 18,8,7,2 26,4,8,2 27,9,2,9 26,21,9,2 32,12,6,4 36,0,2,7 34,8,3,2 40,3,1,7 44,9,5,1 47,2,4,3 49,13,2,5 40,16,6,2 38,18,2,7 43,25,9,2 49,21,3,2',
    '13,14,4 37,9.5,3 40,20,3','6,9 15,16 22,6 25,14 32,19 39,12 42,4 46,8 43,24 49,19 35,4 8,25 16,20 51,9 42,5 47,7 30,11 26,24 48,24 41,23 46,12 48,14 52,11 53,18 31,8 24,7 6,17 9,19'],
  ['Bellavista','Zypressen am Weingut, enge Treppenwege und eine versetzte Piazza.',1,3,10,[43,4,43,21],
    '0,5,10,4 8,12,6,3 14,12,3,1.5 6,18,3,7 13,2,3,7 13,18,6,4 19,5,9,3 20,11,4,5 22,19,3,9 27,10,5,3 28,16,6,6 32,0,3,7 35,10,5,5 35,15,2,3 37,21,2,4 41,8,3,3 46,8,3,3 43,14,6,3 45,20,4,5 50,1,2,6',
    '10,18.5,3 32,10.5,3 40,14.5,3','9,3 11,21 18,10 16,24 25,17 29,7 34,24 38,5 43,6 44,18 42,24 49,12 50,21 45,11 31,15 20,17 17,5 40,22 26,9'],
  ['Reactor','Über die Kühlschleusen zur Turbinenhalle oder außen durch den Südflügel.',4,6,5,[43,7,37,25],
    '6,4,2,8 6,16,2,8 11,4,10,2 11,22,10,2 12,9,5,10 20,9,3,4 20,15,3,4 25,3,6,4 25,21,6,4 26,11,4,6 33,6,3,6 33,16,3,6 37,12,2,4 39,3,11,2 39,5,2,6 39,17,2,6 39,23,11,2 42,13,6,2 48,13,3,1 48,7,2,4 48,17,2,4',
    '23,11.5,3 30,16.5,3 41,10.5,3 45,17.5,3','10,14 18,7 18,21 24,13 32,15 37,9 37,19 46,7 45,11 43,19 47,22 51,16 31,9 36,14 38,20 45,9 24,20 8,13 18,14'],
  ['Lost Temple','Schmale Dämme verbinden den Stufenaltar mit zwei überwucherten Ruinen.',8,8,9,[44,3,44,21],
    '5,0,5,7 5,21,5,7 8,10,4,8 15,5,3,7 15,16,3,7 21,3,6,4 21,21,6,4 22,11,3,2 22,15,3,2 25,9,6,3 25,16,6,3 31,11,3,2 31,15,3,2 31,3,6,4 31,21,6,4 38,10,5,8 40,2,2,5 40,21,2,5 46,9,3,10 48,3,3,3 48,22,3,3',
    '12,11,3 12,17,3 34,12,4 34,16,4','7,8 7,20 19,14 23,9 24,19 34,8 34,20 44,5 44,23 45,12 45,16 51,11 51,17 29,14 38,8 41,20 47,7 6,14 20,17'],
  ['Freight','Lange Feuerlinien zwischen Güterzügen. Die Laderampen bieten Querwege.',7,6,5,[45,4,41,20],
    '6,2,3,8 6,18,3,8 12,4,13,2 30,4,6,2 36,4,4,1.35 47,4,5,2 10,9,8,2 22,9,12,2 39,9,10,2 7,14,6,2 15,14,7,2 27,14,12,2 44,14,5,2 12,19,13,2 30,19,8,2 45,19,7,2 18,24,7,2 27,24,7,2 40,24,9,2',
    '22,15,5 34,10,5','11,7 20,8 22,17 27,6 28,20 33,12 39,8 42,4 46,7 41,18 43,22 50,12 14,13 31,8 17,17 26,23 40,12 46,13 37,22 28,3'],
  ['Warehouse','Teilt euch im Lieferhof auf. Über die nördliche Rampe und das Südtor könnt ihr die Halle von zwei Seiten sichern.',7,15,4,[41,9,39,16],
    '4,5,9,3 8,11,4,8 5,22,11,3 16,6,3,10 17,19,5,2 22,2,2,7 22,19,2,7 24,2,12,2 39,2,11,2 24,24,18,2 45,24,5,2 28,7,4,5 28,15,4,4 35,5,2,6 35,15,2,7 40,11,10,2 40,17,7,2 42,4,2,4 49,16,2,7 22,12,2,4',
    '37,11,3 37,17.5,3 47,17.5,2 36,3,3','6,11 13,17 20,6 20,22 25,9 26,17 33,7 34,18 38,14 41,6 45,9 48,6 46,22 40,21 31,13.5 39,8 36,23 20,11 26,5 48,14'],
  ['Headquarters','Vom verschneiten Vorplatz durch Empfang, Großraumbüro und Konferenztrakt.',12,4,13,[50,9,47,19],
    '7,5,1,7 7,16,1,7 8,2,44,1 8,25,44,1 52,2,1,10 52,16,1,10 11,6,1,4 12,9,5,1 11,18,6,1 11,19,1,3 20,3,1,7 20,12,1,7 20,22,1,3 23,7,5,1 24,13,12,2 23,19,6,1 31,3,1,7 31,18,1,7 35,6,1,5 36,10,2,1 35,17,1,5 36,17,2,1 41,3,1,8 41,17,1,8 42,10,3,1 48,10,4,1 42,17,5,1 50,17,2,1 44,6,5,2.4 45,20,5,2.4 12,6,3,1 12,21,3,1 36,6,3,1 36,21,3,1 24,4,3,1 26,22,3,1 1,5,2.4,5 1,19,2.4,5',
    '17,9.5,3 28,7.5,3 38,10.5,3 38,17.5,3 45,10.5,3 47,17.5,3','10,12 13,16 23,5 26,16 30,11 34,17 39,5 39,23 43,4 51,8 43,19 48,24 15,8 16,20 30,16 16,11 22,16 29,6 38,12 47,15 16,23 6,10'],
  ['Mercato','Drei Brücken führen über den Kanal. Deckt die Mitte und flankiert über die beiden äußeren Stege.',10,1,3,[41,9,47,20],
    '4,3,10,5 7,12,7,3 7,18,4,7 14,17,7,4 17,0,5,5 17,8,3,6 21,23,6,3 24,6,2,6 24,16,2,5 31,3,5,4 29,10,3,3 29,15,3,3 31,21,5,4 35,12,3,3 40,12,3,3 37,3,2,6 39,18,4,6 44,0,4,8 46,11,4,6 46,23,7,2',
    '14,12.5,3 32,15,3 43,18.5,3','5,10 13,22 16,6 21,15 23,4 25,13 33,8 36,17 37,21 42,8 44,13 45,21 49,19 39,14 31,19 43,10 24,21.8 11,17 51,15'],
  ['Airlift','Am Terminal entlang oder durch die enge Kabine des abgestellten Jets.',7,4,14,[42,10,47,16],
    '3,2,11,6 3,20,11,6 10,11,4,6 17,6,4,6 17,16,4,6 24,8,8,1 35,8,15,1 24,19,13,1 40,19,10,1 23,9,1,3 23,16,1,3 27,11,3,2 27,15,3,2 33,10,2,3 33,15,2,3 38,10,2,3 38,15,1,3 43,11,2,2 43,15,2,2 49,10,2,3 49,15,2,3 31,2,5,3 31,23,5,3',
    '32,8.5,3 37,19.5,3','8,9 9,19 16,14 23,4 23,23 25,10 25,18 36,12 41,15 46,17 48,6 47,22 31,16 45,9.75 16,18 38,6 24,22 52,13'],
  ['Homestead','Deckung im Obstgarten, offene Veranda und ein verwinkelter Landsitz.',9,15,13,[40,6,42,21],
    '5,4,8,4 5,20,8,4 10,11,2,6 16,3,2,5 16,10,2,4 16,17,6,3 21,7,4,4 23,14,6,2 25,20,5,6 28,3,4,7 33,5,2,3 33,17,2,3 35,4,6,1 44,4,6,1 35,24,15,1 38,8,3,4 40,15,1,9 41,11,5,1 49,11,2,1 44,15,7,2 46,5,1,3 33,11,2,3 33,23,2,2',
    '35,12,3 41,15.5,3 46,11.5,3 41,4.5,3','7,10 7,18 14,15 19,9 22,23 27,12 31,18 37,6 38,19 42,8 43,20 48,9 49,21 34,15 27,18 31,22 41,7 14,9 23,18']
]
// Additional permanent cover. Author in the same 56 x 28 grid as the
// structural walls so collision, navigation, radar and meshes agree.
const landmarks={
  Sandstorm:[['bales',38.1,5.1,1.8,1.3],['bales',41.8,11.1,2.6,1.35],['planter',42.2,18.1,3.8,1.2]],
  Bellavista:[['wine',36.8,6.6,2.5,1.4],['planter',45.4,4.7,2.5,1.3],['wine',39,24.65,2.5,1.5]],
  Reactor:[['power',37.7,6.6,1.3,3.3],['power',45.7,8.6,2.1,1.25],['power',28,18.1,3.6,1.4]],
  'Lost Temple':[['idol',38,5.6,1.8,1.8],['idol',43.2,9.5,1.9,1.9],['idol',37.5,20.2,1.8,1.8]],
  Freight:[['cargo',28.6,6.1,3.2,1.25],['cargo',40.6,6.5,2.35,1.35],['cargo',23.8,16.9,3.4,1.3]],
  Warehouse:[['cargo',31.7,12.6,2.3,1.25],['cargo',38.7,13.4,3.7,1.45],['cargo',44,6.65,2.7,1.5]],
  Headquarters:[['files',36.1,8.35,2.8,1.1],['files',45.2,3.15,2.4,1.05],['files',37,18.6,2.9,1.08]],
  Mercato:[['fruit',30.3,8.3,2,1.4],['fruit',35.7,10.6,2.1,1.1],['fruit',43,16.5,3,1.3]],
  Airlift:[['cases',30.6,10.3,1.85,1.25],['cases',39.6,15.62,1.7,1.1],['cases',45.8,9.08,2.6,.88]],
  Homestead:[['books',36.7,12.6,2.9,1.3],['books',42.4,17.2,2.1,1.2],['planter',30.8,14.4,1.5,2.9]]
}
// North and south approaches in plan coordinates. Navigation towards the
// hostages remains the third, direct route. No individual tracking data.
const rescueEntries={
  Warehouse:[[25,6],[25,21]],
  Headquarters:[[18,5],[18,22]],
  Mercato:[[29.5,5.5],[29.5,23.5]],
  Airlift:[[28,6],[28,22]],
  Homestead:[[26,5],[29,19]]
}
const parse=str=>str.split(' ').map(row=>row.split(',').map(Number))
export const missions=mode=>mode<3?plans:plans.slice(mode===3?0:5,mode===3?5:10)
export const mapSize=count=>count<5?[56,38]:count<9?[74,50]:[92,64]
export function operation(mode,index,count){
  const [name,hint,floor,wall,trim,[x,y,u,v],walls,doors,cover]=missions(mode)[index]
  const targets=[{x,y},{x:u,y:v}]
  const [W,H]=mapSize(count),a=W/56,b=H/28
  const entries=mode===4?rescueEntries[name].map(([x,y])=>({x:x*W/56,y:y*H/28})):[]
  const crates=parse(cover).map(([x,y])=>[x*a,y*b])
  const windows=crates.length
  const gates=parse(doors).map(([x,y,w])=>[(x+w/2)*a,y*b,w*a])
  // The breakable side panel occupies one world unit at every map size.
  for(const g of gates){
    g[0]-=.5;g[2]-=1
    crates.push([g[0]+g[2]/2+.5,g[1]])
  }
  const obstacles=parse(walls),wallCount=obstacles.length
  // The canal is crossed at the three timber bridges, with solid stone banks.
  if(name==='Mercato')obstacles.push([26,0,3,4],[26,7.4,3,5.6],[26,16.4,3,5.6],[26,25.4,3,2.6])
  const features=landmarks[name].map(([key,...rect])=>{
    obstacles.push(rect)
    return key
  })
  return {W,H,entries,view:count<5?24:count<9?28:32,name,hint,features,floor,wall,trim,wallCount,targets:targets.map(p=>({x:p.x*a,y:p.y*b})),
    exit:{x:3*a,y:H/2},posts:[],doors:gates,windows,crates,
    beams:obstacles.map(([x,y,w,h])=>[(x+w/2)*a,(y+h/2)*b,w*a,h*b])}
}
export const point=({x,y})=>({x,y})
export const cone=70*Math.PI/180
export const reach=p=>p.zoom?18:13
export const spatialMap=m=>plans.some(([name])=>name===m.name)
export const viewWidth=map=>map.view??map.W*.55
export function prompt(s,p){
  if(!p?.alive||s.stage!=='live')return ''
  const near=(q,r)=>q&&Math.hypot(p.x-q.x,p.y-q.y)<=r
  if(s.mode===3){
    if(p.role&&s.carrier===p.id&&s.targets.some(q=>near(q,2)))return 'Platzieren'
    if(!p.role&&near(s.planted,1.35))return 'Entschärfen'
  }else if(!p.role&&s.civilians.some(q=>!q.leader&&near(q,1.65)))return 'Geisel begleiten'
  if(s.drops.some(q=>near(q,1.25)))return 'Waffe aufnehmen'
  return ''
}
