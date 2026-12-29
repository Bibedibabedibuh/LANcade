// Match the beginning that remains visible when the leaderboard is narrow.
function key(name){
  return name.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
    .replace(/[^\p{L}\p{N}]/gu,'').replace(/^(\p{L}{3,})\d+$/u,'$1')
    .replace(/0/g,'o').replace(/[1l]/g,'i')
    .replace(/3/g,'e').replace(/ph/g,'f').replace(/y/g,'i').replace(/ß/g,'ss')
}
export function nameBadges(){
  let roster=[]
  return players=>{
    if(players.length!==roster.length||players.some((p,i)=>p.name!==roster[i].name||p.slot!==roster[i].slot)){
      roster=players.map(({slot,name})=>({slot,name,key:key(name)}))
      for(const p of roster){
        const similar=roster.some(q=>p!==q&&(p.key===q.key||
          p.key.slice(0,5)===q.key.slice(0,5)||
          Math.min(p.key.length,q.key.length)>=3&&(p.key.startsWith(q.key)||q.key.startsWith(p.key))))
        if(similar)p.badge=String.fromCharCode(65+p.slot)
      }
    }
    players.forEach((p,i)=>{p.badge=roster[i].badge})
  }
}
export const displayName=p=>p.badge?p.badge+' · '+p.name:p.name
