// Run after baking. Compare both representations on the same cell grid.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp'),assert=require('node:assert/strict')
const root=path.resolve(process.argv[2]||path.join(__dirname,'../../app/public/castle/art'))
const {masks}=require(root+'/team-masks.js'),{sizing}=require(root+'/sizing.js')
const {regalia,allies,retainers}=require('../../app/public/castle/regalia.js')
const {designs}=require('./regalia.cjs')
const {packs}=require('../../app/public/castle/art/packs.js')
const ids=[...Array.from({length:37},(_,i)=>i),...packs.filter(x=>x[4]==='Welle').map(x=>x[0]),...regalia]
const tint=new Set([0,1,2,3,4,5,7,28,29,30,32,33,34,...allies,...retainers])
const load=name=>sharp(root+'/'+name+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true})
function inspect(src,name,x,y,n,dyed){
 const {data,info}=src,step=info.width*4
 let l=n,t=n,r=-1,b=-1,count=0,key=0
 const cell=Buffer.alloc(n*n*4)
 for(let row=0;row<n;row++){
  const start=(y+row)*step+x*4
  data.copy(cell,row*n*4,start,start+n*4)
  for(let col=0;col<n;col++){
   const i=start+4*col
   if(data[i+3]<60)continue
   l=Math.min(l,col);t=Math.min(t,row);r=Math.max(r,col);b=Math.max(b,row);count++
   if(data[i]>35&&data[i+1]<24&&data[i+2]<24)key++
  }
 }
 const issue=[]
 if(count<(n===40?18:280))issue.push('empty')
 if(l<=0||t<=0||r>=n-1||b>=n-1)issue.push('edge')
 if(dyed){
  const runs=Buffer.from(masks[name]?.[x+','+y]??'','base64')
  if(!runs.length||runs.length%3)issue.push('no dye')
  for(let i=0;i<runs.length;i+=3){
   const start=runs.readUInt16LE(i),end=start+runs[i+2]
   if(end>n*n||end<=start)issue.push('range')
   for(let j=start;j<end;j++)if(cell[j*4+3]<20)issue.push('transparent dye')
  }
 }
 return {issue,bounds:[l,t,r,b],cell}
}
async function run(){
 const atlas=await load('actors'),bad=[],dupes=[],offsets=[],identical=[],heads=new Map()
 let total=0,masksChecked=0
 assert.deepEqual(Object.keys(designs).sort(),[...regalia].sort())
 for(const id of ids){
  const base=typeof id==='number',named=regalia.includes(id)
  assert(Number.isFinite(sizing[id]))
  for(const west of [false,true]){
   const full=(west?'west/':base?'company/':named?'lords/':'packs/')+id
   const small=west?'west-small/'+id:base?'actors':'small/'+id
   const cols=west?3:5,shared=base&&!west
   const hi=await load(full),lo=shared?atlas:await load(small)
   assert.deepEqual([hi.info.width,hi.info.height],[cols*160,1920])
   if(!shared)assert.deepEqual([lo.info.width,lo.info.height],[cols*40,480])
   for(let d=0;d<cols;d++){
    const seen=[new Map(),new Map()]
    for(let f=0;f<12;f++){
     const a=inspect(hi,full,d*160,f*160,160,tint.has(id))
     const b=inspect(lo,small,(shared?id%8*200:0)+40*d,(shared?Math.floor(id/8)*480:0)+f*40,40,tint.has(id))
     for(const [k,q] of [a,b].entries()){
      const at=[id,west?d+5:d,f,k]
      if(q.issue.length)bad.push([...at,...new Set(q.issue)])
      const key=q.cell.toString('base64')
      if(seen[k].has(key))dupes.push([...at,seen[k].get(key)])
      seen[k].set(key,f)
      if(!west&&f===0&&d===3&&k===0){
       if(heads.has(key))identical.push([id,heads.get(key)])
       heads.set(key,id)
      }
     }
     if(a.bounds.some((v,i)=>Math.abs(v/4-b.bounds[i])>2))offsets.push([id,west,d,f])
     total++
     if(tint.has(id))masksChecked+=2
    }
   }
  }
 }
 console.log({total,models:ids.length,masksChecked,bad:bad.length,dupes:dupes.length,identical,offsets:offsets.length})
 if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify({total,masksChecked,bad,dupes,offsets,identical}))
 if(bad.length||dupes.length||identical.length||offsets.length){
  console.log(bad.slice(0,8),dupes.slice(0,8),offsets.slice(0,8))
  process.exitCode=1
 }
}
run()
