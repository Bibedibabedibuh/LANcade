import {recoveryGroups} from './pacing.js'
import {invisibleWave,waveFor,raidBoss,roles,factions,finalWave} from './rules.js'
import {combatSkin} from './reinforcements.js'
import {titanFor,titans,attackGroups} from './endgame.js'
import {bosses,traits,bossIndex,commands} from './advancement.js'
import {spriteRow} from './melee.js'

// A final champion is a single encounter, not another group in the cycle.
export function forecast(s,c){
 const result=[]
 if(s.finalBoss||s.winners)return result
 for(let n=s.wave+1;n<=s.wave+3;n++){
  const final=c.waves>0&&n>c.waves&&c.finale!==2
  if(final&&c.finale!==1)break
  const w=final?s.wave:n
  const [name,hint,role,skin,hunt]=final?finalWave:waveFor(w)
  const base=combatSkin(skin),family=factions.findIndex(g=>g.includes(base))
  const boss=final||raidBoss(w,c)
  const elite=!hunt&&w%10===9
  const crown=boss?bossIndex(w,c,role==='air'):null
  const special=final?'Endgegner':invisibleWave(w)?'Unsichtbar':role==='air'&&boss?'Luftboss':commands[crown]?'General':boss?'Boss':role==='raiser'?'Ritual':hunt?'Bonus':elite?'Elite':''
  const title=final?name:'Welle '+w+' · '+name
  const info=[title,hunt?'Bonusjagd · Kein Schaden beim Durchbruch':roles[role][1]]
  if(special==='Unsichtbar')info.push('Unsichtbar · Nur ein Wachauge deckt diese Gegner in seinem Radius auf. Bau es vor der Welle an der Route.')
  if(family===1&&role!=='shade')info.push('Resistenz gegen Eis')
  if(family===2)info.push('Resistenz gegen Feuer')
  if(role==='tank')info.push(traits.Panzer[0])
  if(elite)info.push('Elite · '+traits[['Eile','Panzer','Regeneration'][w%3]][0])
  info.push(hint)
  if(boss){
   const [leader,power,advice]=bosses[crown]
   info.push(leader+' · '+power,advice)
  }
  const fast=!final&&w===(s.nextFast??17)
  if(fast)info.push('Schnell · 150 % Lauftempo für reguläre Gegner. Sie können frühere Wellen einholen.')
  const titan=final?null:titanFor(w)
  if(titan!=null)info.push('Zusätzlicher Titan · '+titans[titan].slice(0,2).join(' · '))
  if(titan!=null)info.push('15 % weniger reguläre Gegner')
  if(titan!=null&&w>=50&&boss)info.push('Der reguläre Boss hat neben dem Titanen weniger Leben.')
  if(!final&&recoveryGroups(w))info.push('Erholung · '+recoveryGroups(w)*10+' % weniger Gruppen')
  if(!final&&w>=100)info.push(attackGroups(w)+' Gruppen in 50 s')
  result.push({w,name,role,skin,fast,special:titan!=null?'＋ Titan':fast?(boss?'Boss · 150 %':'Schnell · 150 %'):special,tip:info.join('\n')})
  if(final)break
 }
 return result
}

export function previewStrip(s,c){
 const waves=forecast(s,c)
 if(!waves.length)return ''
 const cells=waves.map(a=>{
  const row=spriteRow(a,1)
  const bg=a.skin===32?'url(art/packs/ballista.png) 75% 0/500% auto':'url(art/faces.png) '+(row%8*100/7)+'% '+(Math.floor(row/8)*100/3)+'%/800% 400%'
  const label=a.special==='Endgegner'?'Finale':a.w
  return '<div class="nextUnit"'+(a.fast?' data-fast':'')+' tabindex="0" data-tip="'+a.tip+'" aria-label="'+a.tip+'">'+
   '<i style="background:'+bg+' no-repeat #120f10"><b>'+label+'</b></i><strong>'+a.name.split(' · ')[0]+'</strong><small>'+(a.special||roles[a.role][0])+'</small></div>'
 }).join('')
 return '<h3>'+(waves.length>1?'Nächste Wellen':'Als Nächstes')+'</h3><div class="lineup">'+cells+'</div>'
}
