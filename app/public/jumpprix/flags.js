import {points,atPoint,castles,houses,forts,colors,disciplines,titles,clock,resultText} from './territories.js'
import {place} from './goals.js'
import {badge as challengeIcon,reorder} from './badges.js'
import {mapWindow} from './echoes.js'
import {fps} from './machine.js'

const el=id=>document.getElementById(id)
const name=id=>place({scene:'level',level:+id})
const paint=(p,players)=>p?.profileColor||colors[players.indexOf(p)%colors.length]||'#fff'
const content=(element,label)=>{if(element.textContent!==label)element.textContent=label}
function node(tag,label){
  const n=document.createElement(tag)
  if(label!=null)n.textContent=label
  return n
}
const warning=(players,id)=>players.filter(p=>p.online&&p.run?.id===id)
const eventInfo=ev=>!ev?'':titles[ev.kind]+' +'+ev.bonus+(ev.kind==='stars'?' ohne Treffer':ev.kind==='bounty'?' gegen den Spitzenreiter':'')
export function eventTask(ev,leader){
  const task={
    rush:'Erobere das markierte Level.',
    siege:'Erobere eines der markierten Schlösser oder eine Festung.',
    haunt:'Erobere eines der markierten Geisterhäuser.',
    bounty:'Nimm '+(leader||'dem Spitzenreiter')+' eines der markierten Gebiete ab. Es muss beim Zieleinlauf noch diesem Spieler gehören.',
    border:'Erobere ein Gebiet in der markierten Gruppe.',
    stars:'Erobere eines der drei markierten Gebiete ohne Treffer. Auch wenn du Yoshi verlierst oder neu starten musst, entfällt der Bonus.',
    final:'Erobere eines der drei markierten Gebiete vor Rundenende.'
  }
  return task[ev.kind]+' Erreiche das Ziel vor Ablauf für '+ev.bonus+' Extrapunkte je Eroberung. Eigene Gebiete zählen nicht.'
}
export function flags(travel,view,close,retreatKey){
  let signature,notice,oldEvent,round,lastAttack,missed
  const picker=node('section'),scores=el('scores')
  picker.id='destinations'
  const rail=el('travelRail')
  rail.append(picker)
  function show(state,me,watching){
    const {players,match,t}=state,{sites,event,ids,seconds}=match
    const pane=el('adventure'),modern=pane.dataset.graphics!=='original'
    const focused=atPoint(me,ids),site=sites[focused],lookup=id=>players.find(p=>p.id===id)
    const active=me?.run,final=event?.kind==='final',recent=match.history[0]
    const danger=me&&players.find(p=>p.online&&p.run&&sites[p.run.id]?.owner===me.id&&p.id!==me.id)
    const attacks=players.filter(p=>p.online&&p.run&&sites[p.run.id]?.owner&&sites[p.run.id].owner!==p.id)
    if(round!==state.round){oldEvent=null;round=state.round;notice=0;lastAttack=null;signature=null;missed=null}
    const timer=el('objective').firstElementChild
    el('adventure').classList.toggle('rush',final)
    content(timer.children[0],watching?me?.name||'Gast':final?'Final Rush':'○ '+(me?.held||0))
    content(timer.children[2],clock(seconds))
    const time=active?((t-active.start)/fps-active.credit).toFixed(1).replace('.',',')+' s':''
    const metric=active&&!['ride','speed','boss'].includes(site?.rule)?active.value+' · ':''
    const header=active?disciplines[site?.rule]+' · '+metric+time:site?name(focused)+' · '+disciplines[site.rule]:'World Domination'
    const symbol=site?.rule||''
    if(modern&&timer.dataset.discipline!==symbol){
      timer.dataset.discipline=symbol
      timer.querySelector('canvas')?.remove()
      if(symbol)timer.append(challengeIcon(symbol))
    }
    const message=danger?'⚔ '+name(danger.run.id):event&&!final?eventInfo(event):''
    content(timer.children[1],message&&seconds%6<2?message:header)
    const meter=el('objective').lastElementChild
    meter.max=final?Math.round(fps*120):match.end
    meter.value=match.end-t
    const ready=el('boot').hidden
    const key=[state.round,ready,focused,me?.id,me?.scene,me?.missed?.t,active?.flawless,seconds,recent?.n,event?.until,scores.hidden,players.map(p=>[p.id,p.run?.id,p.online,p.points,p.scene,p.level].join('.')).join(',')].join('/')
    if(key===signature)return
    signature=key
    const alert=el('earned')
    let popup='',icon=''
    if(recent&&recent.n!==notice){
      notice=recent.n
      if(recent.old!==recent.player)icon='capture'
      popup=lookup(recent.player)?.name+' · '+name(recent.id)+' +'+recent.points
    }
    if(danger&&lastAttack!==danger.run.id){
      icon=''
      popup='⚔ '+danger.name+' greift '+name(danger.run.id)+' an'
    }
    lastAttack=danger?.run.id
    if(event&&event.until!==oldEvent){oldEvent=event.until;icon=event.kind;popup=eventInfo(event)}
    if(me?.missed&&me.missed.t!==missed){
      missed=me.missed.t
      if(t-missed<120){icon='';popup=name(me.missed.id)+' · '+me.missed.reason}
    }
    if(popup){
      alert.textContent=popup
      if(icon&&pane.dataset.graphics==='ultra')alert.prepend(challengeIcon(icon))
      alert.hidden=false;alert.dataset.until=t+120
    }
    else if(t>Number(alert.dataset.until||0))alert.hidden=true
    const sorted=players.slice().sort((a,b)=>a.rank-b.rank)
    const makeRow=p=>{
      const row=node('button'),color=paint(p,players)
      row.dataset.seat=p.id
      row.style.setProperty('--flag',color)
      row.className='flag-row'+(p.id===me?.id?' mine':'')
      const head=node('span');head.className='head';head.style.backgroundPositionY=(-p.skin*32)+'px'
      const note=attacks.includes(p)?'⚔ ':'' 
      const rank=p.projected&&final?' → '+p.projected:''
      const loc=p.scene==='level'?' · '+place(p):''
      const detail=p.online?note+'○ '+(p.held||0)+' · +'+(p.income||0)+'/min'+loc:'Offline'
      row.append(node('small',p.rank+rank),head,node('strong',p.name),node('b',p.points+' ★'),node('em',detail))
      row.disabled=!watching||!p.online
      row.onclick=()=>view(p.id)
      row.title=(p.personality?p.personality+' · ':'')+'Prognose '+(p.forecast||0)+' Punkte'
      return row
    }
    const board=el('board')
    content(board.firstElementChild,final?'Rang → Prognose':'Rangliste')
    reorder(board.querySelector('section'),sorted.map(makeRow),pane.classList.contains('animated'))
    const [label,title,tip,area,count,head,list]=el('brief').children
    content(label,site?disciplines[site.rule]:'World Domination')
    content(title,site?name(focused):'Offene Welt')
    const owner=lookup(site?.owner)
    const desc=site?(owner?owner.name+' · '+resultText(site.rule,site.best):'Frei · +20 Punkte')+(site.rule==='ride'?' · Auf Yoshi ins Ziel reiten.':''):'Wähle einen Eingang auf der Karte oder per Schnellreise.'
    content(tip,desc)
    tip.style.color=owner?paint(owner,players):''
    const personal=me?.personal?.[focused]
    const mine=personal?' · Eigener Rekord '+resultText(site.rule,personal):''
    content(area,(active?(active.credit?'Zeitvorteil −'+active.credit+' s':'Kein Zeitvorteil'):site?warning(players,focused).length+' im Level':'10 Punkte/min pro Gebiet')+mine)
    const eventTitle=event&&titles[event.kind]+' · +'+event.bonus+' · '+clock((event.until-t)/fps)
    const missedStars=event?.kind==='stars'&&active&&!active.flawless&&event.targets.includes(active.id)
    const task=event&&eventTask(event,lookup(event.leader)?.name)+(missedStars?' In diesem Versuch kannst du noch das Gebiet erobern, der Bonus ist verloren.':'')
    if(event){
      const heading=node('b',eventTitle)
      if(modern)heading.prepend(challengeIcon(event.kind))
      count.replaceChildren(heading,node('span',task))
    }
    else content(count,ids.filter(id=>!sites[id].owner).length+' freie Gebiete')
    head.hidden=!event&&!attacks.length&&!match.history.length
    content(head,event?'Bonusgebiete':attacks.length?'Angriffe':'Eroberungen')
    const onMap=ready&&me?.scene==='map',side=scores.hidden
    const hint=ready&&me?.scene==='level'?retreatKey()+' · Zurück zur Karte':'Weltkarte'
    const attackRows=attacks.map(p=>node('p',p.name+' ⚔ '+name(p.run.id)))
    if(event){
      // Keep button identity across clock updates and keyboard navigation.
      const buttons=event.targets.map(id=>{
        let btn=list.querySelector('[data-bonus="'+id+'"]')
        if(!btn){
          btn=node('button',name(id))
          btn.dataset.bonus=id
          btn.onclick=()=>{btn.blur();travel(id,true)}
        }
        btn.disabled=watching||!onMap
        btn.title=watching?'Zuschauermodus':onMap?name(id)+' direkt starten':'Auf der Weltkarte direkt starten'
        return btn
      })
      if(buttons.some((b,i)=>list.children[i]!==b)||buttons.length!==list.querySelectorAll('button').length)list.replaceChildren(...buttons)
      for(const row of list.querySelectorAll('p'))row.remove()
      list.append(...attackRows)
    }else list.replaceChildren(...(attacks.length?attackRows:match.history.map(a=>node('p',lookup(a.player)?.name+' · '+name(a.id)+' +'+a.points))))
    const container=side?rail:scores
    if(picker.parentElement!==container)container.append(picker)
    content(rail.querySelector('p'),watching?'Zuschauermodus':onMap?'Ziel wählen, mit B betreten':hint)
    if(!side){
      content(scores.querySelector('p'),[desc+mine,event?eventTitle+' · '+task+' '+event.targets.map(name).join(', '):'',final?'Pfeil = erwarteter Endrang bei gleichbleibendem Besitz, vor Auszeichnungen.':''].filter(Boolean).join(' · '))
      scores.querySelector('section').replaceChildren(...sorted.map(makeRow))
      content(scores.querySelector(':scope > small'),watching?'Spieler zum Zuschauen wählen':onMap?'Schnellreise · Level wählen, dann mit B betreten':hint)
    }
    picker.hidden=!side&&(watching||!onMap)
    if(!picker.hidden){
      const selected=document.activeElement?.dataset.dest
      if(!picker.childElementCount)picker.append(...ids.map(id=>{
        const btn=node('button')
        btn.dataset.dest=id
        btn.append(node('strong'),node('b'),node('small'))
        btn.onclick=()=>{travel(id);if(!scores.hidden)close()}
        return btn
      }))
      for(const btn of picker.children){
        const id=Number(btn.dataset.dest),s=sites[id],o=lookup(s.owner)
        const [h,b,note]=btn.children
        btn.classList.toggle('mine',id===focused)
        btn.disabled=watching||!onMap
        const icon=event?.targets.includes(id)?'★ ':castles.includes(id)?'♛ ':'○ '
        content(h,icon+name(id))
        h.style.color=paint(o,players)
        const occupied=warning(players,id).length
        content(b,occupied?'⚔ '+occupied:'')
        content(note,disciplines[s.rule]+' · '+(o?o.name+' · '+resultText(s.rule,s.best):'Frei'))
      }
      if(selected&&onMap)picker.querySelector('[data-dest="'+selected+'"]')?.focus({preventScroll:true})
      if(side&&focused&&picker.dataset.current!==String(focused)){
        picker.dataset.current=focused
        picker.querySelector('.mine')?.scrollIntoView({block:'nearest'})
      }
    }
  }
  return {show,reset(){signature=null;picker.hidden=true;picker.replaceChildren();delete picker.dataset.current;rail.append(picker)}}
}

