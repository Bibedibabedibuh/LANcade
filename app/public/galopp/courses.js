// Distances in metres, interval in milliseconds. One fixed beat clock per course.
const derby=[880,950,1045,1115,1185,1280,1350,1420]
export const courses=[
  {id:'classic',names:['Klassisches Derby','Classic Derby'],length:1600,interval:500,hurdles:derby},
  {id:'quick',names:['Quickie','Quickie'],length:600,interval:400,hurdles:[300,395]},
  {id:'long',names:['Dauerständer','Staying Power'],length:2400,interval:600,hurdles:[1200,1310,1420,1530,1640,1750,1860,1970,2080]},
  {id:'rails',names:['Lattenparade','High Bars'],length:1600,interval:480,hurdles:Array.from({length:14},(_,i)=>470+i*70)},
  {id:'night',names:['Nacht der Hengste','Stallion Nights'],length:1400,interval:480,hurdles:[650,740,830,920,1010,1100]},
  {id:'party',names:['Peitschenparty','Whip Party'],length:1600,interval:500,hurdles:derby},
  {id:'hell',names:['Rhythmus-Hölle','Rhythm Hell'],length:1800,interval:400,hurdles:[920,1010,1100,1190,1280,1370,1460,1550]},
  {id:'photo',names:['Fotofinish','Photo Finish'],length:800,interval:500,hurdles:[415,510]}
]
export const getCourse=id=>courses.find(c=>c.id===id)
