// The numeric position (1-based) is also stored on the profile and sent to peers.
export const kickringPortraits=[
  {name:'Tsubasa Ozora',file:'portraits/ozora.webp'},
  {name:'Kojiro Hyuga',file:'portraits/hyuga.webp'},
  {name:'Taro Misaki',file:'portraits/misaki.webp'},
  {name:'Jun Misugi',file:'portraits/misugi.webp',facesRight:true},
  {name:'Hikaru Matsuyama',file:'portraits/matsuyama.webp'},
  {name:'Genzo Wakabayashi',file:'portraits/wakabayashi.webp'},
  {name:'Karl Heinz Schneider',file:'portraits/schneider.webp'},
  {name:'Carlos Santana',file:'portraits/santana.webp'},
  {name:'Juan Diaz',file:'portraits/diaz.webp',facesRight:true},
  {name:'Elle Sid Pierre',file:'portraits/pierre.webp'},
  {name:'Salvatore Gentile',file:'portraits/gentile.webp',facesRight:true},
  {name:'Ryo Ishizaki',file:'portraits/ishizaki.webp',facesRight:true}
]

// Keep the first request for each face in stable team order. Reserve all
// explicit choices before assigning defaults, without changing saved profiles.
export function teamPortraits(teams){
  const free=new Set(kickringPortraits)
  const picks=teams.map(t=>{
    const wanted=kickringPortraits[t.face-1]
    return free.delete(wanted)?wanted:null
  })
  const available=free.values()
  return picks.map(p=>p||available.next().value)
}

const cache=new Map()
export function imageFor(p){
  if(!cache.has(p)){
    const image=new Image()
    image.src=p.file
    cache.set(p,image)
  }
  return cache.get(p)
}

export function displayPortrait(el,p){
  el.style.background='transparent url("'+p.file+'") center bottom / contain no-repeat'
  el.title=p.name
}
