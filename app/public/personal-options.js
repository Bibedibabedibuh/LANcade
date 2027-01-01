// CSS and renderers share the option keys. Values never enter room presets.
import {historicalNames,racePortraits} from './galopp/portraits.js'
import {kickringPortraits} from './kickring/portraits.js'
const select=(key,label,choices)=>({key,label,choices,initial:0})
const flag=(key,label,initial=true)=>({key,label,initial})
const range=(key,label,min,max,initial,step=5)=>({key,label,min,max,initial,step})
const cards=(key,label,choices)=>({...select(key,label,choices),cards:true})
const mark=flag('mark','Eigene Figur hervorheben|Highlight my character')
const names=flag('names','Spielernamen anzeigen|Show player names')
const grid=select('grid','Spielfeldraster|Grid',['Dezent|Subtle','Kontrastreich|Bold','Aus|Off'])
const symbols=flag('symbols','Farben durch Symbole ergänzen|Add symbols to colours',false)
const opacity=range('opacity','Deckkraft der anderen|Other players’ opacity',25,100,95)
const camera=range('camera','Kameradistanz|Camera distance',85,120,100)
const scroll=range('scroll','Kamerageschwindigkeit|Camera speed',50,175,100)
const map=select('map','Minikarte|Minimap',['Standard|Default','Klein|Small','Groß|Large'])
const aim=[
 select('sight','Fadenkreuz|Crosshair',['Kreuz|Cross','Kreis|Ring','Punkt|Dot']),
 select('ink','Farbe|Colour',['Grün|Green','Weiß|White','Cyan','Gelb|Yellow','Pink']),
 range('scale','Größe|Size',60,180,100,10),flag('outline','Kontur|Outline')]
