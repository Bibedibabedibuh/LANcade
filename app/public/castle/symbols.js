// Public IDs match the selection gallery. Only the atlas offsets are contiguous.
export const library=[
 [1079,'Schädelhelm'],
 [1040,'Streitaxt'],
 [1041,'Angriffsaura · gekreuzte Schwerter'],
 [1042,'Kraft · Muskelarm'],
 [1043,'Rundschild'],
 [1082,'Drei Stahlspitzen'],
 [1083,'Flammende Schwertklinge'],
 [1012,'Armbrust'],
 [1013,'Holzspitze'],
 [1014,'Pfeilspitze'],
 [1017,'Helmträger'],
 [1087,'Zwergenkrieger'],
 [1088,'Bärtiger Krieger · verwundet'],
 [1018,'Vitalität · Herz im Lorbeerkranz'],
 [1019,'Kapuzengestalt'],
 [1180,'Kriegsbemalung'],
 [1181,'Blauhäutiger Kämpfer'],
 [1112,'Magische Hand'],
 [1113,'Goldener Feuerstoß I'],
 [1114,'Goldener Feuerstoß II'],
 [1115,'Goldener Feuerstoß III'],
 [1116,'Roter Feuerstoß I'],
 [1117,'Roter Feuerstoß II'],
 [1118,'Roter Feuerstoß III']
]
export const columns=6
const slots=new Map(library.map(([id],index)=>[id,index]))
const rows=Math.ceil(library.length/columns)
// Keep the public IDs stable for saved layouts.
const crestRows=[
 [44,60,1041,41,40],
 [1083,100,193,130,152],
 [168,80,65,136,79],
 [96,186,35,85,28],
 [95,134,184,4,12],
 [93,192,34,165,208],
 [54,1082,30,47,1042],
 [1018,39,64,57,209]
]
const crests=new Map()
for(const [y,row] of crestRows.entries())for(const [x,id] of row.entries()){
 if(id!==null)crests.set(id,{sheet:'crests',x,y,cols:row.length,rows:crestRows.length})
}
export function symbolFrame(id){
 if(id===213)return {sheet:'warrior',x:0,y:0,cols:1,rows:1}
 const command=[210,211,212,214,173].indexOf(id)
 if(command>=0)return {sheet:'commands',x:command,y:0,cols:5,rows:1}
 if(crests.has(id))return crests.get(id)
 if(slots.has(id)){
  const index=slots.get(id)
  return {sheet:'symbols',x:index%columns,y:Math.floor(index/columns),cols:columns,rows}
 }
 if(id>=200&&id<208)return {sheet:'goods-hd',x:id-200,y:0,cols:8,rows:1}
 if(id>=0&&id<196)return {sheet:'portrait',x:id%14,y:Math.floor(id/14),cols:14,rows:14}
}
export function libraryIcon(id,cls=''){
 const tile=symbolFrame(id)
 if(!tile)return ''
 const {x,y,cols,rows,sheet}=tile
 const kind=sheet==='goods-hd'?'goods':sheet==='portrait'?'':'libraryIcon '+sheet
 return '<i class="'+(kind?kind+' ':'')+cls+'" aria-hidden="true" style="background-position:'+x*100/Math.max(1,cols-1)+'% '+y*100/Math.max(1,rows-1)+'%;background-size:'+cols*100+'% '+rows*100+'%"></i>'
}

// Columns follow the server's skill indices: Q, W, R, passive, passive, F.
// Keep the original atlas (0–195) separate from the numbered gallery selection.
export const skillSymbols=[
 [116,1043,118,155,62,164], // Ritter
 [101,105,110,81,109,1112], // Magier
 [114,137,1079,97,1019,1181], // Hexenmeister
 [3,85,154,151,1088,108], // Krieger
 [1014,102,173,1180,1012,1013], // Waldläufer
 [103,98,186,138,96,35], // Druide
 [99,189,104,94,111,106], // Sturmrufer
 [95,134,142,166,184,4], // Bardin
 [143,1113,1116,1087,28,139], // Pionier
]
export const equipmentSymbols=[1083,100,132,152,130,193,168,80,65]
export const researchSymbols=[46,82,54,1082,30,47,1042,1018,195]
export const relicSymbols=[136,79]
export const mercenarySymbol=1017
export const curseSymbols=[112,93,63,192,113,129,209,169]
export const counterSymbols=[34,167]
export const commandSymbols={build:210,plan:211,shop:212,level:165,move:83,attack:117,stop:91,hold:92,upgrade:208,sell:214}
export const auraSymbols={9:44,10:60,11:1041,12:41,shrine:40}
export const resourceSymbols={castle:70,horde:1,gold:39,stone:88,crystal:64,ruin:57}

export function skillSymbol(hero,index,rank=0){
 const base=skillSymbols[hero][index]
 // The engineer's gold and red sequences gain a larger muzzle flash at ranks 3 and 6.
 if(hero===8&&(index===1||index===2))return base+(rank>=6?2:rank>=3?1:0)
 return base
}
