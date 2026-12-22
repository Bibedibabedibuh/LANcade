const tile=32

export function groundHeight(map,p){
 const cols=map.W/tile
 const i=Math.round(p.y/tile)*(cols+1)+Math.round(p.x/tile)
 return map.relief[i]&7
}

export function buildRestriction(map,p){
 if(map.bridges?.some(b=>Math.abs(p.x-b.x)<b.halfWidth+tile&&Math.abs(p.y-b.y)<b.halfLength+tile))return 'Brücke und Wasser freihalten'
 const stride=map.W/tile+1,level=groundHeight(map,p)
 let uneven=false
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const x=p.x/tile+dx,y=p.y/tile+dy
  const cell=map.relief[y*stride+x]
  if(cell&8)return 'Rampen freihalten'
  if(cell&16)return 'Brücke und Wasser freihalten'
  if((cell&7)!==level||map.blocked(x*2,y*2))uneven=true
 }
 if(uneven)return 'Ebene Baufläche erforderlich'
}