const riders=Array.from({length:12},(_,i)=>'Nr. '+(i+1)+'|No. '+(i+1))
const racingCards={
 ...cards('star','Dein Rennporträt|Race portrait',['Profil|Profile',...racePortraits]),
 extra:{label:'Historische Porträts|Historical portraits',first:1,last:historicalNames.length}
}
export const personalOptions={
 aimgott:aim,triggerfriends:aim,
 // A fresh key prevents old Neon/Pixel indices from selecting a different design.
 brickstorm:[select('blockStyle','Blockdesign|Block style',['Classic','Prisma|Prism','Patchwork','Kobolde|Goblins','Fruchtgummi|Gummies','Pop-Art|Pop Art']),
   select('fxMode','Effekte|Effects',['Normal','Overdrive']),grid,flag('ghost','Schattenstein|Ghost piece'),select('next','Nächste Steine|Next pieces',['5','3','1']),symbols],
 bugbusters:[select('finish','Chipmuster|Chip pattern',['Original','Streifen|Stripes','Punkte|Dots']),flag('symbols','Symbole hervorheben|Emphasise symbols',false),grid],
 cableclash:[select('pattern','Zusatzmuster am eigenen Kabel|My cable pattern',['Ohne|None','Ringe|Rings','Punkte|Dots']),select('plug','Steckermarkierung|Connector marking',['Standard|Default','Stern|Star','Blitz|Bolt'])],
 castle:[flag('mark','Eigenen Helden markieren|Mark my hero'),select('bars','Lebensbalken|Health bars',['Standard|Default','Kontrastreich|High contrast','Kompakt|Compact']),scroll],
 galopp:[racingCards,flag('pulse','Visuelle Taktanzeige|Visual beat indicator'),flag('comments','Zweideutige Filmkommentare|Cheeky film captions'),range('beat','Taktlautstärke|Beat volume',0,100,100)],
 tauziehen:[cards('avatar','Deine Figur|Your character',['Profil|Profile','Murmeltier|Marmot','Steinbock|Ibex','Fuchs|Fox','Dachs|Badger',
   'Luchs|Lynx','Schneehase|Snow hare','Bär|Bear','Wolf','Kuh|Cow','Schaf|Sheep','Eule|Owl','Hirsch|Deer']),
   mark,flag('pulls','Eigene Züge anzeigen|Show my pulls'),flag('stats','Züge pro Sekunde|Pulls per second')],
 jetoni:[select('token','Jeton-Design|Token style',['Classic','Stern|Star','Raute|Diamond']),flag('highlight','Eigene Einwürfe hervorheben|Highlight my drops',false),flag('lane','Einwurf markieren|Mark drop lane'),flag('profit','Gewinnbilanz|Net winnings')],
 jetpackjumble:[cards('avatar','Deine Figur|Your character',['Profil|Profile',...riders]),select('pack','Jetpack|Jetpack',['Classic','Turbo','Duo']),select('flame','Antriebsfarbe|Exhaust',['Original','Eis|Ice','Plasma']),flag('nearby','Ab Halle 2 Abstand zum nächsten Platz|Gap to next place from hall 2'),flag('contrast','Hintergrund abdunkeln|Dim background',false),flag('large','Eigene Figur stärker markieren|Emphasise my character',false),opacity],
 hoehenrausch:[cards('avatar','Deine Figur|Your character',['Auto|Auto',...riders]),flag('contrast','Landekanten verstärken|Highlight platform edges',false),flag('landing','Voraussichtliche Landung anzeigen|Show landing marker'),flag('large','Eigene Figur stärker markieren|Emphasise my character',false),opacity],
 jumpprix:[mark,opacity,names,select('remaster','Grafikprofil|Graphics profile',['Enhanced','Ultra','Original'])],
 kickring:[...(kickringPortraits.length?[cards('face','Dein Porträt|Your portrait',['Profil|Profile',...kickringPortraits.map(p=>p.name)])]:[]),mark,flag('ball','Ball markieren|Highlight ball',false),flag('names','Spielernamen anzeigen|Show player names',false)],
 chaosconquer:[flag('bars','Lebensbalken|Health bars'),flag('paths','Befehlslinien|Order lines'),range('pan','Kameratempo|Camera speed',50,180,100)],
 kronenkrawall:[grid,flag('bars','Lebensbalken|Health bars'),flag('paths','Marschwege|March routes')],
 vectorfall:[select('ship','Gleiter|Glider',['Nadir','Talon','Kite','Wasp','Quill','Anvil','Manta','Flux','Finch','Rook','Kestrel','Drift']),
   select('ghosts','Ghosts|Ghosts',['Reduziert|Reduced','Drei|Three','Aus|Off']),flag('bank','Kameraneigung|Camera banking'),
   flag('retro','Pixeloptik|Pixel look'),{...select('quality','Grafikprofil|Graphics profile',['Standard','Kompakt|Compact','Hoch|High']),initial:2}],
 funtracks:[names,flag('speed','Tempo anzeigen|Show speed'),
   flag('cascades','Schattenkaskaden|Cascaded shadows'),flag('objectBlur','Objektbewegungsunschärfe|Per-object motion blur')],
 motocross:[camera,opacity,mark,names,flag('crashTips','Tipps nach Stürzen|Crash tips')],
 rtminigolf:[select('ball','Balldesign|Ball finish',['Classic','Matt|Matte','Neon']),select('pattern','Ballmuster|Ball pattern',['Ohne|None','Ring','Stern|Star']),flag('mark','Eigenen Ball markieren|Mark my ball'),flag('power','Schlagstärke in Prozent|Power percentage'),select('line','Ziellinie|Aiming line',['Standard|Default','Kontrastreich|High contrast','Gestrichelt|Dashed'])],
 panic:[select('block','Steindesign|Tile style',['Classic','Keen 4 · Stofffreunde|Keen 4 · Patches','Game Boy · Module|Game Boy · Cartridges','Zelda · Schätze|Zelda · Treasures','Pokémon Puzzle League','Super Mario World']),select('cursor','Cursor|Cursor',['Classic','Mint','Gold']),grid,flag('chains','Kettenanzeige|Chain feedback')],
 kart95:[select('view','Kameraperspektive|Camera view',['Standard|Default','Weit|Wide','Nah|Close']),map,select('speed','Geschwindigkeit|Speed display',['km/h','mph'])],
 rohrkrepierer:[select('tank','Panzermodell|Tank model',['Classic','Bastion','Scout']),select('paint','Lackierung|Paintwork',['Standard|Default','Streifen|Stripes','Tarnung|Camo']),select('sight','Fadenkreuz|Crosshair',['Kreuz|Cross','Kreis|Ring','Punkt|Dot']),camera,flag('mark','Eigenen Panzer markieren|Mark my tank'),flag('compare','Schussvergleich|Shot comparison'),flag('say','Panzersprüche|Tank chatter')],
 toyboxtnt:[
   {...select('bomb','Bombendesign|Bomb design',['Classic','Gold · Stern|Gold · Star','Türkis · Blitz|Teal · Bolt']),perFigure:true},
   {...select('blast','Explosionen|Blast style',['Original','Eis|Ice','Plasma']),perFigure:true},mark
 ]
}
