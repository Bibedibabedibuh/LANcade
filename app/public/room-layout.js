import {arcadeOptions} from './options-arcade.js'
import {battleOptions} from './options-battle.js'
import {raceOptions} from './options-race.js'
import {roomMenu} from './room-menu.js'

// These selectors identify the original controls, including dynamically filled
// lists. Keep their listeners and their game-specific network validation.
export const rooms={
  aimgott:{
    title:'Deine Ausrüstung',goal:'Triff die Ziele schneller als deine Gegner.',
    tip:'Wähle deine Seite und teste die Empfindlichkeit am Fadenkreuz. Jede Runde wechselt die Waffe.',
    choice:'#loadout,#settings,#padSettings,#practice,#back',game:'#maps,#modes',rules:'#rules',
    players:'#panel > .row,#botControls,#players,#audience',footer:'#wait',
    groups:'#mapChoices,#modeChoices',fields:'#teams'
  },
  brickstorm:{
    base:'#setup',title:'Spielziel',goal:'Schließe Reihen und halte dein Spielfeld frei.',
    tip:'Wähle zuerst ein Spielziel. Im Battle schickst du durch mehrere volle Reihen Störreihen an die Konkurrenz.',
    choice:'#goal,#objective,#menu > header',game:'#rules,#description,#settings',rules:'#settingTips,#options',
    players:'#room',footer:'#waiting',groups:'#rules,#goal',fields:'#settings select,#options input'
  },
  cableclash:{
    title:'Arena wählen',goal:'Sammle Kabelstücke und weiche den Schlangen aus.',
    tip:'Lenke mit den Richtungstasten. Nutze freie Wege und beobachte die Ränder der gewählten Arena.',
    choice:'#maps,.instructions',game:'#settings,#rule',rules:'#arena,#extras',players:'aside header,#botSetup,#players',
    footer:'#note',fields:'#maps input,#settings select,#arena input,#extras input'
  },
  dagebaem:{
    side:'.setup-panel',goal:'Bleib als letzter Fighter im Ring.',
    tip:'Wähle deinen Fighter und probiere die Spezialattacke in der Vorschau. Im Teammodus kämpft ihr zusammen.',
    game:'#settings,.selected-fighter',rules:'#modeHelp,#controlsHelp',players:'#settings .field-label:has(+ .players),#settings .players,#fighterBots,#roomInfo',
    footer:'.start-note,#leaveRoomBtn',groups:'.mode-options,.sizes'
  },
  galopp:{
    title:'Rhythmus proben',goal:'Erreiche im Takt als Erstes das Ziel.',
    tip:'Höre dir vor dem Rennen den Takt an. Setze in den Pausen aus und springe rechtzeitig über die Hürden.',
    choice:'#listen',game:'#panel .eyebrow',rules:'#rules',players:'#panel section > .row,#botSetup,#riders,#audience',footer:'#ready'
  },
  tauziehen:{
    base:'.panel',title:'Dein Einsatz',goal:'Ziehe das rote Band bis zu eurem Pfosten.',
    tip:'Jeder einzelne Tastendruck zählt. Euer Team braucht 18 Züge Vorsprung.',
    choice:'#bindings,#invite',game:'.heading',rules:'.guide',players:'#teams,#botControls,#bot',footer:'#waiting'
  },
  jetoni:{
    base:'#body',title:'Jetoni Wars',goal:'Schiebe möglichst viele Jetonis über die Kante.',
    tip:'Wähle eine Bahn und wirf im richtigen Moment. Plane deinen Einsatz so, dass du bis zum Schluss spielen kannst.',
    choice:'#leave',game:'.settings,#timeHint,.cash-setting,#body > p',rules:'.catch-setting',
    players:'#botControls,#waiting,#manage,#practice,#training',fields:'#mins,#startCash,#rubberBand'
  },
  jetpackjumble:{
    base:'.shell',title:'Flugtraining',goal:'Fliege durch das Sortierwerk und sammle Punkte.',
    tip:'Halte die Taste zum Steigen und lasse sie zum Sinken los. Kurze Schübe helfen in engen Lücken.',
    choice:'.intro',game:'#bots > label',rules:'.intro .tip,#help',
    players:'.seats > .line:has(#count),#bots,#roster',footer:'#waiting',fields:'#repeat'
  },
  jumpprix:{
    title:'Figur wählen',goal:'Springe über Hindernisse und erreiche zuerst das Ziel.',
    tip:'Nutze die Items auf der Strecke. Halte die Sprungtaste für höhere Sprünge.',
    choice:'.choose',game:'#distance,label[for=track],#track,#trackDetail',rules:'#rules,#panel details',
    players:'#panel section > .row,#bots,#players',footer:'#waiting',fields:'#track'
  },
  kickring:{
    side:'#lobby',goal:'Schieße Tore und verteidige dein eigenes Tor.',
    tip:'Passe deine Position dem Ball an. Nach einer Grätsche brauchst du kurz Zeit, bevor du wieder eingreifen kannst.',
    game:'#roles,#lobby > div:has(> #minutes)',rules:'#lobby > div:has(> #stunMs)',
    players:'#botControls,#lobby > div:has(> #roster)',groups:'#size,#ballCount,#obstacles,#minutes,#stunMs'
  },
  motocross:{
    base:'.grid',title:'Alpenpass',goal:'Erreiche mit der kürzesten Gesamtzeit das Ziel.',
    tip:'Gib vor dem Sprung Gas. Drehe das Motorrad in der Luft und lande mit beiden Rädern auf dem Boden.',
    choice:'#bindings,#invite',game:'.grid .lc-group + .lc-group h2',rules:'.grid ol',
    players:'.grid .line,#bots,#roster',footer:'#waiting'
  },
  rtminigolf:{
    title:'Kursvorschau',goal:'Loche mit möglichst wenigen Schlägen ein.',
    tip:'Ziehe zum Zielen und lasse zum Schlagen los. Beachte die Banden und Hindernisse auf der gewählten Bahn.',
    choice:'#coast',game:'#coast .choices,#hostTools',rules:'#guide,#bindings',
    players:'.lc-card > .row,#botTools,#roster',footer:'#waiting',fields:'#tour,#contacts,#seconds'
  },
  panic:{
    base:'.shell',title:'Dein Spiel',goal:'Tausche Steine und bilde Ketten gleicher Farben.',
    tip:'Ordne mindestens drei gleichfarbige Steine in einer Reihe an. Eine Kette entsteht, wenn nachrutschende Steine direkt wieder verschwinden.',
    choice:'#guide,.settings .sound',game:'#modes,#playSettings',rules:'#balance',
    players:'.intro .line,#cpu,#names,#watch',footer:'#waiting',groups:'#modes',fields:'#speed,#gameLevel'
  },
  hoehenrausch:{
    base:'.shell',title:'Aufstieg',goal:'Springe von Plattform zu Plattform bis ganz nach oben.',
    tip:'Deine Figur springt automatisch. Lenke in der Luft und nutze Extras für den nächsten Sprung.',
    choice:'.intro',game:'#rules,#distance,#courseRow',rules:'#rules label:has(#assist,#powers,#hazards),#help',
    players:'.seats > .line:has(#count),#bots,#roster',footer:'#waiting',fields:'#seconds,#contact,#powers,#assist,#hazards,#course'
  },
  rohrkrepierer:{
    base:'.hangar',title:'Schauplatz',goal:'Triff die gegnerischen Panzer und bleibe im Spiel.',
    tip:'Richte das Rohr aus, halte zum Laden und lasse zum Feuern los. Passe deine Flugbahn dem Wind an.',
    choice:'.brief',game:'.fields',rules:'.fields label:has(#wind,#bounty,#tiebreak),#help',
    players:'.seats > .line:has(#count),#bots,#roster',footer:'#waiting',fields:'#variant,#teams,#map,#duration,#wind,#bounty,#tiebreak'
  },
  thronewars:{
    side:'#setup',goal:'Erobere die gegnerischen Burgen.',
    tip:'Sichere Rohstoffe und erforsche Verbesserungen. Bei Zeitablauf entscheiden Burgleben und angerichteter Burgschaden.',
    game:'#visionSettings,#admin',rules:'#rules,#setup > p:not(#guide),#setup > small',
    players:'#setup > .row:has(#size),#botControls,#seats,#guide',fields:'#duration,#vision'
  },
  toyboxtnt:{
    base:'aside',title:'Deine Werkbank',goal:'Sprenge dir einen Weg durch die Arena.',
    tip:'Lege Bomben und halte dir einen Fluchtweg frei. Sammle Extras aus den zerstörten Kisten.',
    choice:'#controls,#warning,#prefs',game:'#settings',rules:'#settings label:has(#switches),#guide,#help',
    players:'.bar,#botSetup,#players',footer:'#wait',fields:'#mode,#switches'
  },
  triggerfriends:{
    base:'aside',title:'Kartenvorschau',goal:'Überlebe den Kampf im gewählten Bezirk.',
    tip:'Achte auf Deckung und sammle Waffen ein. Die Karte zeigt dir die Wege durch den Bezirk.',
    choice:'#preview,#controls,#warning,#prefs',game:'#settings',rules:'#help',
    players:'.bar,#botSetup,#players',footer:'#wait',fields:'#arenaChoice'
  }
}

