// Numeric types are also the indices in march orders and saved formations.
export const troops=[
  {name:'Speerträger',short:'Speere',level:1,cost:[4,2,0,4],time:4,hp:36,damage:6,reload:1.8,reach:1.5,speed:1.55,wall:3,foot:true,info:'Doppelter Schaden gegen Reiter'},
  {name:'Bogenschütze',short:'Bögen',level:2,cost:[5,3,0,3],time:4,hp:22,damage:6,reload:1.8,reach:5,speed:1.55,wall:2,ranged:true,info:'Fernkampf aus fünf Feldern'},
  {name:'Reiter',short:'Reiter',level:3,needs:6,cost:[9,0,0,7],time:7,hp:48,damage:10,reload:1.6,reach:1,speed:2.325,wall:3,info:'+50 % gegen Bögen und Armbrüste'},
  {name:'Miliz',short:'Miliz',level:1,cost:[3,1,0,3],time:3,hp:22,damage:4,reload:1.2,reach:1,speed:1.55,wall:3,foot:true,info:'Günstige, schnelle Verstärkung'},
  {name:'Schwertkämpfer',short:'Schwerter',level:2,cost:[5,1,1,4],time:5,hp:52,damage:7,reload:1.6,reach:1,speed:1.55,wall:3,foot:true,info:'Schilde fangen 2 Schaden pro Pfeil ab'},
  {name:'Ramme',short:'Ramme',level:3,needs:7,cost:[8,12,2,0],time:10,hp:65,damage:2,reload:2.5,reach:1,speed:1.55,wall:22,siege:true,info:'Bremst den Verband auf 75 % · 22 Torschaden'},
  {name:'Armbrustschütze',short:'Armbrust',level:4,cost:[6,4,1,3],time:6,hp:25,damage:13,reload:2.8,reach:5,speed:1.55,wall:2,ranged:true,info:'Bolzen durchdringen den Pfeilschutz'},
  {name:'Katapult',short:'Katapult',level:4,needs:7,cost:[12,16,5,0],time:14,hp:40,damage:8,reload:4,reach:8,min:3,speed:1.55,wall:18,siege:true,ranged:true,info:'Steine auf 3–8 Felder · 18 Torschaden'}
]
export const facilities={
  6:{name:'Stall',level:3,cost:[25,30,10,0],time:25,info:'Reiter ausbilden'},
  7:{name:'Werkstatt',level:3,cost:[30,30,25,0],time:35,info:'Rammen ab III und Katapulte ab IV'},
  8:{name:'Kaserne II',level:1,cost:[35,35,30,0],time:35,info:'−20 % Ausbildungszeit'},
  9:{name:'Wohnhaus',level:1,cost:[15,25,10,0],time:20,limit:2,info:'+12 Plätze bis 144'},
  10:{name:'Ringmauer',level:3,cost:[25,20,60,0],time:40,info:'+30 Burg-LP'},
  11:{name:'Wachturm II',level:3,cost:[40,25,50,0],time:40,info:'+3 Schaden je Turmpfeil'}
}
export const branches=['Wirtschaft & Logistik','Militär & Verteidigung','Helden, Magie & Aufklärung']
export const projects=[
  [['Erntewerkzeuge','+10 % Hofproduktion'],['Achsen','+20 % Karrentempo'],['Zugpferde','Rammen marschieren mit 90 % statt 75 % Tempo'],['Wegebau','−25 % Zeit auf dem Heimweg']],
  [['Widerhaken','+1 Schaden für Bogenschützen'],['Schildwall','+10 % Leben für Miliz, Speere und Schwerter'],['Armbrustwinden','−10 % Nachladezeit für Armbrüste'],['Torbeschläge','+15 % maximale Burg-LP bis zu den letzten 10 % der Spielzeit']],
  [['Signalfeuer','+2 Felder Turmsicht'],['Ausbildung','+10 % Erfahrung für Helden'],['Runen','−10 % Abklingzeit für Flug und Zauber'],['Fernsicht','+2 Felder Sicht für Wachen']]
]
export const researchCosts=[[25,15,5,0],[40,25,15,0],[60,35,25,0],[85,50,40,0]]
export const researchTime=i=>25+15*i
export function project(branch,i,options){
  if(branch===2){
    if(i===1&&!options.heroes)return ['Turmwachen','Sofort +2 weitere Felder Turmsicht']
    if(i===2&&(!options.heroes||!options.magic))return ['Warnlichter','+2 Felder Sicht um die Burg']
  }
  return projects[branch][i]
}
export const trainingTime=(f,k)=>troops[k].time*(f.facilities[8] ? .8 : 1)
export const life=(f,k)=>troops[k].hp*(troops[k].foot&&f.tech[1]>=2?1.1:1)
export const lineLimit=12
export const siegeLimit=f=>2*(f.level+1)
export const ramSpeed=f=>1.55*(f.tech[0]>=3 ? .9 : .75)
export const reloadTime=(f,k)=>troops[k].reload*(k===6&&f.tech[1]>=3 ? .9 : 1)
export const attack=(f,k)=>troops[k].damage+Number(k===1&&f.tech[1]>=1)
