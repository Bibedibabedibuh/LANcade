import {quotes,output,troops} from './balance-data.js'
export const MAX=12, SIZE=28, C=13, MID=(SIZE-1)/2
export const tileSize=(w,h)=>Math.min(w/(2*SIZE+4),h/(1.08*SIZE+3))
// Presentation time in milliseconds for direct projectiles, shared by sound and drawing.
// The client displays the previous snapshot while interpolating to the new one.
export const releaseDelay=(time,at)=>at==null?0:Math.min(250,Math.max(0,Math.round((at-time+.25)*1000)))
export const flightTime=(x,y,a,b)=>Math.min(310,105+Math.hypot(x-a,y-b)*44)
export const modes={
 crown:'Kampf um die Krone|Crown war',hill:'König des Hügels|King of the hill',gold:'Goldrausch|Gold rush',
 last:'Letztes Königreich|Last kingdom',team:'Teamkrieg|Team war',wonder:'Weltwunder|World wonder',
 siege:'Belagerung|Siege',horde:'Die Horde|The horde'
}
export const defaults={mode:'crown',minutes:30,theme:0,wealth:1,speed:1,protect:1,heroes:true,magic:true,events:true,assist:true}
export const colors=['#45baff','#fa574f','#fdba3b','#71d748','#d48bfa','#2cd4b7','#ef70ab','#8b8dff','#ff8758','#c1ef63','#e8d2a6','#a5dfff']
export const ages=['Siedlung|Settlement','Dorf|Village','Stadt|Town','Festung|Fortress','Imperium|Empire']
export const heroes=['Königin · Angriff|Queen · Attack','Paladin · Schutz|Paladin · Shield','Erzmagier · Mana|Wizard · Mana','Waldläuferin · Tempo|Ranger · Speed','Barbar · Sturm|Barbarian · Assault','Händlerin · Ertrag|Trader · Income','Ingenieur · Türme|Engineer · Towers','Nekromant · Heilung|Necromancer · Heal']
export const heroXp=p=>(p.journeyXp||0)+p.kills+p.conquests*12+p.raids*20+Math.max(0,p.age-2)*30
export const heroLevel=p=>Math.min(5,1+Math.floor(heroXp(p)/60))
export const sites=['Königsfestung|Crown keep','Goldinsel|Gold island','Königswald|Royal wood','Weizenbucht|Wheat bay','Runenschrein|Rune shrine']
export const events=['Goldfieber|Gold fever','Erntefest|Harvest','Manasturm|Mana storm','Holzhandel|Timber trade','Rückenwind|Tailwind']
export const spells=['Feuerball|Fireball','Heilung|Heal','Frost|Frost','Beben|Quake','Raserei|Frenzy','Schild|Shield']
export const orders=['Sturm|Assault','Plündern|Raid','Türme|Towers','Jagd|Hunt','Auto']
export const tech=['Waffen|Weapons','Panzer|Armour','Ertrag|Yield']
// LAN ages, footprints and gold/timber mix. Where the archive has an equivalent,
// its first quote sets the budget. The two numbers below set the split.
const families=['townhall','goldmine','collector','collector','barracks',null,null,'workshop',
 'archertower','cannon',null,'spellfactory','laboratory',null,null,'wizardtower',
 'wall',null,'bomb','camp','goldstorage','airdefense',null,'mortar']
