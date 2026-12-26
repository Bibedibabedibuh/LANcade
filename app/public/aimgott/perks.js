import { radiusX, radiusY } from './geometry.js'

export const MODES={
  classic:{name:'Klassisch',info:'3 Treffer pro Runde. Nur rote Scheiben.'},
  arcade:{name:'Arcade',info:'5 Punkte. Positive Power-ups und besondere Scheiben ohne Sabotage.'},
  chaos:{name:'Chaos',info:'5 Punkte. Alle Power-ups, Sabotage und besondere Scheiben.'},
  escalation:{name:'Eskalation',info:'5 Punkte. Extras erscheinen doppelt so oft.'},
  custom:{name:'Eigene Regeln',info:'Punkte und Extras selbst festlegen.'}
}
export const BUFFS=['eagle','magnet','wall']
export const ATTACKS=['smoke','flash','sway']
export const SPECIALS=['gold','skull','mystery','jackpot','bonus']
export const ITEMS={
  eagle:{name:'Adlerauge',symbol:'◎',color:'#64ffc7',info:'Die rote Scheibe wird für dich 30 % größer.'},
  magnet:{name:'Aim Bot',symbol:'⊕',color:'#62dcff',info:'Dein Fadenkreuz wird in der Nähe der roten Scheibe sanft angezogen.'},
  wall:{name:'Wallhack',symbol:'◈',color:'#b8ff65',info:'Du siehst die Kontur 0,5 Sekunden vor dem Erscheinen.'},
  smoke:{name:'Rauchgranate',symbol:'☁',color:'#c6d6ed',info:'Rauch trübt die Sicht der Gegner.'},
  flash:{name:'Blendgranate',symbol:'☀',color:'#fff8af',info:'Nach dem Aufblitzen bleibt ein heller Schleier.'},
  sway:{name:'Promillemodus',symbol:'≈',color:'#ff958a',info:'Die Sicht der Gegner schwankt leicht. Das Fadenkreuz bleibt ruhig.'},
  gold:{name:'Gold',symbol:'+2',color:'#ffcb31',points:2,info:'Ein Treffer bringt dir zwei Punkte.'},
  skull:{name:'Totenkopf',symbol:'☠',color:'#ff7588',points:-1,info:'Nicht schießen! Ein Treffer kostet dich einen Punkt.'},
  mystery:{name:'Mystery',symbol:'?',color:'#d692ff',info:'Du bekommst zufällig einen Vorteil oder einen Nachteil.'},
  jackpot:{name:'Jackpot',symbol:'+3',color:'#66baff',points:3,info:'Klein und schnell. Ein Treffer bringt drei Punkte.'},
  bonus:{name:'Bonus',symbol:'★',color:'#73fb94',info:'Du bekommst ein zufälliges positives Power-up.'}
}
export const MAX_GOAL=99
export const FREQUENCIES=[.25,.5,1,1.5,2]
export const NORMAL_RATES=Object.freeze({buffs:1,attacks:1,specials:1})
export const defaultRules=()=>({goal:5,enabled:Object.keys(ITEMS),rates:NORMAL_RATES})

export function itemDetails(kind,mode,custom){
  const {buffs,attacks}=pools(mode,custom)
  const type=kind==='mystery'?'Gemischt':ATTACKS.includes(kind)||kind==='skull'?'Debuff':'Buff'
  const randomPower=kind==='bonus'||kind==='mystery'
  const duration=BUFFS.includes(kind)||ATTACKS.includes(kind)||randomPower&&buffs.length
    ?'bis Rundenende':kind==='mystery'&&attacks.length?'sofort oder bis Rundenende':'sofort'
  return {type,duration,info:description(kind,mode,custom)}
}

export function validRates(rates){
  return rates!==null&&typeof rates==='object'&&!Array.isArray(rates)&&
    Object.keys(rates).length===Object.keys(NORMAL_RATES).length&&
    Object.keys(NORMAL_RATES).every(key=>FREQUENCIES.includes(rates[key]))
}

export function pools(mode,custom){
  const allowed=list=>mode==='custom'?list.filter(k=>custom.enabled.includes(k)):list
  return {buffs:allowed(BUFFS),attacks:mode==='arcade'?[]:allowed(ATTACKS),specials:allowed(SPECIALS)}
}

export function description(kind,mode,custom){
  const {buffs,attacks}=pools(mode,custom)
  if(kind==='bonus'&&!buffs.length)return 'Du bekommst einen Punkt.'
  if(kind==='mystery'){
    if(!buffs.length)return attacks.length?'Du bekommst 1 oder 2 Punkte oder erleidest selbst eine Sabotage.':'Du bekommst zufällig 1 oder 2 Punkte.'
    if(!attacks.length)return 'Du bekommst ein zufälliges Power-up ohne Sabotage.'
  }
  return ITEMS[kind].info
}
// A contribution stays with the side that earned it, even after a disconnect.
export function teamScores(players){
  return ['ct','t'].map(side=>{
    const team={id:side,side,name:'Team '+side.toUpperCase(),score:0,kills:0}
    for(const p of players)if(p.side===side){
      team.score+=p.score
      team.kills+=p.kills
    }
    return team
  })
}
export function effect(p,kind,now){
  const e=BUFFS.includes(kind)
    ?(p?.buff?.kind===kind?p.buff:p?.otherBuffs?.find(b=>b.kind===kind))
    :p?.debuff
  return e?.kind===kind&&now>=e.start&&now<e.until
}
export function sizeOf(t,p,now){
  if(t?.kind)return t.kind==='jackpot'?.68:1
  return effect(p,'eagle',now)?1.3:1
}
export function contains(t,point,scale){
  return t&&Math.hypot((point.x-t.x)/radiusX(t.depth),(point.y-t.y)/radiusY(t.depth))<=scale
}
