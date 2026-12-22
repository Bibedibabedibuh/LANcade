import {heroes,skillOrder,rankLimit,buildings,tech,goods,equipment,relics,curses,counters} from './rules.js'
import {library,symbolFrame,skillSymbol,equipmentSymbols,researchSymbols,relicSymbols,mercenarySymbol,
 curseSymbols,counterSymbols,commandSymbols,auraSymbols,resourceSymbols} from './symbols.js'
import {createAssignments} from './symbol-editor.js'

// Each unique default frame also identifies its slot in the saved layout.
// Never resolve a replacement twice, even if two assignments have been swapped.
export const heroFaces=[2,10,15,213,6,32,8,187,14]
export const goodsSymbol=i=>i===8?mercenarySymbol:200+i
export const entries=[]
function add(id,group,name,note='',detail=''){
 entries.push({id,group,name,note,detail})
}
for(const [k,[group,,,,,skills,tips]] of heroes.entries()){
 add(heroFaces[k],group,'Porträt','Heldenwahl und Status')
 for(const i of skillOrder){
  const kind=['Aktiv','Aktiv','Ultimativ','Passiv','Passiv','Aktiv'][i]
  for(let first=1,last;first<=rankLimit[i];first=last+1){
   const id=skillSymbol(k,i,first)
   last=first
   while(last<rankLimit[i]&&skillSymbol(k,i,last+1)===id)last++
   const range=last<rankLimit[i]?'Rang '+first+'–'+last:first>1?'ab Rang '+first:''
   add(id,group,skills[i],range||kind,tips[i])
  }
 }
}
for(const [i,[name,,tip]] of goods.entries())add(goodsSymbol(i),'Händler',name,'Verbrauchsgut',tip)
for(const [group,list,ids] of [['Ausrüstung',equipment,equipmentSymbols],['Relikte',relics,relicSymbols],
 ['Flüche',curses,curseSymbols],['Gegenzauber',counters,counterSymbols]]){
 for(const [i,[name,,tip]] of list.entries())add(ids[i],group,name,'',tip)
}
for(const [i,[name,,tip]] of tech.entries())add(researchSymbols[i],buildings[i<6?13:14][0],name,'Forschung',tip)
for(const [key,name] of Object.entries({build:'Bauen',plan:'Ausbauplan',shop:'Shop',level:'Aufstieg',move:'Bewegen',attack:'Angriff',stop:'Stopp',hold:'Halten',upgrade:'Ausbau',sell:'Verkauf'}))
 add(commandSymbols[key],'Befehle',name)
for(const k of [9,10,11,12])add(auraSymbols[k],'Auren',buildings[k][0],['Heilung','Schutz','Angriff','Mana'][k-9],buildings[k][2])
add(auraSymbols.shrine,'Auren','Heilungsschrein','Heilung')
for(const [key,name] of Object.entries({castle:'Schloss',horde:'Horde',gold:'Gold',stone:'Stein',crystal:'Lebenskristall',ruin:'Schloss zerstört'}))
 add(resourceSymbols[key],'Status',name)

