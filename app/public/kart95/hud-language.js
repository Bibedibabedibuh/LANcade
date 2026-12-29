// Pixel glyphs bypass both the DOM translator and canvas.fillText.
// Translate only game labels, before centering. Never pass player names here.
export const englishHud=()=>globalThis.document?.documentElement?.lang==='en'

const labels=new Map(Object.entries({
  'SPRUNG!':'JUMP!', 'GAS!':'GO!', 'GUTER START':'GOOD START',
  'SUPERSTART':'GREAT START', 'PERFEKTER START':'PERFECT START', 'LETZTE RUNDE!':'FINAL LAP!',
  'PANZER':'SHELL', 'STACHI':'SPINY', 'HUPE!':'HORN!', 'WARTEN':'WAIT',
  'SCHUTZ':'GUARD', 'HALTEN':'HOLD', 'LOSLASSEN':'RELEASE', 'LÖSEN':'LET GO',
  'LINIEN-TURBO':'LINE BOOST', '3 MUENZEN':'3 COINS',
  'Neuer Rekord':'New record', 'Ziel':'Finish',
  'Gewonnen!':'You win!', 'Falsche Richtung':'Wrong way', '2. Platz':'2nd place',
  'Turbo-Pilz':'Mushroom', 'Banane':'Banana', 'Grünpanzer':'Green Shell',
  'Rotpanzer':'Red Shell', 'Feuerblume':'Fire Flower', 'Goldener Turbo-Pilz':'Golden Mushroom',
  'Stachi-Panzer':'Spiny Shell', 'Kugelwilli':'Bullet Bill', 'Bumerangblume':'Boomerang Flower',
  'Super-Hupe':'Super Horn', 'Mini-Pilz':'Mini Mushroom', 'Feder':'Feather', 'Stern':'Star',
  'Münze':'Coin', 'Blitz':'Lightning', 'Buu Huu':'Boo', 'Mega-Pilz':'Mega Mushroom',
  'Falsches Itemtile':'Fake Item Tile', 'Wolkenblitz':'Thunder Cloud', 'Gelber Panzer':'Yellow Shell',
  'P-Ballon':'P-Balloon', 'Superblatt':'Super Leaf', 'Yoshi-Ei':'Yoshi Egg', 'Feuerball':'Fireball'
}))
const finish={'AUSGESCHIEDEN':'OUT','FOTOFINISH':'PHOTO FINISH','SIEG!':'WIN!','ZIEL':'FINISH','Ziel':'Finish'}
export function hudLabel(label,en=englishHud()){
  if(!label||!en)return label
  if(labels.has(label))return labels.get(label)
  return label
    .replace(/^(\d+) TREFFER$/,(_,n)=>n+(n==='1'?' HIT':' HITS'))
    .replace(/^LETZTE 2 KARTS RAUS IN /,'LAST 2 OUT IN ')
    .replace(/^LETZTES KART RAUS IN /,'LAST OUT IN ')
    .replace(/^2 AUS · NOCH (\d+) KARTS$/,'2 OUT · $1 LEFT')
    .replace(/^(.+) · (\d+)\. (?:PLATZ|Platz)$/, (s,title,n)=>Object.hasOwn(finish,title)?finish[title]+' · #'+n:s)
    .replace(/^LINKS /,'LEFT ').replace(/^RECHTS /,'RIGHT ')
    .replace(' · Runde ',' · Lap ').replace(/ · Noch (\d+) Karts$/,' · $1 karts left')
    .replace(/^Noch (\d+) s$/,'$1 s left')
    .replace(/^(Stern|Buu Huu) · /,(_,name)=>labels.get(name)+' · ')
    .replace(/^([23]× )(.+)$/,(_,count,item)=>count+(labels.get(item)??item))
}
