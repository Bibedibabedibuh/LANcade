// The race transmits only a track key. Geometry, music and scenery are
// selected from the same immutable plan in the server and each game frame.
export const tracks=[
  {id:'cloud',name:'Wolkenpass',detail:'Hügel, Röhren und drei geheime Höhenwege',preview:[4,1.3],
    stages:[[0,'Hügelwiese'],[150,'Rohrgarten'],[300,'Schaltwerk'],[450,'Gezeitenhafen'],[630,'Gewitterfirst'],[750,'Zielspurt']],
    plan:'intro training fan rail boxes zip pipes mushrooms antenna cave descent cascade fort lift clock spring islands subway cross pistons summit clouds storm snow rail finish'},
  {id:'grove',name:'Pilzforst',detail:'Sanfte Hänge, große Pilzkappen und Federsprünge',preview:[39,2.4],
    stages:[[0,'Farnwiese'],[150,'Bambushain'],[300,'Moosgrund'],[450,'Baumkronen'],[630,'Sonnenhang'],[750,'Waldlichtung']],
    plan:'orchard canopy roots fan hollow pipes bamboo antenna meadow zip mushrooms stream cascade brambles treetop clock thicket balloons ridge boxes orchard storm spring summit blossom glade',
    names:{antenna:'Wipfelpfad',clock:'Efeubrücke',storm:'Spechtleiter'},
    views:[[0,2,70],[150,1,160],[240,2,100],[300,3,118],[360,2,65],[450,11,190],[540,2,98],[630,1,170],[720,2,68]],
    music:[[0,'overworld'],[150,'athletic'],[300,'underground'],[360,'overworld'],[450,'athletic'],[630,'overworld']],
    row:6},
  {id:'wharf',name:'Spukwerft',detail:'Wippende Stege, versunkene Decks und Geisterbrücken',preview:[101,2.1],
    stages:[[0,'Nebelsteg'],[150,'Flutkammer'],[300,'Geisterhaus'],[450,'Wrackbucht'],[630,'Mondkai'],[750,'Leuchtfeuer']],
    plan:'pier ferry gangway lanterns tide clock cargo subway rigging haunt hold boxes mooring antenna attic drydock cross lifeboats cellar storm mast fogbell hatch swingbridge wake beacon',
    names:{antenna:'Krähenhorst',clock:'Schmugglergang',storm:'Geisterleiter'},
    views:[[0,10,170],[60,6,127],[150,8,90],[240,7,190],[300,6,127],[450,8,100],[540,3,126],[630,10,174],[720,6,125]],
    music:[[0,'ghost'],[150,'underwater'],[300,'ghost'],[450,'underwater'],[540,'underground'],[630,'ghost']],
    row:4},
  {id:'forge',name:'Glutfestung',detail:'Lavagräben, Stampfkolben und schmale Zinnen',preview:[69,1.2],
    stages:[[0,'Burgtor'],[150,'Schlackenschacht'],[300,'Kettenwerk'],[450,'Glutkammer'],[630,'Zinnenlauf'],[750,'Thronsaal']],
    plan:'portcullis descent furnace fort forgeboxes chains storm smelter vault cave pistons hoist clock anvils chimney ramparts slag cascade kiln antenna battlement lift gears firesteps foundry throne',
    names:{antenna:'Kaminschacht',clock:'Uhrwerk',storm:'Rauchabzug'},
    views:[[0,5,183],[60,4,126],[150,3,121],[240,4,105],[300,5,180],[390,4,140],[450,3,116],[540,4,116],[630,5,184],[720,4,127]],
    music:[[0,'castle'],[150,'underground'],[300,'castle'],[450,'underground'],[540,'castle'],[630,'athletic'],[750,'castle']],
    row:3},
  {id:'island2',name:"Yoshi’s Island 2",classic:0,preview:[19.5,2.1],
    detail:'Kurzsprint · Koopa-Reihe, grüner Stufenhang und Röhrenslalom',
    sections:['Koopa-Reihe','Beerenhain','Stufenhang','Wolkenlinie','Röhrenslalom']},
  {id:'donut1',name:'Donut Plains 1',classic:1,preview:[47.8,2.25],
    detail:'Kurzsprint · Hohe Wolken, Doppelrohre und der letzte Steilhang',
    sections:['Startwiese','Wolkenpassage','Doppelrohre','Blocktreppe','Steilhang']}
]
for(const track of tracks)if(track.plan)track.plan=track.plan.split(' ')
export const validTrack=id=>tracks.some(a=>a.id===id)

