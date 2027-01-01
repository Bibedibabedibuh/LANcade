const sharp=require('sharp'),path=require('node:path'),fs=require('node:fs')
const {start,finish,dim}=require('./raster.cjs')
const {mount}=require('./rider.cjs')
const dest=process.argv[2]
const {designs}=require('./regalia.cjs')
const {allies,retainers}=require('../../app/public/castle/regalia.js')
const h=160
function pose(id,f,d,render,scale){
 const lord=designs[id]?id:null
 if(lord)id=designs[lord][0]
 const mounted=[0,32,27].includes(id)
 const rig={id,lord,step:f>0&&f<5?(f-1)*Math.PI/2:0,walk:f>0&&f<5,strike:f>=5&&f<=8?f-5:-1,fall:[.22,.64,1][f-9]??0}
 start(d,scale,mounted?41:35,render)
 if(mounted)mount(rig)
 else if(id==='ballista'||[14,16,17,18,19,22,23,25,26,'boar'].includes(id))require('./beasts.cjs')(rig)
 else require('./infantry.cjs')(rig)
 return finish()
}
const parse=s=>s.split(',').map(v=>isNaN(+v)?v:+v)
const small=(raw,w,h)=>sharp(raw,{raw:{width:w,height:h,channels:4}})
async function preview(){
 const ids=parse(process.argv[3]),dirs=parse(process.argv[4]),poses=parse(process.argv[5])
 const frames=[]
 for(const [j,id] of ids.entries())for(const [k,f] of poses.entries())for(const [i,d] of dirs.entries()){
  const b=pose(id,f,d,true,[0,27,32].includes(id)?2.32:2.86)
  const data=await small(b,dim,dim).resize(h).raw().toBuffer()
  for(let n=0;n<data.length;n+=4)if(data[n]>32&&data[n+1]<22&&data[n+2]<22){const t=data[n];data[n]=.16*t;data[n+1]=.42*t;data[n+2]=t}
  frames.push({input:data,raw:{width:h,height:h,channels:4},left:i*h,top:(j*poses.length+k)*h})
 }
 await sharp({create:{width:h*dirs.length,height:h*ids.length*poses.length,channels:4,background:'#253039'}}).composite(frames).png().toFile(dest+'/proof.png')
}
if(!dest||!process.argv[3])throw Error('Usage: node tools/castle-company/bake.cjs OUTPUT_DIRECTORY all')
if(process.argv[3]!=='all')preview()

