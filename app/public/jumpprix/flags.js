import {points,atPoint,castles,houses,forts,colors,disciplines,titles,clock,resultText} from './territories.js'
import {place} from './goals.js'
import {badge as challengeIcon,reorder,scoreRows} from './badges.js'
import {mapWindow} from './echoes.js'
import {fps} from './machine.js'
import {ticks,effective} from './contest.js'
import {guidance,explainFinish} from './target.js'

const el=id=>document.getElementById(id)
const name=id=>place({scene:'level',level:+id})
const paint=(p,players)=>p?.profileColor||colors[players.indexOf(p)%colors.length]||'#fff'
// Only lift name text on the dark scoreboard. Rings and stripes keep the profile hue.
const linear=n=>n<11?n/3294.6:((n/255+.055)/1.055)**2.4
export function nameInk(color){
  const hex=color.slice(1).replace(/^(.)(.)(.)$/,'$1$1$2$2$3$3')
  const raw=parseInt(hex,16)
  for(let step=0;step<10;step++){
    const lift=n=>Math.round(n+(255-n)*step/10)
    const r=lift(raw>>16),g=lift(raw>>8&255),b=lift(raw&255)
    if(.2126*linear(r)+.7152*linear(g)+.0722*linear(b)>=.55)return `rgb(${r},${g},${b})`
  }
  return '#fff'
}
const content=(element,label)=>{if(element.textContent!==label)element.textContent=label}
function node(tag,label){
  const n=document.createElement(tag)
  if(label!=null)n.textContent=label
  return n
}
const warning=(players,id)=>players.filter(p=>p.online&&p.run?.id===id)
export function attackGroups(players,sites,seat){
  const groups=new Map()
  for(const p of players){
    if(!p.online||!p.run)continue
    const id=p.run.id,owner=sites[id]?.owner
    if(!owner||owner===p.id)continue
    if(!groups.has(id))groups.set(id,{id,mine:owner===seat,players:[]})
    groups.get(id).players.push(p)
  }
  return [...groups.values()].sort((a,b)=>Number(b.mine)-Number(a.mine)||a.id-b.id)
}
const attackText=n=>n+(n===1?' Angriff':' Angriffe')
const eventInfo=ev=>!ev?'':titles[ev.kind]+' +'+ev.bonus+(ev.kind==='stars'?' ohne Treffer':ev.kind==='bounty'?' gegen den Spitzenreiter':'')
export function eventTask(ev,leader){
  const task={
    rush:'Erobere das markierte Level.',
    siege:'Erobere eines der markierten Schlösser oder eine Festung.',
    haunt:'Erobere eines der markierten Geisterhäuser.',
    bounty:'Nimm '+(leader||'dem Spitzenreiter')+' eines der markierten Gebiete ab. Es muss beim Zieleinlauf noch diesem Spieler gehören.',
    border:'Erobere ein Gebiet in der markierten Gruppe.',
    stars:'Erobere eines der drei markierten Gebiete ohne Treffer. Auch wenn du Yoshi verlierst oder neu starten musst, entfällt der Bonus.',
    final:'Erobere eines der drei markierten Gebiete. Der letzte Spieltick zählt mit.'
  }
  return task[ev.kind]+' Erreiche das Ziel vor Ablauf für '+ev.bonus+' Extrapunkte je Eroberung. Eigene Gebiete zählen nicht.'
}
export function flags(travel,view,close,keyLabel,cue){
  let signature,notice,oldEvent,round,heard,followed,leading
  let previousAttackers=new Set(),highlight,until=0
  const picker=node('section'),scores=el('scores')
  const star=el('points'),badge=node('span'),warnings=node('span'),details=node('aside')
  badge.className='attack-total'
  warnings.className='attack-list'
  details.className='attack-review'
  star.append(badge)
  const description=scores.querySelector(':scope > p')
  function clearWarnings(){
    previousAttackers.clear();highlight=null;until=0
    badge.hidden=true
    star.setAttribute('aria-label','Punktestand')
    warnings.replaceChildren();details.replaceChildren()
  }
  clearWarnings()
  const action=node('span'),numbers=node('span'),progress=node('span'),reward=node('span'),timeLine=node('span')
  action.className='target-action'
  numbers.className='target-details'
  progress.className='target-progress'
  reward.className='target-reward'
  timeLine.className='target-time'
  picker.id='destinations'
  const rail=el('travelRail')
  rail.append(picker)
  function show(state,me,watching){
    const {players,match,t}=state,{sites,event,ids,seconds}=match
    const pane=el('adventure'),modern=pane.dataset.graphics!=='original'
    const report=me?.lastFinish
    const result=report&&explainFinish(sites[report.id].rule,report)
    const justFinished=result&&!me.run&&t-report.t<ticks(2)
    const focused=justFinished?report.id:me?.run?.id??atPoint(me,ids),site=sites[focused],lookup=id=>players.find(p=>p.id===id)
    const guide=justFinished?null:guidance(state,me,focused)
    const active=me?.run,final=event?.kind==='final',recent=match.history[0]
    const attacks=attackGroups(players,sites,me?.id)
    const danger=attacks.filter(a=>a.mine)
    const total=danger.reduce((n,a)=>n+a.players.length,0)
    const switched=round!==state.round||followed!==me?.id
    if(round!==state.round){oldEvent=null;round=state.round;signature=null}
    const lead=me?.rank===1
    const alert=el('earned')
    if(switched){
      followed=me?.id;heard=report?.t;leading=lead
      notice=recent?.n;alert.hidden=true;clearWarnings()
    }
    // Only a new attacker starts an emphasis. Reordering, leaving or replaying a
    // snapshot must not restart it. Use the same clock as the host.
    const keyOf=(a,p)=>a.id+'/'+p.id
    const added=!switched&&danger.find(a=>a.players.some(p=>!previousAttackers.has(keyOf(a,p))))
    previousAttackers=new Set(danger.flatMap(a=>a.players.map(p=>keyOf(a,p))))
    if(added){highlight=added.id;until=t+ticks(1.2)}
    if(t>=until||justFinished||!danger.some(a=>a.id===highlight))highlight=null
    const onCourse=!!active||me?.scene!=='map'
    if(!alert.hidden&&(t>=Number(alert.dataset.until)||alert.dataset.capture==='true'&&onCourse))alert.hidden=true
    if(justFinished&&report.t!==heard&&report.status==='tie')cue?.('tie')
    else if(lead!==leading&&me?.points>0)cue?.('lead')
    heard=report?.t
    leading=lead
    const timer=el('objective').firstElementChild
    el('adventure').classList.toggle('rush',final)
    content(timer.children[0],watching?me?.name||'Gast':final?'Final Rush':'○ '+(me?.held||0))
    content(timer.children[2],clock(seconds))
    const time=active?(effective({time:t-active.start+1,credit:active.credit})/fps).toFixed(1).replace('.',',')+' s':''
    const metric=active&&!['ride','speed','boss','tape'].includes(site?.rule)?active.value+' · ':''
    const header=justFinished?result.headline+' · '+result.reason:active?
      [disciplines[site.rule],metric+time,guide.short].filter(Boolean).join(' · '):site?name(focused)+' · '+disciplines[site.rule]:'World Domination'
    const symbol=site?.rule||''
    if(modern&&timer.dataset.discipline!==symbol){
      timer.dataset.discipline=symbol
      timer.querySelector('canvas')?.remove()
      if(symbol)timer.append(challengeIcon(symbol))
    }
    const message=total?'⚔ '+danger[0].players.length+' · '+name(danger[0].id):event&&!final?eventInfo(event):''
    content(timer.children[1],!justFinished&&!active&&message&&seconds%6<2?message:header)
    const meter=el('objective').lastElementChild
    meter.max=final?Math.round(fps*120):match.end
    meter.value=match.end-t
    const ready=el('boot').hidden
    // Keep the live comparison separate from the travel list and its keyboard focus.
    const [label,title,tip,area,count,head,list]=el('brief').children
    if(area.firstChild!==action)area.replaceChildren(action,numbers,progress,timeLine,reward,warnings)
    const target=justFinished?result.headline:guide?.action||'10 Punkte/min pro Gebiet'
    const duration=guide?.duration||''
    const detail=justFinished?result.reason:guide?.details.join(' · ')||''
    const prize=justFinished?result.detail:guide?.reward||''
    content(action,target)
    content(numbers,detail)
    content(progress,guide?.progress||'')
    content(timeLine,duration)
    content(reward,prize)
    const outcome=justFinished?report.status:''
    if(action.dataset.outcome!==outcome)action.dataset.outcome=outcome
    if(!scores.hidden){
      const current=[target,detail,guide?.progress,duration,prize].filter(Boolean).join(' · ')
      const previous=result&&!justFinished?'Letzter Lauf · '+name(report.id)+' · '+result.headline+' · '+result.reason+' · '+result.detail:''
      content(review,[current,previous].filter(Boolean).join('\n'))
    }
    const key=[state.round,ready,focused,me?.id,me?.scene,report?.t,justFinished,active?.id,active?.flawless,seconds,recent?.n,event?.until,scores.hidden,highlight,total,players.map(p=>[p.id,p.name,p.run?.id,p.online,p.points,p.scene,p.level].join('.')).join(',')].join('/')
    if(key===signature)return
    signature=key
    badge.hidden=!total
    content(badge,total?'⚔ '+total:'')
    badge.classList.toggle('urgent',highlight!=null)
    star.setAttribute('aria-label','Punktestand'+(total?' · '+attackText(total)+' auf eigene Gebiete':''))
    const summary=a=>name(a.id)+' · '+attackText(a.players.length)
    const capture=a=>lookup(a.player)?.name+' · '+name(a.id)+' +'+a.points
    const rows=attacks.map(a=>{
      const row=node('span',name(a.id)+' · ')
      row.append(node('span',attackText(a.players.length)))
      row.classList.toggle('defend',a.mine)
      row.classList.toggle('urgent',a.id===highlight)
      return row
    })
    if(event&&recent)rows.push(node('span','Zuletzt · '+capture(recent)))
    warnings.replaceChildren(...rows)
    if(!scores.hidden){
      details.replaceChildren(...attacks.map(a=>{
        const row=node('p',a.players.map(p=>p.name).join(', '))
        row.prepend(node('strong',(a.mine?'Dein Gebiet · ':'')+summary(a)))
        return row
      }))
      if(recent)details.append(node('strong','Eroberungen'),...match.history.map(a=>node('p',capture(a))))
    }
    let popup='',icon='',mapCapture=false
    if(recent&&recent.n!==notice){
      notice=recent.n
      if(!onCourse){
        mapCapture=true
        if(recent.old!==recent.player)icon='capture'
        popup=capture(recent)
      }
    }
    if(event&&event.until!==oldEvent){oldEvent=event.until;icon=event.kind;popup=eventInfo(event);mapCapture=false}
    if(justFinished){popup='';alert.hidden=true}
    if(popup){
      alert.textContent=popup
      if(icon&&pane.dataset.graphics==='ultra')alert.prepend(challengeIcon(icon))
      alert.hidden=false;alert.dataset.until=t+120;alert.dataset.capture=String(mapCapture)
    }
    const sorted=players.slice().sort((a,b)=>a.rank-b.rank)
    const renderRow=(row,p)=>{
      const color=paint(p,players)
      row.dataset.seat=p.id
      row.style.setProperty('--flag',color)
      row.style.setProperty('--ink',nameInk(color))
      row.className='flag-row'+(p.id===me?.id?' mine':'')
      const head=node('span');head.className='head';head.style.backgroundPositionY=(-p.skin*32)+'px'
      const note=attacks.some(a=>a.players.includes(p))?'⚔ ':''
      const rank=p.projected&&final?' → '+p.projected:''
      const loc=p.scene==='level'?' · '+place(p):''
      const detail=p.online?note+'○ '+(p.held||0)+' · +'+(p.income||0)+'/min'+loc:'Offline'
      row.replaceChildren(node('small',p.rank+rank),head,node('strong',p.name),node('b',p.points+' ★'),node('em',detail))
      row.title=p.name+' · '+(p.personality?p.personality+' · ':'')+'Prognose '+(p.forecast||0)+' Punkte'
    }
    const makeRow=p=>{
      const row=node('button')
      renderRow(row,p)
      row.disabled=!watching||!p.online
      row.onclick=()=>view(p.id)
      return row
    }
    const board=el('board')
    content(board.firstElementChild,final?'Rang → Prognose':'Rangliste')
    reorder(board.querySelector('section'),sorted.map(makeRow),pane.classList.contains('animated'))
    content(label,site?disciplines[site.rule]:'World Domination')
    content(title,site?name(focused):'Offene Welt')
    const owner=lookup(justFinished?report.owner:site?.owner)
    const desc=site?(owner?owner.name+' · '+resultText(site.rule,justFinished?report.reference:site.best):''):'Wähle einen Eingang auf der Karte oder per Schnellreise.'
    tip.style.color=owner?nameInk(paint(owner,players)):''
    const personal=me?.personal?.[focused]
    const mine=personal?'Eigener Rekord '+resultText(site.rule,personal):''
    content(tip,site&&!justFinished&&!active?[desc,warning(players,focused).length+' im Level',mine].filter(Boolean).join(' · '):desc)
    const eventTitle=event&&titles[event.kind]+' · +'+event.bonus+' · '+clock((event.until-t)/fps)
    const missedStars=event?.kind==='stars'&&active&&!active.flawless&&event.targets.includes(active.id)
    const task=event&&eventTask(event,lookup(event.leader)?.name)+(missedStars?' In diesem Versuch kannst du noch das Gebiet erobern, der Bonus ist verloren.':'')
    if(event){
      const heading=node('b',eventTitle)
      if(modern)heading.prepend(challengeIcon(event.kind))
      count.replaceChildren(heading,node('span',task))
    }
    else content(count,ids.filter(id=>!sites[id].owner).length+' freie Gebiete')
    head.hidden=!event&&!match.history.length
    content(head,event?'Bonusgebiete':'Eroberungen')
    const onMap=ready&&me?.scene==='map',side=scores.hidden
    const hint=ready&&me?.scene==='level'?keyLabel('retreat')+' · Zurück zur Karte':'Weltkarte'
    const enter=onMap&&!watching?'Ziel wählen, mit '+keyLabel('jump')+' betreten':''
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
    }else list.replaceChildren(...match.history.map(a=>node('p',capture(a))))
    const container=side?rail:scores
    if(picker.parentElement!==container)container.append(picker)
    content(rail.querySelector('p'),watching?'Zuschauermodus':enter||hint)
    if(!side){
      content(description,[site?name(focused)+' · '+disciplines[site.rule]:'',desc,mine,event?eventTitle+' · '+task+' '+event.targets.map(name).join(', '):'',final?'Pfeil = erwarteter Endrang bei gleichbleibendem Besitz, vor Auszeichnungen.':''].filter(Boolean).join(' · '))
      scoreRows(scores.querySelector('section'),sorted,watching,view,renderRow)
      content(scores.querySelector(':scope > small'),watching?'Spieler zum Zuschauen wählen':onMap?'Schnellreise · '+enter:hint)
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
  const review=node('aside')
  review.className='target-review'
  description.before(review,details)
  return {show,reset(){clearWarnings();signature=null;heard=null;followed=null;round=null;picker.hidden=true;picker.replaceChildren();delete picker.dataset.current;rail.append(picker)}}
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
    // At rest the avatar can cover the entire coloured part of a small rim.
    // Use the wider native rim until the player steps off the entrance.
    const occupied=me.x===tx*16+8&&me.y===ty*16+8
    const ground=marker.get(id)??(occupied?largeRing:small)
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
