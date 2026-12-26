// The index in this list identifies a hero in commands and on the battlefield.
export const champions=[
  {name:'Aldren',role:'Hauptmann',race:0,row:3,skin:33,max:480,damage:28,range:52,reload:12,
    skill:'Schildwall',effect:'guard',radius:215,cooldown:200,color:'#8addff',
    info:'Du und bis zu fünf Verbündete erleiden 6 s lang 40 % weniger Schaden.'},
  {name:'Severin',role:'Frostmagier',race:0,row:1,max:285,damage:18,range:205,reload:16,
    // Three casting poses, then death starts at 8. Hold the charge through
    // the extra wind-up tick so contact still coincides with the projectile.
    poses:[0,1,2,3,4,5,6,6,7,8,9,10],cast:[5,5,6,6,7,7,8,8],
    skill:'Frostnova',effect:'ice',radius:205,cooldown:220,color:'#aff5ff',
    info:'Trifft bis zu sechs Gegner für je 32 Schaden und betäubt sie 1,5 s lang.'},
  {name:'Elian',role:'Heiler',race:0,row:5,max:320,damage:15,range:185,reload:15,
    skill:'Lebensquell',effect:'heal',radius:235,cooldown:180,color:'#78ffad',
    info:'Heilt bis zu sechs verwundete Verbündete um je 75 LP, dich eingeschlossen.'},
  {name:'Grond',role:'Kriegshäuptling',race:1,row:9,pack:'iron',max:480,damage:29,range:52,reload:14,
    skill:'Erdspalter',effect:'quake',radius:155,cooldown:190,color:'#ffb167',
    info:'Trifft bis zu sechs nahe Gegner für je 65 Schaden und unterbricht ihren Angriff.'},
  {name:'Zaruk',role:'Hexer',race:1,row:2,max:305,damage:21,range:205,reload:15,
    skill:'Fluch der Schwäche',effect:'curse',radius:235,cooldown:210,color:'#e6abff',
    info:'Bis zu sechs Gegner verursachen 7 s lang 45 % weniger Angriffsschaden.'},
  {name:'Rakka',role:'Berserker',race:1,row:10,pack:'berserker',max:355,damage:22,range:172,reload:14,
    skill:'Kriegsschrei',effect:'fury',radius:205,cooldown:220,color:'#ff8674',
    info:'Du und bis zu fünf Verbündete verursachen 6 s lang 40 % mehr Angriffsschaden.'}
]
export const returnTicks=300
export function clearings(map){
  const offsets=[-128,-64,0,64,128]
  return map.castles.flatMap(f=>offsets.flatMap(a=>offsets.map(b=>({x:f.x+a,y:f.y+b}))))
}
