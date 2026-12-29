import {items,curses,vicePoints,pickupStat} from './items.js'

export const plantLabels={placed:'Gelegt',occupied:'Belegt',empty:'Vorrat leer',jam:'Gesperrt',blocked:'Hier nicht'}
export const englishPlantLabels={placed:'Placed',occupied:'Occupied',empty:'No bombs',jam:'Jammed',blocked:'Not here'}

export function availableBombs(s,p){
  // A returning ghost can still own bombs from before the gear reset.
  return Math.max(0,p.cap-s.bombs.filter(b=>b.owner===p.slot).length)
}

// Snapshots acknowledge input up to seq. This measures the local wait for
// the server, not ping or the outcome of an individual placement.
export const INPUT_WAIT_MS=180
export function inputDelay(){
  const queue=[]
  return {
    sent(seq,now){
      // Preserve the oldest outstanding press even under rapid direction changes.
      if(queue.length===32)queue.splice(1,1)
      queue.push({seq,at:now})
    },
    acknowledge(seq){
      while(queue.length&&queue[0].seq<=seq)queue.shift()
    },
    waiting(now){
      // Stale inputs may be rejected without an echo. Never latch a warning.
      while(queue.length&&now-queue[0].at>=2500)queue.shift()
      return queue.length>0&&now-queue[0].at>=INPUT_WAIT_MS
    },
    clear(){queue.length=0}
  }
}

// Only the latest local press owns the marker. Server snapshots can echo seq
// before the attempt has been processed and must never complete it.
export function placement(){
  let pending
  return {
    begin(s,p,seq){
      pending={seed:s.seed,round:s.round,slot:p.slot,seq}
    },
    clear(){pending=null},
    accept(m){
      if(!pending||pending.seq!==m.seq||pending.seed!==m.seed||pending.round!==m.round||
        pending.slot!==m.slot||!Object.hasOwn(plantLabels,m.result))return false
      pending=null
      return true
    }
  }
}

// Use the very same pickup for the HUD and sound. Prefer a direct pickup
// over a simultaneous magnet pickup, grouping upgrades of the same stat.
export function localPickup(s,previous,p){
  if(!p?.alive||s.phase!=='play'||previous?.phase!=='play'||s.round!==previous.round||s.seed!==previous.seed)return
  const found=s.events.filter(e=>e.kind==='take'&&e.slot===p.slot&&e.t>previous.t)
  if(found.length<2)return found[0]
  const last=found.findLast(e=>e.via==null)??found.at(-1)
  const stat=pickupStat[last.item]
  const group=found.filter(e=>stat?pickupStat[e.item]===stat:e.item===last.item)
  return {...last,before:group[0].before,after:group.at(-1).after,capped:group.every(e=>e.capped),
    count:group.length,others:found.length-group.length}
}

const names={fast:'Tempo',cap:'Bomben',range:'Reichweite',lives:'Leben'}
const effects={kick:'Kick aktiv',glove:'Schlag aktiv',remote:'Fernzünder aktiv',magnet:'Magnet aktiv',
  decoy:'Nächste getarnt',pierce:'Durchschlag',bombPass:'Bombenpass',wallPass:'Kistenpass',
  suit:'Schutz · 4 s',heart:'1 Treffer frei',time:'Zeit +5 s',roll:'Rollschuh'}
const namesEn={fast:'Speed',cap:'Bombs',range:'Range',lives:'Lives'}
const effectsEn={kick:'Kick ready',glove:'Punch ready',remote:'Remote ready',magnet:'Magnet active',
  decoy:'Next disguised',pierce:'Piercing',bombPass:'Bomb pass',wallPass:'Crate pass',
  suit:'Shield · 4 s',heart:'1 hit saved',time:'Time +5 s',roll:'Roller skate'}
const cursesEn={slow:'Slowed',rush:'Speed rush',auto:'Auto bombs',jam:'Jammed',short:'Short range',ghost:'Invisible'}
export function pickupLabel(e,english=false){
  if(e.capped)return english?'At maximum':'Maximum erreicht'
  const stat=pickupStat[e.item],points=vicePoints(e.item)
  if(stat&&e.before!=null)return (english?namesEn:names)[stat]+' '+e.before+' → '+e.after
  if(points)return '+'+points*(e.count??1)+(english?' vice points':' Lasterpunkte')
  if(e.item==='skull')return (english?cursesEn[e.curse]??'Curse':curses[e.curse]??'Fluch')+' · 6 s'
  return (english?effectsEn:effects)[e.item]??items[e.item][0]
}