const five=n=>Math.round(n/5)*5
// Gold, timber, age, base health, limit per kingdom, purpose
export const buildings=[
 ['Burg|Keep',140,100,1,1250,1,'Nächstes Zeitalter|Next age'],
 ['Goldmine|Mine',50,75,1,240,3,'Gold fördern|Produce gold'],
 ['Sägewerk|Sawmill',80,35,1,240,3,'Holz sägen|Produce timber'],
 ['Hof|Farm',55,50,1,210,3,'Nahrung ernten|Produce food'],
 ['Kaserne|Barracks',80,70,1,350,2,'Fußvolk ausbilden|Train infantry'],
 ['Schießplatz|Range',85,90,1,280,2,'Bogenschützen|Train archers'],
 ['Stall|Stable',110,95,2,360,2,'Reiterei|Train cavalry'],
 ['Werkstatt|Workshop',145,100,3,360,2,'Belagerung|Siege engines'],
 ['Wachturm|Watchtower',65,80,1,440,5,'Schnelle Pfeile|Rapid arrows'],
 ['Kanone|Cannon',135,90,2,500,3,'Schwere Geschosse|Heavy shells'],
 ['Magiergilde|Mage guild',170,130,3,350,2,'Magier und Drachen|Mages and dragons'],
 ['Tempel|Temple',115,130,3,300,2,'Mana und Heiler|Mana and healers'],
 ['Schmiede|Forge',120,125,2,340,1,'Forschung freischalten|Unlock research'],
 ['Wunder|Wonder',850,650,5,820,1,'Halten und Ruhm ernten|Hold for glory'],
 ['Markt|Market',100,65,3,270,1,'Holz gegen Gold|Trade wood for gold'],
 ['Runenturm|Rune tower',190,155,4,360,2,'Bonus gegen robuste Ziele|Bonus against tough targets'],
 ['Mauer|Wall',4,14,1,290,40,'Blockiert den Weg|Blocks the path'],
 ['Tor|Gate',12,25,1,365,6,'Verstärkter Durchgang|Reinforced gateway'],
 ['Falle|Trap',40,45,3,60,8,'Verzögerte Explosion|Delayed blast'],
 ['Heerlager|Army camp',95,100,1,320,4,'Mehr Truppen|Larger armies'],
 ['Lagerhaus|Storehouse',80,60,2,310,3,'Mehr Vorräte|Higher storage'],
 ['Flak|Flak',105,90,4,330,3,'Gegen Flugtruppen|Anti-air'],
 ['Bauhütte|Builder',110,115,2,240,2,'Weiterer Bauauftrag|Another build slot'],
 ['Mörser|Mortar',150,155,4,395,3,'Flächenschaden|Splash damage']
].map(([name,gold,wood,...rest],k)=>{
 const value=quotes[families[k]]?.[0][0]
 if(!value)return [name,gold,wood,...rest]
 const total=five(105*(value/150)**.16)
 const coins=five(total*gold/(gold+wood))
 return [name,coins,total-coins,...rest]
})
export const towers=[8,9,15,21,23]
// Completed milestones stay unlocked even if a building is destroyed or sold.
export const foundation=[2,1,3,4]
export const plots=[[18,7],[7,10],[9,20],[20,17]]
export const firstSquad=5
export const established=p=>p.progress>foundation.length
export const council=p=>p.age>=2
// Two-thirds power compresses housing for the smaller army camps. Keep both
// health and sustained output proportional to the new footprint. Siege engines
// use their own budget because web-coc limits their count separately.
function unit(source,name,facility,age,food,gold,engineSlots){
 const [space,hp,dps,ms,bonus,speed,reach,first,count,delay]=troops[source]
 const slots=engineSlots??Math.ceil(space**(2/3))
 const scale=engineSlots?engineSlots/90:slots/space
 // Only burst weapons round the gap between volleys to the source's 64 ms clock.
 const seconds=value=>(count>1?Math.ceil(value/64)*64:value)/1000
 const interval=seconds(ms)+(count-1)*delay/1000
 const hit=Math.round(Math.abs(dps)*interval*scale*(source==='Flame Flinger'?3:1))
 return [name,facility,age,food,gold,Math.round(hp*scale),hit,reach/100,speed/100,slots,interval,bonus,seconds(first),count,delay/1000]
}
// Name, facility, age, bread, gold, HP, damage/heal per cycle, range, speed, housing, cycle, target bonus, first hit, shots, spacing.
export const units=[
 unit('Barbarian','Miliz|Militia',4,1,9,2),
 unit('Giant','Schildwache|Guards',4,2,27,6),
 unit('Archer','Bogenschützen|Archers',5,1,10,3),
 unit('Hog Rider','Keilerreiter|Hog Riders',6,2,33,12),
 unit('Goblin','Plünderer|Raiders',6,2,10,3),
 unit('Wall Breaker','Sprenger|Sappers',7,3,15,7),
 unit('Wall Wrecker','Rammbock|Ram',7,3,56,26,6),
 unit('Flame Flinger','Katapult|Catapult',7,4,43,20,5),
 unit('Wizard','Magier|Mages',10,3,34,14),
 unit('Healer','Heiler|Healers',11,3,46,19),
 unit('Minion','Lakaien|Minions',6,4,30,16),
 unit('Dragon','Drachen|Dragons',10,5,96,44)
]
export const housing=reserve=>reserve.reduce((n,count,k)=>n+count*units[k][9],0)
export function occupied(s,p){
 let used=housing(p.reserve)
 for(const q of p.queue)used+=q.n*units[q.k][9]
 for(const u of s.groups)if(u.i===p.i&&u.hero==null)used+=u.n*units[u.k][9]
 return used
}
// One more distinct completed building of this age advances one row.
// The last row of each age opens the keep upgrade. Earlier options stay available.
export const milestones=[
 {age:1,build:[8,19],unit:[0]},
 {age:1,build:[5,16],unit:[2]},
 {age:1,build:[17]},
 {age:2,build:[12,6],unit:[3],spell:[1],research:[0]},
 {age:2,build:[9,20],unit:[1],spell:[5]},
 {age:2,build:[22],unit:[4],research:[1]},
 {age:3,build:[7,11],unit:[5,9],spell:[0]},
 {age:3,build:[10,18],unit:[6,8],research:[2]},
 {age:3,build:[14],spell:[2]},
 {age:4,build:[21,23],unit:[10],spell:[4]},
 {age:4,build:[15],unit:[7]},
 {age:5,build:[13],unit:[11],spell:[3]}
]
const unlocks={}
for(const kind of ['build','unit','spell','research']){
 unlocks[kind]=[]
 milestones.forEach((row,i)=>row[kind]?.forEach(k=>unlocks[kind][k]=i))
}
for(const k of foundation)unlocks.build[k]=0
export function unlocked(p,kind,k){
 return established(p)&&unlocks[kind][k]<=p.stage
}
export const canAdvance=p=>established(p)&&milestones[p.stage+1]?.age===p.age+1
export function choices(p){
 if(!established(p)||canAdvance(p))return []
 return milestones.slice(0,p.stage+1).filter(row=>row.age===p.age)
  .flatMap(row=>row.build).filter(k=>!p.built.includes(k))
}
export function pace(r){
 const f=(r.minutes-10)/50
 return {time:r.minutes*60,build:(3+17*f)/r.speed,train:(.48+1.12*f)/r.speed,
  income:60/r.minutes,travel:Math.round(7+17*f),peace:Math.round((45+195*f)*r.protect),
  cap:Math.round(60+140*f),stock:Math.round((445-120*f)*r.wealth),bread:Math.round(75*r.wealth)}
}
// Compress the original multi-day price ramps into a single LAN match.
export function cost(k,l=0){
 const base=buildings[k].slice(1,3)
 if(!l)return base
 const levels=quotes[families[k]]
 if(k===0){
  const budget=five(220*(levels[l][0]/levels[1][0])**.33)
  return [budget,five(budget*.76)]
 }
 if(k===16)return base.map(v=>Math.ceil(v*1.72*(levels[l][0]/levels[1][0])**.5))
 const growth=levels?Math.max(1+l*.42,(levels[l][0]/levels[0][0])**.42):1+l*.72
 return base.map(v=>Math.ceil(v*growth))
}
export function buildCost(p,k){
 if(p.progress===0&&k===foundation[0])return [0,0]
 if(p.progress===1&&k===foundation[1])return [0,cost(k)[1]]
 return cost(k)
}
export const power=b=>b&&b.hp>0&&!b.until?b.l:0
export function buildSeconds(speed,k,level=0,opening=false){
 const seconds=quotes[families[k]]?.[level]?.[1]??0
 const factor=k===0?5*(1+seconds/500)**.4:k===13?8:k===16?.25:
  Math.min(3.2,1+.32*Math.log2(Math.max(60,seconds)/60))*(1+level*.12)
 const t=opening?Math.min(6,speed.build):speed.build*factor
 return Math.ceil(t*4)/4
}
// One level-one producer delivers 3,600 units per normal-length match before bonuses.
// The keep supplies a small fallback only after the tutorial if all producers stop.
export function baseYield(speed,k,level){
 const rates=k===1?output.goldmine:output.collector
 return speed.income*rates[level-1]/rates[0]
}
export function production(s,p,k){
 let rate=0
 for(const b of p.base)if(b.k===k&&power(b))rate+=baseYield(s.speed,k,b.l)
 if(!rate&&!established(p))return 0
 const island=s.sites[k].owner===p.i ? .8 : 0
 const event=[-1,0,3,1][k]===s.event?2:1
 const boost=(1+p.tech[2]*.18)*(p.hero===5&&p.boost>s.t?2:1)
 return ((rate||s.speed.income*.18)+s.speed.income*island)*event*boost*(s.t>=s.speed.time*.75?1.3:1)
}
// The host and the training cards use the same facility speed and capacity.
export function training(p,speed,k,requested,used){
 const [,facility,,food,gold,,,,,slots]=units[k]
 const level=p.base.reduce((n,b)=>n+(b.k===facility?power(b):0),0)
 const space=Math.floor((limits(p,speed).cap-used)/slots)
 const max=Math.max(0,Math.min(space,Math.floor(p.gold/gold),Math.floor(p.food/food)))
 const n=requested??max
 const time=level?Math.ceil(n*speed.train*Math.sqrt(slots/level)):0
 const duration=established(p)?time:Math.min(6,time)
 const reason=!level?'facility':p.queue.length>=8?'queue':space<n||space<=0?'capacity':
  p.food<food*Math.max(1,n)?'food':p.gold<gold*Math.max(1,n)?'gold':''
 return {facility,n,max,food:n*food,gold:n*gold,duration,reason}
}
export const health=(k,l)=>Math.round(buildings[k][4]*(1+.42*(l-1)))
// Siege has a single defender. Coordinated armies encounter more resistance
// early on, falling toward the square-root ratio as the match progresses.
export function siegeArmor(s){
 const attackers=s.players.length-1
 // Multiple simultaneous hero activations increase burst damage in large sieges.
 const short=Math.max(0,1-(s.speed.cap-60)/100)
 const scale=(1+(s.speed.cap-60)/420)*(1+(attackers-1)*(.02+(s.r?.heroes??s.settings?.heroes?short*.014:0)))
 // One set of weapons must cover several independent armies. Scale the
 // defender's resistance with the extra camp capacity, not its firing rate.
 const pressure=1+(attackers-1)*(s.speed.cap/200)
 return 1+(attackers**(1-.5*s.t/s.speed.time)-1)*scale*pressure
}
export const side=(mode,i)=>mode==='team'?i%2:mode==='siege'?+(i!==0):mode==='horde'?0:i
export function limits(p,r){
 // An existing camp or store keeps its old capacity during a paid upgrade.
 const level=k=>p.base.reduce((n,b)=>n+(b.k===k&&b.hp>0&&(!b.until||b.job&&!b.repair)?b.l:0),0)
 return {cap:Math.min(r.cap,12+p.age*6+level(19)*Math.ceil(r.cap/9)),store:600+p.age*150+level(20)*450,slots:2+level(22)}
}
