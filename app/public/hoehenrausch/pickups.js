import {bad,names} from './rules.js'

export const hints={
  turbo:'6 s schneller hüpfen',
  triple:'3 Supersprünge auf 5,5 m',
  jet:'Aktion für bis zu 8 m Schub',
  net:'Fängt einen Sturz ab',
  magnet:'Zieht 10 s Uran an',
  portal:'Aktion zum höchsten sichtbaren Tritt',
  frost:'2,5 s träge Steuerung',
  swap:'Links und rechts vertauscht',
  rubber:'Blockiert den nächsten Supersprung',
  leak:'Magnet für 3 s aus'
}

// Diff authoritative bitsets instead of the most recent pickup. A single
// snapshot can include several crystals and a power-up, even on the same tick.
export function newPickups(before,after,pads){
  const found=[]
  for(let i=0;i<after.length;i++){
    let bits=after[i]&~before[i]
    while(bits){
      const bit=31-Math.clz32(bits&-bits)
      const a=pads[i*32+bit]
      if(a)found.push(a)
      bits&=bits-1
    }
  }
  return found
}

function badge(key,title,detail){
  const row=document.createElement('div')
  row.className='pickup '+(key==='gem'||key==='superOre'?'ore':bad({item:key})?'hazard':'power')
  const img=new Image()
  img.src='art/'+key+'.webp'
  img.alt=''
  const name=document.createElement('strong'),hint=document.createElement('small')
  name.textContent=title
  hint.textContent=detail
  row.append(img,name,hint)
  return row
}

export function pickupPanel(panel,guide){
  guide.replaceChildren(...Object.keys(names).map(key=>badge(key,names[key],hints[key])))
  function show(key,title,detail,reduced){
    const row=badge(key,title,detail)
    if(!reduced)row.classList.add('pop')
    if(panel.childElementCount>=2)panel.firstChild.remove()
    panel.append(row)
    setTimeout(()=>row.remove(),key==='gem'?1350:2200)
  }
  return {
    clear(){panel.replaceChildren()},
    announce(found,reduced){
      const amount=found.reduce((sum,a)=>sum+(a.superOre?0:a.gems||0),0)
      if(amount)show('gem','+'+amount+' Uran','+'+amount*25+' Punkte',reduced)
      if(found.some(a=>a.superOre))show('superOre','Superuran','+6 Uran · +150 Punkte',reduced)
      for(const {item} of found)if(item)show(item,names[item],hints[item],reduced)
    }
  }
}
