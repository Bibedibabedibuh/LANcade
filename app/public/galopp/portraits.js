// The index is stored per profile and sent over the wire. 0 = profile,
// 1–9 = original atlas, 10 onwards = individual arcade portraits. Append only.
export const historicalNames=['Albert Einstein','Kleopatra|Cleopatra','Napoleon','Ludwig van Beethoven','Frida Kahlo','William Shakespeare','Marie Curie','Julius Cäsar|Julius Caesar','Leonardo da Vinci']
// Match the supplied portrait colours, with hair tied back for the track.
// The main jacket colour always belongs to the player.
const arcade=[
  {name:'Adriana Chechik', hair:'auburn',  style:'waves', side:-1, trim:'#ffb13c'},
  {name:'Dillion Harper',  hair:'chestnut',style:'braid', side:1,  trim:'#38f3d9'},
  {name:'Elsa Jean',       hair:'platinum',style:'tail',  side:-1, trim:'#ff659a'},
  {name:'Emily Willis',    hair:'black',   style:'tail',  side:1,  trim:'#ffc444'},
  {name:'Janice Griffith', hair:'black',   style:'braids',         trim:'#ca92ff'},
  {name:'Jenna Haze',      hair:'copper',  style:'tail',  side:1,  trim:'#38f3d9'},
  {name:'Lana Rhoades',    hair:'chestnut',style:'waves', side:1,  trim:'#ff729e'},
  {name:'Madison Ivy',     hair:'copper',  style:'braid', side:-1, trim:'#ffe054'},
  {name:'Mia Khalifa',     hair:'espresso',style:'waves', side:-1, trim:'#38f3d9'},
  {name:'Nicole Aniston',  hair:'honey',   style:'waves', side:1,  trim:'#c38eff'},
  {name:'Riley Reid',      hair:'auburn',  style:'braids',         trim:'#ff729e'},
  {name:'Sasha Grey',      hair:'espresso',style:'braid', side:1,  trim:'#91eaff'}
]
const arcadeNames=arcade.map(kit=>kit.name)
export const arcadeKit=portrait=>arcade[portrait-1-historicalNames.length]
export const racePortraits=[...historicalNames,...arcadeNames]
export function portraitStyle(el,i){
  const name=arcadeNames[i-historicalNames.length]
  if(name){
    const file=name.toLowerCase().replaceAll(' ','-')
    el.style.background='transparent url("/galopp/portraits/'+file+'.webp") center bottom / contain no-repeat'
    el.style.imageRendering='auto'
  }else{
    el.style.backgroundImage='url(/galopp/portraits.png)'
    el.style.backgroundSize='300% 300%'
    el.style.backgroundPosition=(i%3)*50+'% '+Math.floor(i/3)*50+'%'
    el.style.imageRendering='pixelated'
  }
}
