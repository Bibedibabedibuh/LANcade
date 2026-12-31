import {roomGuides} from './room-guides.js'

import {modeGroups,modeKey} from './room-modes.js'

// The controls may be rebuilt by the game. Read their current labels and selection
// on the same refresh as the roster, without replacing open details or moving focus.
function modeOverview({main,id,make,t,guide,container,heading}){
  let previous
  const label={
    cableclash:t('Siegbedingungen','Win conditions'),
    rtminigolf:t('Wertungen','Scoring options'),
    hoehenrausch:t('Wertung nach Spielzeit','Scoring by time limit')
  }[id]??t('Spielmodi','Game modes')
  function fields(selector,entries){
    return Array.from(main.querySelectorAll(selector),field=>{
      const key=modeKey(field)
      let name=Array.from(field.childNodes,n=>n.textContent.trim()).filter(Boolean).join(' ')
      if(id==='dagebaem')name=key==='ffa'?t('Jeder gegen jeden','Free for all'):t(key+'er-Teams','Teams of '+key)
      if(field.dataset.seats)name+=' · '+field.dataset.seats+(field.dataset.seats==='Solo'?'':t(' Spieler',' players'))
      const active=field.selected??(field.getAttribute('aria-pressed')==='true')
      const text=entries[key]?t(...entries[key]):field.dataset.tip||field.title
      const group=field.closest('optgroup')?.label
      return {key,name,text,active,group}
    })
  }
  function sections(){
    if(guide.format){
      const [de,en,desc,descEn]=guide.format
      return [[t('Spielformat','Game format'),[{name:t(de,en),text:t(desc,descEn)}]]]
    }
    if(id==='hoehenrausch'){
      const sprint=Number(main.querySelector('#seconds').value)<120
      return [[label,[
        {name:t('60 oder 90 Sekunden','60 or 90 seconds'),text:t('Steige möglichst hoch und sammle Uran für zusätzliche Punkte.','Climb as high as possible and collect uranium for bonus points.'),active:sprint},
        {name:t('Ab 120 Sekunden','120 seconds or more'),text:t('Docke am Ziel an, um für jede übrige Sekunde Bonuspunkte zu sammeln.','Dock at the finish to score bonus points for every second left.'),active:!sprint}
      ]]]
    }
    const groups=modeGroups[id]
    const selector=Object.keys(groups)[0]
    const modes=fields(selector,groups[selector])
    if(id==='chaosconquer'){
      const duel=main.querySelector('#battleMode').dataset.duel==='true'
      if(duel)for(const row of modes)row.active=false
      modes.unshift({name:t('Duell','Duel'),text:t('Mit zwei Spielern kämpfst du um das gegnerische Werk.','With two players, capture or destroy your opponent’s base.'),active:duel})
    }
    const parts=[[label,modes]]
    if(id==='brickstorm')parts.push([t('Spielziele','Objectives'),fields('#goal button',groups['#goal button'])])
    if(id==='kart95'){
      const mode=modes.find(m=>m.active)?.key
      const arena=mode==='arena'
      const sub=arena?'#balloons option':'#format option'
      if(mode!=='trial')parts.push([arena?t('Arena-Regeln','Arena rules'):t('Rennformate','Race formats'),fields(sub,groups[sub])])
    }
    return parts
  }
  return ()=>{
    const parts=sections()
    const signature=JSON.stringify(parts)
    if(previous===signature)return
    previous=signature
    const content=[]
    for(const [title,rows] of parts){
      if(!rows.length)continue
      const list=make('div','room-mode-list')
      let group
      for(const row of rows){
        if(row.group&&group!==row.group){
          group=row.group
          list.append(make('h4','room-mode-group',group==='Competitive'?t('Wettkampf',group):group))
        }
        const item=make('div','room-mode-row')
        if(row.key!=null)item.dataset.modeKey=row.key
        const caption=make('div','room-mode-name',row.name)
        if(row.active){
          item.setAttribute('aria-current','true')
          caption.append(make('span','room-mode-active',t('✓ Aktiv','✓ Active')))
        }
        item.append(caption,make('p','',row.text))
        list.append(item)
      }
      content.push(heading(title),list)
    }
    container.replaceChildren(...content)
  }
}