// Each section is thirty metres long. Coordinates are local to the section.
// Wide lower routes let a runner recover from a miss on the upper route.
export function themed(b,tools){
  const {base,add,contour,line,trail,dragon,foe,hill}=tools
  const gap=(l,r)=>{base([l,r]);trail(l-1.3)}
  const steps=(type,...sets)=>{for(const [x,w,h,v=0] of sets)add(x,x+w,h,type,v)}
  const pipe=(x,h)=>add(x,x+1.6,h,'pipe')
  const row=(x,y,n=3)=>line(x,y,n,1.1)
  function channel(a,z){
    base([a,z]);add(a,z,-1.2,'trench',-1.35)
  }
  b.high=true
  switch(b.kind){
    case 'orchard':
      base();contour(0,[4,0],[8.8,1.6],[12,1.6],[16.8,0],[21,0],[24.2,.8],[28,0])
      steps('cap',[8,4,3.4],[14,4.8,4.8,2],[20.4,4,3.2])
      row(8.8,4.2);row(15,5.6);foe(19,'goomba',1.8);break
    case 'canopy':
      base();steps('cap',[4,4.8,1.6],[10,4,2.4],[15.2,6.4,3.6,3],[23.2,4,2.4])
      row(5,2.4);row(10.8,3.2);dragon(18.5,4.55);foe(13,'galoomba');break
    case 'roots':
      base();pipe(6,1.2);pipe(12,.8);pipe(22,1.5)
      hill(14,21,1.6,.32);steps('roof',[8,3.2,3.2],[15.2,4.8,4,2])
      row(8.5,4);row(16.2,4.8);foe(10,'koopa',1.4);break
    case 'hollow':
      gap(17,19.8);contour(0,[3,0],[7,-1.2],[10,-1.2],[14,0])
      steps('cap',[4,4,1.6],[9.6,4.8,2.8],[16,5.6,4,3])
      foe(8,'buzzy',1.5);row(10.6,3.6);break
    case 'bamboo':
      base();for(const x of [6,10.8,15.6,20.4])pipe(x,x===15.6?1.5:.85)
      add(10.8,18,3.6,'zip',2);row(11.5,4.4,5);foe(24.8,'goomba',1.4);break
    case 'meadow':
      base();hill(3,14,1.8,.28);hill(15,26,.8,.36)
      steps('cap',[7,4.8,3.6],[14,4.8,4.8,3]);row(8,4.4);foe(21,'koopa');break
    case 'stream':
      channel(8,21);steps('cap',[5,4,1.6],[11.2,3.2,2.8],[16,4,1.6],[21.6,4,2.8,2])
      row(5.8,2.4);row(16.8,2.4);break
    case 'brambles':
      base();foe(10,'spiny',1.3);foe(19,'spiny',1.6)
      steps('cap',[6,5.6,1.8],[13.2,4,3.2],[18.8,6.4,4.4,3]);row(7,2.6);row(20,5.2,4);break
    case 'treetop':
      gap(12.8,16);steps('swing',[5,5,1.7],[12,6,3.4,2],[20,5,4.2,3]);row(13,4.4);break
    case 'thicket':
      base();add(5.6,9.6,0,'spring');steps('cap',[11.2,5.6,3.2],[18.4,6.4,4.8,4])
      foe(16,'koopa');row(12,4,4);row(19.2,5.6,4);break
    case 'balloons':
      base();add(4,8,0,'fan');steps('cap',[9.6,6.4,3.4],[17.6,6.4,4.4,3])
      line(7.5,1.8,3,1,1.2);dragon(20.8,5.35);foe(14,'goomba');break
    case 'ridge':
      base();contour(0,[3,0],[8,2],[13,2],[19.4,-.4],[21,-.4],[26,0])
      steps('cap',[7,4,4],[12.8,6.4,5.2,3]);foe(10,'galoomba',1.5);row(14,6,4);break
    case 'blossom':
      gap(15.2,18.4);add(5.6,8.8,0,'spring')
      steps('cap',[10.4,4.8,3.2],[16.8,5.6,4.8,3],[24,3.2,3.2])
      dragon(19.6,5.75);break
    case 'glade':
      base([10,13]);hill(2,9,1.2);trail(8.8,0,[10,20,30,40]);steps('cap',[13.6,4,1.6],[19.2,6.4,2.8,4])
      row(20,3.6,5);break

    case 'pier':
      base();steps('roof',[5,5,1.6],[12,4,2.4],[18,6,3.2,2])
      row(6,2.4);row(19,4,4);foe(15,'goomba');break
    case 'ferry':
      channel(8,21);steps('swing',[5,6,1.8],[13,7,2.6,2],[22,4,1.6])
      dragon(16.5,3.5);row(6,2.6);break
    case 'gangway':
      base([17,20]);row(15,3.8,5);steps('zip',[4,8,1.4,2],[14,8,3,3]);row(6,2.2);foe(13,'koopa');break
    case 'lanterns':
      base();steps('ghost',[4.8,4.8,1.6],[11.2,4.8,2.6],[17.6,6.4,3.6,3])
      foe(10,'buzzy');foe(20,'goomba');row(6,2.4);row(19,4.4);break
    case 'tide':
      channel(6.4,23.2);steps('roof',[5,3,1.3],[21,4,1.6])
      steps('swing',[10,4.8,2.4],[16,3.2,3.6,3]);row(11,3.4);break
    case 'cargo':
      base();steps('crate',[6.4,1.6,.8],[12,1.6,.8],[18.4,1.6,.8])
      steps('roof',[10,5.6,2.8],[17,6.4,4,3]);foe(15.6,'red',1.5);row(18,4.8,4);break
    case 'rigging':
      base([14,17]);row(11,4,4);add(4,8,0,'spring');steps('zip',[10,6,3.2,1],[18,7,4.8,3]);row(19,5.6,5);break
    case 'haunt':
      base();steps('ghost',[5,4,1.6],[10,4,3.2],[15,5,4.8,2],[21,4,3.2])
      foe(16,'spiny');line(6,2.6,3,1.5,.65);break
    case 'hold':
      channel(10,20);add(6,13,1.62,'rail');add(10,20,0,'bridge',3)
      steps('ghost',[15,5,3.4],[21,5,4.8,3]);row(7,2.4);dragon(23.4,5.75);break
    case 'mooring':
      gap(9,12.4);steps('swing',[4,7,2],[13,5,3.6],[20,6,2.4,3]);foe(18,'koopa');row(14,4.4);break
    case 'attic':
      base();add(5.6,8.8,0,'fan');steps('ghost',[10,6,3.4],[17,6,4.8,3])
      row(11,4.2);foe(21,'spiny');break
    case 'drydock':
      base();add(9,21,0,'drag',-2);steps('lift',[6,5,1],[14,5,1,1],[21,4,1,2])
      row(10,1.2,4);break
    case 'lifeboats':
      channel(7,24);steps('swing',[4,5,1.2],[11,4,1.8],[17,6,3,4]);dragon(20,3.95);break
    case 'cellar':
      base();contour(0,[4,0],[7.2,-1.2],[15,-1.2],[19.8,0])
      steps('ghost',[6,3.2,1.6],[11,4,2.4],[17,5,3.2,2]);row(12,3.6);foe(12,'buzzy',2);break
    case 'mast':
      gap(16,19);steps('roof',[4.8,4,1.6],[10.4,4,3.2]);steps('zip',[16,9,4.8,4]);row(17,5.6,5);break
    case 'fogbell':
      base();add(6,9,0,'spring');steps('ghost',[11,4,3.2],[17,4,4.8],[22,4,3.2,3])
      foe(15,'goomba');foe(23,'buzzy');row(18,6);break
    case 'hatch':
      base();pipe(8,1.4);pipe(18,1.4);add(10,16,3,'swing',2);row(11,4);foe(23,'red');break
    case 'swingbridge':
      channel(8,22);steps('swing',[5,6,1.8],[12,5,2.8],[18,7,2,4])
      line(9,2.8,5,1.6,.28);break
    case 'wake':
      base([11,14]);row(12,3.6);steps('ghost',[5,5,1.6],[12,5,2.4],[18,7,3.6,4]);dragon(21,4.55);break
    case 'beacon':
      channel(8,18);add(6,12,1.62,'rail');add(8,18,0,'bridge',3.4)
      steps('roof',[14,5,2.8],[20,4,1.6,3]);row(15,3.6);row(24,1);break
    case 'portcullis':
      base();steps('roof',[6,4,1.6],[11,4,2.4],[16,5,3.2,2])
      foe(13,'buzzy');foe(22,'goomba');row(7,2.4);row(17,4);break
    case 'furnace':
      base([16,19.2]);row(16,4.4);steps('piston',[5,4,0],[10,4,Math.PI])
      steps('roof',[15,5,3.6],[21,5,4.4,3]);dragon(23.5,5.35);break
    case 'forgeboxes':
      base();steps('crate',[6,1.6,.8],[14,1.6,.8],[23,1.6,.8])
      steps('roof',[8,4,2.4],[15,5,3.6,3]);foe(10,'red',2);row(16,4.4);break
    case 'chains':
      gap(10,13);steps('swing',[4,5,1.6],[10,6,2.4,2],[17,6,3.2,3]);foe(20,'spiny');row(18,4);break
    case 'smelter':
      base();add(9,18,0,'drag',-2.6);steps('piston',[5,4,0],[11,4,Math.PI],[17,4,0])
      add(22,26,3.4,'roof',2);row(22.8,4.2);break
    case 'vault':
      base([12.8,16.4]);row(12,4);steps('roof',[5.6,4,1.6],[11.2,5.6,3.2],[18.4,6.4,4.4,3])
      dragon(21.6,5.35);foe(20,'koopa');break
    case 'hoist':
      gap(15,18);steps('lift',[5,6,1],[13,6,2]);add(20,26,3.6,'roof',4);row(21,4.4,4);break
    case 'anvils':
      base();add(7,10,0,'spring');steps('roof',[11,4,3.2],[17,6,4.4,3]);foe(16,'buzzy');foe(22,'spiny');row(18,5.2);break
    case 'chimney':
      gap(17,20.2);add(5,9,0,'fan');steps('roof',[11,4,3.2],[16.4,6.4,4.8,3])
      dragon(19.6,5.75);line(7.5,1.5,3,1,1);break
    case 'ramparts':
      base([9,12],[20,23]);steps('roof',[5,4,1.6],[11,4,2.4],[17,4,3.2],[23,4,4,3])
      line(6,2.4,3);row(18,4);break
    case 'slag':
      base();hill(4,14,1.6,.32);hill(16,25,1.2);add(10,20,3.2,'zip',2)
      foe(8,'goomba');foe(19,'galoomba');row(11,4,6);break
    case 'kiln':
      base([11,14]);add(5,12,1.62,'rail');add(11,14,0,'bridge',2.4)
      steps('piston',[14,5,0,1],[20,5,Math.PI,2]);row(6,2.4);break
    case 'battlement':
      base();steps('roof',[4,4,1.6],[10,4,3.2],[16,4,4.8],[22,4,3.2,3])
      foe(10,'red');foe(20,'spiny');row(11,4);row(17,5.6);break
    case 'gears':
      gap(14,17.4);steps('piston',[4.8,4,0],[10.4,4,Math.PI],[16,4,0],[21.6,4,Math.PI])
      row(10,3.5);break
    case 'firesteps':
      base();pipe(6,1.5);pipe(13,1.4);pipe(21,1.5)
      steps('roof',[8,5,3.2],[15,5,4.8,3]);row(16,5.6);foe(18,'buzzy',1.6);break
    case 'foundry':
      gap(16,19.6);add(6,9,0,'spring');steps('swing',[10,5,3.2]);add(17,25,4.6,'roof',3)
      dragon(21,5.55);break
    case 'throne':
      base([8,11],[19,22.2]);add(4,9,1.6,'roof');add(12,17,2.8,'roof');add(19,26,4,'roof',4)
      row(13,3.6);row(20,4.8,5);break
    default:throw Error('Unknown track section '+b.kind)
  }
}
