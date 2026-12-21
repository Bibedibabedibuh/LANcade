// Pack the four transparent 4×8 animation sheets in the order listed in castle-art.md.
// Each 128 px cell keeps the ground contact at y=116, regardless of pose.
const sharp=require('sharp')
const files=process.argv.slice(2)
if(files.length!==4)throw Error('Vier Animationsbögen angeben')
async function pack(file,sheet){
 const {data,info:{width:w,height:h}}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const alpha=(x,y)=>data[4*(y*w+x)+3]
 // Find transparent gaps close to the ideal cell boundaries.
 function split(n,size,weight){
  return Array.from({length:n+1},(_,i)=>{
   if(i===0||i===n)return i?size:0
   const center=i*size/n,margin=size/n*.29
   let best=Infinity,cut
   for(let p=Math.ceil(center-margin);p<center+margin;p++){
    const cost=weight(p)+Math.abs(p-center)*.16
    if(cost<best){best=cost;cut=p}
   }
   return cut
  })
 }
 const rows=split(8,h,y=>{
  let sum=0
  for(let x=0;x<w;x++)sum+=alpha(x,y)>64
  return sum
 })
 const layers=[]
 for(let row=0;row<8;row++){
  const top=rows[row],bottom=rows[row+1]
  const cols=split(4,w,x=>{
   let sum=0
   for(let y=top;y<bottom;y++)sum+=alpha(x,y)>64
   return sum
  })
  for(let col=0;col<4;col++){
   const l=cols[col],r=cols[col+1]
   let x1=r,y1=bottom,x2=l,y2=top
   for(let y=top;y<bottom;y++)for(let x=l;x<r;x++)if(alpha(x,y)>110){
    x1=Math.min(x,x1);x2=Math.max(x,x2);y1=Math.min(y,y1);y2=Math.max(y,y2)
   }
   const width=x2-x1+1,height=y2-y1+1
   if(width<100||height<80)throw Error('Leere Zelle '+[sheet,row,col])
   const scale=Math.min(116/width,108/height,105/(h/8))
   const dx=Math.round(width*scale),dy=Math.round(height*scale)
   const input=await sharp(file).extract({left:x1,top:y1,width,height}).resize(dx,dy,{fit:'fill'}).png().toBuffer()
   layers.push({input,left:(sheet*4+col)*128+Math.round((128-dx)/2),top:row*128+116-dy})
  }
 }
 return layers
}
Promise.all(files.map(pack)).then(layers=>sharp({create:{width:2048,height:1024,channels:4,background:'#00000000'}})
 .composite(layers.flat()).webp({quality:95}).toFile('app/public/castle/motion.webp')).then(console.log)
