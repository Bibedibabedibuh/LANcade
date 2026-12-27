import {roomGuides} from './room-guides.js'

// Move live descriptions with their original IDs. Updates from a mode,
// course, language or controller change then reach the open guide directly.
const topics={
  aimgott:{play:'#rules',mode:'#modeInfo,#randomInfo,#customHint,#teamInfo',extra:'#guideItems'},
  bugbusters:{play:'#playHint',mode:'#modeHint,#fuseHelp'},
  brickstorm:{mode:'#description,#objective,#handicapInfo,#chaosEmpty,#noPowers',extra:'#settingTips,.room-choice .help'},
  cableclash:{play:'.instructions',mode:'#rule'},
  castle:{play:'#guide'},
  dagebaem:{play:'#controlsHelp,#padSetup,#specialDescription',mode:'#modeHelp'},
  galaxy:{play:'#fighterInfo',mode:'#objective,#bonusPreview'},
  galopp:{play:'#rules,#botHint'},
  tauziehen:{play:'.guide',mode:'#bot'},
  jetoni:{mode:'.cash-setting small,.catch-setting small,#room-page-0>p'},
  jetpackjumble:{play:'.intro>p,.room-page>.tip,#bind',mode:'#modeHint',extra:'#help'},
  jumpprix:{play:'#rules,#ghostHelp',mode:'#trackDetail',extra:'#panel details'},
  kickring:{mode:'#roles'},
  motocross:{play:'.room-page>ol',mode:'#objective'},
  rtminigolf:{mode:'.postcard p',extra:'#guide'},
  panic:{play:'#guide',mode:'#modeDetails,#balanceBody>p'},
  hoehenrausch:{play:'.intro>p,#bind',mode:'#distance',extra:'#help'},
  kart95:{play:'#controls',mode:'#summary,#fieldHint'},
  rohrkrepierer:{play:'.brief>p,.brief>.tip',extra:'#help'},
  thronewars:{play:'#room-page-1>p,#room-page-1>small',mode:'#rules>small'},
  toyboxtnt:{play:'#controls',notice:'#warning',mode:'#modeInfo',extra:'#guide,#help'},
  triggerfriends:{play:'#controls',notice:'#warning',mode:'#objective,#route',extra:'#help'}
}

export function buildRoomHelp({scope,id,make,t,help,options}){
  const result=make('div','room-help')
  const groups=topics[id]
  const guide=roomGuides[id==='jumpprix'&&document.body.dataset.race?'jumpprixRace':id]
  const [goal,first,next,score]=t(guide.de,guide.en)
  const intro=make('div','room-quick-guide')
  intro.translate=false
  const steps=make('ol','room-guide-steps')
  steps.append(make('li','',first),make('li','',next))
  const heading=title=>make('h3','room-help-heading',title)
  intro.append(heading(t('Dein Ziel','Your goal')),make('p','',goal),
    heading(t('So spielst du','How to play')),steps,
    heading(t('So gewinnst du','How to win')),make('p','',score))
  result.append(intro)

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
  if(id==='bugbusters'){
    const modes=make('dl','room-option-help')
    const compare=make('div','')
    compare.append(make('h3','',t('Spielmodi vergleichen','Compare game modes')),modes)
    mode.push(compare)
    const source=scope.querySelector('#mode')
    const sync=()=>{
      const rows=Array.from(source.options,option=>[option.textContent,option.title])
      modes.replaceChildren(...rows.flatMap(([label,tip])=>[make('dt','',label),make('dd','',tip)]))
    }
    sync()
    new MutationObserver(sync).observe(source,{childList:true,subtree:true,attributes:true,attributeFilter:['title']})
  }
  if(id==='panic'){
    const modes=make('dl','room-option-help')
    for(const button of scope.querySelectorAll('#modes button')){
      const {seats,help}=button.dataset
      const range=seats==='Solo'?seats:seats+t(' Spieler',' players')
      modes.append(make('dt','',button.textContent+' · '+range),make('dd','',help))
    }
    mode.push(modes)
  }
  section('mode',t('Aktuelle Spielregeln','Current rules'),mode)
  section('extra',id==='aimgott'?t('Power-ups und Scheiben','Power-ups and targets'):t('Details und Extras','Details and extras'),select('extra'))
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
  return result
}
