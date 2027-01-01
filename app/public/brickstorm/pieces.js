export const W=10,H=20,FAST_SPEED=60
export const TRAIL_MS=320,CLEAR_MS=520,OUTRO_MS=1600
export const LAND_MS=300,LOSS_MS=900
export const COMBO_FX_MS=860,PERFECT_FX_MS=1400,COUNTER_FX_MS=900
export const LOCK_MS=500,MAX_RESETS=15
export const FLOOR=14,COUNTER_MS=3000,FLIGHT_MS=1200,RESULT_MS=1200
// The low nibble is the tile type. The next bit marks a magic core.
export const CORE=16
export const BLAST_RADIUS=3,SETTLE_RADIUS=6
export const PICKUP_MS=1600
export const FEVER_MS=10000,FEVER_GOAL=3
export const CHANCE_MS=5000,COMEBACK_MS=1500,FINAL_MS=45000,RISE_INTERVAL=3000,RISE_MS=340
export const events={
  Goldrausch:'Doppelte Punkte',
  Kernschmelze:'Magische Kerne alle 3 bis 5 Steine',
  Schwerelosigkeit:'Ein Drittel Falltempo',
  Adrenalin:'Doppeltes Falltempo',
  Erdbeben:'Alle Quadrate rutschen nach unten',
  Formenwahnsinn:'Nur Sonderformen',
  Stromausfall:'Vorschau aus',
  Blitzduell:'Zuerst 4 Reihen für 1.000 Punkte'
}
export const arenas=['Neon City','Volcano Core','Frozen Peak','Deep Space','Cyber Grid','Haunted Castle','Tropical Storm','Arcade Heaven']
// Leave space to rotate the longest optional piece at spawn.
export const MAX_HANDICAP=H-5
// Index 0 is empty, 1..7 regular pieces, 8..11 optional, 12 boulder, 13 debris.
const masks=['','1111','11/11','111/010','100/111','001/111','011/110','110/011',
  '11/10','010/111/010','101/111','11111','111/101/111']
export const shapes=masks.map(mask=>{
  let cells=[]
  mask.split('/').forEach((row,y)=>[...row].forEach((v,x)=>{if(v==='1')cells.push([x,y])}))
  return Array.from({length:4},()=>{
    const w=1+Math.max(...cells.map(c=>c[0])),h=1+Math.max(...cells.map(c=>c[1]))
    const shape={cells,w,h}
    cells=cells.map(([x,y])=>[h-1-y,x])
    return shape
  })
})
export const powers={
  Bombe:'Sprengt dein Feld unter dem Schattenstein im Radius 3. Bis Radius 6 fallen einzelne Blöcke nach.',
  Müll:'Schiebt dem Ziel Störreihen unter.',
  Tausch:'Vertauscht die beiden Stapel.',
  Schild:'Wehrt innerhalb von 12 Sekunden den nächsten Angriff ab.',
  Turbo:'Beschleunigt das Ziel für 6 Sekunden.',
  Frost:'Friert das Ziel für 1,6 Sekunden ein.',
  Spiegel:'Vertauscht links und rechts für 7 Sekunden.',
  Nebel:'Verhüllt einen Teil des Zielfelds für 6 Sekunden.',
  Reinigung:'Schiebt jede eigene Reihe links zusammen.',
  Brocken:'Der nächste Stein des Ziels wird ein schwerer Rahmen.',
  Magnet:'Zieht alle eigenen Quadrate senkrecht nach unten.',
  Schwerkraft:'Zieht sofort und 10 Sekunden lang nach jedem Setzen alle Quadrate nach unten. Volle Reihen lösen Ketten aus.',
  Zeitlupe:'Halbiert dein Falltempo für 10 Sekunden.',
  Lückenbüßer:'Füllt alle vollständig eingeschlossenen Hohlräume und räumt volle Reihen ab.',
  Stromausfall:'Schaltet die Vorschau des Ziels für 8 Sekunden aus.',
  Bumerang:'Wirft den nächsten Angriff zum Absender zurück.',
  Mutation:'Verwandelt die nächsten drei Steine des Ziels in Extraformen.',
  Laser:'Löscht eine Spalte. Mit Links und Rechts zielen, mit Drop oder der Extra-Taste feuern. Esc bricht ab.',
  Dynamit:'Entfernt die drei untersten spielbaren Reihen.',
  Virus:'Lässt fünf Sekunden lang jede Sekunde ein Störquadrat fallen.',
  Jackpot:'Füllt alle freien Inventarplätze, auch diesen.',
  Zeitmaschine:'Stellt deinen Stapel von vor fünf Sekunden wieder her. Punkte, Extras und der feste Boden bleiben erhalten.',
  Meteoritenschauer:'Lässt auf jedes ungeschützte gegnerische Feld vier einzelne Störblöcke regnen.',
  Rettungsanker:'Aktivieren, um beim nächsten Überlauf die obersten fünf Reihen zu räumen.'
}
export function enabledPowers(options){
  return Object.keys(powers).filter(name=>!options.disabledPowers?.includes(name))
}
export const selfPowers=['Bombe','Schild','Reinigung','Magnet','Bumerang','Laser','Dynamit','Jackpot','Rettungsanker','Zeitmaschine','Schwerkraft','Zeitlupe','Lückenbüßer']
