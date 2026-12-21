import {facilities} from './military.js'
import {hall} from './heroes.js'
export const N=113
export const bases=[[95,95],[17,95],[17,17],[95,17]]
export const colors=['#63caff','#ff786f','#ffcf4d','#c89aff','#67ec99','#ff933c','#ff9dda','#2ddfdf','#b9ce55','#c0b9ff','#ebd2b1','#b4896d']
export const houses=['Falkenstein','Rotfels','Goldhain','Nebelturm','Eichenwacht','Glutheim','Rosenfels','Seewehr','Lindau','Silbergrat','Weißwall','Braunstein']
export {troops} from './military.js'
export const CAP=24, DURATION=360, FORT=640
export const cost=[1,1.5,2,Infinity,1]
export const cell=(x,y,size=N)=>Math.round(y)*size+Math.round(x)
export function random(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}

export const goods=['Gold','Holz','Stein','Nahrung']
export const fields=['Goldmine','Holzlager','Steinbruch','Kornfeld']
export const farms=['Münzhaus','Sägewerk','Steinbruch','Bauernhof']
export const yields=[60,45,30,60], loads=[10,8,6,10]
export const levels=[
  {name:'Holzburg',cap:CAP,bonus:0,shot:6},
  {name:'Steinburg',cap:40,bonus:30,shot:7,cost:[35,35,20,0],time:30},
  {name:'Festung',cap:64,bonus:65,shot:8,cost:[60,45,40,0],time:45},
  {name:'Zitadelle',cap:96,bonus:105,shot:10,cost:[85,65,60,0],time:60},
  {name:'Königsschloss',cap:120,bonus:150,shot:12,cost:[120,95,90,0],time:75}
]
export const roman=['I','II','III','IV','V']
export const affordable=(stock,price)=>price.every((n,i)=>n<=stock[i])
export const capacity=f=>levels[f.level].cap+12*f.facilities[9]
export const maxHealth=f=>Math.round((FORT+levels[f.level].bonus+30*f.facilities[10])*(f.tech[1]>=4&&!f.endgame?1.15:1))
export const production=(f,k)=>yields[k]*(f.tech[0]?1.1:1)*(1+f.farms[k]/2)*(f.bonusGood===k?1+f.bonusRate:1)
export function upgrade(f,k){
  const facility=facilities[k]
  if(facility)return f.level+1>=facility.level&&f.facilities[k]<(facility.limit??1)?facility:null
  if(k===5)return !f.hall&&f.level>=1?hall:null
  if(k===4)return levels[f.level+1]
  if(f.farms[k]===0)return {cost:[15,20,10,0],time:20}
  if(f.farms[k]===1)return {cost:[30,30,20,0],time:35}
}

// Keep a full marching corridor between neighbours even at twelve seats.
// Place one source in front of each castle before filling the larger gaps.
export const mapRadius=count=>count<=4?(N-17)/2:Math.max(65,Math.ceil(32/Math.sin(Math.PI/count)))
// Expedition and local movement stay responsive, field armies travel in formation.
export const marchSpeed=(speed,assault)=>speed*(assault ? .82 : 1)
export function layout(seed,count=4){
  const radius=mapRadius(count)
  const n=2*radius+17, mid=(n-1)/2
  const orient=(x,y)=>seed%2?[mid+y,mid+x]:[mid+x,mid+y]
  const starts=[],nodes=[]
  if(count<=4){
    const corners=count===2?[[95,81],[17,31],[17,81],[95,31]]:bases
    starts.push(...corners.slice(0,count))
    for(const [x,y] of corners)nodes.push([x-Math.sign(x-mid)*10,y-Math.sign(y-mid)*10])
  }else{
    for(let i=0;i<count;i++){
      const angle=(2*i+(count%2 ? .5 : 1))*Math.PI/count
      const x=Math.cos(angle),y=Math.sin(angle)
      starts.push(orient(Math.round(radius*x),Math.round(radius*y)))
      nodes.push(orient(Math.round((radius-14)*x),Math.sign(y)*Math.max(6,Math.round((radius-14)*Math.abs(y)))))
    }
    const extra=4*Math.ceil(count/4)-count
    for(const [x,y] of [[-7,-7],[7,7],[7,-7]].slice(0,extra))nodes.push(orient(x,y))
  }
  const sites=nodes.map(([x,y],i)=>({x,y,k:(i+seed)%4}))
  return {n,starts,sites}
}

export function terrain(seed,count=4){
  const {n,starts,sites}=layout(seed,count),mid=(n-1)/2
  const rand=random(seed),tiles=new Uint8Array(n*n)
  const patches=Array.from({length:Math.floor(n*n/70)},()=>[rand()*mid,rand()*(mid-3),1.4+rand()*2.9,rand()<.25?2:1])
  // Paint each patch once in the mirrored quadrant.
  const quadrant=new Uint8Array(n*n)
  for(const [px,py,r,t] of patches){
    for(let y=Math.max(0,Math.floor(py-r));y<=Math.min(mid,py+r);y++){
      for(let x=Math.max(0,Math.floor(px-r));x<=Math.min(mid,px+r);x++){
        if((x-px)**2+(y-py)**2<r*r)quadrant[y*n+x]=t
      }
    }
  }
  const crossings=[5+Math.floor(rand()*7),mid]
  for(let i=1;i<Math.ceil(mid/25);i++)crossings.push(Math.round(mid*i/Math.ceil(mid/25)))
  const depth=1+Math.floor(rand()*3),phase=rand()*4
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const a=Math.min(x,n-1-x),b=Math.min(y,n-1-y)
    let ground=quadrant[b*n+a]
    const width=1+Math.round(depth*(.5+.5*Math.cos(a*.5+phase)))
    if(b>=mid-width)ground=crossings.some(p=>Math.abs(p-a)<=1)?4:3
    tiles[seed%2?x*n+y:y*n+x]=ground
  }
  function clear(x,y,r){
    for(let b=y-r;b<=y+r;b++)for(let a=x-r;a<=x+r;a++){
      if(Math.hypot(x-a,y-b)<r&&tiles[b*n+a]<3)tiles[b*n+a]=0
    }
  }
  for(const [x,y] of starts)clear(x,y,6)
  for(const {x,y} of sites)clear(x,y,3)
  return tiles
}

// Weighted length in grass tiles. Divide by the selected unit's speed.
export function routeLength(path,tiles){
  const n=Math.sqrt(tiles.length)
  let length=0
  for(let i=1;i<path.length;i++){
    const [x,y]=path[i-1],[a,b]=path[i]
    length+=Math.hypot(x-a,y-b)*(cost[tiles[cell(x,y,n)]]+cost[tiles[cell(a,b,n)]])/2
  }
  return length
}
