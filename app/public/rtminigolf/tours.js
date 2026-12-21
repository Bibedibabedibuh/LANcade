// The short round shares three holes with the first full course.
export const tours=[
  {name:'Küstenrunde',holes:[0,1,2],art:'1',intro:'Drei kurze Bahnen zum Kennenlernen. Probiere den Bandenschlag und das Umlenktor.'},
  {name:'Nordseeküste',holes:[0,3,4,1,5,6,7,8,2],art:'sea0',intro:'Triff die Lücke der Deichmühle, nimm den Hafentunnel und spring über das Becken.'},
  {name:'Alpenpass',holes:[9,10,11,12,13,14,15,16,17],art:'sea1',intro:'Vom Gletschertunnel zur Skischanze. Pfeile zeigen das Gefälle, Eis trägt deinen Ball weiter.'},
  {name:'Oasentempel',holes:[18,19,20,21,22,23,24,25,26],art:'sea2',intro:'Unter dem Sand hindurch, zwischen zwei Mühlen vorbei und über den Nil direkt zur Fahne.'},
  {name:'Hindernisrunde',holes:[3,11,22],art:'sea0',intro:'Drei Klassiker auf drei Plätzen. Spiele durch die Windmühle, durch den Gletschertunnel und über den Nil.'},
  {name:'Fischereihafen',holes:[27],art:'harbor',solo:true,intro:'Platziere deinen Ball frei auf der Matte. A führt ins Hafenbecken, B direkt vor die Fahne.'}
]

