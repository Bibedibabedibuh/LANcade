import {costs,DRIVE_TICKS} from './rules.js'
import {powerOrder,hasAbilities,planAbility,scanTicks,pulseLimit} from './abilities.js'

const names=[['Schild','Shield'],['Scanner','Scanner'],['Stabilisator','Stabilizer'],['Impuls','Pulse'],['Drohne','Drone'],['Overdrive','Overdrive'],['Warp Drive','Warp Drive']]
export const abilityName=(i,tr)=>tr(...names[i])
const duration=scanTicks/60
const effects=[
  ['Fängt einen Treffer ab','Absorbs one hit'],
  ['Markiert die Zielspur für '+duration+' s','Marks the target lane for '+duration+' s'],
  ['Blockt Impuls oder Drohne','Blocks a pulse or drone'],
  ['Entzieht dem Ziel bis zu '+pulseLimit+' Energie','Drains up to '+pulseLimit+' enemy energy'],
  ['Greift die gegnerische Spur an','Attacks an opponent’s lane'],
  ['4 s lang +25 % Tempo','+25% speed for 4 s'],
  ['Bis zu 60 m vorspringen','Warp up to 60 m ahead']
]
const details=[
  ['Lädt einen verbrauchten Schild wieder auf. Er fängt einen Treffer ab, schützt aber nicht vor Schluchten.',
   'Restores a spent shield. It absorbs one hit but cannot save you from a gap.'],
  ['Markiert die Zielspur für '+duration+' Sekunden mit zwei hellblauen Linien. Springen und Absenken bleiben nötig.',
   'Two light blue lines mark the target lane for '+duration+' seconds. You still need to jump and duck.'],
  ['Bei einer Angriffswarnung auswählen und vor Ablauf des Countdowns einsetzen. Blockt einen Impuls oder eine Drohne.',
   'Select and use during an attack warning before the countdown ends. Blocks one pulse or drone.'],
  ['Entzieht einem Gegner bis zu '+pulseLimit+' Energie. Deine eigene Energie steigt dadurch nicht.',
   'Removes up to '+pulseLimit+' energy from an opponent. You do not receive that energy.'],
  ['Greift die aktuelle Spur eines Gegners an. Bei einer Drohnenwarnung die Spur wechseln oder den Stabilisator einsetzen.',
   'Targets an opponent’s current lane. Dodge an incoming drone by changing lanes or use the stabilizer.'],
  ['Vier Sekunden lang 25 % schneller. Weiche weiter aus und springe wie gewohnt.','Fly 25% faster for four seconds. Keep dodging and jumping.'],
  ['Springt 24 bis 60 m zu einer sicheren Landestelle. Auf gerader Spur einsetzen. Übersprungene Zellen und Tore zählen nicht.','Jump 24–60 m to a safe landing. Use while flying level in one lane. Skipped cells and gates do not count.']
]
const labels={
  level:['Gerade fliegen','Fly level'],recover:['Kurz warten','Wait a moment'],
  incoming:['Drohne im Anflug','Incoming drone'],landing:['Kein Landeplatz','No landing zone'],
  shield:['Aktiv','Active'],idle:['Kein Angriff','No attack'],duel:['Im Duell gesperrt','Duel lock'],
  protected:['Startschutz','Start protection'],section:['Abschnitt gesperrt','Section locked'],
  ending:['Angriffe beendet','Attacks closed'],target:['Kein Ziel','No target'],
  unsafe:['Ziel ohne Ausweg','No escape for target'],ready:['Bereit','Ready'],mode:['Gesperrt','Locked']
}

export function powerHelp(root,mode,tr){
  const enabled=hasAbilities(mode,false),solo=mode==='solo'
  const signature=mode+'|'+document.documentElement.lang
  if(root.dataset.signature===signature)return
  root.dataset.signature=signature
  root.replaceChildren()
  function add(tag,content,parent=root){
    const node=document.createElement(tag)
    node.textContent=content
    parent.append(node)
    return node
  }
  if(!enabled){
    add('p',mode==='pure'?tr('In Pure Skill hast du einen Schild für einen Treffer. Du kannst ihn nicht nachladen.',
      'In Pure Skill your shield absorbs one hit. You cannot recharge it.'):
      tr('In Hardcore fliegst du ohne Schild und ohne Fähigkeiten.','Hardcore has no shield or abilities.'))
    add('p',tr('Ohne Energiezellen kannst du weder Scanner noch weitere Fähigkeiten aktivieren. Energiezellen gibt es in Last Pilot Standing und Endless Solo.','Without energy cells you cannot activate the scanner or other abilities. Energy cells appear in Last Pilot Standing and Endless Solo.'))
    return
  }
  add('p',tr('Fliege durch die Zellen, um bis zu 100 Energie zu speichern. Hohe Zellen erreichst du nur im Sprung.',
    'Fly through cells to store up to 100 energy. Jump to reach raised cells.'))
  root.prepend(add('h4',tr('Energiequellen','Energy sources')))
  const row=add('div','')
  row.className='vf-cell-key'
  for(const [index,value] of [2,5,10].entries()){
    const item=add('span',tr(['Grün','Violett','Gold'][index],['Green','Purple','Gold'][index])+' +'+value,row)
    item.dataset.cell=value
  }
  add('p',tr('Ein knappes Manöver bringt 2 Energie, ein perfekter Sektor 5.','A close pass earns 2 energy and a perfect sector earns 5.'))
  add('h4',tr('Fähigkeiten','Abilities'))
  add('p',tr('Du startest mit Schild. Wähle bei 35 Energie den Scanner und aktiviere ihn. Der Strich im Energiebalken zeigt die Kosten. Nur ein erfolgreicher Einsatz verbraucht Energie.',
    'You start with a shield. At 35 energy, select and activate the scanner. The mark on the energy bar shows the cost. Only a successful activation spends energy.'))
  const list=add('dl','')
  for(const i of powerOrder(mode)){
    add('dt',abilityName(i,tr)+' · '+costs[i]+tr(' Energie',' energy'),list)
    add('dd',tr(...details[i]),list)
  }
  if(!solo)add('p',tr('Auf Gabelungen, in Ereignisabschnitten und im Startschutz sind Angriffe gesperrt. Angriffe wählen automatisch ein zulässiges Ziel mit möglichst viel Energie. Im Finalduell kannst du Scanner, Overdrive und Warp Drive einsetzen.',
    'Attacks are disabled on forks, during events and under start protection. Attacks automatically target an eligible opponent with the most energy. The scanner, Overdrive and Warp Drive are available in the final duel.'))
}

