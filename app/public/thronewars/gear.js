import {equipmentSymbols,goodsSymbol} from '../castle/symbols.js'

export const categories=['Waffe','Rüstung','Schmuck']
export const shopRadius=280
export const shopCost=50
export const shopOpen=(fort,tick)=>!!fort?.hp&&fort.shop?.ready<=tick
export const builderBusy=(player,fort,tick)=>player.plots.some(b=>b?.ready>tick)||
  (fort.shop?.builder===player.id&&fort.shop.ready>tick)||
  (fort.expansion?.builder===player.id&&fort.expansion.ready>tick)
export const potion=9
export const potionTicks=200
export const wares=[
  {name:'Glutklinge',price:50,damage:4,info:'+4 Schaden pro Angriff'},
  {name:'Sternenstab',price:75,radius:35,info:'+35 Radius für die Fähigkeit'},
  {name:'Mondbogen',price:100,tempo:25,info:'+25 % Angriffstempo'},
  {name:'Burgpanzer',price:75,hp:80,info:'+80 maximale LP'},
  {name:'Läuferweste',price:50,speed:2,info:'+20 % Lauftempo'},
  {name:'Seidenrobe',price:100,armor:12,info:'12 % weniger erlittener Schaden'},
  {name:'Blutamulett',price:75,hp:35,damage:2,info:'+35 maximale LP und +2 Schaden'},
  {name:'Eiskristall',price:100,cooldown:20,info:'2 s kürzere Abklingzeit der Fähigkeit'},
  {name:'Smaragdring',price:75,regen:3,info:'+3 LP pro Spielsekunde'},
  {name:'Heiltrank',price:25,heal:100,info:'Heilt sofort 100 LP · 20 s Abklingzeit'}
].map((item,i)=>({...item,slot:Math.floor(i/3),icon:i===potion?goodsSymbol(0):equipmentSymbols[i],
  refund:Math.floor(item.price/2)}))

export function bonus(hero,key){
  const bag=hero.inventory
  if(!bag)return 0
  let value=0
  for(let i=0;i<categories.length;i++)value+=wares[bag[i]]?.[key]??0
  return value
}
export function purchaseSlot(bag,id){
  const slot=wares[id].slot
  return slot<3&&bag[slot]===null?slot:bag.indexOf(null,3)
}
export function merchant(f){
  const angle=Math.atan2(f.gate.y-f.y,f.gate.x-f.x)+.72
  return {x:f.x+Math.cos(angle)*170,y:f.y+Math.sin(angle)*170}
}
