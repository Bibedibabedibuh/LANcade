// Class order is the stable lobby ID. Skill slots are Q, W, R and two passives.
export const attacks=[
 ["Schwertbogen","Trifft das Ziel und bis zu zwei Nachbarn im kurzen Bogen vor dem Ritter. Seitliche Treffer verursachen 60 % Schaden.",0.95,"#ffdb79"],
 ["Glutkugel","Ein langsames Geschoss zerplatzt am ersten Gegner. Der kleine Spritzschaden trifft dicht stehende Nachbarn.",1.15,"#ffa26f"],
 ["Seelenfaden","Ein dunkler Faden trifft ein Ziel. Eigene Skelette bevorzugen diesen Gegner innerhalb ihres bisherigen Einsatzradius.",1.05,"#d2a0ff"],
 ["Hammerhieb","Langsamer, schwerer Treffer auf einen Gegner. Gegen ein von ihm verspottetes Ziel trifft die Wucht auch den Boden direkt dahinter.",1.4,"#ff9379"],
 ["Jagdschuss","Schneller Einzelpfeil. Mit Adlerauge wird daraus nach kurzem Stillstand ein langsamerer Schuss mit mehr Reichweite, der ein weiteres Ziel durchschlägt.",0.65,"#b6e683"],
 ["Dornenranke","Eine Ranke trifft einen Gegner. Am Trefferort bleibt für kurze Zeit eine kleine Blüte. Nur die jüngste Blüte bleibt bestehen.",1.1,"#70e1ae"],
 ["Kettenblitz","Springt vom ersten Gegner auf höchstens zwei nahe Ziele mit abnehmendem Schaden. Wirkt besonders gut bei lockeren Gruppen.",1,"#8ad6ff"],
 ["Klangscheibe","Ein Geschoss trifft einen Gegner und kehrt zur Bardin zurück. Auf dem Rückweg spendet es dem ersten berührten Helden etwas Mana, sonst der Bardin selbst.",0.9,"#f6a9dc"],
 ["Mörsergranate","Ein hoher Bogen trifft die beim Abschuss berechnete Position des Ziels. Starke Splitterwirkung, schnelle Gegner können ausweichen.",1.55,"#ffd28c"]
]
export const abilities=[
 [["Schildstoß","Stürmt auf kurzem, freiem Weg zum Gegner und unterbricht ihn. Keine Bewegung durch Hindernisse."],["Schutzruf","Ein naher Verbündeter und der Ritter erhalten kurz einen Schild. Ohne Verbündeten hält der eigene länger."],["Sonnenklinge","Eine breite Lichtbahn zieht vom Ritter in Zielrichtung. Sie verwundet Gegner und schützt Verbündete auf der Bahn."],["Parade","Der erste Frontaltreffer nach einem Zielwechsel wird abgeschwächt. Höchstens einmal alle 4 s."],["Ehrenschwur","Eine erfolgreiche Parade heilt den am stärksten verletzten nahen Helden, auch den Ritter selbst."]],
 [["Feuerball","Feuert einen großen, am ersten Feind explodierenden Ball in Zielrichtung."],["Eisnova","Friert Gegner am gewählten Ort kurz ein. Gewöhnliche Glutkugeln brechen das Eis nicht."],["Meteor","Ein schwerer Einschlag nach gut sichtbarer Verzögerung. Löst ebenfalls Temperaturschock aus."],["Temperaturschock","Feuer auf gefrorene Ziele zersplittert das Eis für Zusatzschaden. Die restliche Fessel endet."],["Arkaner Fluss","Der erste Temperaturschock pro Zauber gibt Mana zurück."]],
 [["Knochenruf","Ruft immer ein Skelett. Ist ein Haufen am Ziel, verbraucht der Zauber ihn für ein zweites. Maximal vier reguläre Skelette."],["Leichenexplosion","Sprengt den nächsten Haufen am Ziel. Ohne Haufen platzt eine schwächere Seelenkugel. Der Anteil aus Gegner-LP hat eine feste Obergrenze."],["Totenheer","Ruft vorübergehend vier zusätzliche Krieger, auch ohne Leichen. Stirbt der Meister, fallen alle Diener."],["Totenrecht","Nahe gefallene Bodengegner hinterlassen für 8 s einen nutzbaren Knochenhaufen. Maximal drei je Held. Keine Haufen aus Dienern."],["Blutpakt","Stirbt ein eigenes Skelett, erhält der Meister etwas Leben. Gleichzeitige Verluste heilen nur einmal."]],
 [["Spott","Zwingt nahe Gegner zum Angriff und schwächt ihre Treffer. Bosse werden nur kurz gebunden."],["Erdbeben","Ein Stampfer unterbricht Angriffe in unmittelbarer Nähe. Die Gegner bleiben an Ort und Stelle."],["Bollwerk","Verankert den Krieger für wenige Sekunden. Eingehender Schaden wird stark reduziert. Zum Ende folgt ein Gegenstoß, dessen Stärke mit den abgefangenen Treffern bis zu einer Obergrenze wächst."],["Eisenhaut","Nach 0,5 s Stillstand erhältst du Rüstung und erleidest zusätzlich 15 % weniger Fernkampfschaden. Bewegung beendet den Schutz."],["Vergeltung","Geblockte Nahkampftreffer werfen einen Teil des Schadens an den Angreifer zurück."]],
 [["Fesselschuss","Fixiert ein einzelnes Ziel kurz auf der Schusslinie."],["Giftfalle","Legt eine sichtbare Falle. Der erste Bodengegner löst eine kurze Giftspur aus. Eine aktive Falle je Held."],["Meisterschuss","Ein präziser Pfeil durchschlägt eine lange Reihe und verliert mit jedem weiteren Treffer Schaden."],["Adlerauge","Nach kurzem Stillstand geht der Waldläufer automatisch in Schützenstellung. Bewegung löst sie sofort."],["Jagdinstinkt","Der erste Treffer gegen ein bereits schwer verletztes Ziel verursacht Zusatzschaden. Pro Gegner nur einmal."]],
 [["Wurzelgriff","Hält Bodengegner in einem kleinen Bereich fest. Gegner können weiter angreifen."],["Blütensegen","Lässt die Blüte für eine Gruppenheilung aufbrechen. Ohne Blüte wirkt der Segen beim Druiden."],["Weltenbaum","Ein zeitlich begrenzter Baum heilt die Umgebung und schlägt mit Wurzeln nach Gegnern. Er versperrt den Weg nicht."],["Wildwuchs","Die Blüte heilt bei ihrer Entstehung den am stärksten verletzten Verbündeten in Reichweite, auch den Druiden selbst."],["Lebenskreislauf","Ein durch Wurzeln gebundener Gegner lässt beim Tod die Blüte nochmals heilen. Höchstens einmal pro Wurzelgriff."]],
 [["Donnerkeil","Sofortiger Blitz auf ein Ziel. Unterbricht einen laufenden Zauber oder Spezialangriff."],["Stille","Legt ein kurzes Schweigefeld auf einen Bereich. Verhindert dort neue Zauber, beendet bereits laufende nicht."],["Windhose","Eine schmale Böe zieht über den Weg und schiebt Bodengegner ein Stück zurück. Flieger werden kurz gebremst."],["Leitfähigkeit","Blitzsprünge bevorzugen gerade zaubernde Gegner, danach Heiler und Beschwörer."],["Sturmauge","Ein erfolgreicher Abbruch verkürzt die nächste Abklingzeit von Donnerkeil. Höchstens einmal pro Einsatz."]],
 [["Klangwelle","Ein kurzer Schallkegel bremst die vorderste Reihe."],["Harfenlied","Stellt den nahen Helden Mana wieder her und verkürzt laufende Abklingzeiten von Q und W um einen festen Betrag. Das Harfenlied selbst und R sind ausgeschlossen."],["Kriegstrommel","Verbündete Helden und ihre Diener greifen kurz schneller an. Die Bardin profitiert immer selbst."],["Resonanz","Wenn die Scheibe einen anderen Helden versorgt, erhält die Bardin ebenfalls einen kleinen Manaanteil."],["Nachklang","Nach einem Lied löst die nächste zurückkehrende Scheibe eine kleine Heilung aus. Heilst du andere, erhältst du 35 % der Heilung mit. Einmalig, nicht stapelbar."]],
 [["Sprengsatz","Eine Ladung explodiert nach kurzer Lunte an der gewählten Stelle. Besonders wirksam gegen Panzer."],["Überladung","Wähle einen befreundeten Angriffsturm für einen kurzen Temposchub. Ohne Turm lässt sich der eigene Mörser überladen."],["Feldgeschütz","Stellt vorübergehend ein Geschütz auf freiem Boden auf. Es schießt selbstständig in Blickrichtung vom Helden zum Aufstellort, blockiert aber keinen Weg."],["Feinschliff","Der nächstgelegene eigene Angriffsturm schießt etwas schneller. Eine kleine Zahnradeinfassung zeigt den Turm."],["Zündmeister","Ein Treffer der Granate auf ein bereits verlangsamtes Ziel verkürzt die Abklingzeit des Sprengsatzes. Einmal je Granate."]]
]
export const paths=[
 [[["Durchbruch","Schildstoß schiebt das Ziel ein Stück zurück."],["Rettung","Schildstoß darf auch zu Verbündeten springen und schützt sie dort."]],[["Morgenrot","Die Lichtbahn heilt beim ersten Kontakt."],["Nachhut","Die Bahn kehrt zurück und trifft nochmals schwächer."]]],
 [[["Feuerteppich","Der Feuerball hinterlässt kurz brennenden Boden."],["Brandlanze","Durchschlägt die erste Reihe und explodiert am gewählten Punkt."]],[["Komet","Schnellerer Einschlag mit kleinem, starkem Kern."],["Schauer","Drei schwächere Einschläge nacheinander entlang des Weges."]]],
 [[["Knochenschild","Das zusätzliche Skelett trägt einen Schild und bindet Gegner."],["Knochenbogen","Das zusätzliche Skelett wird zum Fernkämpfer."]],[["Gruftwache","Das Heer bleibt am Zielort und schützt dort die Stellung."],["Todesmarsch","Das Heer folgt dem Meister und stürmt auf sein Ziel zu."]]],
 [[["Herausforderung","Kleinerer Bereich, längere Bindung."],["Schlachtruf","Größerer Bereich, kürzere Bindung."]],[["Eiserner Stand","Bollwerk heilt nach dem Gegenstoß abhängig von abgefangenen Treffern."],["Brecher","Der Gegenstoß läuft zusätzlich nach vorne durch die Reihe."]]],
 [[["Widerhaken","Der Fesselschuss schwächt die Rüstung des Hauptziels."],["Fangseil","Ein naher zweiter Gegner wird kürzer mitgefesselt."]],[["Königsjäger","Der erste Treffer des Meisterschusses ist stärker, danach endet der Pfeil."],["Waldschneise","Der Schaden fällt pro durchschlagenem Ziel langsamer ab."]]],
 [[["Dornen","Gebundene Ziele erleiden Schaden, solange die Wurzeln halten."],["Keimling","Wurzelgriff setzt die Blüte gezielt an den gewählten Ort."]],[["Schutzkrone","Der Baum schützt Verbündete bei niedrigen LP mit einem einmaligen Schild."],["Wurzelwacht","Der Baum hält in regelmäßigen Abständen den vordersten Gegner kurz fest."]]],
 [[["Kurzschluss","Ein gelungener Abbruch lässt einen Blitz auf den nächsten Zaubernden überspringen."],["Donnerdruck","Ist das Ziel nicht am Zaubern, wird es kurz betäubt."]],[["Gegenwind","Die Windhose bleibt an der gewählten Stelle und bremst nachfolgende Gegner."],["Rückenwind","Verbündete in der Schneise erhalten kurz Angriffstempo."]]],
 [[["Dissonanz","Die Klangwelle senkt kurz den Angriffsschaden getroffener Gegner."],["Tanzschritt","Verbündete im Kegel erhalten Lauftempo."]],[["Zugabe","Nach Ende der Trommel wird das nächste Q jedes betroffenen Helden einmal schwächer wiederholt. Keine weiteren Wiederholungen."],["Marschlied","Die Trommel wirkt kürzer, unterstützt aber zusätzlich nahe Angriffstürme im Umkreis."]]],
 [[["Splitterladung","Die Explosion hinterlässt kurz verlangsamende Splitter."],["Hohlladung","Kleinerer Radius, stärkerer Treffer gegen Panzer und Belagerer."]],[["Salvengeschütz","Das Geschütz feuert kurze, breite Salven gegen Gruppen."],["Belagerungskanone","Das Geschütz feuert langsam und bevorzugt schwere Ziele."]]]
]
export const pathLevels=[4,16]
export const masteryLevel=[20,25]
export const pathSkill=[0,2]
export const changeRadius=165
export const canChange=(h,end,i)=>!h.dead&&h.hp>0&&h.paths[i]!=null&&!h.changed?.[i]&&Math.hypot(h.x-end.x,h.y-end.y)<=changeRadius
export const skillLevels=[2,5,10,3,7]
export const skillOrder=[0,3,1,4,2]
export const activeSkills=[0,1,2],passives=[3,4],hotkeys=['Q','W','R','','']
export const maxLevel=30
export const skillRank=(level,i)=>level<skillLevels[i]?0:1+Math.floor((level-skillLevels[i])/(i===2?5:4))
// Relative weights for each class. Automatic distribution for bots.
const growth=[[4,4,2],[2,2,6],[3,3,4],[3,6,1],[6,2,2],[3,3,4],[3,2,5],[4,2,4],[4,3,3]]
export function develop(h){
 const [p,v]=growth[h.k],n=3*(h.level-1)
 const power=Math.round(n*p/10),vital=Math.round(n*v/10)
 h.attr=[power,vital,n-power-vital]
 h.skills=skillLevels.map((_,i)=>skillRank(h.level,i))
}
export const recharge=[
 [6,12,42],[5,11,45],[6,7,48],[8,10,46],[5,10,39],[7,10,52],[4,12,41],[6,14,50],[6,12,48]
]
export const mana=[18,28,65]
export const aimed=(k,i)=>['101','111','111','000','111','101','111','100','111'][k][i]==='1'
export const radius=(k,i)=>[[54,200,40],[92,122,142],[110,105,100],[168,153,173],[55,85,23],[104,165,185],[50,125,72],[159,224,0],[104,76,165]][k][i]
export const spellGrowth=k=>[.115,.19,.16,.1,.115,.17,.19,.16,.15][k]
export const spellStrength=(h,rank)=>h.spell*(1+.54*(rank-1))
export const signatures=paths.map(p=>p[0])
export const rankLimit=skillLevels.map((_,i)=>skillRank(maxLevel,i))
// Only new levels grant points. Ranks and attributes earned before a
// reconnect or a change of controller stay with their owner.
export function levelUp(h){
 h.points=(h.points??0)+3
 if(h.level>=3)h.talents=(h.talents??0)+1
 skillLevels.forEach((start,i)=>{
  if(h.level>=start&&!h.skills[i])h.skills[i]=1
 })
}
export function rankCap(h,i){
 return h.level<skillLevels[i]?0:Math.min(rankLimit[i],2+Math.floor((h.level-skillLevels[i])/(i===2?4:3)))
}
export function train(h,type,i){
 if(h.dead||h.hp<=0)return 'Held gefallen'
 if(!Number.isInteger(i)||i<0)return 'Ungültige Auswahl'
 if(type==='attr'){
  if(i>=3||!(h.points>0))return 'Kein Attributpunkt verfügbar'
  h.attr[i]++;h.points--
 }else{
  if(i>=skillLevels.length||!(h.talents>0)||!h.skills[i]||h.skills[i]>=rankCap(h,i))return 'Rang nicht verfügbar'
  h.skills[i]++;h.talents--
 }
}
export const ranksText=(h,i)=>h.skills[i]?'Rang '+h.skills[i]+' · '+abilities[h.k][i][1]:'Ab Stufe '+skillLevels[i]
