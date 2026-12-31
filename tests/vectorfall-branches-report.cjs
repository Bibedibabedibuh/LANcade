const path=require('node:path'),fs=require('node:fs'),sharp=require('sharp')
process.chdir(path.resolve(__dirname,'../out/vectorfall/twin'))
const names=['Metroplex','Foundry','Meltdown'],modes=['portal','split','gallery','outer']
const r=n=>JSON.parse(fs.readFileSync(n+'.json'))
const fmt=(n,d=1)=>n.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d})
const views=['Anflug','Trennlinie','A · Galerie','B · Außenring']
const features=[
 ['Geschwungene Überdachung mit verglasten Leitständen und kühlem Licht.','Hochstraße mit offener Skyline und separater Gegenfahrbahn.'],
 ['Versorgungstunnel mit Rohrleitungen, Stahlrahmen und Kabeltrassen.','Offene Stahlbrücke über dem Schmelzkanal mit Gießanlagen, Dampf und Funken.'],
 ['Achteckige Schutzrippen und leuchtende Feldemitter.','Freiliegende Kühlspulen und elektrische Entladungen am Reaktorring.']
]
async function main(){
 const images={},tiles=[]
 for(const [i,name] of names.entries()){
   const y=76+i*388
   for(const [v,stage] of ['before','after'].entries()){
     for(const m of modes){
       const file=stage+'/'+i+'-'+m+'.png'
       const data=await sharp(file).webp({quality:93,smartSubsample:true}).toBuffer()
       images[i+'-'+m+'-'+v]='data:image/webp;base64,'+data.toString('base64')
     }
     tiles.push({input:await sharp(stage+'/'+i+'-gallery.png').resize(624,351).png().toBuffer(),top:y,left:16+v*640})
     tiles.push({input:await sharp(stage+'/'+i+'-outer.png').resize(624,351).png().toBuffer(),top:y,left:1296+v*640})
   }
   tiles.push({input:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="32"><text font-family="Arial" font-weight="bold" font-size="21" x="0" y="24" fill="#eefaff">0'+(i+1)+'   '+name.toUpperCase()+'</text></svg>'),top:y-32,left:16})
 }
 const headers=['A   /   GALERIE    ·    VORHER','A   /   GALERIE    ·    NACHHER','B   /   AUSSENRING    ·    VORHER','B   /   AUSSENRING    ·    NACHHER']
 for(let k=0;k<4;k++)tiles.push({input:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="624" height="40"><rect width="624" height="4" fill="'+(k<2?'#76eaff':'#ffb04c')+'"/><text font-family="Arial" font-size="23" font-weight="bold" x="0" y="32" fill="'+(k<2?'#76eaff':'#ffb04c')+'">'+headers[k]+'</text></svg>'),top:4,left:16+640*k})
 await sharp({create:{width:2576,height:1220,channels:3,background:'#091523'}}).composite(tiles).png().toFile('Sektoren.png')
 const rows=[]
 {
   const old=r('drive-before'),now=r('drive-now')
   for(const [i,mode] of ['Windows','Android-Profil'].entries())for(let j=0;j<3;j++){
     const a=old[i][j],b=now[i][j]
     rows.push('<tr><td>'+mode+'</td><td>'+names[j]+'</td>'+['fps','p95','submit95','maxCalls','triangles'].map(k=>'<td>'+fmt(a[k],k==='triangles'||k==='maxCalls'?0:1)+' → '+fmt(b[k],k==='triangles'||k==='maxCalls'?0:1)+'</td>').join('')+'</tr>')
   }
 }
 const template=fs.readFileSync(path.join(__dirname,'vectorfall-branches-report.html'),'utf8')
 fs.writeFileSync('Vergleich.html',template.replace('/*SOURCE*/',JSON.stringify({images,features,names,modes,views})).replace('<!--ROWS-->',rows.join('')))
}
main().catch(e=>{console.error(e);process.exitCode=1})