const crown=[
  '      ##      ',
  ' ##  #wy#  ## ',
  '#wy##yyyy##wy#',
  '#yyyy#rr#yyyo#',
  ' #yyy#rr#yyo# ',
  ' #wwyyyyyyyo# ',
  ' #oooooooooo# ',
  '  ##########  '
]
const bonus=[
  '     ##     ','    #yy#    ','    #yy#    ','####yyyy####',
  '#wwyyyyyyyy#',' #yy#yy#yy# ','  #y#yy#y#  ','  #yyyyyy#  ',
  ' #yyyyyyyy# ',' #yy####yy# ',' ###    ### '
]
const attack=[
  '###      ###','#ww#    #ww#',' #ww#  #ww# ','  #ww##ww#  ',
  '   #wwww#   ','  # #ww# #  ',' #y#wwww#y# ','  #yw##wy#  ',
  ' #r#y##y#r# ','#r# #  # #r#','##        ##'
]
function badge(pixel,rows,x,y){
  const colors={'#':'#000',y:'#ffdf28',o:'#ef8c00',r:'#f84030',w:'#fff'}
  rows.forEach((row,j)=>{
    for(let i=0;i<row.length;i++)if(row[i]!==' '){
      pixel(x+i,y+j,colors[row[i]])
    }
  })
}
// Half-rows in native pixels. Mirror the rim of Yoshi's Island 4, leaving
// the animated red/yellow tile and its own black outline visible inside.
function ring(half){
  return half.concat([...half].reverse())
}
// Half-widths in map pixels. Inset the silhouette twice to get the
// black contour and the white highlight of the native water marker.
// A pair masks asymmetric left/right edges of the original facade.
function rim(top,widths,cutout){
  const inset=a=>a.map((w,j)=>Math.max(0,Math.min(w-1,a[j-1]??0,a[j+1]??0)))
  const white=inset(widths),fill=inset(white)
  const half=Math.max(...widths)
  const rows=widths.map((w,j)=>{
    const hole=cutout[j]??0
    const [left,right]=Array.isArray(hole)?hole:[hole,hole]
    let row=''
    for(let i=-half;i<half;i++){
      const d=i<0?-i:i+1
      row+=d>w||d<=(i<0?left:right)?' ':d>white[j]?'#':d>fill[j]?'w':'p'
    }
    return row
  })
  return {top,rows,half}
}
const small=rim(-8,ring([3,5,6,7,7,8,8]),ring([0,0,0,0,2,3,4]))
// $67 and $69 have a 12×10 animated centre with a stepped outline.
const largeRing=rim(-11,
  ring([3,6,8,9,10,10,10,11,11,11]),
  ring([0,0,0,0,0,2,4,5,6,6]))
