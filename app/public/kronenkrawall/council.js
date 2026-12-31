import {heroes,heroXp,spells,unlocked,ages} from './rules.js'
import {ability,canEquip,forge,equipment,gearFiles,manaCost,spellStats,upgrade,viable} from './magic.js'
import {profile,questStars} from './champions.js'
import {tips} from './coach.js'
import * as art from './catalog.js'

export function councilView({el,tr,tile,button,info,hint,act,wait,mode}){
 const num=n=>String(Math.round(n*100)/100).replace('.',tr(',|.'))
 function describe(k,level){
  const r=spellStats(k,level)
  const value=[()=>r.hit+' HP',()=>'+'+num(r.heal*r.pulses)+' HP',()=>tr('Stopp|Stop'),
   ()=>num(100*r.damage*r.pulses)+' %',()=>'+'+num(r.damage*100)+' % · +'+num(r.speed)+'/s',
   ()=>'−'+num(100*r.protection)+' %'][k]()
  return value+' · R '+num(r.radius)+' · '+num(r.duration)+' s'+tr(' · nach | · after ')+num(r.delay)+' s'
 }
 function details(a){
  const w=a.active
  switch(a.primary){
   case 'queen':return tr('Tarnung · +|Cloak · +')+w.flat+tr(' pro Treffer| per hit')
   case 'king':return tr('Wut · +|Rage · +')+num(100*w.damage)+' % · +'+num(w.speed)+tr(' Felder/s| tiles/s')
   case 'warden':return tr('Unverwundbar · Radius |Invulnerable · Radius ')+w.radius+tr(' · Nachwirkung | · Lingers ')+w.linger+' s'
   case 'champion':return tr('Schild · |Shield · ')+w.targets+' × '+w.hit+tr(' Schaden| damage')
   case 'prince':return tr('Kugel · |Orb · ')+w.hit+' HP · R '+w.radius+' · −'+num(100*w.slow)+' % · '+w.chill+' s'
  }
 }
 function heroCard(p,t,add,compact=false){
  if(p.hero<0)return
  const a=ability(p),active=p.boost>t
  const hero=p.champion,stats=profile(p)
  const away=hero?.back||hero?.eta>t
  const recovery=hero?.ice>t?tr('Eingefroren · |Frozen · ')+wait(hero.ice)+' s':p.rest>t?tr('Erholung · |Recovering · ')+wait(p.rest)+' s':away?
   tr(hero.back?'Rückkehr · |Returns · ':'Ankunft · |Arrives · ')+wait(hero.eta)+' s':''
  const action=recovery||(p.base[0].repair?tr('Burg wird repariert|Keep under repair'):active?tr('Aktiv · |Active · ')+wait(p.boost)+' s':
   p.skill>t?tr('Bereit in |Ready in ')+wait(p.skill)+' s':tr('Aktivieren · |Activate · ')+num(a.duration)+' s')
  const b=tile(art.heroes[p.hero],tr(heroes[p.hero])+' · '+a.level,action,()=>act('skill'),!hero||!!recovery||p.skill>t||p.base[0].repair,compact?null:p.gear>=0?details(a):tips.hero[p.hero])
  b.dataset.hero=p.hero
  b.classList.add('champion')
  add(b)
  if(compact)return
  if(hero)add(info(tr(hero.to===p.i?'Burgwache|On guard':hero.back?'Rückkehr|Returning':hero.assist?'Verbündetenwache|Allied guard':'Im Einsatz|Deployed'),hero.hp+' / '+hero.max+' HP'))
  else add(info(tr('Lebenspunkte|Health'),stats.max+' HP'))
  add(info(tr('Grundschaden|Base damage'),stats.dps+tr(' Schaden/s| DPS')))
  add(info(tr('Treffer · Reichweite|Hit · Range'),num(stats.hit)+' HP · '+num(stats.range)))
  add(info(tr('Tempo|Movement'),num(stats.speed)+tr(' Felder/s| tiles/s')))
  add(info(tr('Angriff alle|Attack every'),num(stats.interval)+' s'))
  add(hint(tr('Wähle auf der Weltkarte ein Ziel und tippe beim Marsch auf ★. Ohne Marsch bewacht dein Held die Burg. Bei 0 HP erholt er sich automatisch.|Choose a world target and tap ★ before dispatch. Your hero otherwise guards home and recovers automatically at 0 HP.')))
  if(a.level<5){
   add(info(tr('Heldenreise|Hero journey'),p.stars.length+' / '+questStars+' ★'))
   add(hint(tr(p.journeyXp?'Ziel erreicht · +60 Erfahrung.|Goal reached · +60 experience.':
    mode()==='horde'?'Halte mit deinem Helden Wache. Jede abgewehrte Welle gibt einen Stern. Drei Sterne geben 60 Erfahrung.|Guard a keep with your hero. Repel three waves for 60 experience.':
    'Neue Inseln und Angriffssterne mit Held zählen. Drei Sterne geben 60 Erfahrung.|New islands and raid stars with your hero count. Three stars grant 60 experience.')))
   if(!p.journeyXp&&mode()!=='horde')for(const [id,task] of [
    ['duel','Trupp besiegen|Defeat a squad'],['breach','Gebäude zerstören|Destroy a building'],['recover','Unter 75 % HP aktivieren|Activate below 75% HP']
   ])add(info(tr(task),p.stars.includes(id)?'★':'☆'))
  }
  add(info(tr('Erfahrung|Experience'),a.level===5?tr('Maximum|Max'):heroXp(p)+' / '+a.level*60))
  add(hint(details(a)+' · +'+a.heal+tr(' eigene HP| self HP')))
  if(a.puppet)add(info(tr('Verstärkung|Reinforcements'),a.puppet.count+' × '+tr({queen:'Bogenschütze|Archer',king:'Barbar|Barbarian',prince:'Helfer|Henchman'}[a.skin])))
  if(a.life)add(hint(tr('Lebensjuwel · Radius |Life gem · Radius ')+a.life.radius+' · +'+num(a.life.bonus*100)+' % HP · max. '+a.life.cap))
  if(p.age<3)return add(hint(tr('Ab Stadt · Ausrüstung in der Schmiede wählen.|Town unlocks equipment at the forge.')))
  if(!canEquip(p))return add(hint(tr('Eine aktive Schmiede schaltet die Ausrüstungswahl frei.|An active forge enables equipment selection.')))
  add(info(tr('Ausrüstung|Equipment'),p.gear<0?tr('Wählen|Choose'):tr(equipment[p.gear])))
  const choices=el('div','','gear')
  choices.dataset.gear=0
  if(active)add(hint(tr('Wechsel in |Change in ')+wait(p.boost)+' s'))
  equipment.forEach((name,k)=>{
   const pick=button('',()=>act('equip',{k:p.gear===k?-1:k}))
   pick.disabled=active
   pick.ariaPressed=String(p.gear===k)
   const image=el('img')
   image.src=new URL('./ui/equipment-'+gearFiles[k]+'.png',import.meta.url).href
   image.alt=''
   const effect=k?num(a.tome.duration)+tr(' s Schutz · R | s shield · R ')+a.tome.radius:
    '+'+num(100*a.vial.damage)+tr(' % Schaden · |% damage · ')+a.vial.duration+' s'
   pick.append(image,el('b',tr(name)),el('small',effect))
   choices.append(pick)
  })
  add(choices,hint(tr('Ersetzt die Hauptfähigkeit. Erneut wählen, um die Standardfähigkeit wiederherzustellen.|Replaces the main ability. Select again to restore the default.')))
 }
 function spellCards(s,p,to,add,selected,pick){
  if(!s.settings.magic)return
  add(info(tr('Zauber · |Spells · ')+manaCost+' Mana',p.spell>s.t?wait(p.spell)+' s':Math.floor(p.mana)+' / 100'))
  if(selected!=null)add(button(tr('Zielwahl abbrechen|Cancel targeting'),()=>pick(undefined)))
  const remote=p.i!==to
  if(remote&&!viable(s,p,1,to))add(hint(tr('Am Ziel müssen eigene Truppen im Einsatz sein.|Your troops must be present at this target.')))
  spells.forEach((name,k)=>{
   if(!unlocked(p,'spell',k))return
   const level=p.spellLevels[k],offer=upgrade(p,k)
   const eligible=viable(s,p,k,to)
   const b=tile(art.spells[k],tr(name),'Lv. '+level+' · '+describe(k,level),()=>pick(k),
    !eligible||p.mana<manaCost||p.spell>s.t,tips.spell[k])
   b.dataset.spell=k
   if(selected===k)b.classList.add('on')
   add(b)
   if(offer&&!remote){
    const text=tr('Stufe |Level ')+offer.level+' · '+(p.age<offer.age?tr(ages[offer.age-1]):
     !forge(p)?tr('Schmiede benötigt|Forge required'):offer.gold+' Gold · '+offer.wood+tr(' Holz| timber'))
    const up=button(text,()=>act('spellUp',{k,level}),'spell-up')
    up.disabled=!offer.ready;up.title=describe(k,offer.level)
    up.append(el('small',up.title))
    up.ariaLabel=tr(name)+' · '+text+' · '+up.title
    add(up)
   }
  })
 }
 return {heroCard,spellCards}
}
