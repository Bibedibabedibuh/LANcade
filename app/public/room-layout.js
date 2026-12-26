import {roomMenu} from './room-menu.js'
import {roomSettings} from './room-settings.js'

// These selectors identify the original controls, including dynamically filled
// lists. Keep their listeners and their game-specific network validation.
export const rooms={
  castle:{pane:'#setup',custom:true},
  galaxy:{pane:'#hangar',custom:true},
  kart95:{pane:'#setup',custom:true},
  aimgott:{
    pane:'#panel',
    goal:'Triff die Ziele schneller als deine Gegner.',
    tip:'Wähle deine Seite und teste die Empfindlichkeit am Fadenkreuz. Jede Runde wechselt die Waffe.',
    choice:'#loadout,#settings,#padSettings,#practice,#back',game:'#maps,#modes',rules:'#teamToggle,#teamInfo,#customRules',
    guide:'#rules,#guideItems',
    players:'#panel > .row,#botControls,#players,#audience',footer:'#wait'
  },
  bugbusters:{
    pane:'#setup',goal:'Befreie die LANcade-Spielebibliothek von Viren.',
    tip:'Vier gleiche Farben in einer Reihe oder Spalte löschen Viren und reparieren die befallenen Spiele.',
    game:'#settings',rules:'#rules',choice:'#personal',players:'#botSetup,#roster',guide:'#guide',footer:'#waiting'
  },
  brickstorm:{
    pane:'#menu',
    base:'#setup',goal:'Schließe Reihen und halte dein Spielfeld frei.',
    tip:'Wähle zuerst ein Spielziel. Im Battle schickst du durch mehrere volle Reihen Störreihen an die Konkurrenz.',
    choice:'#menu > header .help',game:'#rules,#description,#goal,#objective,#chooseArena,#settings',rules:'#settingTips,#options',
    players:'#room',footer:'#waiting'
  },
  cableclash:{
    pane:'#menu',
    goal:'Sammle Kabelstücke und weiche den Schlangen aus.',
    tip:'Lenke mit den Richtungstasten. Nutze freie Wege und beobachte die Ränder der gewählten Arena.',
    choice:'.instructions',game:'#settings,#rule,#maps',rules:'#arena,#extras',players:'aside header,#botSetup,#players',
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
    choice:'#listen',game:'#panel .eyebrow',rules:'#rules',players:'#panel section > .row,#botSetup,#riders,#audience',footer:'#ready'
  },
  tauziehen:{
    base:'.panel',goal:'Ziehe das rote Band bis zu eurem Pfosten.',
    tip:'Jeder einzelne Tastendruck zählt. Euer Team braucht 18 Züge Vorsprung.',
    choice:'#bindings',game:'',rules:'.guide',players:'#teams,#botControls,#bot',footer:'#waiting'
  },
  jetoni:{
    pane:'.modal',visible:'#overlay:not([hidden]) #body.lc-setup',dynamic:'#body',
    base:'#body',goal:'Schiebe möglichst viele Jetonis über die Kante.',
    tip:'Wähle eine Bahn und wirf im richtigen Moment. Plane deinen Einsatz so, dass du bis zum Schluss spielen kannst.',
    choice:'#leave',game:'.settings,.cash-setting,.room-round-terms:not(.catch-setting),#body > p:not([data-room-notice])',rules:'.catch-setting',
    players:'#botControls,#waiting,#manage,#practice,#training',footer:'#timeHint,[data-room-notice]'
  },
  jetpackjumble:{
    localTools:'header #options',
    base:'.shell',goal:'Wer nach 120 Sekunden am weitesten fliegt, gewinnt. Solo zählt deine Distanz.',
    tip:'Halte die Taste zum Steigen und lasse sie zum Sinken los. Kurze Schübe helfen in engen Lücken.',
    choice:'.intro',game:'#raceMode',rules:'.intro .tip,#help,#bots label:has(#repeat)',
    players:'.seats > .line:has(#count),#bots,#roster',footer:'#waiting'
  },
  jumpprix:{
    pane:'#panel',visible:'body:not(.playing)',
    goal:globalThis.document?.body?.dataset.race?'Erreiche zuerst das Ziel.':'Erobert Gebiete und verteidigt eure Rekorde.',
    tip:globalThis.document?.body?.dataset.race?'Halte die Sprungtaste für höhere Sprünge.':'Jede Flagge bringt zehn Punkte pro Minute. Über den Stern reist ihr zu jedem Eingang.',
    choice:'.choose',game:'#distance,label[for=track],#track,label[for=zone],#zone,#trackDetail',rules:'#missionOptions,#rules,#panel details',
    players:'#panel section > .row,#bots,#players',footer:'#waiting'
  },
  kickring:{
    pane:'main',visible:'#lobby:not([hidden])',
    side:'#lobby',preview:'.arena',goal:'Schieße Tore und verteidige dein eigenes Tor.',
    tip:'Passe deine Position dem Ball an. Nach einer Grätsche brauchst du kurz Zeit, bevor du wieder eingreifen kannst.',
    game:'#fieldOptions,#roles,#lobby > div:has(> #minutes)',rules:'#lobby > div:has(> #stunMs)',
    players:'#botControls,#lobby > div:has(> #roster)'
  },
  motocross:{
    base:'.grid',goal:'14 Schanzen · 1.260 m · Bis zu 12 Fahrer',
    tip:'Lehn dich für einen Wheelie zurück. Lass vor der Landung los und richte das Motorrad zum Hang aus.',
    choice:'#bindings',game:'#raceOptions',rules:'.grid ol',
    players:'.grid .line,#bots,#roster',footer:'#waiting'
  },
  rtminigolf:{
    goal:'Loche je nach Wertung mit wenigen Schlägen oder möglichst schnell ein.',
    tip:'Ziehe zum Zielen und lasse zum Schlagen los. Beachte die Banden und Hindernisse auf der gewählten Bahn.',
    choice:'#coast',game:'#coast .worlds,#coast .choices,#hostTools',
    rules:'#coast label:has(#contacts),#guide',players:'.lc-card > .row,#botTools,#roster,#invite',footer:'#waiting'
  },
  panic:{
    pane:'#menu',
    base:'.shell',goal:'Tausche Steine und bilde Ketten gleicher Farben.',
    tip:'Ordne mindestens drei gleichfarbige Steine in einer Reihe an. Eine Kette entsteht, wenn nachrutschende Steine direkt wieder verschwinden.',
    choice:'#guide',game:'#modes,#playSettings',rules:'#balance',
    players:'.intro .line,#cpu,#names,#watch',footer:'#waiting'
  },
  hoehenrausch:{
    localTools:'header #options',
    base:'.shell',goal:'Springe von Plattform zu Plattform bis ganz nach oben.',
    tip:'Deine Figur springt automatisch. Nutze bei voller Feder den Doppelsprung in der Luft.',
    choice:'.intro',game:'#rules,#distance,#courseRow',rules:'#rules label:has(#assist,#powers,#hazards),#help',
    players:'.seats > .line:has(#count),#bots,#roster',footer:'#waiting'
  },
  rohrkrepierer:{
    localTools:'header #settings',
    base:'.hangar',goal:'Triff die gegnerischen Panzer und bleibe im Spiel.',
    tip:'Richte das Rohr aus, halte zum Laden und lasse zum Feuern los. Passe deine Flugbahn dem Wind an.',
    choice:'.brief',game:'.fields',rules:'.fields label:has(#wind,#bounty,#tiebreak),#help',
    players:'.seats > .line:has(#count),#bots,#roster',footer:'#waiting'
  },
  thronewars:{
    pane:'main',visible:'body.setup',
    side:'#setup',preview:'#field',goal:'Erobere die gegnerischen Burgen.',
    tip:'Baue eine Kaserne oder Kriegerhütte. Das erste Ziel ist schon gewählt. Deine Truppen marschieren und kämpfen selbst.',
    choice:'#playerRaceSetting',game:'#visionSettings,#admin',rules:'#rules,#setup > p:not(#guide),#setup > small',
    players:'#setup > .row:has(#size),#botControls,#seats',footer:'#guide'
  },
  toyboxtnt:{
    pane:'#menu',
    base:'aside',goal:'Sprenge dir einen Weg durch die Arena.',
    tip:'Lege Bomben und halte dir einen Fluchtweg frei. Sammle Extras aus den zerstörten Kisten.',
    choice:'#controls,#warning,#prefs',game:'#settings',rules:'#settings label:has(#switches),#guide,#help',
    players:'.bar,#botSetup,#players',footer:'#wait'
  },
  triggerfriends:{
    pane:'#menu',
    base:'aside',goal:'Kämpfe um Punkte, bleib als Letzter übrig oder überlebe gemeinsam die Zombiehorden.',
    tip:'In Deathmatch und Last Tail Standing wählt der Host bei den Spielern die Teams. Verbündete verletzen sich nicht. Bei Zombie Survival kämpft ihr gemeinsam gegen immer stärkere Horden.',
    choice:'#preview,#controls,#warning,#prefs',game:'#settings',rules:'#roundOptions,#survivalOptions,#modeOptions label:has(#lives),#help',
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
  return roomMenu({root,scope:pane,side,personal,localTools,game,rules,guide,players,footer,start,settings,help:[def.tip]})
}
