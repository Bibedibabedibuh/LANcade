import {points,atPoint,castles,houses,forts,colors,disciplines,titles,clock,resultText} from './territories.js'
import {place} from './goals.js'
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
    const focused=atPoint(me,ids),site=sites[focused],lookup=id=>players.find(p=>p.id===id)
    const active=me?.run,final=event?.kind==='final',recent=match.history[0]
    const danger=players.find(p=>p.online&&p.run&&sites[p.run.id]?.owner===me?.id&&p.id!==me?.id)
    const attacks=players.filter(p=>p.online&&p.run&&sites[p.run.id]?.owner&&sites[p.run.id].owner!==p.id)
    if(round!==state.round){oldEvent=null;round=state.round;notice=0;lastAttack=null;signature=null;missed=null}
    const timer=el('objective').firstElementChild
    el('adventure').classList.toggle('rush',final)
    content(timer.children[0],watching?me?.name||'Gast':final?'Final Rush':'○ '+(me?.held||0))
    content(timer.children[2],clock(seconds))
    const time=active?((t-active.start)/fps-active.credit).toFixed(1).replace('.',',')+' s':''
    const metric=active&&!['ride','speed','boss'].includes(site?.rule)?active.value+' · ':''
    const header=active?disciplines[site?.rule]+' · '+metric+time:site?name(focused)+' · '+disciplines[site.rule]:'World Domination'
    const message=danger?'⚔ '+name(danger.run.id):event&&!final?eventInfo(event):''
    content(timer.children[1],message&&seconds%6<2?message:header)
    const meter=el('objective').lastElementChild
    meter.max=final?Math.round(fps*120):match.end
    meter.value=match.end-t
    const key=[state.round,focused,me?.id,me?.scene,me?.missed?.t,active?.flawless,seconds,recent?.n,event?.until,scores.hidden,players.map(p=>[p.id,p.run?.id,p.online,p.points,p.scene,p.level].join('.')).join(',')].join('/')
    if(key===signature)return
    signature=key
    const alert=el('earned')
    let popup=''
    if(recent&&recent.n!==notice){
      notice=recent.n
      popup=lookup(recent.player)?.name+' · '+name(recent.id)+' +'+recent.points
    }
    if(danger&&lastAttack!==danger.run.id)popup='⚔ '+danger.name+' greift '+name(danger.run.id)+' an'
    lastAttack=danger?.run.id
    if(event&&event.until!==oldEvent){oldEvent=event.until;popup=eventInfo(event)}
    if(me?.missed&&me.missed.t!==missed){
      missed=me.missed.t
      if(t-missed<120)popup=name(me.missed.id)+' · '+me.missed.reason
    }
    if(popup){content(alert,popup);alert.hidden=false;alert.dataset.until=t+120}
    else if(t>Number(alert.dataset.until||0))alert.hidden=true
    const sorted=players.slice().sort((a,b)=>a.rank-b.rank)
    const makeRow=p=>{
      const row=node('button'),color=paint(p,players)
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
    board.querySelector('section').replaceChildren(...sorted.map(makeRow))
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
    if(event)count.replaceChildren(node('b',eventTitle),node('span',task))
    else content(count,ids.filter(id=>!sites[id].owner).length+' freie Gebiete')
    head.hidden=!event&&!attacks.length&&!match.history.length
    content(head,event?'Bonusgebiete':attacks.length?'Angriffe':'Eroberungen')
    const onMap=me?.scene==='map',side=scores.hidden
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
    content(rail.querySelector('p'),watching?'Zuschauermodus':onMap?'Ziel wählen, mit B betreten':retreatKey()+' · Zurück zur Karte')
    if(!side){
      content(scores.querySelector('p'),[desc+mine,event?eventTitle+' · '+task+' '+event.targets.map(name).join(', '):'',final?'Pfeil = erwarteter Endrang bei gleichbleibendem Besitz, vor Auszeichnungen.':''].filter(Boolean).join(' · '))
      scores.querySelector('section').replaceChildren(...sorted.map(makeRow))
      content(scores.querySelector(':scope > small'),watching?'Spieler zum Zuschauen wählen':onMap?'Schnellreise · Level wählen, dann mit B betreten':retreatKey()+' · Zurück zur Karte')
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
function badge(ctx,rows,x,y){
  const colors={'#':'#000',y:'#ffdf28',o:'#ef8c00',r:'#f84030',w:'#fff'}
  rows.forEach((row,j)=>{
    for(let i=0;i<row.length;i++)if(row[i]!==' '){
      ctx.fillStyle=colors[row[i]]
      ctx.fillRect(x+i,y+j,1,1)
    }
  })
}
// Half-rows in native pixels. Mirror the rim of Yoshi's Island 4, leaving
// the animated red/yellow tile and its own black outline visible inside.
function ring(half){
  return half.concat([...half].reverse())
}
const smallRing=ring([
  '     ###','   ##www','  #wwppp',' #wppppp',' #wppp  ','#wppp   ','#wpp    '
])
const largeRing=ring([
  '       ###','     ##www','   ##wwppp','  #wwppppp',' #wppppp  ',
  ' #wppp    ','#wppp     ','#wpp      ','#wpp      '
])
// Foreshortened rim behind a 16px facade. Keep the entrance, door and
// steps unobstructed. The two sunken courses also fill their entire tile.
const doorstep=[
  '  ##        ',' #wp        ',' #wp        ','#wpp        ',
  '#wpp        ','#wpp        ',' #wp        ',' #wp        ',
  '  #wpppppppp','   #wwpppppp','    ##wwpppp','      ##wwww','        ####'
]
const largePoints=new Set([46,57,62,66]) // Layer 1 tiles $67 and $69
const buildings=new Set([...castles,...forts,...houses,8,20,63,69,9,29])
function ownedGround(ctx,x,y,color,me,id){
  const rows=buildings.has(id)?doorstep:largePoints.has(id)?largeRing:smallRing
  // Bowser's gates sit higher. Leave space below the stairs for Larry's crown.
  const top=rows===doorstep?(id===50?-9:id===49?-7:-1):-1-rows.length/2
  const dx=me.x-me.cx-x,dy=me.y-me.cy-y
  for(let j=0;j<rows.length;j++){
    const row=rows[j],v=j+top
    for(let i=0;i<row.length;i++){
      if(row[i]===' ')continue
      ctx.fillStyle=row[i]==='#'?'#000':row[i]==='w'?'#f7f7f7':color
      // The local player is already part of the SNES frame.
      const u=i-row.length
      for(const col of [u,-1-u]){
        if(v>=dy-12&&v<dy+7&&Math.abs(col-dx)<7)continue
        ctx.fillRect(x+col,y+v,1,1)
      }
    }
  }
}
export function drawTerritories(ctx,state,me,placed){
  const {match,players}=state
  // The black map frame occupies columns 16/239 and rows 39/206.
  const left=17,right=239,top=40,bottom=206
  ctx.save()
  ctx.scale(3,3)
  ctx.beginPath();ctx.rect(left,top,right-left,bottom-top);ctx.clip()
  for(const id of match.ids){
    const [m,tx,ty]=points[id]
    if(me.map!==m)continue
    const x=tx*16+8-me.cx,y=ty*16+8-me.cy
    if(x<left||x>=right||y<top||y>=bottom)continue
    const s=match.sites[id],p=players.find(v=>v.id===s.owner)
    const attacked=p&&players.some(a=>a.online&&a.id!==p.id&&a.run?.id===id)
    const hot=match.event?.targets.includes(id)
    const castle=castles.includes(id)
    if(p)ownedGround(ctx,x,y,paint(p,players),me,id)
    if(castle){
      // The Front Door is part of Bowser's taller, multi-tile castle.
      const roof=id===49?48:id===50?25:17
      const cx=Math.max(left+7,Math.min(right-7,x))
      const cy=Math.max(top,y-roof-crown.length-1)
      badge(ctx,crown,cx-7,cy)
      placed.push({left:cx*3,top:cy*3,width:14*3,height:crown.length*3})
    }
    if(!attacked&&!hot)continue
    // Keep special markers beside the entrance, clear of the ownership ring.
    const width=attacked&&hot?24:12
    const height=12
    const gap=castle?15:p&&largePoints.has(id)?11:9
    const bx=x+gap+width<right?x+gap:x-gap-width
    const by=Math.max(top+1,y-5-height-(castle?6:0))
    if(attacked)badge(ctx,attack,bx,by)
    if(hot)badge(ctx,bonus,bx+(attacked?12:0),by)
    placed.push({left:(bx+width/2)*3,top:by*3,width:width*3,height:height*3})
  }
  ctx.restore()
}