// Derive hints from confirmed changes only. Do not count unspent overflow
// as new energy, or repeat the cue on a camera change or reconnection.
export function powerReadout(){
  let lastState,reason,until=0,message='',tone=''
  function update(s,p,old,track,tr){
    lastState=s
    if(!old){message='';until=0}
    if(!p||p.exit!=null||s.closing!=null||!hasAbilities(s.settings.mode,s.sudden))return
    const g={t:s.tick,r:s.settings,duel:s.duel,players:s.players,cursor:s.cursor||0,track}
    reason=planAbility(g,p).reason
    if(!old)return
    const earned=p.total-old.total
    let cue=''
    let color='used'
    if(p.warp&&p.warp.at!==old.warp?.at)cue='Warp +'+Math.round(p.warp.distance)+' m'
    else if(p.overAt!=null&&p.overAt!==old.overAt)cue='Overdrive +25 %'
    else if(p.shield>old.shield)cue=tr('Schild geladen','Shield restored')
    else if(p.scan>old.scan)cue=tr('Scanner aktiv','Scanner on')
    else if(p.attacks>old.attacks)cue=tr('Angriff gestartet','Attack launched')
    else if(p.blocks>old.blocks)cue=tr('Angriff abgewehrt','Attack blocked')
    else if(earned>0){
      const gain=Math.min(earned,100-old.energy)
      color='gain'
      const source=p.perfect>old.perfect?tr('Perfekt','Perfect'):p.near>old.near?tr('Knapp','Close'):tr('Zelle','Cell')
      cue=gain?source+' +'+gain+tr(' Energie',' energy'):tr('Speicher voll','Energy full')
    }
    if(cue){until=s.tick+72;message=cue;tone=color}
  }
  function draw(s,t,p,track,key,tr,text,$,show){
    const panel=$('powerPanel'),meter=$('energyPanel')
    if(!show){
      if(panel.dataset.state){
        delete panel.dataset.state;delete meter.dataset.state
        $('costMark').hidden=true
        text('purpose','');text('powerState','');text('gain','')
      }
      return
    }
    if(lastState!==s)update(s,s.players.find(q=>q.id===p.id)||p,null,track,tr)
    const a=p.ability,cost=costs[a]
    const ready=reason==='ready'&&t>=0
    const active=reason==='driving'||reason==='scanning'||reason==='shield'
    const state=ready?'ready':active?'active':'wait'
    if(panel.dataset.state!==state)panel.dataset.state=meter.dataset.state=state
    const mark=$('costMark')
    if(mark.hidden)mark.hidden=false
    if(mark.style.left!==cost+'%')mark.style.left=cost+'%'
    const lock=reason==='energy'?tr('Noch ','Need ')+(cost-p.energy)+tr(' nötig',' more'):
      reason==='driving'?'Overdrive '+Math.max(1,Math.ceil((p.overAt+DRIVE_TICKS-t)/60))+' s':
      reason==='scanning'?tr('Aktiv ','Active ')+Math.max(1,Math.ceil((p.scan-t)/60))+' s':tr(...labels[reason])
    text('ability',abilityName(a,tr)+' · '+cost+' ⚡')
    text('powerState',lock)
    text('purpose',tr(...effects[a]))
    const gain=t<until?message:!p.total?tr('Zellen laden Energie','Cells add energy'):
      p.scan>t?'Scanner '+Math.ceil((p.scan-t)/60)+' s':a===0&&p.shield?key('cycle')+' → Scanner · '+costs[1]:''
    text('gain',gain)
    const style=t<until?tone:'hint'
    if($('gain').className!==style)$('gain').className=style
  }
  return {update,draw}
}