// Only table rules are remembered. Names, local preferences, team membership
// and bot counts must never be replayed as part of a preset.
function settings(root,definition){
  if(!definition.fields&&!definition.groups)return
  const fields=()=>definition.fields?[...root.querySelectorAll(definition.fields)]:[]
  const groups=()=>definition.groups?[...root.querySelectorAll(definition.groups)]:[]
  const fieldKey=el=>el.type==='radio'?el.name:el.id
  function read(){
    const snapshot={}
    for(const field of fields()){
      const key=fieldKey(field)
      if(!key||field.type==='radio'&&!field.checked)continue
      snapshot[key]=field.type==='checkbox'?field.checked:field.value
    }
    for(const group of groups()){
      const selected=group.querySelector('button[aria-pressed=true],button.selected,button.active')
      if(selected)snapshot[group.id||group.classList[1]]=[...group.children].indexOf(selected)
    }
    return snapshot
  }
  function apply(values){
    for(const group of groups()){
      const index=values[group.id||group.classList[1]]
      if(!Number.isInteger(index))continue
      const button=group.children[index]
      if(button?.matches('button:enabled:not([hidden],[aria-pressed=true])'))button.click()
    }
    for(const field of fields()){
      const key=fieldKey(field),value=values[key]
      if(!key||value===undefined||field.disabled)continue
      if(field.type==='radio'){
        if(!field.checked&&field.value===value)field.click()
        continue
      }
      const prop=field.type==='checkbox'?'checked':'value'
      if(field[prop]===value||typeof field[prop]!==typeof value)continue
      if(field.options&&![...field.options].some(o=>!o.disabled&&o.value===value))continue
      field[prop]=value
      field.dispatchEvent(new Event('input',{bubbles:true}))
      field.dispatchEvent(new Event('change',{bubbles:true}))
    }
  }
  return {read,apply}
}

