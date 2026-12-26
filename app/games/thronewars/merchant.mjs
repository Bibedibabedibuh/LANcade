import {distance} from '../../public/thronewars/kingdoms.js'
import {wares,shopRadius,shopOpen,potion,potionTicks,purchaseSlot} from '../../public/thronewars/gear.js'
import {heroStats} from '../../public/thronewars/hero-levels.js'

export function shopAt(w,h){
  if(!h?.hp)return null
  return w.forts.find(f=>f.team===h.team&&shopOpen(f,w.tick)&&distance(f,h)<=shopRadius)?.id??null
}

// Compute a candidate loadout before touching gold or hit points. Taking off
// armour must neither heal repeated swaps nor allow a hero to die in the shop.
export function trade(w,p,h,{action,item}){
  if(!Number.isInteger(item)||!wares[item])return 'Unbekannter Gegenstand.'
  if(h.stunned>w.tick)return 'Dein Held ist betäubt.'
  const hero=p.hero,bag=hero.inventory.slice(),spec=wares[item]
  const index=bag.indexOf(item)
  if(action==='drink'){
    if(item!==potion||index<3)return 'Kein Heiltrank im Rucksack.'
    if(hero.drinkReady>w.tick)return 'Der Heiltrank ist noch nicht bereit.'
    if(h.hp>=h.max)return 'Dein Held ist bereits vollständig geheilt.'
    w.heal(h,spec.heal)
    hero.drinkReady=w.tick+potionTicks
    hero.inventory[index]=null
    return
  }
  if(shopAt(w,h)===null)return 'Du brauchst einen fertigen verbündeten Händler in Reichweite.'
  let gold=p.gold
  if(action==='buy'){
    if(index>=0)return 'Bereits im Inventar.'
    if(gold<spec.price)return 'Zu wenig Gold.'
    const slot=purchaseSlot(bag,item)
    if(slot<0)return 'Der Rucksack ist voll.'
    bag[slot]=item
    gold-=spec.price
  }else if(index<0)return 'Dieser Gegenstand gehört dir nicht.'
  else if(action==='sell'){
    bag[index]=null
    gold+=spec.refund
  }else if(action==='equip'&&index>=3&&item!==potion){
    bag[index]=bag[spec.slot]
    bag[spec.slot]=item
  }else if(action==='remove'&&index<3){
    const slot=bag.indexOf(null,3)
    if(slot<0)return 'Der Rucksack ist voll.'
    bag[slot]=item
    bag[index]=null
  }else return 'Ungültige Inventaraktion.'
  const stats=heroStats({...hero,inventory:bag})
  const hp=h.hp+stats.max-h.max
  if(hp<=0)return 'Heile dich vor dem Ablegen dieser Ausrüstung.'
  Object.assign(h,{hp,max:stats.max,damage:stats.damage,skillRadius:stats.radius})
  hero.inventory=bag
  p.gold=gold
}

const preferences=[
  [3,0,6],[1,4,7],[1,5,7],[0,3,8],[1,4,7],[2,4,6]
]
export function supplyBot(w,p,h){
  const hero=p.hero
  if(hero.inventory.includes(potion)&&h.hp<h.max*.5&&hero.drinkReady<=w.tick){
    trade(w,p,h,{action:'drink',item:potion})
  }
  if(hero.shop===null||p.gold<25)return
  const best=preferences[hero.kind].find(id=>hero.inventory[wares[id].slot]===null)
  if(best!==undefined&&p.gold>=wares[best].price){
    trade(w,p,h,{action:'buy',item:best})
  }else if(p.plots.every(b=>b?.level===2)&&!hero.inventory.includes(potion)){
    trade(w,p,h,{action:'buy',item:potion})
  }
}