// Move live descriptions with their original IDs. Updates from a mode,
// course, language or controller change then reach the open guide directly.
const topics={
  chaosconquer:{play:'#pilot'},
  aimgott:{play:'#rules',mode:'#teamInfo,#modeInfo,#randomInfo,#customHint',extra:'#guideItems'},
  bugbusters:{notice:'#practiceStart',play:'#playHint',mode:'#modeHint,#fuseHelp'},
  brickstorm:{mode:'#description,#objective,#handicapInfo,#chaosEmpty,#noPowers',extra:'#settingTips,.room-choice .help'},
  cableclash:{play:'.instructions,#cableVisibility',mode:'#rule'},
  castle:{play:'#guide'},
  dagebaem:{play:'#controlsHelp,#padSetup,#specialDescription',mode:'#modeHelp'},
  galaxy:{play:'#fighterInfo',mode:'#objective,#bonusPreview'},
  galopp:{play:'#rules,#botHint'},
  tauziehen:{play:'.guide',mode:'#bot'},
  jetoni:{mode:'#pushHint,.cash-setting small,.catch-setting small,#room-page-0>p'},
  jetpackjumble:{play:'.intro>p,.room-page>.tip,#bind',mode:'#modeHint',extra:'#help'},
  jumpprix:{play:'#rules,#ghostHelp',notice:'#trackDetail',extra:'#panel details:not(.personal-gallery)'},
  kickring:{mode:'#roles'},
  kronenkrawall:{mode:'#objective'},
  vectorfall:{play:'#vfControls',mode:'#vfMode'},
  funtracks:{},
  motocross:{play:'.room-page>ol',mode:'#objective'},
  rtminigolf:{mode:'.postcard p',extra:'#golfLegend,#guide'},
  panic:{play:'#guide',mode:'#modeDetails,#balanceBody>p'},
  hoehenrausch:{play:'.intro>p,#bind',mode:'#distance,#scoreExample',extra:'#help'},
  kart95:{play:'#controls',mode:'#summary,#fieldHint'},
  rohrkrepierer:{play:'.brief>p,.brief>.tip',mode:'#positionRule',extra:'#help'},
  toyboxtnt:{play:'#controls',notice:'#warning',mode:'#modeInfo',extra:'#guide,#help'},
  triggerfriends:{play:'#controls,#briefing',notice:'#warning',mode:'#objective,#route',extra:'#help'}
}

export function buildRoomHelp({scope,main,id,make,t,help,options}){
  const result=make('div','room-help')
  const groups=topics[id]
  const guide=roomGuides[id]
  const heading=title=>make('h3','room-help-heading',title)
  const intro=make('div','room-quick-guide')
  intro.translate=false
  const container=make('div','room-mode-overview')
  intro.append(heading(t('So spielst du','How to play')),make('p','',t(...guide.intro)),container)
  result.append(intro)
  const refresh=modeOverview({main,id,make,t,guide,container,heading})

  const select=key=>groups[key]?[...scope.querySelectorAll(groups[key])]:[]
  const links=make('div','room-help-section room-help-links')
  links.append(...select('notice'))
  result.append(links)
  function section(topic,title,children){
    if(!children.length)return
    const details=make('details','room-help-more')
    details.dataset.topic=topic
    const summary=make('summary','',title)
    summary.translate=false
    const block=make('div','room-help-section')
    block.append(...children)
    details.append(summary,block)
    result.append(details)
  }
  const play=[...help.map(p=>make('p','',p)),...select('play')]
  if(guide.tip)play.push(make('p','',t(...guide.tip)))
  if(id==='aimgott'){
    const test=make('p','',t('Zieltest · ','Aim practice · '))
    test.append(scope.querySelector('#testHint'))
    const pad=make('p','',t('Gamepad-Empfindlichkeit · ','Gamepad sensitivity · '))
    pad.append(scope.querySelector('#padMenuAdjust'))
    play.push(test,pad)
  }
  section('play',t('Steuerung und Tipps','Controls and tips'),play)
  if(id==='dagebaem')result.querySelector('#controlsHelp').textContent=t('Steuerung','Controls')
  if(id==='aimgott')scope.querySelector('#teamToggle').after(scope.querySelector('#teamWarning'))
  const mode=select('mode')
  if(guide.score)mode.unshift(make('p','',t(...guide.score)))
  section('mode',t('Wertung und Sonderregeln','Scoring and special rules'),mode)
  section('extra',id==='aimgott'?t('Power-ups und Scheiben','Power-ups and targets'):t('Power-ups und Extras','Power-ups and extras'),select('extra'))
  if(options.length){
    const definitions=make('dl','room-option-help')
    for(const [,label,tip,enLabel,enTip] of options){
      const term=make('dt','',t(label,enLabel))
      const description=make('dd','',t(tip,enTip))
      term.translate=description.translate=false
      definitions.append(term,description)
    }
    section('options',t('Einstellungen im Überblick','Settings reference'),[definitions])
  }
  // Keep the original live elements for the game clients, even if the comparison
  // already explains their content. Reveal conditional details when they apply.
  const conditional={
    aimgott:{'#customHint':'custom','#modeInfo':'custom'},
    cableclash:{'#rule':false},
    kronenkrawall:{'#objective':false},
    dagebaem:{'#modeHelp':key=>key!=='ffa'}
  }[id]
  return {element:result,refresh(){
    refresh()
    if(!conditional)return
    const key=container.querySelector('[aria-current]')?.dataset.modeKey
    for(const [selector,when] of Object.entries(conditional)){
      const show=typeof when==='function'?when(key):when===key
      result.querySelector(selector)?.classList.toggle('room-help-repeated',!show)
    }
  }}
}
