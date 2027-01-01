import {roomGuides} from './room-guides.js'

import {optionGuide,scoreGuide} from './room-reference.js'
import {gameChapters} from './room-chapters.js'
import {modeGroups,modeKey} from './room-modes.js'

// The controls may be rebuilt by the game. Read their current labels and selection
// on the same refresh as the roster, without replacing open details or moving focus.
function modeOverview({main,id,make,t,guide,container,heading,reference,onSelection}){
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
        {key:'sprint',name:t('60 oder 90 Sekunden','60 or 90 seconds'),text:t('Steige möglichst hoch und sammle Uran für zusätzliche Punkte.','Climb as high as possible and collect uranium for bonus points.'),active:sprint},
        {key:'long',name:t('Ab 120 Sekunden','120 seconds or more'),text:t('Docke am Ziel an, um für jede übrige Sekunde Bonuspunkte zu sammeln.','Dock at the finish to score bonus points for every second left.'),active:!sprint}
      ]]]
    }
    const groups=modeGroups[id]
    const selector=Object.keys(groups)[0]
    const modes=fields(selector,groups[selector])
    if(id==='chaosconquer'){
      const duel=main.querySelector('#battleMode').dataset.duel==='true'
      if(duel)for(const row of modes)row.active=false
      modes.unshift({key:'duel',name:t('Duell','Duel'),text:t('Zerstöre das gegnerische Hauptquartier oder besetze sein Tor fünf Sekunden lang.','Destroy the enemy base or hold its gate for five seconds.'),active:duel})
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
    onSelection(parts.map(([,rows])=>rows.find(r=>r.active)??rows[0]).filter(Boolean))
    const signature=JSON.stringify(parts)
    if(previous===signature)return
    previous=signature
    const content=[]
    container.classList.toggle('room-mode-pair',parts.length>1)
    for(const [title,rows] of parts){
      if(!rows.length)continue
      const list=make('div','room-mode-list')
      // Keep the selected combination in view even with nine modes or two selectors.
      const compact=rows.length>1&&rows.some(row=>row.active)
      const rest=make('details','room-other-modes')
      rest.open=container.querySelectorAll('.room-mode-list')[content.length/2]?.querySelector('details')?.open??false
      rest.append(make('summary','',(title===label?t('Weitere Spielmodi','Other game modes'):t('Weitere Varianten','Other variants'))+' ('+rows.filter(r=>!r.active).length+')'))
      let group
      for(const row of [...rows].sort((a,b)=>Number(b.active)-Number(a.active))){
        const target=compact&&!row.active?rest:list
        if(!row.active&&row.group&&group!==row.group){
          group=row.group
          target.append(make('h4','room-mode-group',group==='Competitive'?t('Wettkampf',group):group))
        }
        const item=make('div','room-mode-row')
        if(row.key!=null)item.dataset.modeKey=row.key
        const caption=make('div','room-mode-name',row.name)
        if(row.active){
          item.setAttribute('aria-current','true')
          caption.append(make('span','room-mode-active',t('✓ Aktiv','✓ Active')))
        }
        item.append(caption,make('p','',row.text))
        if(!row.active&&rows===parts[0][1]){
          const note=reference.related(row.key,rows.find(r=>r.active)?.key)
          if(note)item.append(note)
        }
        target.append(item)
      }
      if(compact&&rest.childElementCount>1)list.append(rest)
      content.push(heading(title),list)
    }
    container.replaceChildren(...content)
  }
}