// The house narrows below the eaves. Towers extend to the shrubs,
// while fortresses span the full tile.
const houseRing=rim(-3,
  [9,10,11,12,13,13,13,13,13,13,12,12,11,10,8,5],
  [8,8,8,8,8,6,6,[6,7],[7,8],[6,7]])
const castleRing=rim(-4,
  [9,11,12,13,14,14,14,14,14,14,14,13,13,12,11,9,6],
  [7,7,7,[7,8],8,8,8,8,8,[6,7],4])
const fortRing=rim(-3,
  [9,11,12,13,13,14,14,14,14,14,13,13,12,11,9,6],
  Array(10).fill(8))
// Two separate landings. The front staircase runs right down to the
// next castle's crown, so only flank it and keep the centre open.
const stairs=rim(-2,[10,12,13,14,14,14,14,13,12,10],Array(10).fill(8))
const backDoor=rim(-10,
  [9,11,12,13,13,14,14,14,14,13,13,12,11,9,6],
  [8,8,8,8,8,8,7,6,4])
const sunken=rim(-1,[10,11,11,12,12,12,11,11,10,9,8,6,4],Array(8).fill(8))
const marker=new Map([
  ...[46,57,62,66].map(id=>[id,largeRing]),
  ...houses.map(id=>[id,houseRing]),
  ...castles.map(id=>[id,castleRing]),
  ...forts.map(id=>[id,fortRing]),
  [49,stairs],[50,backDoor],[9,sunken],[29,sunken]
])
function ownedGround(pixel,x,y,color,me,{rows,top,half}){
  const dx=me&&me.x-me.cx-x,dy=me&&me.y-me.cy-y
  for(let j=0;j<rows.length;j++){
    const row=rows[j],v=j+top
    for(let i=0;i<row.length;i++){
      const u=i-half
      // The unmasked canvas path reserves space around the player.
      if(row[i]===' '||me&&v>=dy-12&&v<dy+7&&Math.abs(u-dx)<7)continue
      pixel(x+u,y+v,row[i]==='#'?'#000':row[i]==='w'?'#f7f7f7':color)
    }
  }
}
export function drawTerritories(ctx,state,me,placed,masked=false){
  ctx.save()
  ctx.scale(3,3)
  territoryPixels(state,me,placed,masked,(x,y,color)=>{
    ctx.fillStyle=color
    ctx.fillRect(x,y,1,1)
  })
  ctx.restore()
}

