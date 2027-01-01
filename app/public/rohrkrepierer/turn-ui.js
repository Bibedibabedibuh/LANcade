import {HZ,LIVES,clamp} from './rules.js'
import {tr} from './recap.js'
import {presetIndex,presetNames} from './turn-settings.js'

const $=id=>document.getElementById(id)
function write(id,text){
  if($(id).textContent!==text)$(id).textContent=text
}

export function turnHelp(){
  write('turnGuide',tr('Tactical bietet 20 Sekunden und einen Schuss, Chaos zwei Schüsse in 20 Sekunden, Blitz einen in zehn. Flugzeit zählt nicht. Fahre nach dem letzten Schuss noch eine Panzerlänge oder beende den Zug vorzeitig. Bei Zeitablauf verfällt der Schuss. Die Zugleiste zeigt die Reihenfolge und die übrige Fahrstrecke. Im Team wechselt die Mannschaft nach jedem Zug.',
    'Tactical gives one shot in 20 seconds, Chaos two shots in 20 seconds and Blitz one in ten. Flight time is free. Drive one tank length after firing or end the turn early. Unused shots expire. The turn bar shows the order and remaining driving range. Teams alternate turns.'))
  write('turnGear',tr('Bei aktiver Vorbereitung kannst du zwischen Zügen heimlich zielen, die Stärke ändern und dein Teleportziel wählen. Ein Teleport pro Zug ist schussfrei. Der Schild fängt bis zum nächsten eigenen Zug 25 Schaden ab. Napalm brennt ebenso lange und verursacht bis zu 32 Brandschaden pro Panzer. Truppen kämpfen fünf Sekunden. Roulette wechselt zu jeder vollen Runde. Die Flut kostet am Rundenende 35 HP. Last Tank Standing endet mit dem letzten Panzer.',
    'With planning enabled, privately aim, change power or mark a teleport destination between turns. One teleport per turn costs no shot. The shield absorbs 25 damage until your next turn. Napalm lasts just as long and burns each tank for up to 32 damage. Troops fight for five seconds. Roulette changes every round. Flooding costs 35 HP at round end. Last Tank Standing ends with the last survivor.'))
}
export function configureTurns(settings,host,send){
  const turns=!!settings.combat
  const preset=presetIndex(settings)
  for(const key of ['turnPreset','turnRounds','turnTime','turnDrive','turnShots','turnWind','turnEscape','turnDrops','turnFlood','turnPlan','turnSlow','combat']){
    const el=$(key),prop=el.type==='checkbox'?'checked':'value'
    el.closest('label').hidden=key!=='combat'&&(!turns||key==='turnRounds'&&settings.mode===LIVES)
    el.disabled=!host
    el[prop]=key==='turnPreset'?(preset<0?3:preset):settings[key]
    el.onchange=()=>send({type:'settings',[key]:Number(el[prop])})
  }
  for(const key of ['duration','tiebreak'])$(key).closest('label').hidden=turns
  $('wind').closest('label').hidden=turns&&!settings.turnWind
  $('wind').options[0].hidden=turns&&!!settings.turnWind
  for(const node of document.querySelectorAll('[data-realtime]'))node.hidden=turns
}
export function ruleLabel(settings){
  return settings.combat?' · '+(presetNames[presetIndex(settings)]??tr('Individuell','Custom')):''
}

let rows=''
const quips=[
  ['Zeit für einen Krater!','Crater time!'],
  ['Der Berg hat angefangen.','The mountain started it.'],
  ['Bitte nicht den Mond treffen.','Please spare the moon.'],
  ['Wind ist auch nur eine Ausrede.','Blame the wind.']
]
export function turnBanner(state,t,say){
  const u=state.turn
  if(!u||t<0||u.stage!=='intro')return ''
  return state.players[u.slot].name+tr(' ist am Zug!',' is up!')+(say?'\n'+tr(...quips[(u.id-1)%quips.length]):'')
}
export function turnHud(state,me,watch,t,planning){
  const u=state.turn
  $('turnHud').hidden=!u
  $('play').classList.toggle('turns',!!u)
  if(!u)return
  const p=state.players[u.slot],mine=!watch&&p.slot===me?.slot
  const escape=u.stage==='escape',aim=u.stage==='aim'
  const seconds=Math.ceil(Math.max(0,aim||escape?u.until-t:u.remaining)/HZ)
  const running=aim||escape
  const label=escape?tr('Rückzug','Retreat'):aim?tr('Am Zug','Aiming'):u.stage==='intro'?tr('Wechsel','Next'):tr('Angriff','Attack')
  const prep=!mine&&!watch&&state.settings.turnPlan
  write('time',running?seconds+' s':'· · ·')
  write('turnRound','R '+u.number+(state.settings.mode===LIVES?'':'/'+state.settings.turnRounds))
  write('turnText',(mine?tr('DU','YOU'):p.name)+' · '+label)
  write('turnAmmo',escape?'↔':('◉ '+u.shots))
  const bar=$('tracks')
  bar.value=u.capacity?clamp(u.distance/u.capacity,0,1):1
  bar.title=tr('Fahrstrecke','Driving range')+' · '+(u.capacity?(u.distance/state.L).toFixed(1):'∞')
  bar.setAttribute('aria-label',bar.title)
  $('pass').hidden=!mine||!running||!!p.dead
  $('planView').hidden=!prep||!!me?.dead
  write('planView',planning?tr('Zuschauen','Follow'):tr('Vorzielen','Plan'))
  write('pass',tr('Zug beenden','End turn')+' · '+parent.PARTY.keys.label('rohrkrepierer','pass'))
  $('turnStatus').classList.toggle('mine',mine)
  $('turnStatus').classList.toggle('hurry',running&&seconds<=4)
  const key=[u.id,...u.order.map(i=>{const q=state.players[i];return [q.name,q.hp,q.color,q.dnf,q.out].join('/')})].join('|')
  if(key===rows)return
  rows=key
  const order=u.order.slice(u.index).concat(u.order.slice(0,u.index))
  $('turnOrder').replaceChildren(...order.map(i=>{
    const q=state.players[i],node=document.createElement('span')
    node.className=i===u.slot?'next':q.dnf||q.out?'out':''
    node.style.setProperty('--tank',q.color)
    node.title=q.name
    const name=document.createElement('b')
    name.textContent=q.bot==null?q.name:q.name.replace(/^BOT /,'')
    node.append(name,document.createTextNode(q.dnf||q.out?'×':'♥ '+q.hp))
    return node
  }))
}
