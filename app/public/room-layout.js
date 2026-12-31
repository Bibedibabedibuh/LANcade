import {roomMenu} from './room-menu.js'
import {roomSettings} from './room-settings.js'

// These selectors identify the original controls, including dynamically filled
// lists. Keep their listeners and their game-specific network validation.
export const rooms={
  chaosconquer:{pane:'#setup',goal:'Erobere Stahlhafen allein oder im Team.',tip:'Die Panzerfabrik baut Kampfpanzer. Infanterie kann auch über die Stege angreifen.',
    game:'#modeRow,#alliance,#rotateRow,#format,#duration,#landscapeRow,#dayNightRow,#weatherRow,#preview',guide:'#pilot',players:'#count,#roster,#bots',footer:'#waiting'},
  kronenkrawall:{pane:'#setup',goal:'Baue dein Reich aus und erobere die Königsfestung.',tip:'Schicke deine Armee über die Weltkarte los.',
    game:'#format,#duration,#terrain',rules:'#tuning',choice:'#heroRow',players:'#count,#roster,#bots',footer:'#waiting'},
  vectorfall:{pane:'#setup',goal:'Weiche aus, springe über Lücken und bleib als letzter Pilot auf der Strecke.',tip:'Gelb bedeutet springen, Cyan bedeutet absenken.',
    game:'#format,#sectorRow,#sectorPreview',rules:'#tuning',choice:'#pilot',players:'#count,#roster,#bots',footer:'#waiting'},
  castle:{pane:'#setup',custom:true},
  galaxy:{pane:'#hangar',custom:true},
  kart95:{pane:'#setup',custom:true},
  aimgott:{
    pane:'#panel',
    goal:'Triff die Ziele schneller als deine Gegner.',
    tip:'Wähle deine Seite und teste die Empfindlichkeit am Fadenkreuz. Jede Runde wechselt die Waffe.',
    choice:'#loadout,#settings,#padSettings,#practice',game:'#maps,#modes',rules:'#teamToggle,#teamInfo,#customRules',
    guide:'#rules,#guideItems',
    players:'#panel > .row,#botControls,#players,#audience',footer:'#wait'
  },
  bugbusters:{
    pane:'#setup',goal:'Befreie die LANcade-Spielebibliothek von Viren.',
    game:'#settings',rules:'#rules',choice:'#personal',players:'#botSetup,#roster',guide:'#guide',footer:'#waiting'
  },
  brickstorm:{
    pane:'#menu',
    base:'#setup',goal:'Schließe Reihen und halte dein Spielfeld frei.',
    choice:'#menu > header .help',game:'#arenaSettings,#modeSettings,#parameters',rules:'#settingTips,#options',
    players:'#room',footer:'#waiting'
  },
  cableclash:{
    pane:'#menu',
    goal:'Sammle Kabelstücke und weiche den Schlangen aus.',
    tip:'Lenke mit den Richtungstasten. Nutze freie Wege und beobachte die Ränder der gewählten Arena.',
    choice:'#cablePrefs,.instructions',game:'#settings,#rule,#maps',rules:'#arena,#extras',players:'aside header,#botSetup,#players',
    footer:'#note'
  },
  dagebaem:{
    pane:'main',visible:'body:not(.in-match)',
    side:'.setup-panel',personal:'#fighters',goal:'Bleib als letzter Fighter im Ring.',
    tip:'Wähle deinen Fighter und probiere die Spezialattacke in der Vorschau. Im Teammodus kämpft ihr zusammen.',
    choice:'.selected-fighter',game:'#settings',rules:'#modeHelp,#controlsHelp,#settings .field-label:has(+ .sizes),#settings .sizes',players:'#settings .field-label:has(+ .players),#settings .players,#fighterBots,#roomInfo',
    footer:'.start-note,#leaveRoomBtn'
  },
  galopp:{
    pane:'#panel',
    goal:'Erreiche im Takt als Erstes das Ziel.',
    tip:'Höre dir vor dem Rennen den Takt an. Setze in den Pausen aus und springe rechtzeitig über die Hürden.',
    choice:'#listen',game:'#courseSettings',rules:'#rules',players:'#panel section > .row,#botSetup,#riders,#audience',footer:'#ready'
  },
  tauziehen:{
    base:'.panel',goal:'Ziehe das rote Band bis zu eurem Pfosten.',
    choice:'#bindings',game:'',rules:'.guide',players:'#teams,#botControls,#bot',footer:'#waiting'
  },
  jetoni:{
    pane:'.modal',visible:'#overlay:not([hidden]) #body.lc-setup',dynamic:'#body',
    base:'#body',goal:'Schiebe möglichst viele Jetonis über die Kante.',
    choice:'',game:'.settings,.cash-setting,#body > p:not([data-room-notice])',rules:'.catch-setting',
    players:'#botControls,#waiting,#manage,#practice,#training',footer:'#timeHint,[data-room-notice],#leave'
  },
  jetpackjumble:{
    localTools:'header #options',
    base:'.shell',goal:'Wer nach 120 Sekunden am weitesten fliegt, gewinnt. Solo zählt deine Distanz.',
    choice:'.intro',game:'#raceMode',rules:'.intro .tip,#help,#bots label:has(#repeat)',
    players:'.seats > .line:has(#count),#bots,#roster',footer:'#waiting'
  },
  jumpprix:{
    pane:'#panel',visible:'body:not(.playing)',
    goal:globalThis.document?.body?.dataset.race?'Erreiche zuerst das Ziel.':'Erobert Gebiete und verteidigt eure Rekorde.',
    choice:'.choose',game:'#distance,label[for=track],#track,label[for=zone],#zone,#trackDetail',rules:'#missionOptions,#rules,#panel details:not(.personal-gallery)',
    players:'#panel section > .row,#bots,#players',footer:'#waiting'
  },
  kickring:{
    pane:'main',visible:'#lobby:not([hidden])',
    side:'#lobby',preview:'.arena',goal:'Schieße Tore und verteidige dein eigenes Tor.',
    tip:'Passe deine Position dem Ball an. Nach einer Grätsche brauchst du kurz Zeit, bevor du wieder eingreifen kannst.',
    game:'#fieldOptions,#roles,#lobby > div:has(> #minutes)',rules:'#lobby > div:has(> #stunMs)',
    players:'#botControls,#lobby > div:has(> #roster)'
  },
  funtracks:{
    pane:'#setup',goal:'Fahre um den Sieg im Einzelrennen, im Team oder im Cup.',
    game:'#raceOptions',choice:'#garage',players:'#countLine,#roster,#botControls',footer:'#waiting'
  },
  motocross:{
    base:'.grid',goal:'15 Schanzen in fünf Landschaften. Tricks und Windschatten laden Nitro.',
    tip:'Lehn dich für einen Wheelie zurück. Lass vor der Landung los und richte das Motorrad zum Hang aus.',
    choice:'#bindings',game:'#raceOptions',rules:'.grid ol',
    players:'.grid .line,#bots,#roster',footer:'#waiting'
  },
  rtminigolf:{
    goal:'Loche je nach Wertung mit wenigen Schlägen oder möglichst schnell ein.',
    choice:'#coast',game:'#coast .worlds,#coast .choices,#hostTools',
    rules:'#coast label:has(#contacts),#guide',players:'.lc-card > .row,#botTools,#roster,#invite',footer:'#waiting'
  },
  panic:{
    pane:'#menu',
    base:'.shell',goal:'Tausche Steine und bilde Ketten gleicher Farben.',
    choice:'#guide',game:'#modes,#playSettings',rules:'#balance',
    players:'.intro .line,#cpu,#names,#watch',footer:'#waiting'
  },
  hoehenrausch:{
    localTools:'header #options',
    base:'.shell',goal:'Springe von Plattform zu Plattform bis ganz nach oben.',
    choice:'.intro',game:'#rules,#distance,#courseRow',rules:'#rules label:has(#assist,#powers,#hazards),#help',
    players:'.seats > .line:has(#count),#bots,#roster',footer:'#waiting'
  },
  rohrkrepierer:{
    localTools:'header #settings',
    base:'.hangar',goal:'Triff die gegnerischen Panzer und bleibe im Spiel.',
    choice:'.brief',game:'.fields',rules:'.fields label:has(#wind,#bounty,#tiebreak),#help',
    players:'.seats > .line:has(#count),#positionRule,#lineup,#bots,#roster',footer:'#waiting'
  },
  toyboxtnt:{
    pane:'#menu',
    base:'aside',goal:'Sprenge dir einen Weg durch die Arena.',
    choice:'#characters,#controls,#warning,#prefs',game:'#settings',rules:'#settings label:has(#switches),#guide,#help',
    players:'.bar,#botSetup,#players',footer:'#wait'
  },
  triggerfriends:{
    pane:'#menu',
    base:'aside',goal:'Entschärfe die Bombe, rette Geiseln oder kämpfe in drei Arena-Modi.',
    tip:'In DE und CS spielen Terroristen gegen Counter-Terroristen. Der Host teilt die Teams ein. Unter Regeln kann der Host Friendly Fire aktivieren. Bei Zombie Survival kämpft ihr gemeinsam gegen immer stärkere Horden.',
    choice:'#preview,#controls,#warning,#prefs',game:'#settings',rules:'#fireRule,#missionOptions,#roundOptions,#survivalOptions,#modeOptions label:has(#lives),#help',
    players:'.bar,#botSetup,#balance,#players',footer:'#wait'
  }
}

