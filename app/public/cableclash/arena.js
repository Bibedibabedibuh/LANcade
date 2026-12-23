// Shared by the server, bot search and client collision warning.
export const arenas={
  classic:['Classic',false,false,false],
  infinity:['Infinity',true,false,false],
  serverroom:['Serverroom',false,false,true],
  crossconnect:['Crossconnect',false,false,true],
  wormhole:['Wormhole',false,true,false],
  maze:['The Maze',false,false,true]
}
export const extras=['powers','events','retain']
export const powers={
  magnet:['Magnet','#ff7692','Zieht Glieder im Umkreis von zwei Feldern an (5 s).'],
  firewall:['Firewall','#ffad45','Fängt eine Kollision ab.'],
  ghost:['Ghost Mode','#b899ff','Durchquere andere Kabel (4 s).'],
  lag:['Netzwerk-Lag','#65deff','Dein Kabel fährt 30 % langsamer (5 s).'],
  clock:['Overclock','#aaff52','Alle anderen fahren 25 % schneller (5 s).']
}
export const happenings={
  storm:['Data Storm','Doppelt so viele Fundstücke',5000],
  gold:['Gold Rush','Neue Fundstücke sind Goldstecker',6000],
  blackout:['Blackout','Neonkabel im Dunkeln',6000],
  drive:['Overdrive','Alle fahren 20 % schneller',8000],
  overload:['System Overload','Mehr Rollen und Goldstecker',15000],
  jackpot:['Jackpot','In der Mitte warten 10 Glieder',8000]
}
export const phased=(p,time)=>p.ghost>time||p.safe>time
export function mate(portals,c){
  const i=portals.indexOf(c)
  return i<0?c:portals[i^1]
}
export const arenaFlags=['wrap','tunnels','obstacles']
export function adjacent({w,h},cell,d,wrap=false){
  if(cell<0)return -1
  if(d===0)return cell%w===w-1?(wrap?cell-w+1:-1):cell+1
  if(d===2)return cell%w===0?(wrap?cell+w-1:-1):cell-1
  const to=cell+(d===1?w:-w)
  if(to<0||to>=w*h)return wrap?(to+w*h)%(w*h):-1
  return to
}
export function move(s,cell,d){
  const c=adjacent(s,cell,d,s.options.wrap)
  if(c<0||s.blocks.includes(c))return -1
  return mate(s.portals,c)
}
