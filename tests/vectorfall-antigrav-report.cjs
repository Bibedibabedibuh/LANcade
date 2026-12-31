// Run vectorfall-antigrav.cjs or vectorfall-descent.cjs with --photos, --movie and no flag for
// each revision (--before uses the frozen public/vectorfall directory).
// Run vectorfall-audio.cjs with --antigrav or --descent. Use --descent here for falls.
const fs=require('node:fs'),sharp=require('sharp')
const crash=process.argv.includes('--descent')
const root=crash?'out/vectorfall/descent/':'out/vectorfall/antigrav/'
const sectors=['Metroplex','Foundry','Meltdown'],phases=crash?[30,46,60,76,88]:[15,36,55,80,92]
const source=(i,k,t)=>root+['before','after'][k]+'/'+i+'-'+t+'.png'
const encode=(buf,mime)=>'data:'+mime+';base64,'+buf.toString('base64')
const read=name=>JSON.parse(fs.readFileSync(root+'drive-'+name+'.json'))
const fmt=(x,n)=>x.toFixed(n).replace('.',',')
async function run(){
 const layers=[],slides=[],films=[]
 let rows=''
 for(let i=0;i<3;i++){
   slides[i]=[];films[i]=[]
   for(let k=0;k<2;k++){
     const x=24+k*980,y=26+i*618
     layers.push({left:x,top:y,input:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="960" height="48"><text x="0" y="31" font-family="Arial" font-size="27" font-weight="bold" fill="#e1edff">'+sectors[i].toUpperCase()+'</text><text x="952" y="31" text-anchor="end" font-family="Arial" font-size="24" fill="'+(k?'#74ecff':'#a0b0bd')+'">'+(k?'NACHHER':'VORHER')+'</text></svg>')})
     layers.push({left:x,top:y+48,input:await sharp(source(i,k,crash?76:55)).resize(960).png().toBuffer()})
     slides[i][k]=[]
     for(const t of phases)slides[i][k].push(encode(await sharp(source(i,k,t)).resize(1280,720).webp({quality:93}).toBuffer(),'image/webp'))
     const file=root+['before','after'][k]+'/film/'+i+'-'
     films[i][k]=[]
     for(let j=0;j<60;j++)films[i][k].push(encode(await sharp(file+j*2+'.webp').resize(768,432).jpeg({quality:86}).toBuffer(),'image/jpeg'))
   }
 }
 await sharp({create:{width:1988,height:1870,channels:3,background:'#081322'}}).composite(layers).png().toFile(root+'Sektoren.png')
 const before=read('before'),after=read('now')
 for(let j=0;j<2;j++)for(let i=0;i<3;i++){
   const a=before[j][i],b=after[j][i]
   if(a.frames!==476||b.frames!==476||before[j].mobile!==!!j)throw Error('wrong sample')
   rows+='<tr><th>'+(j?'Mobil¹':'Windows')+' · '+sectors[i]+'</th>'
   for(const [key,n] of [['fps',2],['p95',1],['submit95',1],['calls',2],['triangles',0]]){
     rows+='<td>'+fmt(a[key],n)+' → <b>'+fmt(b[key],n)+'</b></td>'
   }
   rows+='</tr>'
 }
 const sound=sectors.map((s,i)=>['Vorher','Nachher'].map(k=>encode(fs.readFileSync(root+k+(crash?'shaft'+i:'')+'.wav'),'audio/wav')))
 const html=fs.readFileSync('tests/vectorfall-antigrav.html','utf8').replace('<!--metrics-->',rows)
   .replace('/*data*/',JSON.stringify({slides,films,sound,crash}))
 fs.writeFileSync(root+'Vergleich.html',html)
}
run().catch(e=>{console.error(e);process.exitCode=1})