function text(tag,content){
  const node=document.createElement(tag)
  node.textContent=content
  if(tag==='h2')node.className='lc-heading'
  else node.className='room-copy'
  return node
}

export function mountRoom(pane,id,info){
  const def=rooms[id],party=parent.PARTY
  const base=def.base?pane.querySelector(def.base):pane
  const select=selector=>selector?[...pane.querySelectorAll(selector)]:[]
  const choice=select(def.choice),game=select(def.game),rules=select(def.rules)
  const players=select(def.players),footer=select(def.footer)
  const start=pane.querySelector('.lc-start')
  const side=def.side?pane.querySelector(def.side):document.createElement('div')
  const root=def.side?side:base
  if(!def.side){
    const personal=document.createElement('div')
    personal.className='room-choice'
    personal.append(text('h2',def.title),...choice)
    if(['galopp','tauziehen','motocross','jetoni'].includes(id))personal.append(text('p',def.tip))
    for(const node of base.children)node.classList.add('room-leftover')
    base.append(personal,side)
    root.classList.add('room-split')
  }
  if(['galopp','tauziehen','jetoni','motocross','jetpackjumble'].includes(id))game.unshift(text('p',def.goal))
  if(id==='tauziehen')game.push(text('p','Team Blau gegen Team Orange · 18 Züge Vorsprung entscheiden das Duell.'))
  if(['jetoni','panic','triggerfriends','dagebaem'].includes(id))rules.unshift(text('p',def.tip))
  for(const node of [...game,...rules,...players,...footer,start])node?.classList.remove('room-leftover')
  if(id==='brickstorm')pane.querySelector('footer').hidden=true
  const controls=settings(pane,def)
  const layout={root,start,controls,refresh(update){
    const host=party.host&&!party.watching
    side.classList.toggle('room-guest',!host)
    if(host&&party.ready&&controls&&!controls.defaults){
      const initial=controls.read()
      if(Object.keys(initial).length)controls.defaults=initial
    }
    const bots=Number(root.querySelector('.lc-bot-count b')?.textContent)||0
    const humans=party.ready?.players.length||0
    const count=root.querySelector('.lc-count')?.textContent.replaceAll(' ','')
    const capacity=info.range.split('–').at(-1)
    update(host,{},count?.includes('/')?count:humans?(humans+bots)+'/'+capacity:'')
  }}
  const options=arcadeOptions[id]||battleOptions[id]||raceOptions[id]||[]
  const help=[def.tip]
  for(const [,label,tip,enLabel,enTip] of options){
    const english=document.documentElement.lang==='en'
    help.push((english?enLabel:label)+' · '+(english?enTip:tip))
  }
  const menu=roomMenu({side,game,rules,players,footer,layout,help})
  const observer=new MutationObserver(menu.refresh)
  observer.observe(side.querySelector('#room-page-2'),{childList:true,subtree:true,characterData:true})
  const count=root.querySelector('.lc-count')
  if(count)observer.observe(count,{childList:true,characterData:true,subtree:true})
  return {root,menu,dispose(){
    observer.disconnect()
    menu.dispose()
    root.classList.remove('room-split','room-menu')
  }}
}
