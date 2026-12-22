import {waveFor,raidBoss,roles,factions,finalWave} from './rules.js'
import {combatSkin} from './reinforcements.js'
import {bosses,traits} from './advancement.js'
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
  const special=final?'Endgegner':boss?'Boss':hunt?'Bonus':elite?'Elite':''
  const title=final?name:'Welle '+w+' · '+name
  const info=[title,hunt?'Bonusjagd · Kein Schaden beim Durchbruch':roles[role][1]]
  if(family===1&&role!=='shade')info.push('Resistenz gegen Eis')
  if(family===2)info.push('Resistenz gegen Feuer')
  if(role==='tank')info.push(traits.Panzer[0])
  if(elite)info.push('Elite · '+traits[['Eile','Panzer','Regeneration'][w%3]][0])
  info.push(hint)
  if(boss){
   const [leader,power,advice]=bosses[(Math.max(1,Math.floor(w/c.boss))-1)%bosses.length]
   info.push(leader+' · '+power,advice)
  }
  result.push({w,name,role,skin,special,tip:info.join('\n')})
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
  return '<div class="nextUnit" tabindex="0" data-tip="'+a.tip+'" aria-label="'+a.tip+'">'+
   '<i style="background:'+bg+' no-repeat #120f10"><b>'+label+'</b></i><strong>'+a.name.split(' · ')[0]+'</strong><small>'+(a.special||roles[a.role][0])+'</small></div>'
 }).join('')
 return '<h3>'+(waves.length>1?'Nächste Wellen':'Als Nächstes')+'</h3><div class="lineup">'+cells+'</div>'
}