// Keep live elements (and their event handlers) attached. Superseded labels
// still receive game updates but are not part of the readable guide.
const topics={
  chaosconquer:{skip:'#pilot'},
  aimgott:{skip:'#rules,#testHint,#padMenuAdjust,#customHint',mode:'#teamInfo,#modeInfo,#randomInfo',extra:'#guideItems'},
  bugbusters:{notice:'#practiceStart',special:'#playHint',mode:'#fuseHelp'},
  brickstorm:{skip:'#description,#objective,#handicapInfo,.room-choice .help',mode:'#chaosEmpty,#noPowers'},
  cableclash:{tips:'.instructions',extra:'#powerHelp,#eventHelp',special:'#cableVisibility',skip:'#rule'},
  castle:{special:'#guide'},
  dagebaem:{skip:'#padSetup,#controlsHelp',special:'#specialDescription',mode:'#modeHelp'},
  galaxy:{special:'#fighterInfo',mode:'#bonusPreview',skip:'#objective'},
  galopp:{special:'#rules',skip:'#botHint'},
  tauziehen:{skip:'.guide',mode:'#bot'},
  jetoni:{skip:'#pushHint,.cash-setting small,.catch-setting small',settings:'#room-page-0>p:not([data-room-notice])'},
  jetpackjumble:{skip:'.intro>p,#bind,#modeHint,.room-page>.tip,#help'},
  jumpprix:{mode:'#territoryScoring',special:'#rules,#ghostHelp,#trackDetail',events:'#worldEvents',extra:'#panel details:not(.personal-gallery)'},
  kickring:{mode:'#roles'},
  kronenkrawall:{skip:'#objective'},
  vectorfall:{skip:'#vfControls',mode:'#vfMode',extra:'#vfPowers'},
  funtracks:{},
  motocross:{special:'.room-page>ol',skip:'#objective'},
  rtminigolf:{extra:'.postcard p,#golfLegend',skip:'#guide'},
  panic:{mode:'#guide',settings:'#modeDetails,#balanceBody>p'},
  hoehenrausch:{skip:'.intro>p,#bind,#help',mode:'#distance,#scoreExample'},
  kart95:{skip:'#controls,#summary',special:'#fieldHint',extra:'#itemGuide'},
  rohrkrepierer:{skip:'.brief>p,.brief>.tip,#help',special:'#positionRule'},
  toyboxtnt:{skip:'#controls,#modeInfo,#guide,#help',notice:'#warning'},
  triggerfriends:{skip:'#controls,#help',notice:'#warning',mode:'#objective',special:'#briefing,#route'}
}
const gestures={
  brickstorm:['Wähle ein Zielfeld. Erneutes Auswählen aktiviert die Automatik.','Choose a target board. Select it again to resume automatic targeting.']
}
const titles={
  aimgott:['Power-ups und Scheiben','Power-ups and targets'],
  rtminigolf:['Bahnen und Hindernisse','Courses and obstacles'],
  kart95:['Aktive Items','Enabled items'],
  vectorfall:['Energie und Fähigkeiten','Energy and abilities'],
  jumpprix:['Strecken und Aufgaben','Courses and missions']
}

const features={
  bugbusters:['Doppelchip','Chip pairs'],cableclash:['Dein Kabel','Your cable'],castle:['Dein Held','Your hero'],
  dagebaem:['Dein Kämpfer','Your fighter'],galaxy:['Dein Raumschiff','Your fighter'],
  galopp:['Renntechniken','Racing techniques'],
  jumpprix:['Weltkarte','World map'],
  motocross:['Fahrtechniken','Riding techniques'],kart95:['Renntechniken','Driving techniques'],
  rohrkrepierer:['Startplätze','Starting positions'],triggerfriends:['Einsatzroute','Mission route']
}

