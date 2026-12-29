import {concealed} from './rules.js'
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
  cigarette:['Sargnagel','100 Lasterpunkte. Die letzte vor dem Aufhören. Wie gestern.'],
  beer:['Hopfenkoma','200 Lasterpunkte. Nur noch eins, Herr Pfarrer.'],
  cannabis:['Friedhofsgras','300 Lasterpunkte. Da wächst Gras drüber. Über dich auch.'],
  whisky:['Leberkiller','400 Lasterpunkte. Deine Leber hat fristlos gekündigt.'],
  pills:['Sargkonfetti','500 Lasterpunkte. Der DJ legt auf, der Kreislauf legt sich hin.'],
  syringe:['Letzter Pieks','600 Lasterpunkte. Der Beipackzettel ist ein Nachruf.']
}
// Row order in cards-vices.webp also determines each pickup's value.
export const vices=['cigarette','beer','cannabis','whisky','pills','syringe']
export const pickupStat={speed:'fast',bomb:'cap',power:'range',full:'range',life:'lives',refill:'lives'}
export const vicePoints=id=>(vices.indexOf(id)+1)*100
export const curses={slow:'Schneckentempo',rush:'Temporausch',auto:'Dauerfeuer',jam:'Luntensperre',short:'Miniflamme',ghost:'Geist'}
export function useMode(s,p){
  if(!p?.alive)return
  if(s.bombs.some(b=>b.kicker===p.slot&&b.slide!=null))return 'stop'
  if(p.glove&&s.bombs.some(b=>!concealed(b,p.slot,s.t)&&
    Math.abs(b.k%s.w-Math.round(p.x))+Math.abs(Math.floor(b.k/s.w)-Math.round(p.y))===1))return 'glove'
  if(p.remote&&s.bombs.some(b=>b.owner===p.slot&&b.remote))return 'remote'
}
