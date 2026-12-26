import {recoveryGroups} from './pacing.js'

// Stable IDs shared by the authoritative simulation, item art and HUD.
export const artifacts=[
 ['Herz des Drachen','+30 % maximales Leben'],
 ['Krone der Verdammten','20 % Chance auf ein Skelett für 18 s bei einem Kill'],
 ['Hammer des Baumeisters','Eigene Türme greifen 20 % schneller an'],
 ['Auge des Orakels','+25 % Angriffsreichweite'],
 ['Blutklinge','15 % Lebensraub bei normalen Angriffen'],
 ['Kelch der Ewigkeit','+15 Leben und +5 Mana pro Sekunde'],
 ['Phönixfeder','Automatische Wiederkehr nach 1 s · 180 s Abklingzeit'],
 ['Siegel des Erzmagiers','20 % kürzere Abklingzeiten für Fähigkeiten'],
 ['Münze des Königs','+25 % persönliche Goldeinnahmen'],
 ['Sanduhr der Zeit','Gegner im Umkreis von 185 bewegen sich 20 % langsamer']
]
export function rollArtifact(w,titan=false,random=Math.random){
 if(w>=50&&random()<(titan?.33:.18))return Math.floor(random()*artifacts.length)
}
export const titans=[
 ['Der Steinbrecher','Halbiert körperlichen Schaden',27,'#ffb761'],
 ['Die Seelenweberin','Ruft alle 8 s zwei Diener',29,'#b88aff'],
 ['Der Weltenbrand','Hinterlässt brennenden Boden',33,'#ff572b'],
 ['Der Todbringer','Rüstung, Beschwörung, Feuer',30,'#ff427f'],
 ['Der Weltenverschlinger','Frisst bis zu sechs Verbündete und wächst',26,'#97ee56'],
 ['Der Herr des Abgrunds','Beschwört, verschlingt und hinterlässt Feuer',24,'#6bd4ff']
]
export const titanFor=w=>w>0&&w%25===0?(w/25-1)%titans.length:null
export const titanPower=m=>m.titan===3?[0,1,2][m.phase-1]:m.titan
export const titanHint=m=>titans[titanPower(m)][1]
export const wavesOfAttack=w=>w<100?10:Math.min(20,11+Math.floor((w-100)/5))
export const attackGroups=w=>Math.round(wavesOfAttack(w)*(1-recoveryGroups(w)/10))
export const hall=18
export const masteries=[
 ['Waffenmeisterschaft',3,'Turmschaden'],
 ['Verstärkte Mauern',2,'Burgleben'],
 ['Kriegskunst',3,'Heldenangriff'],
 ['Arkane Meisterschaft',3,'Zauberkraft'],
 ['Vitalität',3,'Heldenleben'],
 ['Präzisionsmechanik',1,'Turmtempo']
]
export const boost=(t,i)=>1+(t.mastery?.[i]??0)*masteries[i][1]/100
export function project(t,h,b,i,speed){
 const rank=t.mastery[i],factor=1.4**rank
 const gold=Math.round(1000*factor),stone=Math.round(20*factor),total=(60+rank*15)*100/speed
 const lock=t.castle<4?'Zitadelle erforderlich':!t.tech.every(Boolean)?'Schmiede und Akademie vollständig erforschen':
  b.project?'Forschung läuft':h.dead?'Du bist gefallen':h.gold<gold?'Zu wenig Gold':t.stone<stone?'Zu wenig Stein':''
 return {rank,gold,stone,total,lock}
}

export const highMagicWave=75,highMagicCooldown=90
// First three target another castle. The others always affect the caster's team.
export const highMagic=[
 ['Totenerweckung',240,'Erweckt bis zu 6 reguläre Gegner der letzten 12 s am Sterbeort.',169],
 ['Sonnenfinsternis',225,'Halbiert 30 s die Sichtweite, auch bei ausgeschaltetem Kriegsnebel.',192],
 ['Portalüberladung',270,'Sechs Elitekämpfer erscheinen sofort an den Portalen.',63],
 ['Goldrausch',210,'Verdoppelt die Goldförderung aller eigenen Minen für 30 s.',209],
 ['Zeitstillstand',255,'Friert alle Gegner auf deiner Karte für 5 s ein.',93],
 ['Göttliche Intervention',285,'Deine Burg ist 10 s unverwundbar.',167]
]
export function magicLock(wave,t,h,target,i){
 if(wave<highMagicWave)return 'Ab Welle '+highMagicWave
 if(t.highCD)return 'Großzauber in '+Math.ceil(t.highCD)+' s'
 if(i<3){
  if(!target?.hp||t.id===target.id||!t.competitive)return 'Gegnerische Burg wählen'
  if(h.sabotage)return 'Flüche in '+Math.ceil(h.sabotage)+' s'
  if(target.ward||target.protection)return 'Ziel geschützt'
  if(i===0&&!target.fallen)return 'Keine Gefallenen'
 }else if(i===3){
  if(t.goldCurse)return 'Goldfluch aktiv'
  if(!t.buildings.some(b=>b.k===7&&!b.time))return 'Goldmine erforderlich'
 }else if(i===5&&t.shield)return 'Burg bereits geschützt'
 return ''
}