// A lane is specified by vertical sections [x, centre, half width]. Rails,
// water, bot sight lines and the renderer use the same boundary segments.
function lane(cuts){
  const upper=cuts.map(([x,y,r])=>[x,y-r])
  const lower=cuts.map(([x,y,r])=>[x,y+r]).reverse()
  return [...upper,...lower,upper[0]].flat()
}
const field=(y=495,w=195)=>lane([[100,y,70],[132,y,w*.75],[207,y,w],[1460,y,w],[1537,y,w*.75],[1575,y,70]])
const box=(x,y,w,h)=>[x,y,x+w,y,x+w,y+h,x,y+h,x,y]
const rock=(x,y,r)=>[x-r,y,x,y-r,x+r,y,x,y+r,x-r,y]
const peg=(x,y,r=28)=>Array.from({length:13},(_,i)=>[Math.round(x+r*Math.cos(i*Math.PI/6)),Math.round(y+r*Math.sin(i*Math.PI/6))]).flat()
const slope=(x,y,w,h,ax,ay)=>({x,y,w,h,ax,ay})
const patch=(x,y,w,h,surface)=>({x,y,w,h,surface})
// The two jambs leave the centre open. A passing sail only blocks the
// crossing plane, so a resting ball can never be trapped by a moving wall.
const mill=(x,y,period,phase=0)=>({x,y,period,phase})
function tunnel(x,y,endX,endY,width=40){
  const len=Math.hypot(endX-x,endY-y),ux=(endX-x)/len,uy=(endY-y)/len
  const point=(d,r)=>[x+ux*d-uy*r,y+uy*d+ux*r]
  const walls=[1,-1].map(side=>{
    const a=side*width,b=side*(width+18)
    return [...point(0,a),...point(len,a),...point(len,b),...point(0,b),...point(0,a)]
  })
  return {x,y,endX,endY,len,ux,uy,width,walls}
}
function jump(x,y,width,left,top,w,h,edges=[]){
  const pool=box(left,top,w,h)
  return {ramp:{x,y,width},pool,open:[...edges,...[0,2,4,6].map(i=>pool.slice(i,i+4))]}
}
function hole(theme,name,tip,tee,cup,outer,blocks,routes,zones=[],extra={}){
  const [x,y]=routes[0]??cup
  if(extra.pool){
    blocks.push(extra.pool)
    extra.lagoon=blocks.length
  }
  const structureStart=blocks.length+1
  if(extra.tunnel)blocks.push(...extra.tunnel.walls)
  for(const {x,y} of extra.mills??[])blocks.push(box(x-59,y-91,118,49),box(x-59,y+42,118,33))
  return {theme,name,tip,tee,cup,angle:Math.round(Math.atan2(y-tee[1],x-tee[0])*180/Math.PI*4)/4,
    edges:[outer,...blocks],structureStart,routes,zones,water:[],...extra}
}
const beach=(...args)=>hole(0,...args)
const mountain=(...args)=>hole(1,...args)
const temple=(...args)=>hole(2,...args)
export const additions=[
  beach('Deichmühle','Spiele zwischen zwei Flügeln hindurch oder unten an der Mühle vorbei.',
    [226,505],[1421,484],field(),[peg(510,397,41),peg(1115,605,38)],
    [[805,505],[675,629],[974,648],[1050,493]],[],{mills:[mill(805,505,8)]}),
  beach('Hafentunnel','Triff die dunkle Öffnung schräg nach oben. Der Tunnel führt um den Hafenknick.',
    [215,600],[1448,357],lane([[100,590,70],[176,589,125],[715,589,125],[961,392,125],[1499,392,125],[1570,392,65]]),
    [],[[576,625],[660,590],[1000,387],[1140,361]],[],{tunnel:tunnel(625,611,1030,368,38)}),
  beach('Zwillingssteg','Mit Schwung über das Hafenbecken oder über einen der beiden offenen Stege.',
    [215,469],[1440,445],field(495,215),
    [],[[570,469],[550,338],[550,625],[1100,335],[1105,620]],[],
    jump(570,469,120,630,395,350,152,[[630,280,980,280],[630,710,980,710]])),
  beach('Hufeisen','Spiele um die Mole. Auf dem Rückweg musst du die Mühle von rechts passieren.',
    [279,631],[252,354],
    [115,580,172,545,1152,545,1230,506,1230,453,1152,425,172,425,115,385,115,313,186,258,1280,258,1442,309,1510,420,1510,554,1438,663,1270,724,184,724,115,672,115,580],
    [],[[1190,645],[1371,583],[1377,402],[1162,341],[810,349],[540,349]],[],{mills:[mill(810,349,-10,.32)]}),
  beach('Schleusentor','Triff die schmale Öffnung. Ein aktives Tor lenkt nach oben, die Außenbahn bleibt frei.',
    [220,531],[1413,361],field(498,225),
    [box(726,329,46,161),box(726,570,46,102),rock(1165,538,90)],
    [[689,532],[934,532],[1144,374],[1285,637]],[],{gate:[857,530]}),
  beach('Möwenflug','Eine offene Kante im ersten Knick. Spiele quer über die mittlere Insel.',
    [220,408],[1410,565],lane([[98,420,80],[184,421,150],[393,417,127],[671,579,106],[824,578,143],[1030,438,112],[1265,476,155],[1450,549,160],[1571,542,86]]),
    [peg(763,593,39),rock(1211,474,59)],[[458,456],[666,579],[827,510],[1024,396],[1279,575]],[],
    {open:[[393,544,671,685],[824,435,1030,326]]}),

  mountain('Almmühle','Der Hang zieht die Kugel nach unten. Halte vor der Mühle leicht bergauf.',
    [211,476],[1437,476],field(488,176),[],[[899,479],[756,592],[1077,600],[1255,469]],
    [slope(450,312,660,352,0,58)],{mills:[mill(899,490,-7.2,.65)]}),
  mountain('Doppelwelle','Zweimal bergauf und wieder hinunter. Die dunklen Hänge kosten Kraft.',
    [210,522],[1436,478],lane([[98,500,74],[175,500,155],[430,500,109],[1255,500,109],[1466,500,174],[1574,500,78]]),
    [],[[816,487],[1285,492]],[slope(431,391,178,218,-78,0),slope(609,391,183,218,78,0),slope(814,391,201,218,-85,0),slope(1015,391,206,218,85,0)]),
  mountain('Gletschertunnel','Halte auf das blaue Portal. Nach dem Tunnel trägt das Eis die Kugel weiter.',
    [238,548],[1440,394],field(482,204),[rock(689,352,39),rock(1008,598,45)],
    [[596,498],[1055,450],[743,322],[1080,620]],[patch(428,277,776,415,'ice')],{tunnel:tunnel(596,498,1100,445,43)}),
  mountain('Steilwand','Spiele vom unteren Plateau schräg hinauf. Der Hang drückt dich nach links.',
    [240,600],[1413,410],lane([[105,563,75],[178,568,154],[489,555,172],[827,471,130],[1148,399,145],[1455,411,168],[1566,404,76]]),
    [rock(1011,452,61)],[[732,420],[973,327],[1220,370]],[slope(545,288,405,447,-75,18)]),
  mountain('Kehre','Die Bande im Winkel führt in den zweiten Gang. Am Ende wartet Eis.',
    [224,355],[1443,620],lane([[106,368,62],[181,368,111],[693,368,111],[962,614,111],[1470,612,126],[1565,612,75]]),
    [peg(1076,566,33)],[[659,341],[831,491],[1020,645],[1288,638]],[patch(1148,475,405,275,'ice')]),
  mountain('Skischanze','Auf dem Eis Anlauf nehmen und über den Bergsee springen. Die Seiten fallen nach außen ab.',
    [218,495],[1452,497],field(495,219),[rock(1130,355,61),rock(1130,635,61)],
    [[549,495],[540,349],[1030,336],[540,649],[1030,649]],
    [patch(290,430,258,130,'ice'),slope(434,277,613,102,0,-53),slope(434,611,613,103,0,53)],jump(549,495,130,608,381,405,228)),
  mountain('Eisrinne','Erst über das Eis nach rechts, dann durch den Stollen zurück nach links.',
    [220,634],[302,349],
    [115,578,164,543,1060,543,1150,497,1060,451,164,451,134,417,134,318,196,260,1220,260,1510,449,1510,550,1220,730,180,730,115,672,115,578],
    [],[[1123,639],[1341,499],[1147,342],[1020,358],[620,349]],[patch(345,536,788,213,'ice'),slope(1050,250,450,194,-60,0)],
    {tunnel:tunnel(1020,358,620,349,35)}),
  mountain('Gipfelgrat','Überquere den offenen Grat. Links und rechts davon zieht es zum See.',
    [232,521],[1432,466],lane([[100,510,70],[170,510,175],[397,510,164],[598,500,57],[1100,500,57],[1291,481,182],[1465,481,176],[1573,480,71]]),
    [],[[535,503],[1145,497],[1310,469]],[slope(598,443,502,57,0,-38),slope(598,500,502,57,0,38)],
    {open:[[598,443,1100,443],[598,557,1100,557]]}),
  mountain('Talabfahrt','Die Serpentine beschleunigt zur Fahne. Bremse vor dem letzten Knick.',
    [215,555],[1411,385],lane([[95,560,71],[190,559,158],[425,546,143],[677,391,126],[913,530,124],[1110,574,125],[1310,425,121],[1477,417,151],[1576,417,69]]),
    [peg(897,565,43)],[[451,516],[664,372],[902,471],[1100,557],[1306,426]],
    [slope(420,247,261,477,58,-32),patch(680,238,202,430,'ice'),slope(1112,260,246,456,55,-33)]),

  temple('Pyramiden','Lass den Ball an den schrägen Seiten der drei Pyramiden abprallen.',
    [210,508],[1448,471],field(488,217),[rock(546,440,108),rock(844,564,102),rock(1139,413,97)],
    [[552,614],[818,366],[1112,577],[1300,553]]),
  temple('Sandbank','Spiele durch den Tempel unter dem Sand oder nimm den schmalen grünen Streifen oben.',
    [243,558],[1429,509],field(495,190),[peg(871,375,36)],[[496,553],[618,359],[931,362],[1124,511]],
    [patch(432,416,770,285,'sand')],{tunnel:tunnel(496,553,1124,511,36)}),
  temple('Zwillingsmühlen','Zwei Windräder mit unterschiedlichem Takt. Lege in der Mitte vor oder spiele außen herum.',
    [233,500],[1424,472],lane([[95,484,76],[203,484,195],[809,495,229],[1447,490,197],[1574,490,77]]),
    [peg(840,364,42),peg(840,622,42)],
    [[556,495],[810,492],[1130,485],[430,611],[1215,611]],[],{mills:[mill(556,495,8.8,.33),mill(1130,485,-6.8,.75)]}),
  temple('Skorpion','Spiele durch die versetzten Fenster. Die Sandtasche fängt lange Schläge ab.',
    [230,408],[1423,562],field(490,212),
    [box(578,348,47,293),box(963,328,52,157),box(963,572,52,75)],
    [[463,346],[728,327],[880,508],[1144,541],[720,665]],[patch(1050,301,283,162,'sand')]),
  temple('Nilsprung','Springe leicht nach unten über den Nil. Oben bleibt ein Weg am Sand vorbei.',
    [234,461],[1427,549],lane([[98,488,83],[206,489,220],[1476,489,220],[1573,486,96]]),
    [rock(1230,395,75)],[[528,484],[445,321],[1100,337],[477,651],[1213,627]],
    [patch(569,575,460,139,'sand')],jump(528,484,114,587,389,329,186)),
  temple('Obelisk','Nutze die schrägen Prallflächen am Obelisken. Sein Fuß liegt im Sand.',
    [232,545],[1454,496],field(491,225),[rock(845,477,143),peg(1195,394,43),peg(503,396,36)],
    [[559,305],[891,309],[1080,505],[1195,614],[852,672]],[patch(624,568,459,175,'sand')]),
  temple('Sonnentor','Das Tor lenkt zur oberen Öffnung. Bei gerader Stellung hilft die untere Bande.',
    [227,514],[1425,372],field(499,222),
    [box(584,340,55,119),box(584,570,55,87),box(1031,425,50,175)],
    [[699,513],[955,351],[1165,351],[977,647],[1187,648]],[patch(1145,468,237,254,'sand')],{gate:[744,515]}),
  temple('Labyrinth','Durch die untere Öffnung, dann oben um die Wand. Im Zielgang liegt Sand.',
    [229,439],[1421,523],
    [104,388,203,264,1523,264,1577,395,1577,622,1471,728,1018,728,1018,426,947,426,947,728,178,728,104,642,104,388],
    [box(501,305,74,248),peg(1291,493,39)],[[403,630],[758,642],[813,335],[1146,327],[1438,423]],
    [patch(1085,568,420,166,'sand')]),
  temple('Schatzkammer','Zwei Diamanten, ein Tor und ein Sandgraben. Spiele die letzte Bande flach an.',
    [236,489],[1444,483],lane([[94,491,75],[180,491,176],[490,482,217],[891,483,205],[1275,490,230],[1481,493,187],[1577,493,69]]),
    [rock(564,423,106),rock(1092,560,104),box(1300,345,44,114)],
    [[546,601],[829,539],[1059,362],[1203,422],[1405,550],[1143,655]],
    [patch(316,282,150,198,'sand'),patch(949,590,450,144,'sand')],{gate:[840,531]}),
  // Two separate quays. The submerged channels are one-way connections.
  beach('Fischereihafen','Ziehe den Ball auf der Matte. A ist breit, B führt direkt zur Fahne.',
    [1340,688],[292,375],
    [1150,660,1150,467,1208,397,1280,380,1345,250,1495,250,1550,305,1550,528,1505,574,1505,728,1460,773,1230,773,1150,693,1150,660],
    [[169,398,271,296,530,296,589,355,589,427,506,510,568,572,568,714,514,768,315,768,188,641,188,534,249,473,169,398],
     peg(1360,488,37),peg(365,536,42),peg(479,431,26)],
    [[1235,474],[1440,327],[263,564],[491,533],[296,443]],[],{
      art:'harbor',mat:{x:1225,y:649,w:230,h:78},
      channels:[
        {name:'A',x:1235,y:474,r:52,out:{x:462,y:681},bend:160,angle:-158,color:'#40d6e5'},
        {name:'B',x:1440,y:327,r:32,out:{x:512,y:354},bend:-80,angle:174.5,color:'#ffb834'}
      ]
    })
]