// The entire sheet, including every weapon tip, shares one projection.
// Oversample at 320px and make both levels directly from the same renders.
const ids=[...Array.from({length:37},(_,i)=>i),'gnoll','berserker','ogre','boar','twin','iron','axeman','bonecaller','blade','thrower','ballista','mage',...Object.keys(designs)]
const project=path.resolve(__dirname,'../../app/public/castle/art')
const {Worker,isMainThread,parentPort}=require('node:worker_threads')
const file=id=>typeof id==='number'?'company/'+id:designs[id]?'lords/'+id:'packs/'+id
function applyMasks(data,cell,width,height,sheet,ox=0,oy=0){
 for(let y=0;y<height;y+=cell)for(let x=0;x<width;x+=cell){
  const bytes=[]
  let prev=-2
  for(let i=0;i<cell*cell;i++){
   const off=((y+Math.floor(i/cell))*width+x+i%cell)*4,r=data[off],g=data[off+1],b=data[off+2]
   if(data[off+3]<28||r<30||g!==0||b!==0)continue
   if(prev===i-1&&bytes.at(-1)<255)bytes[bytes.length-1]++
   else bytes.push(i&255,i>>8,1)
   prev=i
  }
  if(bytes.length)sheet[(ox+x)+','+(oy+y)]=Buffer.from(bytes).toString('base64')
 }
}
// Anchor the palette to coloured facets and retain tiny heraldic details.
function ink(b,w,cloth){
 const core=w===40
 for(let i=0;i<b.length;i+=4){
  const a=b[i+3]
  if(a< (core?47:69)){b.fill(0,i,i+4);continue}
  b[i+3]=Math.min(255,Math.round(a*(core?1.36:1.21)))
  // The rasterizer reserves pure red for cloth. Count coverage before
  // resampling so a narrow sash survives at overview scale.
  if(cloth){
   const ratio=dim/w,k=i>>2,origin=((k%w)+Math.floor(k/w)*dim)*ratio*4
   let count=0,value=0
   for(let y=origin;y<origin+ratio*dim*4;y+=dim*4)for(let p=y;p<y+ratio*4;p+=4){
    if(cloth[p+3]&&cloth[p+1]===0&&cloth[p+2]===0){count++;value+=cloth[p]}
   }
   if(count>=ratio*ratio*(core?.24:.5)){
    b[i+1]=b[i+2]=0;b[i]=Math.min(255,Math.round(value/count)+12)
    continue
   }
   b[i+2]=Math.max(31,b[i+2])
  }
  for(let k=0;k<3;k++){
   const v=b[i+k],steps=core?8:12
   b[i+k]=Math.max(6,Math.min(255,Math.round((v*(core?1.16:1.07)-(core?3:7))/steps)*steps))
  }
 }
}
const options={palette:true,dither:0,effort:3,colours:256}
async function bake(id){
 const dyed=[0,1,2,3,4,5,7,28,29,30,32,33,34,...allies,...retainers].includes(id)
 const name=file(id),fname=dest+'/'+name+'.png',key=typeof id==='number'
 let extent=0
 for(let f=0;f<12;f++)for(let d=0;d<8;d++)extent=Math.max(extent,pose(id,f,d,false,1))
 const scale=(dim/2-9)/extent
 const full=Buffer.alloc(800*1920*4),mini=Buffer.alloc(200*480*4)
 const reverse=Buffer.alloc(480*1920*4),reverseMini=Buffer.alloc(120*480*4)
 for(let f=0;f<12;f++)for(let d=0;d<8;d++){
  const raw=pose(id,f,d,true,scale)
  const west=d>=5,cols=west?3:5,col=west?d-5:d
  for(const [w,target] of [[160,west?reverse:full],[40,west?reverseMini:mini]]){
   const b=await small(raw,dim,dim).resize(w,w,{kernel:'mks2021'}).raw().toBuffer()
   ink(b,w,dyed?raw:null)
   for(let y=0;y<w;y++)b.copy(target,((f*w+y)*cols+col)*w*4,y*w*4,(y+1)*w*4)
  }
 }
 await small(full,800,1920).png(options).toFile(fname)
 await small(reverse,480,1920).png(options).toFile(dest+'/west/'+id+'.png')
 await small(reverseMini,120,480).png(options).toFile(dest+'/west-small/'+id+'.png')
 const masks={}
 if(dyed){
  for(const [k,b,w,h] of [[name,full,160,5],['west/'+id,reverse,160,3],['west-small/'+id,reverseMini,40,3],...(!key?[['small/'+id,mini,40,5]]:[])]){
   applyMasks(b,w,w*h,w*12,masks[k]={})
  }
 }
 if(key)fs.writeFileSync(dest+'/company/'+id+'.raw',mini)
 else await small(mini,200,480).png(options).toFile(dest+'/small/'+id+'.png')
 return {name,masks,extent:+extent.toFixed(2)}
}
async function generate(){
 const masks=Object.fromEntries(Object.entries(require(project+'/team-masks.js').masks).filter(([k])=>!/^((company|west|west-small|lords|small)\/|actors$)/.test(k)))
 const sizes={}
 for(const dir of ['company','small','packs','lords','west','west-small'])fs.mkdirSync(dest+'/'+dir,{recursive:true})
 const queue=process.env.CC_PICK?parse(process.env.CC_PICK):ids.slice()
 await Promise.all(Array.from({length:Math.min(6,queue.length)},()=>new Promise((resolve,reject)=>{
  const w=new Worker(__filename,{argv:[dest,'all']})
  w.on('error',reject)
  w.on('message',({name,masks:mask,extent})=>{
   sizes[name]=extent
   Object.assign(masks,mask)
   if(queue.length)w.postMessage(queue.shift())
   else w.terminate().then(resolve)
  })
  w.postMessage(queue.shift())
 })))
 if(process.env.CC_PICK){fs.writeFileSync(dest+'/scales.json',JSON.stringify(sizes));return}
 const base=Buffer.alloc(1600*2400*4)
 masks.actors={}
 for(let id=0;id<37;id++){
  const px=fs.readFileSync(dest+'/company/'+id+'.raw')
  const x=id%8*200,y=Math.floor(id/8)*480
  for(let j=0;j<480;j++)px.copy(base,((y+j)*1600+x)*4,j*800,(j+1)*800)
  if(masks['company/'+id])applyMasks(px,40,200,480,masks.actors,x,y)
 }
 await small(base,1600,2400).png({...options,effort:6}).toFile(dest+'/actors.png')
 const ordered=Object.fromEntries(ids.map(id=>[id,sizes[file(id)]]))
 fs.writeFileSync(dest+'/scales.json',JSON.stringify(ordered))
 // Keep the original ground scale even when a new weapon needs more margin.
 const footprints=require('./footprints.json')
 const factors=ids.map(id=>{
  const base=designs[id]?.[0]??id
  return [id,+(ordered[id]/footprints[base]).toFixed(5)]
 })
 fs.writeFileSync(dest+'/sizing.js','// Generated by tools/castle-company/bake.cjs\nexport const sizing='+JSON.stringify(Object.fromEntries(factors))+'\n')
 fs.writeFileSync(dest+'/team-masks.js','// Horizontal team-color runs per cell, encoded as [offset low, high, length].\nexport const masks='+JSON.stringify(Object.fromEntries(Object.entries(masks).sort(([a],[b])=>a.localeCompare(b,'en'))))+'\n')
 console.log(ordered)
}
if(process.argv[3]==='all'){
 if(isMainThread)generate()
 else{
  sharp.concurrency(1)
  parentPort.on('message',async id=>parentPort.postMessage(await bake(id)))
 }
}
