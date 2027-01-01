const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp')
const root=process.argv[2]||path.resolve(__dirname,'../../app/public/castle/art')
const {packs}=require('../../app/public/castle/art/packs.js')
const ids=[...Array.from({length:37},(_,i)=>'company/'+i),...packs.filter(x=>x[4]==='Welle').map(x=>'packs/'+x[0])]
async function verify(){
 const errors=[],boxes=[],combined=[],sizes=[]
 let total=0
 const atlas=await sharp(root+'/actors.png').ensureAlpha().raw().toBuffer()
 for(const [idx,id] of ids.entries()){
  const data=await sharp(root+'/'+id+'.png').ensureAlpha().raw().toBuffer()
  if(data.length!==800*1920*4)throw Error(id)
  const mini=idx>=37?await sharp(root+'/'+id.replace('packs','small')+'.png').ensureAlpha().raw().toBuffer():atlas
  const samples=[]
  for(let d=0;d<5;d++){
   const seen=new Map()
   for(let f=0;f<12;f++){
    total++
    let x0=160,x1=0,y0=160,y1=0,area=0,low=0
    const raw=Buffer.alloc(160*160*4)
    for(let y=0;y<160;y++){
     const source=((f*160+y)*800+160*d)*4
     data.copy(raw,y*640,source,source+640)
     for(let x=0;x<160;x++)if(data[source+4*x+3]>64){
      x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);area++
     }
    }
    const off=idx>=37?0:Math.floor(idx/8)*480*1600+idx%8*200
    for(let y=0;y<40;y++)for(let x=0;x<40;x++)if(mini[(off+(f*40+y)*(idx>=37?200:1600)+40*d+x)*4+3]>64)low++
    if(low<18||area<300||x0<2||y0<2||y1>=158||x1>=158)errors.push([id,d,f,area,low,x0,x1,y0,y1])
    const key=raw.toString('base64')
    if(seen.has(key))boxes.push([id,d,seen.get(key),f])
    seen.set(key,f)
    if(f===0)samples.push([x0,x1,y0,y1])
    if(f===0&&d===3)combined.push({input:raw,raw:{width:160,height:160,channels:4},left:idx%7*160,top:Math.floor(idx/7)*160})
   }
  }
  sizes.push(samples)
 }
 if(process.argv[3]){
  fs.writeFileSync(process.argv[3]+'/boxes.json',JSON.stringify(sizes))
  await sharp({create:{width:1120,height:1120,channels:4,background:'#253039'}}).composite(combined).png().toFile(process.argv[3]+'/contact.png')
 }
 console.log(total,'cells per scale, empty or clipped',errors.length,errors.slice(0,6),'duplicates',boxes.length,boxes.slice(0,15))
 if(errors.length||boxes.length)process.exitCode=1
}
verify()
