// The same thresholds and descriptions drive the simulation, bots and HUD.
export const slotLevels=[1,3,6,10,15,20]
export const capacity=h=>slotLevels.filter(level=>h.level>=level).length
export const freeSlot=h=>h.bag.findIndex((v,i)=>v===null&&i<capacity(h))
export const rescue=[
 ['Königsgarde','Vier Burgwächter halten 30 s die Stellung.'],
 ['Letztes Bollwerk','Die Burg erleidet 15 s keinen Schaden.'],
 ['Kriegsruf','Helden und Türme greifen 15 s um 50 % schneller an.'],
 ['Nova','Energieexplosion im Umkreis von 340. Trifft auch Flieger.']
]
export const prizes=[
 ['Schwert','+20 Angriff'],['Amulett','+15 % Zauberkraft'],['Kriegskasse','+250 Gold']
]
import {pathLevels,paths} from './hero-kit.js'
export {pathLevels,signatures} from './hero-kit.js'
export const milestones=[
 [4,'Technik','Eine von zwei Varianten für Q wählen.'],
 [10,'Ultimative Fähigkeit','R wird freigeschaltet.'],
 [16,'Vollendung','Eine von zwei Varianten für R wählen.'],
 [20,'Verstärkung Q','Gewählte Variante von Q wird stärker.'],
 [25,'Verstärkung R','Gewählte Variante von R wird stärker.'],
 [30,'Meisterschaft','+10 % Angriff und Zauberkraft.']
]
export const choices=h=>paths[h.k]
export const available=h=>pathLevels.findIndex((l,i)=>h.level>=l&&h.paths[i]==null)
export const commandRadius=220
export const broodQueen=6,ashenLord=7,stormLord=8
const groundCommands={
 4:{title:'Sturmgeneral',color:'#ff9d46',effect:'+25 % Angriffsschaden',advice:'Tötet den General, bevor die Truppen das Tor erreichen.'},
 5:{title:'Schildgeneral',color:'#69cfff',effect:'−20 % erlittener Schaden',advice:'Greift zuerst den General an. Sein Schild schützt ihn selbst nicht.'}
}
export const commands={...groundCommands,[stormLord]:{color:'#ae9cff',effect:'+30 % Flugtempo'}}
export const bosses=[
 ['Der Knochenkönig','Erweckt nahe Gefallene alle 8 s als Skelette.','Bündelt euren Schaden in einem kurzen Angriff.'],
 ['Der Verschlinger','Sprintet und verschlingt Gefährten. Jeder Happen stärkt ihn.','Fangt ihn direkt am Portal ab.'],
 ['Der Belagerer','Bombardiert die Burg aus 410 Entfernung.','Vernichtet ihn vor dem Burghof.'],
 ['Der Herr der Finsternis','Schwärzt alles außerhalb eurer Sichtweite.','Bündelt eure Kräfte an Engpässen.'],
 ...Object.values(groundCommands).map(a=>[a.title,'Aura für nahe Truppen (Radius '+commandRadius+') · '+a.effect+'.',a.advice]),
 ['Drachenmutter','Ruft alle 8 s zwei kleine Wyvern.','Fangt die Mutter früh ab, bevor der Schwarm wächst.'],
 ['Aschenfürst','Hinterlässt brennende Flächen für 5 s.','Bleibt mit dem Helden neben der Flugroute.'],
 ['Sturmfürst','Nahe Flieger bewegen sich 30 % schneller (Radius '+commandRadius+').','Betäubt den Fürsten oder bringt ihn zum Schweigen.']
]
// Keep the six ground bosses on their own rotation, including the ground finale.
export const airBossCycle=w=>Math.floor((w-44+60)/20)%3
export function bossIndex(w,c,air=false){
 if(air)return [broodQueen,ashenLord,stormLord][airBossCycle(w)]
 return (Math.max(1,Math.floor(w/c.boss))-1)%6
}
export const traits={
 Panzer:['Reduziert Schaden um 25 %.','Arkane Angriffe durchdringen den Panzer.'],
 Regeneration:['Heilt sich fortlaufend.','Greift konzentriert an.'],
 Eile:['Bewegt sich 24 % schneller.','Bremsen oder betäuben.']
}
