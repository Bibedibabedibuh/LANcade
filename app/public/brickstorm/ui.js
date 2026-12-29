export const $=id=>document.getElementById(id)
export const node=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el}
export function label(el,value){if(el.textContent!==String(value))el.textContent=value}
export function playerName(el,p,prefix=''){
  const text=(p.badge||'')+prefix+p.name
  const title=text+(p.handicap>0?' · Handicap '+p.handicap:'')
  if(el.title===title)return
  el.title=title
  el.replaceChildren(node('span',text))
  parent.PARTY?.portrait(el.firstChild,p.id)
  if(p.handicap>0){
    const badge=node('abbr','H'+p.handicap)
    badge.title='Handicap '+p.handicap
    el.append(badge)
  }
}
