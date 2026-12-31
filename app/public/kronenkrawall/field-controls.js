import {entrances,directions,center,footprint,strip,vacant} from './defense.js'
import {units,tileSize} from './rules.js'
import {icon} from './art.js'
import {units as portraits} from './catalog.js'

export function fieldControls({$,el,button,tr,view,adjust,approach,accept,cancel}){
 const field=$('field'),canvas=$('realm'),tray=el('div','','deploy-tray'),cards=el('div','','deploy-cards')
 const floating=el('div','','placement'),anchors=el('div','','anchors')
 const no=button('',cancel,'reject'),yes=button('',accept,'accept')
 no.ariaLabel=tr('Bau abbrechen|Cancel placement');yes.ariaLabel=tr('Bau bestätigen|Confirm placement')
 floating.append(no,yes)
 const edges=entrances.map((_,j)=>{
  const b=button(directions[j],()=>approach(j))
  b.ariaLabel=tr('Angriffsseite |Approach ')+directions[j]
  anchors.append(b)
  return b
 })
 const page=sign=>cards.scrollBy({left:sign*cards.clientWidth*.8,behavior:window.LANcadeMotion?.matches?'instant':'smooth'})
 const left=button('‹',()=>page(-1)),right=button('›',()=>page(1))
 left.ariaLabel=tr('Vorige Truppen|Previous troops');right.ariaLabel=tr('Weitere Truppen|More troops')
 const summary=el('b')
 tray.append(summary,left,cards,right)
 tray.hidden=anchors.hidden=floating.hidden=true
 field.append(tray,anchors,floating)
 let lineup='',lastPos=''
 function roster(reserve,chosen){
  tray.hidden=!reserve;field.classList.toggle('armed',!!reserve)
  if(!reserve){lineup='';return}
  const keys=reserve.map((n,k)=>n?k:-1).filter(k=>k>=0)
  if(keys.join()!==lineup){
   lineup=keys.join()
   cards.replaceChildren()
   for(const k of keys){
    const stack=el('div','','stack')
    const face=button('',()=>adjust(k,0),'face')
    face.append(icon(portraits[k]),el('b'))
    const dec=button('−',()=>adjust(k,-1)),inc=button('+',()=>adjust(k,1))
    dec.ariaLabel=tr(units[k][0])+tr(' verringern| decrease')
    inc.ariaLabel=tr(units[k][0])+tr(' erhöhen| increase')
    stack.append(dec,face,inc)
    cards.append(stack)
   }
  }
  summary.textContent=tr('Auswahl|Selected')+'\n'+chosen.reduce((a,b)=>a+b,0)+' / '+reserve.reduce((a,b)=>a+b,0)
  for(const [j,k] of keys.entries()){
   const [dec,face,inc]=cards.children[j].children,n=chosen[k]
   face.ariaPressed=String(!!n)
   face.title=face.ariaLabel=tr(units[k][0])+' · '+n+'/'+reserve[k]+tr(' · Alle oder keine| · All or none')
   face.lastChild.textContent=n+'/'+reserve[k]
   dec.disabled=!n;inc.disabled=n===reserve[k]
  }
 }
 function position(opt,base){
  const show=!!opt.confirm,attack=opt.approach!=null
  anchors.hidden=!attack;floating.hidden=!show
  if(!tray.hidden){
   const scroll=cards.scrollWidth>cards.clientWidth+1
   left.hidden=right.hidden=!scroll
   left.disabled=cards.scrollLeft<1;right.disabled=cards.scrollLeft+cards.clientWidth>=cards.scrollWidth-1
  }
  if(!show&&!attack){lastPos='';return}
  const w=canvas.clientWidth,h=canvas.clientHeight
  const key=[w,h,opt.zoom,opt.dx,opt.dy,attack,show,opt.x,opt.y,opt.length,opt.axis,opt.k,opt.approach].join()
  if(show){
   const cells=opt.length>1?strip(opt.x,opt.y,opt.length,opt.axis):footprint(opt.k,opt.x,opt.y)
   yes.disabled=opt.locked||!vacant(base,cells)
  }
  if(key===lastPos)return
  lastPos=key
  const clamp=(n,min,max)=>Math.max(min,Math.min(n,max))
  if(attack)for(const [i,p] of entrances.entries()){
   const [x,y]=view.pos(...p),b=edges[i]
   b.style.left=clamp(x,24,w-24)+'px'
   b.style.top=clamp(y,24,h-24)+'px'
   b.ariaPressed=String(i===opt.approach)
  }
  if(show){
   const centerPoint=center(opt)
   const [x,y]=view.pos(centerPoint.x,centerPoint.y)
   const r=floating.offsetWidth/2,d=floating.offsetHeight
   const gap=tileSize(w,h)*2*opt.zoom
   const below=y+gap*.78
   floating.style.left=clamp(x,r+5,w-r-5)+'px'
   floating.style.top=clamp(below+d<h-8?below:y-d-1.6*gap,6,h-d-6)+'px'
  }
 }
 return {roster,position}
}
