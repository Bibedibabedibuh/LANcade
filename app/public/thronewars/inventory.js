import {art} from '../castle/art.js'
import {drawSymbol} from '../castle/symbols.js'
import {categories,wares,purchaseSlot,potion} from './gear.js'

const el=id=>document.getElementById(id)
function text(node,value){
  if(node.textContent!==value)node.textContent=value
}
function tile(parent){
  const button=document.createElement('button')
  const icon=document.createElement('canvas')
  icon.width=36;icon.height=32
  button.append(icon,document.createElement('span'))
  el(parent).append(button)
  return button
}
function icon(button,item){
  if(button.dataset.item===String(item))return
  button.dataset.item=item
  const cv=button.firstChild,c=cv.getContext('2d')
  cv.hidden=item===null
  c.clearRect(0,0,36,32)
  if(item!==null){
    c.imageSmoothingEnabled=false
    drawSymbol(c,art,wares[item].icon,0,0,36,32)
  }
}
export function inventoryPanel(command){
  let selected=0,confirm=false,action,bag,target
  const slots=Array.from({length:6},(_,i)=>{
    const b=tile('gearSlots')
    b.onclick=()=>choose(bag[i])
    return b
  })
  const stock=wares.map((entry,id)=>{
    const b=tile('stock')
    icon(b,id)
    b.title=entry.name+' · '+entry.price+' Gold · '+entry.info
    b.ariaLabel=b.title
    b.onclick=()=>choose(id)
    return b
  })
  const main=el('itemAction'),sell=el('itemSell')
  function choose(id){
    if(id===null)return
    selected=id;confirm=false
    draw()
  }
  main.onclick=()=>{
    if(!main.disabled)command(action,{item:selected})
    confirm=false
  }
  sell.onclick=()=>{
    if(confirm){command('sell',{item:selected});confirm=false}
    else confirm=true
    draw()
  }
  el('visitShop').onclick=()=>command('castle',{to:target})
  let player,unit,tick
  function draw(){
    const hero=player.hero,atShop=hero.shop!==null&&!!unit
    const index=bag.indexOf(selected),item=wares[selected],owned=index>=0
    const slotLabel=categories[item.slot]??'Verbrauch'
    const place=purchaseSlot(bag,selected)
    const reserve=bag.slice(3).filter(id=>id!==null).length
    text(el('packCount'),'Rucksack '+reserve+' / 3')
    text(el('shopState'),!unit?'Held gefallen':atShop?'Burg '+(hero.shop+1)+' · geöffnet':target===null?'Noch geschlossen':'Außer Reichweite')
    el('shopState').dataset.open=String(atShop)
    el('stock').hidden=target===null
    el('itemDetail').hidden=target===null&&!owned
    for(const [i,b] of slots.entries()){
      const id=bag[i],name=categories[i]||'Reserve '+(i-2)
      icon(b,id)
      b.disabled=id===null
      b.ariaPressed=String(id===selected)
      text(b.lastChild,name)
      b.title=id===null?name+' frei':wares[id].name+' · '+wares[id].info
      b.ariaLabel=name+' · '+b.title
    }
    for(const [id,b] of stock.entries()){
      const present=bag.includes(id)
      b.ariaPressed=String(id===selected)
      b.classList.toggle('owned',present)
      text(b.lastChild,present?'✓':String(wares[id].price))
    }
    text(el('itemName'),item.name+' · '+(index>=3?'Rucksack':slotLabel))
    text(el('itemInfo'),item.info)
    el('visitShop').hidden=atShop||!unit||target===null
    if(!el('visitShop').hidden)text(el('visitShop'),'Zum Händler · Burg '+(target+1))
    sell.hidden=!owned
    sell.disabled=!atShop
    text(sell,confirm?'Bestätigen':'Verkauf · '+item.refund+' G')
    main.disabled=!atShop
    if(!owned){
      action='buy'
      main.disabled=!atShop||place<0||player.gold<item.price
      text(main,place<0?'Rucksack voll':player.gold<item.price?'Es fehlen '+(item.price-player.gold)+' Gold':
        (place<3?'Kaufen & anlegen':'In den Rucksack')+' · '+item.price+' Gold')
    }else if(selected===potion){
      action='drink'
      const wait=Math.ceil((hero.drinkReady-tick)/10)
      main.disabled=!unit||wait>0||unit[8]>=unit[12]
      text(main,wait>0?'Noch '+wait+' s':unit&&unit[8]>=unit[12]?'LP voll':'Trinken')
    }else if(index<3){
      action='remove'
      main.disabled=!atShop||reserve===3
      text(main,reserve===3?'Rucksack voll':'Ablegen')
    }else{
      action='equip'
      text(main,bag[item.slot]===null?'Anlegen':'Tauschen')
    }
  }
  return {
    reset(){selected=0;confirm=false},
    update(p,h,now,preferred){
      player=p;unit=h;tick=now
      target=preferred
      const next=p.hero.inventory
      if(bag?.indexOf(selected)!==next.indexOf(selected)||p.hero.shop===null)confirm=false
      bag=next
      draw()
    }
  }
}
