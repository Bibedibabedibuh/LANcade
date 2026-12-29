import {ally,distance,equip,fire,hit,itemFeedback,promote,racing,scoreHit,vulnerable,starBlock} from './items.mjs'
import {blast} from './extra-items.mjs'
import {dropCoins,landing} from './loose-coins.mjs'
import {cancelDrift} from '../../public/kart95/track-core.js'
import {trapImpact} from '../../public/kart95/physics.js'

const singles={4:2,5:3,6:17,7:1}
const traps=new Set([2,3,9,10,12,16,17,24,26,27,30,31])

// Draw once per victim on the host. A dedicated stream leaves the item
// roulette, obstacle timing and SNES school RNG untouched on replay.
function roll(r){
  const seed=r.dropSeed??r.itemRandom.seed
  r.dropSeed=(Math.imul(seed,1664525)+1013904223)>>>0
  return r.dropSeed<0x80000000
}

export function loseItem(r,p){
  if(!p.item||p.item===29&&p.tail&&!p.groundTail)return
  const kind=singles[p.item]??p.item
  const count=p.item>=4&&p.item<=6?p.ammo:1
  equip(p,0)
  promote(r,p)
  if(!roll(r))return
  if(kind===20&&r.looseCoins){dropCoins(r,p,2);return}
  const list=r.looseItems??=[]
  const placed=list.concat(r.looseCoins??[])
  for(let i=0;i<count;i++){
    const {x,y}=landing(r.road,p,i,placed)
    const tile=r.road.surface(x,y)
    if(tile>=128||tile>=32&&tile<64||list.some(o=>distance(o,{x,y})<4))continue
    placed.push({x,y})
    const land=r.tick+23+i*3
    list.push({kind,trap:traps.has(kind),owner:p.n,x,y,fromX:p.x,fromY:p.y,
      born:r.tick,land,end:land+(kind===10?180:kind===31?240:600)})
  }
}

export function canTouchDrop(r,p,o){
  if(o.land>r.tick||p.n===o.owner&&r.tick-o.land<90)return false
  if(!o.trap)return true
  return !ally(p,r.players[o.owner-1])&&(p.star&&!p.ghost&&o.kind!==26||!p.itemGuard&&vulnerable(p))
}

function detonate(r,o,owner){
  const bomb={x:o.x,y:o.y,owner:o.owner,age:0}
  blast(r,bomb,owner,10)
  r.objects.push(bomb)
  owner.dxBoom=r.tick
}

function touch(r,p,o,owner){
  const k=o.kind
  if(!o.trap){
    fire(r,p,false,k)
    p.groundPickup=r.tick
  }else if(k===10)detonate(r,o,owner)
  else if(starBlock(r,p))return
  else if(k===26){
    p.cloud=480;p.cloudOwner=owner.n;p.cloudLock=r.tick+45
  }else if(k===16||k===2||k===30){
    if(k===16)p.mini=Math.max(p.mini||0,300)
    else{
      cancelDrift(p)
      trapImpact(p,true,337+r.tick)
    }
    p.shield=45
    itemFeedback(r,p,owner,k)
    scoreHit(p,owner)
  }else if(hit(p,owner,r)){
    itemFeedback(r,p,owner,k)
    if(k===9||k===31)p.dxFlame=r.tick
  }
}

export function updateDrops(r){
  // A picked-up lightning bolt may append new drops during this pass.
  // Never iterate those until the next field, or overwrite the new array.
  const list=r.looseItems
  for(let i=list.length-1;i>=0;i--){
    const o=list[i],owner=r.players[o.owner-1]
    if(r.tick<o.land)continue
    if(r.tick>=o.end){
      list.splice(i,1)
      if(o.kind===10)detonate(r,o,owner)
      continue
    }
    let best,d2=4
    for(const p of r.players){
      if(!racing(p)||p.spin||p.rocket||p.crush||p.air||p.rampZ||p.hopZ||p.barrel||!canTouchDrop(r,p,o))continue
      const d=distance(p,o)
      if(d<d2){best=p;d2=d}
    }
    if(!best)continue
    list.splice(i,1)
    touch(r,best,o,owner)
  }
}
