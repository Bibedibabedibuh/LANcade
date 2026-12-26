import {worlds} from './worlds.js'
import {examples,selection} from './workshop.js'
import {newCourts} from './blue-courses.js'
import {dust} from './dust.js'
import {additions,tours} from './tours.js'
export {tours}

// Coordinates follow the inner rail on each 1672 × 941 paper landscape. 100 units = 1 m.
export const R=14, HZ=120, W=1672, H=941
export const courses=[
  {name:'Feierabend',tee:[200,440],cup:[1390,401],angle:12,
    tip:'Über die lange Südbande oder erst in der Mitte vorlegen.',
    edges:[
      [200,283,248,298,410,387,488,424,579,455,678,476,765,486,860,488,957,477,1047,459,1138,428,1218,387,1294,335,1364,289,1410,269,1457,264,1513,273,1566,302,1608,355,1627,412,1630,476,1613,541,1577,604,1527,655,1472,695,1410,717,256,717,200,700,140,661,91,606,58,545,41,488,42,430,58,374,88,326,128,296,166,283,200,283]
    ],water:[],routes:[[800,610],[1120,550],[1330,470]]},
  {name:'Kippsteg',tee:[300,448],cup:[1390,332],angle:0,
    tip:'Offene Brücke oder geschützte Außenkurve. Der erste Ball schaltet das Tor für vier Sekunden um.',
    gate:[1070,448],
    edges:[
      [472,425,459,418,451,404,454,360,443,334,411,313,308,286,267,284,237,292,211,317,187,330,131,340,99,357,71,394,54,444,50,497,62,555,91,598,129,626,181,637,260,633,288,647,337,711,396,758,463,797,540,823,629,842,720,854,825,856,950,845,1053,825,1146,789,1221,741,1276,683,1310,618,1327,621,1366,608,1442,604,1485,592,1524,565,1552,525,1566,476,1567,426,1558,369,1536,304,1507,257,1467,229,1403,215,1322,214,1241,235,1212,254,1180,293,1151,307,1102,322,1070,343,1050,373,1044,410,1034,424],
      [472,472,454,477,448,522,436,546,398,570,392,592,399,622,431,656,477,686,539,710,617,733,707,747,802,750,899,743,984,730,1052,710,1114,680,1160,646,1183,612,1183,584,1167,567,1106,555,1073,537,1055,514,1048,484,1034,472],
      [1212,407,1325,389,1327,415,1215,433,1212,407]
    ],water:[[472,425,1034,424],[472,472,1034,472]],
    routes:[[420,448],[1070,448],[1152,361],[1240,335],[1410,504],[369,648],[520,760],[810,800],[1100,723],[1240,604]]},
  {name:'Letzte Rinne',tee:[234,718],cup:[1507,175],angle:-8,
    tip:'Über die Serpentinen bergab oder den offenen Steg schräg anspielen. Pfeile zeigen das Gefälle.',
    edges:[
      [974,481,951,452,909,430,860,413,786,395,714,384,660,366,639,350,634,328,644,307,678,284,737,262,809,247,901,235,1008,231,1123,235,1212,245,1264,257,1300,276,1347,315],
      [1383,344,1420,349,1476,347,1545,326,1594,287,1620,239,1630,188,1618,139,1595,103,1556,72,1506,52,1450,45,1387,52,1335,73,1297,104,1269,150,1240,166,1203,174,1072,167,957,168,863,177,757,192,636,218,554,247,492,277,461,304,449,337,454,371,476,398,514,419,591,438,662,455,699,473,712,492,713,511,693,534,656,553,586,573,409,603,378,601,336,574,289,559,227,555,178,562,127,582,87,615,61,660,53,705,58,750,78,794,116,833,158,858,210,873,268,876,335,860,375,833,404,801,423,758,964,553]
    ],water:[[974,481,1347,315],[964,553,1383,344]],
    routes:[[460,655],[762,552],[840,500],[559,357],[556,307],[758,226],[953,201],[1238,207],[1420,236],[918,541],[1394,306]]}
]
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const onMat=(c,p)=>!!c.mat&&Number.isFinite(p?.x)&&Number.isFinite(p.y)&&
  p.x>=c.mat.x&&p.x<=c.mat.x+c.mat.w&&p.y>=c.mat.y&&p.y<=c.mat.y+c.mat.h
