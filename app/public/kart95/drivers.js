import {originalDrivers,originalProfiles} from './classic-drivers.js'
// Stable lobby IDs. The two optional driver sheets may be installed independently.
export const guestStart=16, kirby=17, ryu=21, catalogStart=22
// Name, driving class, sound family, source in the local catalog.
const additions=[
  ['Aqua-Koopa',3,3,'01A'],['Bob-omb',1,7,'06A'],['Mega Man',0,4,'11B'],
  ['Samus',0,0,'12A'],['Tails',1,5,'14A'],['Sonic',3,3,'15A'],['Link',0,4,'16A'],
  ['Dry Bones',3,3,'22A'],['Röhren-Kart',2,2,'25A'],['Rosalina',0,1,'27A'],
  ['Diddy Kong',1,5,'28A'],['Donkey Kong',2,6,'29A'],['Goomba',1,7,'30A'],
  ['Toadsworth',3,7,'34A'],['Raphael Raven',2,6,'46A'],['Shy Guy',3,3,'47A'],
  ['Wart',2,2,'49A'],['Dry Bowser',2,2,'50A'],['König Buu Huu',2,2,'51A'],
  ['Baby Luigi',1,4,'53A'],['Baby Mario',1,0,'baby-red']
]
const dxDrivers=[['Pauline',0,1],['Tatanga',3,3],['Zelda',0,1],['Hammer Bro',0,3],['Fawful',1,5]]
export const drivers=[...originalDrivers,'Wario','Daisy','Bowser Jr.','Kamek','Waluigi','Birdo','Dixie Kong','Toadette',
  'Bomberman','Kirby','M. Bison','Blanka','Chun-Li','Ryu',...additions.map((d,i)=>i?d[0]:null),...dxDrivers.map(d=>d[0])]
// ROM graphics banks and lobby IDs have independent order.
const dxRows=new Map([0,2,1,6,5,3,7,4,8,9,10,11,12,13,14,15,42,43,39,29,41,47,33,37,null,45,38,46,null,28,32,44]
  .flatMap((id,row)=>id==null?[]:[[id,row]]))
export function deluxeRow(id,skin){
  if(id===0&&skin==='maker')return 24
  if(id===4&&skin==='mrl')return 28
  return skin?undefined:dxRows.get(id)
}
const samus=catalogStart+additions.findIndex(d=>d[3]==='12A')
// Only the art changes with a variant. The lobby seat, stats and sound family stay put.
export const catalogRows=[
  ...additions.map((d,i)=>i?[catalogStart+i,undefined,d[3]]:[3,'aqua',d[3],'Aqua',d[0]]),
  [0,'fire','19A','Feuer','Feuer-Mario'],[0,'hammer','20A','Hammer','Hammer-Mario'],
  [0,'metal','52E','Metall','Metallmario'],[4,'fire','19B','Feuer','Feuer-Luigi'],
  [3,'wings','52A','Parakoopa','Parakoopa'],
  [5,undefined,'green'],[5,'red','red','Rot','Yoshi · Rot'],[5,'blue','blue','Blau','Yoshi · Blau'],
  [5,'yellow','yellow','Gelb','Yoshi · Gelb'],
  [samus,'red','12B','Rot','Samus · Rot'],[samus,'helmet','12C','Helm','Samus · Helm'],
  ...[[8,'17A'],[9,'10A'],[10,'33A'],[11,'08B'],[12,'54A'],[13,'05A'],[15,'35A']]
    .map(([id,code])=>[id,undefined,code])
]
// IDs 8–15 only exist when their selected sheet is installed.
export function availableDriver(id,catalog,guests){
  return !!drivers[id]&&(id<8||(id>=guestStart&&id<catalogStart?!!guests:!!catalog))
}
export const catalogCell=40
const rows=drivers.map(()=>new Map())
catalogRows.forEach(([id,skin],i)=>rows[id].set(skin,i))
export const catalogRow=(id,skin)=>rows[id]?.get(skin)
export function variants(id,hasCatalog,hasGuests){
  if(id===ryu&&hasGuests)return [['','Ryu'],['ken','Ken']]
  if(!hasCatalog||!rows[id])return []
  const options=id===0?[['maker','Baumeister']]:id===4?[['mrl','Mr. L']]:[]
  for(const [skin,row] of rows[id])if(skin)options.push([skin,catalogRows[row][3]])
  if(options.length)options.unshift(['',id===samus?'Blau':id===5?'Grün':'Original'])
  return options
}
export const driverName=(id,skin)=>id===0&&skin==='maker'?'Mario Maker':id===4&&skin==='mrl'?'Mr. L':id===ryu&&skin==='ken'?'Ken':
  catalogRows[catalogRow(id,skin)]?.[4]||(id===samus?'Samus · Blau':drivers[id])
export const guestRow=(id,skin)=>id-guestStart+Number(id===ryu&&skin==='ken')
export const soundDriver=id=>id>=43?dxDrivers[id-43][2]:id===14?5:id<guestStart?id%8:id<catalogStart?[0,7,2,6,3,4][id-guestStart]:additions[id-catalogStart][2]
export const ranks=[[3,3,3],[2,5,3],[5,2,2],[3,3,5]]
export const driverClass=[...originalProfiles,2,0,1,3,2,0,1,3,0,1,2,2,3,0,...additions.map(d=>d[1]),...dxDrivers.map(d=>d[1])]