export function territoryPixels(state,me,placed,masked,write){
  const {match,players}=state
  const {left,right,top,bottom}=mapWindow
  function pixel(x,y,color){
    if(x>=left&&x<right&&y>=top&&y<bottom)write(x,y,color)
  }
  for(const id of match.ids){
    const [m,tx,ty]=points[id]
    if(me.map!==m)continue
    const x=tx*16+8-me.cx,y=ty*16+8-me.cy
    if(x<left||x>=right||y<top||y>=bottom)continue
    const s=match.sites[id],p=players.find(v=>v.id===s.owner)
    const attacked=p&&players.some(a=>a.online&&a.id!==p.id&&a.run?.id===id)
    const hot=match.event?.targets.includes(id)
    const castle=castles.includes(id)
    const ground=marker.get(id)??small
    if(p)ownedGround(pixel,x,y,paint(p,players),masked?null:me,ground)
    if(castle){
      // Bowser has two roof heights. Larry’s crown sits one pixel lower
      // to clear the last step of the Front Door directly above it.
      const roof=id===49?48:id===50?25:id===52?16:17
      const cx=Math.max(left+7,Math.min(right-7,x))
      const cy=Math.max(top,y-roof-crown.length-1)
      badge(pixel,crown,cx-7,cy)
      placed.push({left:cx*3,top:cy*3,width:14*3,height:crown.length*3})
    }
    if(!attacked&&!hot)continue
    // Keep special markers beside the entrance, clear of the ownership ring.
    const width=attacked&&hot?24:12
    const height=12
    const gap=castle?15:p?ground.half+1:9
    const bx=x+gap+width<right?x+gap:x-gap-width
    const by=Math.max(top+1,y-5-height-(castle?6:0))
    if(attacked)badge(pixel,attack,bx,by)
    if(hot)badge(pixel,bonus,bx+(attacked?12:0),by)
    placed.push({left:(bx+width/2)*3,top:by*3,width:width*3,height:height*3})
  }
}
