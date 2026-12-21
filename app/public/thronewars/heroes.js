export const hall={cost:[30,25,20,0],time:25}
export const hire={cost:[35,0,0,20],time:20}
export const slots=level=>[0,1,1,2,3][level]
export const xpSteps=[0,40,100,180,280]
export const roles=[
  {name:'Mara',title:'Bannerträgerin',level:2,hp:105,reach:1.6,damage:8,color:'#ffca54',
    info:'Banner · Eigene Soldaten im Umkreis von 4 Feldern verursachen 15 % mehr Schaden.'},
  {name:'Veit',title:'Kriegstrommler',level:2,hp:96,reach:2,damage:7,color:'#ff8464',
    info:'Donnerschlag · Nahe Feinde greifen 4 s lang 20 % langsamer an. Alle 12 s.'},
  {name:'Jorun',title:'Feldärztin',level:2,hp:78,reach:3.6,damage:4,color:'#6af5a5',
    info:'Wundversorgung · Alle 4 s 8 LP für einen Verwundeten. Mit Magie eine Wiederbelebung pro Gefecht innerhalb von 5 s.'},
  {name:'Rurik',title:'Schildmeister',level:2,hp:152,reach:1.6,damage:8,color:'#7ddcfc',
    info:'Schutzwall · Fängt alle 3 s bis zu 8 Schaden für einen Verbündeten in 2 Feldern um sich ab.'},
  {name:'Nela',title:'Falknerin',level:3,hp:80,reach:4.7,damage:7,color:'#cee675',
    info:'Falkenblick · Markiert Gegner in 9 Feldern (+50 %). Halber Geländemalus, mit Magie kurze Flüge über Wald und Berge.'},
  {name:'Alva',title:'Verwalterin',level:3,hp:85,reach:3,damage:5,color:'#ffdb88',
    info:'Vorratshaltung · Im Burghof +15 % auf den knappsten Rohstoff. Neue Wahl alle 20 s.'},
  {name:'Edda',title:'Ruferin',level:4,hp:84,reach:3.8,damage:6,color:'#c69cff',magic:true,
    info:'Steinruf · Beschwört im Gefecht einen Steingolem für 12 s. Alle 30 s.'},
  {name:'Tarek',title:'Feuerseher',level:4,hp:82,reach:4,damage:6,color:'#ff9159',magic:true,
    info:'Feuerkreis · Trifft Gruppen ab 3 Feinden für je 15 Schaden im Radius von 2,5 Feldern. Alle 10 s.'}
]
export const golem={name:'Steingolem',hp:110,reach:1.8,damage:13,color:'#d5b9ff'}
export const strength=h=>1+.05*(h.level-1)
export const scoutRadius=h=>h.role===4?6+3*strength(h):6
