// Move live descriptions with their original IDs. Updates from a mode,
// course, language or controller change then reach the open guide directly.
const topics={
  aimgott:{play:'#rules',mode:'#modeInfo,#randomInfo,#teamInfo,#customHint',extra:'#guideItems'},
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
  panic:{play:'#guide',mode:'#balanceBody>p'},
  hoehenrausch:{play:'.intro>p,#bind',extra:'#help'},
  kart95:{play:'#controls',mode:'#summary,#fieldHint'},
  rohrkrepierer:{play:'.brief>p,.brief>.tip',extra:'#help'},
  thronewars:{play:'#room-page-1>p,#room-page-1>small',mode:'#rules>small'},
  toyboxtnt:{play:'#controls,#warning',mode:'#modeInfo',extra:'#guide,#help'},
  triggerfriends:{play:'#controls,#warning',mode:'#objective,#route',extra:'#help'}
}

export function buildRoomHelp({scope,id,make,t,help,options}){
  const result=make('div','room-help')
  const groups=topics[id]
  function section(title,children){
    if(!children.length)return
    const block=make('div','room-help-section')
    block.append(make('h3','room-help-heading',title),...children)
    result.append(block)
  }
  const select=key=>groups[key]?[...scope.querySelectorAll(groups[key])]:[]
  const intro=help.map(p=>make('p','',p))
  section(t('Spielziel','Objective'),intro.slice(0,1))
  section(t('So spielst du','How to play'),[...intro.slice(1),...select('play')])
  if(id==='aimgott'){
    const test=make('p','',t('Zieltest · ','Aim practice · '))
    test.append(scope.querySelector('#testHint'))
    const pad=make('p','',t('Gamepad-Empfindlichkeit · ','Gamepad sensitivity · '))
    pad.append(scope.querySelector('#padMenuAdjust'))
    section(t('Steuerung','Controls'),[test,pad])
  }
  if(id==='dagebaem')result.querySelector('#controlsHelp').textContent=t('Steuerung','Controls')
  const mode=select('mode')
  if(id==='panic'){
    const modes=make('dl','room-option-help')
    for(const caption of scope.querySelectorAll('#modes button>span')){
      const name=caption.querySelector('b')
      modes.append(make('dt','',name.textContent),make('dd','',caption.lastChild.textContent))
      caption.replaceChildren(name)
    }
    mode.push(modes)
  }
  section(t('Aktuelle Spielregeln','Current rules'),mode)
  section(t('Details und Extras','Details and extras'),select('extra'))
  if(options.length){
    const definitions=make('dl','room-option-help')
    for(const [,label,tip,enLabel,enTip] of options){
      const term=make('dt','',t(label,enLabel))
      const description=make('dd','',t(tip,enTip))
      term.translate=description.translate=false
      definitions.append(term,description)
    }
    section(t('Einstellungen im Überblick','Settings reference'),[definitions])
  }
  return result
}
