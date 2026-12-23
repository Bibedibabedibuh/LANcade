// The same catalogue drives drops, the in-game guide, pickup feedback and HUD.
export const items={
  bomb:['Doppellunte','Eine Bombe mehr, bis zu drei.'],
  power:['Flamme','Ein Feld mehr Reichweite, bis zu vier.'],
  speed:['Flitzschuh','8 % mehr Tempo, zwei Stufen.'],
  full:['Feuersturm','Sofort maximale Reichweite.'],
  kick:['Kickender Schuh','Gegen eine Bombe laufen und sie bis zum Hindernis kicken. Mit Extra stoppen.'],
  glove:['Boxhandschuh','Mit Extra eine benachbarte Bombe über Deckung schlagen.'],
  remote:['Fernzünder','Eigene Funkbomben leuchten türkis. Mit Extra der Reihe nach zünden.'],
  magnet:['Magnet','Zieht Extras über bis zu zwei freie Felder an. Lässt Totenköpfe liegen.'],
  decoy:['Mogelpackung','Die nächste Bombe tarnt sich als Extra. Sie hat eine normale Zündschnur.'],
  pierce:['Durchschlag','Eigene Flammen durchdringen Kisten. Pfeiler halten.'],
  bombPass:['Bombenpass','Durch Bomben laufen. Ersetzt den Kickenden Schuh und den Rollschuh.'],
  wallPass:['Kistenpass','Durch Kisten gehen. Im Holz kannst du keine Bombe legen.'],
  suit:['Panzer','Vier Sekunden Schutz vor Feuer.'],
  heart:['Herz','Fängt einen Treffer ab.'],
  life:['Extraleben','Jedes kreisende Holzherz gibt dir einen Wiedereinstieg. Maximal zwei.'],
  refill:['Feuerlöscher','Füllt beide Extraleben auf.'],
  time:['Zugabe','Einmal pro Durchgang fünf Sekunden mehr vor dem Finale.'],
  mystery:['Wundertüte','Gibt ein zufälliges Extra.'],
  skull:['Fluch','Sechs Sekunden Pech. Bei Berührung ansteckend.'],
  roll:['Rollschuh','Mit dem Kickenden Schuh rollt die nächste Bombe höchstens vier Felder.'],
  rice:['Reisbällchen','100 Naschpunkte.'],
  kendama:['Kugelspiel','200 Naschpunkte.'],
  cake:['Torte','300 Naschpunkte.'],
  ice:['Softeis','400 Naschpunkte.'],
  apple:['Apfel','500 Naschpunkte.'],
  pop:['Eis am Stiel','600 Naschpunkte.']
}
export const sweets=['rice','kendama','cake','ice','apple','pop']
export const curses={slow:'Schneckentempo',rush:'Temporausch',auto:'Dauerfeuer',jam:'Luntensperre',short:'Miniflamme',ghost:'Geist'}
export function useMode(s,p){
  if(!p?.alive)return
  if(s.bombs.some(b=>b.kicker===p.slot&&b.slide!=null))return 'stop'
  if(p.glove&&s.bombs.some(b=>Math.abs(b.k%s.w-Math.round(p.x))+Math.abs(Math.floor(b.k/s.w)-Math.round(p.y))===1))return 'glove'
  if(p.remote&&s.bombs.some(b=>b.owner===p.slot&&b.remote))return 'remote'
}