export function mountRoom(pane,id){
  const def=rooms[id],party=parent.PARTY
  const base=def.base?pane.querySelector(def.base):pane
  const select=selector=>selector?[...pane.querySelectorAll(selector)]:[]
  const choice=select(def.choice),game=select(def.game),rules=select(def.rules)
  const players=select(def.players),footer=select(def.footer),guide=select(def.guide)
  const start=pane.querySelector('.lc-start')
  const side=def.side?pane.querySelector(def.side):document.createElement('div')
  const root=def.side?side:base
  let personal
  if(!def.side){
    personal=document.createElement('section')
    personal.className='room-choice'
    personal.append(...choice)
    for(const node of base.children)node.classList.add('room-leftover')
    base.append(personal,side)
    root.classList.add('room-split')
  }else if(def.preview){
    const preview=pane.querySelector(def.preview)
    personal=document.createElement('section')
    personal.className='room-choice room-preview'
    preview.before(personal)
    personal.append(...choice,preview)
  }else{
    personal=pane.querySelector(def.personal)
    personal.classList.add('room-choice')
    personal.append(...choice)
  }
  if(def.side)pane.classList.add('room-grid','room-special-grid')
  for(const node of [...game,...rules,...players,...footer,...guide,start])node?.classList.remove('room-leftover')
  if(id==='brickstorm')pane.querySelector('footer').hidden=true
  const settings=roomSettings(pane,id,party)
  const localTools=def.localTools?[...document.querySelectorAll(def.localTools)]:[]
  return roomMenu({root,scope:pane,side,personal,localTools,game,rules,guide,players,footer,start,settings,help:def.tip?[def.tip]:[]})
}
