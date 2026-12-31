import {zones,zoneBorders} from './zones.js'

// Translevel -> overworld, tile X, tile Y. Entries outside the home zone use their actual submap.
export const points={
  1:[0,12,3],  2:[0,14,3],  4:[0,5,10],  5:[0,9,10],
  6:[0,11,12],  7:[0,13,12],  9:[0,3,13],  10:[0,5,14],
  11:[0,16,3],  12:[0,20,3],  13:[0,22,3],  14:[0,26,3],  15:[0,20,5],
  16:[0,23,5],  17:[0,20,8],  19:[0,7,16],  21:[0,5,17],
  24:[0,14,23],  26:[0,12,27],  27:[0,15,27],  28:[0,12,29],  29:[0,15,29],
  31:[0,22,16],  32:[0,24,18],  33:[0,21,22],  34:[0,24,22],  35:[0,19,27],
  36:[0,21,27],  37:[1,9,2],  38:[1,11,4],  39:[1,9,6],  41:[1,3,8],
  42:[1,9,8],  43:[2,8,12],  45:[2,3,14],  46:[2,12,14],  47:[4,16,1],
  49:[4,23,3],  50:[4,25,3],  51:[4,20,5],  52:[4,23,5],  53:[4,25,5],
  55:[4,20,7],  56:[4,23,7],  57:[4,25,7],  58:[4,27,7],  59:[4,23,9],
  60:[2,8,16],  61:[2,12,16],  62:[2,5,18],  64:[2,12,18],
  65:[3,6,23],  66:[3,8,23],  67:[3,4,26],  68:[3,10,26],  70:[3,4,28],  71:[3,8,28],  73:[5,19,17],  74:[5,22,17],  75:[5,25,17],
  76:[5,28,17],  78:[5,19,19],  79:[5,22,19],  80:[5,25,19],  81:[5,28,19],
  84:[6,21,24],  86:[6,25,24],  88:[6,20,26],  89:[6,26,26],  90:[6,23,27]
}

export const castles=[7,14,26,32,37,49,50,52,64]
export const houses=[4,19,33,43,56,65]
export const forts=[11,27,31,53]
export const colors=['#ff5555','#50dd73','#ff85b4','#ffd94a','#70caff','#ab95ff','#ffa458','#48e1cf','#ec97fb','#beed64','#cccaff','#f8f6dd']
export const disciplines={speed:'Speed Run',coins:'Coin Rush',dragons:'Dragon Hunt',score:'High Score',combo:'Combo',ride:'Yoshi Run',items:'Collector',boss:'Boss Rush',tape:'Goal Master'}
export const titles={rush:'Goldrausch',siege:'Belagerung',haunt:'Geisterstunde',bounty:'Königsjagd',border:'Grenzkrieg',stars:'Sternenregen',final:'Final Rush'}
export const awards={king:'Weltherrscher',speed:'Speedrunner',captures:'Eroberer',defense:'Unbezwingbar',castle:'Burgherr',income:'Großverdiener',comeback:'Comeback',deaths:'Pechvogel',rival:'Erzfeind'}
export const travel=4096
export function areaFor(zone,count=1){
  const keys=Object.keys(zones).slice(1),start=keys.indexOf(zone)
  const selected=zone==='all'?keys:Array.from({length:count},(_,i)=>keys[(start+i)%keys.length])
  const levels=selected.flatMap(k=>zones[k].levels).filter(stage=>stage!==3) // supply stop, never a territory
  const ids=levels.map(v=>Array.isArray(v)?v[1]:v)
  return {...zones[zone],levels:zone==='all'?undefined:levels,selected,blocked:zoneBorders(selected),ids,nodes:Object.fromEntries(ids.map(id=>[id,points[id]]))}
}
export function atPoint(p,ids){
  if(p?.scene!=='map')return p?.level
  return ids.find(id=>{
    const [map,x,y]=points[id]
    return p.map===map&&p.x===x*16+8&&p.y===y*16+8
  })
}
export function clock(seconds){
  const t=Math.max(0,Math.ceil(seconds))
  return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
}
export function resultText(rule,run){
  if(!run)return 'Frei'
  const prefix=rule==='ride'?(run.value?'Mit Yoshi':'Zu Fuß')+' · ':['speed','boss'].includes(rule)?'':run.value+' · '
  return prefix+(run.time/60.0988).toFixed(2).replace('.',',')+' s'
}