// Omit the three identical original frames and the incomplete or corrupt tiles.
export const choices=[]
function frame(id,code,name,source){
 choices.push({id,code,name,source,...symbolFrame(id)})
}
for(const [id,name] of library)frame(id,'#'+id,name,'symbols')
const motifs=[
 'Mensch|Ork|Krieger|Brüllender Ork|Halbmond und goldene Noten|Rotauge|Bogenschütze|Troll|Kapuze|Oger|Zauberer|Gehörnter Oger|Ritter mit rotem Helmbusch|Orkkämpfer',
 'Zwerg|Dunkle Kapuze|Reiter|Katapult|Kanonenboot|Fluggerät|Segelschiff|Luftschiff|Rotes Segel|Zeppelin|Schiff|Transporter|Pferd|Schildkröte',
 'Zielfernrohr mit Fadenkreuz|Drachenfeuer|Lupe|Drache|Greis|Hauer|Leuchtende Hand|Wassergeist|Zwei Köpfe|Feuerdämon|Goldenes Dach|Goldmünzen|Schreinaura · Altar|Manaaura · Wassertropfen',
 'Kaserne|Garnison|Heilaura · Kreuz|Holzwerkstatt|Amboss|Zahnräder|Segel|Burgdach|Schornsteine|Werft|Metallplatte|Gold|Turm und Bauhammer|Maschine',
 'Hütte|Brennende Burgruine|Bollwerk|Speere|Schutzaura · Schild|Wachturm|Schwert und Banner|Dämonenportal|Grüner Lebenskristall|Smaragdring|Burgmauer|Stahlplatten|Türme|Tor',
 'Burg|Bauplatz|Greif|Drachenkopf|Hütte|Roter Turm|Mauerturm|Spitzturm|Rotes Dach|Mondsichel mit Träne|Eiskristalle|Magische Rune|Runenklinge|Bewegung',
 'Marsch|Bodenriss|Spitzhacke|Holz|Stein|Mensch mit Pfeil|Ork mit Pfeil|Verbot|Mauer|Vorhängeschloss mit Ketten|Energiestrahl|Horn mit Schallwellen|Keimende Eichel|Blut und Knochen',
 'Wurzeln|Blitz|Zauberstab mit Stern|Feuerball|Gift|Blüten|Wirbelsturm|Eis|Gewitter|Frosthand|Schrei|Feuerhand|Flammen|Auge',
 'Glühende Augen|Zwei Orks|Totenschädel|Schatten|Schwert|Breitschwert|Doppelklinge|Schild und Pfeile|Axt|Rundschild|Schwarzer Wolf|Wolfsreiter|Pfeil|Widerhaken',
 'Dreifachpfeil|Steinkugel|Stachelkugel|Beil|Lederweste mit Flügel|Pferd in Rot|Bogen|Grünes Auge|Goldene Harfe|Streitaxt|Herz mit Sonnenstrahlen|Grüne Seelen|Samen|Kanonenkugel',
 'Holzspitze|Metallspitze|Pulverfass|Kanone|Goldener Schuss I|Goldener Schuss II|Goldener Schuss III|Roter Schuss I|Roter Schuss II|Roter Schuss III|Seil|Eisenrüstung|Stählerner Brustpanzer|Anker',
 'Runenschild|Goldrüstung|Schiff mit Pfeil|Schiffsmarsch|Öl||Pumpe|Förderturm|Einheiten|Truppe|Grauer Schild|Goldener Aufstiegspfeil|Goldene Flügel|Roter Schild',
 'Rubinanhänger|Schädelkette||||Feuerregen|||||Kreispfeil und Ritter|Kreispfeil und Ork|Kämpfer|Ork hinter Holz',
 'Feuerpfeil||Noten mit Echo||Weltenbaum|Rote Kapuze|Bärtiger Held|Verhülltes Gesicht|Grünes Ungeheuer|Rotbart|Dunkle Sonnenfinsternis|Violette Seidenrobe|Zwillingsköpfe|Goldene Augen',
].join('|').split('|')
for(const [i,name] of motifs.entries()){
 if(name)frame(i,'P'+String(i).padStart(3,'0'),name,'portrait')
}
for(let i=0;i<8;i++)frame(goodsSymbol(i),'T'+(i+1),goods[i][0],'goods-hd')
frame(commandSymbols.upgrade,'B1','Bauhammer und Aufwärtspfeil','crests')
frame(209,'B2','Goldbeutel und Münzen','crests')
frame(commandSymbols.sell,'B6','Haus mit Münzen','commands')
frame(commandSymbols.build,'B3','Bauhammer','commands')
frame(commandSymbols.plan,'B4','Karte','commands')
frame(commandSymbols.shop,'B5','Marktstand','commands')
frame(213,'P213','Krieger mit Stirnband','warrior')
export const assignments=createAssignments(entries,choices)
const frames=new Map(choices.map(c=>[c.id,c]))
export function symbolUses(){
 return new Map(entries.map(({id,group,name,note})=>[assignments.current(id),
  group+' · '+name+(/Rang/.test(note)?' · '+note:'')]))
}

export function drawSymbol(ctx,art,slot,x,y,w,h){
 const frame=frames.get(assignments.current(slot))
 const image=art[frame.sheet],sw=image.width/frame.cols,sh=image.height/frame.rows
 ctx.drawImage(image,frame.x*sw,frame.y*sh,sw,sh,x,y,w,h)
}
