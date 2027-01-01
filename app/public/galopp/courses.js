// Distances in metres, interval in milliseconds. One fixed beat clock per course.
export const courses=[
  {id:'classic',names:['Klassisches Derby','Classic Derby'],length:1600,interval:500,
    hurdles:[880,950,1045,1115,1185,1280,1350,1420],scene:'circuit',
    landscape:['Neonstadion bei Nacht','Neon stadium at night'],
    tips:['Starte mit 5, 3 und 5 Schlägen. Ab 880 m wechseln sich Schlagserien und Sprünge ab.','Start with runs of 5, 3 and 5 beats. From 880 m, alternate between beats and jumps.']},
  {id:'quick',names:['Quickie','Quickie'],length:600,interval:400,
    hurdles:[300,395],scene:'coast',
    landscape:['Küste im Sonnenuntergang','Coast at sunset'],
    tips:['Starte mit 7, 2 und 4 Schlägen in den Sprint. Der Windschattenbonus ist 50 % stärker.','Start the sprint with runs of 7, 2 and 4 beats. The drafting bonus is 50% stronger.']},
  {id:'rails',names:['Lattenparade','High Bars'],length:1600,interval:480,
    hurdles:Array.from({length:14},(_,i)=>470+i*70),scene:'glacier',
    landscape:['Gletscher im Polarlicht','Glacier under the northern lights'],
    tips:['Ab 470 m folgt alle 70 m eine Hürde. Nutze die kurzen Taktpausen zum Absprung.','From 470 m, hurdles come every 70 m. Use the short rests between beats to jump.']},
  {id:'long',names:['Dauerständer','Staying Power'],length:2400,interval:600,
    hurdles:Array.from({length:9},(_,i)=>1200+i*110),scene:'canyon',
    landscape:['Canyon mit Lavafällen','Canyon with lava falls'],
    tips:['Im Ausdauerduell bringen dir je 8 Treffer in Folge einen Seitenhieb mit 30 m Reichweite.','In this endurance race, every 8 consecutive hits earn you a strike with a 30 m reach.']}
]
export const getCourse=id=>courses.find(c=>c.id===id)

// Only translate old local “Last round” presets. The wire accepts four IDs.
const retired=new Map([['hell','quick'],['photo','quick'],['night','rails'],['party','long']])
export const restoredCourse=id=>retired.get(id)??id
