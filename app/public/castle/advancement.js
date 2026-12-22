// The same thresholds and descriptions drive the simulation, bots and HUD.
export const slotLevels=[1,4,8,13,19,26]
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
export const milestones=[
 [5,'Signatur','Eine von drei Varianten für Q wählen.'],
 [10,'Segen','Einen dauerhaften Bonus wählen.'],
 [15,'Ultimative Fähigkeit','R wird freigeschaltet.'],
 [20,'Erfahrung','Die erste passive Fähigkeit erhält einen kostenlosen Rang.'],
 [30,'Legende','Eine legendäre Verstärkung wählen.'],
 [40,'Vollendung','R lädt 20 % schneller auf.'],
 [50,'Heldenlicht','Goldene Aura und +10 % Leben.'],
 [75,'Vermächtnis','R löst einen zusätzlichen Klasseneffekt aus.'],
 [100,'Meisterschaft','+10 % Angriff und Zauberkraft.']
]
export const legacies=['Schützt das Team 3 s','Feuer brennt 4 s nach','Zwei weitere Skelette','Heilt 40 % Leben','Vergiftet Ziele 6 s','Füllt das Mana aller Helden','Verstummt Gegner 6 s','Heilt alle Helden um 30 %','Übertaktet alle Türme 8 s']
export const signatures=[
 [['Klingenwall','3 s Rüstung'],['Lebensklinge','Heilt 4 % Leben pro Treffer, maximal 20 %'],['Wucht','Betäubt 0,8 s']],
 [['Inferno','Brennender Boden für 4 s'],['Feuersalve','Drei Feuerbälle zu je 45 % Schaden'],['Implosion','Zieht Gegner zum Einschlag']],
 [['Knochenarmee','Zwei weitere Skelette'],['Unheilige Rüstung','Doppelte Lebensenergie für Skelette'],['Leichenexplosion','Skelette explodieren beim Tod']],
 [['Dornenpanzer','Reflektiert während Spott 65 % Schaden'],['Kriegsherr','Verspottete Gegner verursachen 25 % weniger Schaden'],['Blutrausch','Pro Treffer +6 % Angriff bis +30 % während Spott']],
 [['Hagelsturm','Verlangsamt 4 s'],['Jagdinstinkt','+50 % Schaden gegen geschwächte Ziele unter 40 % LP'],['Giftspitzen','30 % Zusatzschaden über 3 s']],
 [['Überfluss','+40 % Heilung'],['Lebensquelle','Zusätzlich 28 Mana'],['Blätterdach','3 s Rüstung für Geheilte']],
 [['Donnerhall','Betäubt 1 s'],['Kurzschluss','Unterbricht Zauber und verstummt 3 s'],['Blitzschlag','+35 % Schaden']],
 [['Dissonanz','Stoppt Zauber für 3 s'],['Zugabe','20 Mana zurück bei einem Treffer'],['Crescendo','+40 % Schaden']],
 [['Splitterladung','Verlangsamt 5 s'],['Brandladung','Brennender Boden für 4 s'],['Durchschlag','+40 % Schaden']]
]
export const boons=[['Kraft','+16 Angriff'],['Vitalität','+120 Leben'],['Geist','+48 Mana und +24 % Zauberkraft']]
export const legends=[['Echo','Q und W laden 20 % schneller auf'],['Titan','+15 % Leben und +10 % Angriff'],['Weisheit','+20 % Zauberkraft und +3 Mana/s']]
export const choices=h=>[signatures[h.k],boons,legends]
export const available=h=>[5,10,30].findIndex((l,i)=>h.level>=l&&h.paths[i]==null)
export const bosses=[
 ['Der Knochenkönig','Erweckt nahe Gefallene alle 8 s als Skelette.','Bündelt euren Schaden in einem kurzen Angriff.'],
 ['Der Verschlinger','Sprintet und verschlingt Gefährten. Jeder Happen stärkt ihn.','Fangt ihn direkt am Portal ab.'],
 ['Der Belagerer','Bombardiert die Burg aus 410 Entfernung.','Vernichtet ihn vor dem Burghof.'],
 ['Der Herr der Finsternis','Schwärzt alles außerhalb eurer Sichtweite.','Bündelt eure Kräfte an Engpässen.']
]
export const traits={
 Panzer:['Reduziert Schaden um 25 %.','Arkane Angriffe durchdringen den Panzer.'],
 Regeneration:['Heilt sich fortlaufend.','Greift konzentriert an.'],
 Eile:['Bewegt sich 24 % schneller.','Bremsen oder betäuben.']
}