export function buildRoomHelp({scope,main,id,make,t,options,watching}){
  const result=make('div','room-help')
  const groups=topics[id]
  const guide=roomGuides[id]
  const heading=title=>make('h3','room-help-heading',title)
  const intro=make('div','room-quick-guide')
  intro.translate=false
  const container=make('div','room-mode-overview')
  intro.append(heading(t('So spielst du','How to play')),make('p','',t(...guide.intro)),container)
  result.append(intro)
  const score=make('div','room-scoring')
  score.translate=false
  const chapters=gameChapters(id,make,t)
  const reference=optionGuide(options,t,make,id,scope)
  const updateScore=scoreGuide({id,scope,guide,make,t,score})
  const nodes=Object.fromEntries(Object.entries(groups).map(([name,selector])=>[name,[...scope.querySelectorAll(selector)]]))
  const select=key=>nodes[key]??[]
  const links=make('div','room-help-links')
  links.append(...select('notice'))
  result.append(links)
  const paragraph=pair=>{
    const p=make('p','',t(...pair))
    p.translate=false
    return p
  }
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
  if(id==='galopp'){
    const rules=scope.querySelector('#rules')
    for(const node of rules.querySelectorAll('p:not(:nth-child(4))'))node.classList.add('room-help-repeated')
    rules.querySelector('p:nth-child(4)>span').remove()
    rules.prepend(paragraph(['Grüne Hürden geben Energie, orange einen kurzen Temposchub. Der Turbo beschleunigt dich vier Sekunden lang und wehrt Angriffe ab.','Green hurdles give energy and orange ones a short speed boost. Turbo boosts your speed and blocks attacks for four seconds.']))
  }
  const mode=[score,...select('mode')]
  const extra=select('extra')
  const special=select('special')
  if(id==='dagebaem'){
    const heading=make('h4','room-subtitle',t('Deine Spezialattacke','Your special attack'))
    heading.translate=false
    special.splice(special.findIndex(node=>node.id==='specialDescription'),0,heading)
  }
  if(id==='jumpprix'){
    const points=paragraph(['Ein freies Gebiet bringt 20 Punkte, eine Übernahme 35 und der erste Schlosssieg 30. Pro gehaltenem Gebiet kommen zehn Punkte je Minute dazu, pro Auszeichnung fünf.','Earn 20 for a free territory, 35 for a takeover and 30 for a first castle win. Gain ten per minute for each territory held and five per award.'])
    points.className='room-territory-points'
    mode.splice(1,0,points)
  }
  if(id==='motocross'){
    const tricks=make('ol','room-trick-points')
    tricks.append(...special[0].querySelectorAll('[data-freestyle]'))
    mode.push(tricks)
  }
  if(id==='cableclash'){
    const respawn=scope.querySelector('#returnInfo').closest('p')
    respawn.querySelector('b').remove()
    const directions=scope.querySelector('#controls')
    directions.hidden=true
    directions.nextSibling.textContent=''
    directions.closest('p').querySelector('b').remove()
    const loot=scope.querySelector('.loot').closest('p')
    loot.querySelector('b').remove()
    mode.push(loot,respawn)
  }
  if(id==='aimgott'){
    mode.push(paragraph(['Pistole → Gewehr → AWP. Je Waffe erst feste, dann bewegliche Ziele. Jede Runde dauert höchstens drei Minuten.','Pistol → rifle → AWP. Each weapon starts with stationary targets, then moving ones. Rounds last up to three minutes.']))
    mode.push(paragraph(['Bereits getroffene oder verschwundene Ziele zählen nicht als Fehlschuss.','Shooting an expired or claimed target does not count as a miss.']))
    const unlock=paragraph(['Farbige Scheiben geben Extras. Pro Runde kommt ein weiterer Typ dazu.','Coloured targets grant items. Each round unlocks another type.'])
    unlock.className='room-target-unlock'
    mode.push(unlock)
    scope.querySelector('#teamToggle').after(scope.querySelector('#teamWarning'))
  }
  if(id==='kart95'){
    const catalog=extra.pop()
    extra.push(paragraph(['Halte beim Einsatz die Vorwärtsrichtung, um eine Banane nach vorn zu werfen. Die Super-Hupe wehrt sogar den blauen Stachi aus der Nähe ab.','Hold forward to throw a banana ahead. The Super Horn can even repel a blue shell at close range.']),
      paragraph(['Bei zwei Items rückt die Reserve erst nach dem Einsatz des ersten Items nach. Sie ist vor Blitzverlust geschützt. Schwebende Items wirken beim Einsammeln sofort, Fallen liegen am Boden.','With two items, the reserve moves up once the first item is spent. Lightning cannot remove the reserve. Floating pickups activate immediately and traps sit on the ground.']),catalog)
    special.push(paragraph(['Münzlinie · Innen ist die Kurve kürzer. Außen bringen drei markierte Münzen mit aktivem Drift-Turbo einen blauen Schub.','Coin line · The inside is shorter. Outside, three marked coins with drift boost active grant a blue boost.']),
      paragraph(['Bots · Leicht reagiert später, Mittel verteidigt früher. Schwer prüft mehrere Anfahrten und spart die Hupe länger auf.','Bots · Easy reacts later, Medium defends earlier. Hard checks several approaches and saves the horn longer.']))
  }
  if(id==='kart95'){
    special.at(-1).className='room-bot-tip'
    special.at(-2).className='room-coin-tip'
  }
  const tips=make('ul','room-tips')
  tips.translate=false
  let lastMode
  const refresh=modeOverview({main,id,make,t,guide,container,heading,reference,onSelection(selected){
    const key=selected[0]?.key??'fixed'
    chapters.refresh(key)
    reference.refresh(key)
    updateScore(selected)
    if(lastMode===key)return
    lastMode=key
    const variant=guide.variants?.[key]
    const scoreTitle=result.querySelector('[data-topic=mode]>summary')
    if(scoreTitle)scoreTitle.textContent=id==='panic'&&key==='training'?t('Übungsziel','Practice goal'):t('Wertung','Scoring')
    intro.querySelector('p').textContent=t(...(variant?.intro??guide.intro))
    const hints=[...(variant?.tips??guide.tips)]
    if(!watching&&gestures[id]&&!(id==='brickstorm'&&key==='classic'))hints.push(gestures[id])
    if(watching&&id==='brickstorm')hints.push(['Klicke zum Zuschauen auf einen Namen. „Live“ bringt dich zurück zum Duell.','Click a name to watch one board. Live returns you to the duel.'])
    tips.replaceChildren(...hints.map(pair=>make('li','',t(...pair))))
  }})
  section('mode',t('Wertung','Scoring'),mode)
  section('tips',t('Tipps und Tricks','Tips and tricks'),[tips,...select('tips')])
  if(special.length)section('special',t(...features[id]),special)

  const explanations=select('settings')
  if(id==='panic'){
    for(const entry of options){
      const target=entry[5].live
      if(!target)continue
      const value=explanations[0].querySelector(target)
      const tip=make('span','',t(entry[2],entry[4]))
      tip.translate=false
      value.after(tip)
    }
    explanations.splice(1,0,make('h4','room-subtitle',t('Handicap','Handicap')))
  }
  const topicsList=[...chapters.sections]
  if(select('events').length){
    const events=make('details','room-chapter')
    events.dataset.topic='events'
    events.append(make('summary','',t('Weltereignisse und Finale','World events and finale')),...select('events'))
    topicsList.push(events)
  }
  if(id==='cableclash'){
    for(const node of extra)node.classList.add('room-chapter')
    topicsList.unshift(...extra)
  }else if(extra.length){
    const group=make('details','room-chapter')
    group.dataset.topic='extra'
    const title=make('summary','',t(...(titles[id]??['Power-ups und Extras','Power-ups and extras'])))
    title.translate=false
    group.append(title,...extra)
    topicsList.unshift(group)
  }
  if(reference.available)topicsList.unshift(reference.root)
  topicsList.push(...explanations)
  section('options',t('Regeln und Extras','Rules and extras'),topicsList)
  for(const element of select('skip')){
    element.classList.add('room-help-repeated')
    result.append(element)
  }
  const conditional={
    kart95:{
      '[data-topic=extra]':key=>key!=='trial'&&!result.querySelector('#itemGuide').hidden,
      '.room-bot-tip':key=>key!=='trial',
      '.room-coin-tip':key=>!['trial','arena'].includes(key)&&scope.querySelector('#coinLine')?.checked,
      '#fieldHint':key=>key!=='trial'
    },
    panic:{'#guide':key=>key!=='time'},
    vectorfall:{'#vfMode':key=>!['pure','hard'].includes(key),'#vfPowers':key=>!['pure','hard'].includes(key)},
    jumpprix:{'.room-territory-points':key=>key!=='missions','[data-topic=events]':key=>key!=='missions'},
    motocross:{'.room-trick-points':'freestyle'},
    aimgott:{
      '#teamInfo':()=>scope.querySelector('#teams').checked,
      '#modeInfo':'custom',
      '.room-target-unlock':key=>!['classic','custom'].includes(key),
      '[data-topic=extra]':()=>!!result.querySelector('#guideItems tr[data-active=true]')
    },
    dagebaem:{'#modeHelp':key=>key!=='ffa'}
  }[id]
  return {element:result,show:chapters.show,dispose:chapters.dispose,refresh(){
    refresh()
    if(!conditional)return
    const key=lastMode
    for(const [selector,when] of Object.entries(conditional)){
      const show=typeof when==='function'?when(key):when===key
      result.querySelector(selector)?.classList.toggle('room-help-repeated',!show)
    }
  }}
}