function segment(x,y,u,v,water){
  const dx=u-x,dy=v-y
  return {x,y,u,v,dx,dy,len:dx*dx+dy*dy,water}
}
courses.push(...additions)
const first=courses.length
courses.push(...worlds)
const sets=[
  ['Dust & Docks','Vom Marktplatz zu Office Hours und Warehouse Raid. Nutze Fenster, Lüftungsschacht und Rolltor.'],
  ['Road to Empire','Baue dein Dorf zur Burg aus. Spiele über Eis, fahre mit der Lore und nutze den Aufwind.'],
  ['Runes of Dusk','Entkomme dem Sog, verbinde die Portale und aktiviere die goldene Rune.']
]
for(const [theme,[name,intro]] of sets.entries()){
  tours.push({name:name+' · Classic',intro,solo:true,cover:theme,holes:Array.from({length:9},(_,i)=>first+theme*9+i)})
}
tours.push({name:'Mayhem Marathon · Classic',intro:'Die ersten 27 Bahnen, vom Marktplatz bis zur Sonnenfinsternis.',cover:0,solo:true,holes:worlds.map((_,i)=>first+i)})
tours.push({name:'Dust · Testbahn',art:dust.art,solo:true,holes:[courses.length],intro:dust.tip})
courses.push(dust)
tours.push({name:'Schnupperrunde',intro:'Bankgeschäft, Windmühle und Inselhüpfer. Eine Bahn aus jeder Welt.',cover:0,solo:true,holes:examples.map((_,i)=>courses.length+i)})
courses.push(...examples,...newCourts)
const intros=['Spiele vom Basar durch den Frachthafen bis zum Tresor. Triff dort zuerst einen der Schalter.',
  'Vom Mühlendorf zur Burg. Nutze das Gefälle und finde den richtigen Moment für die Fähre.',
  'Überquere den Mondsee, nutze die Runentore und springe über die Schluchten der Zitadelle.']
for(const [theme,{name,plans}] of selection.entries()){
  tours.push({name,intro:intros[theme],solo:true,cover:theme,holes:plans.map(id=>courses.findIndex(c=>c.plan===id))})
}
tours.push({name:'Mayhem Marathon',intro:'Alle 42 Bahnen in drei Welten.',cover:0,solo:true,holes:tours.slice(-3).flatMap(t=>t.holes)})
function openRail(c,line){
  const [x,y,u,v]=line
  const contains=(w,a,b)=>(a-w.x)*w.dy===(b-w.y)*w.dx&&
    (a-w.x)*(a-w.u)+(b-w.y)*(b-w.v)<=0
  const i=c.walls.findIndex(w=>!w.water&&contains(w,x,y)&&contains(w,u,v))
  if(i<0)throw new Error('Unbekannte Kante '+c.name)
  const w=c.walls[i],forward=w.dx*(u-x)+w.dy*(v-y)>0
  const [a,b,d,e]=forward?line:[u,v,x,y]
  const edge=segment(a,b,d,e,true)
  edge.pool=inPool(c,a,b)&&inPool(c,d,e)
  c.walls.splice(i,1,...[segment(w.x,w.y,a,b,false),edge,segment(d,e,w.u,w.v,false)].filter(s=>s.len))
  c.water.push(line)
}
export function inPool(c,x,y){
  if(!c.pool)return false
  const [left,top,right,,,bottom]=c.pool
  return x>=left&&x<=right&&y>=top&&y<=bottom
}
for(const c of courses){
  c.walls=c.water.map(line=>segment(...line,true))
  for(const line of c.edges){
    const obj=c.parts?.find(o=>o.loop===line)
    for(let k=0;k<line.length-2;k+=2){
      const w=segment(...line.slice(k,k+4),false)
      if(obj)w.obj=obj
      if(c.plan===33&&Math.abs(w.y-377.7)<5&&Math.abs(w.v-377.7)<5)w.cliff=true
      if(w.len)c.walls.push(w)
    }
  }
  for(const line of c.open??[])openRail(c,line)
  c.bins=new Map()
  for(const w of c.walls){
    for(let i=(Math.min(w.x,w.u)-R)>>6;i<=(Math.max(w.x,w.u)+R)>>6;i++){
      for(let j=(Math.min(w.y,w.v)-R)>>6;j<=(Math.max(w.y,w.v)+R)>>6;j++){
        const key=i+32*j
        if(!c.bins.has(key))c.bins.set(key,[])
        c.bins.get(key).push(w)
      }
    }
  }
}
export function near(c,p){return c.bins.get((p.x>>6)+32*(p.y>>6))||[]}
export function fraction(w,p){
  return clamp(((p.x-w.x)*w.dx+(p.y-w.y)*w.dy)/w.len,0,1)
}
export function zoneAt(hole,x,y){
  return courses[hole].zones?.find(z=>x>=z.x&&x<z.x+z.w&&y>=z.y&&y<z.y+z.h)
}
export function slope(hole,x,y,zone=zoneAt(hole,x,y)){
  if(zone?.ax!=null)return [zone.ax,zone.ay]
  if(hole!==2)return [0,0]
  if(x>990&&x<1335&&y>300)return [49,-24]
  if(x>680&&x<885&&y>420&&y<590)return [-38,-21]
  if(x>620&&x<900&&y<310)return [40,-10]
  return [0,0]
}
export function narrow(hole,p){
  if(courses[hole].mills?.some(m=>Math.abs(p.x-m.x)<82&&Math.abs(p.y-m.y)<44))return true
  const c=courses[hole],u=c.feature
  if(u&&Math.abs(u.x-p.x)<85&&Math.abs(u.y-p.y)<(u.span??u.r??0)+25)return true
  if(c.channels?.some(q=>distance(q.out,p)<65))return true
  if(courses[hole].open)return courses[hole].walls.some(w=>w.water&&
    Math.hypot(w.x+w.dx*fraction(w,p)-p.x,w.y+w.dy*fraction(w,p)-p.y)<90)
  return hole===1&&p.x>453&&p.x<1050&&p.y<490 ||
    hole===2&&((p.x>959&&p.x<1385&&p.y>300)||(p.x>660&&p.x<1260&&p.y<300))
}
