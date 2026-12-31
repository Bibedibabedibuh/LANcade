const fs=require('node:fs')
const assert=require('node:assert/strict')

// Exercise the same composer as a running game. No changes to the live match.
module.exports=async function checkMotion(f){
 const result=await f.locator('#realm').evaluate(async(_,shots)=>{
  const {sheets}=await import('./motion-data.js')
  const {scene}=await import('./scene.js')
  const {actor,facing,building,combat,flag,fieldArt}=await import('./motion.js')
  const {health}=await import('./rules.js')
  const {texture,levelArt,grass}=await import('./art.js')
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=192
  const c=canvas.getContext('2d',{willReadFrequently:true})
  const fingerprint=draw=>{
   c.clearRect(0,0,192,192);draw()
   return c.getImageData(0,0,192,192).data.reduce((s,n)=>Math.imul(s^n,16777619),1)
  }
  let frames=0
  await Promise.all(Object.entries(sheets).map(async([key,{size,cols,seq}])=>{
   if(/^[bu]\d/.test(key)&&!(sheets[key].span>0))throw Error('Missing native dimensions '+key)
   const img=texture('motion/'+key+'.webp')
   await img.decode()
   for(const [offset,n,ms] of Object.values(seq)){
    if(!ms||!n||img.naturalWidth!==cols*size||img.naturalHeight<Math.ceil((offset+n)/cols)*size)throw Error(key)
    frames+=n
   }
  }))
  // Geometry is in projected map pixels. Atlas cell resolution must never affect model size.
  const {championArt}=await import('./champion-art.js')
  const {animations}=await import('./champion-frames.js')
  const {profile}=await import('./champions.js')
  const {actors}=await import('./catalog.js')
  const {fighter}=await import('./art.js')
  const measure=draw=>{
   const calls=[]
   c.drawImage=(img,...args)=>calls.push(args.slice(-4))
   try{draw()}finally{delete c.drawImage}
   if(!calls.length)throw Error('Missing draw')
   return calls.at(-1)
  }
  const near=(a,b)=>{if(!(Math.abs(a-b)<.001))throw Error('Scale '+a+' vs '+b)}
  const face=facing(1,-1)
  for(const sheet of Object.values(animations))for(const [file] of Object.values(sheet))
   await texture('champions/'+file).decode()
  for(const tile of [16,32,55]){
   const scale=tile*1.2/32
   const keep=measure(()=>building(c,{k:0,l:1,x:0,y:0,hp:1},0,0,tile*4,0,null,0,true))
   near(keep[2],sheets['b0-1'].span*scale)
   for(let k=0;k<12;k++){
    const sheet=sheets['u'+k]
    const size=sheet.span*scale*(k===6?.9:1)
    for(const [walk,phase] of [[false,null],[true,null],[false,0]]){
     const [x,y,w,h]=measure(()=>actor(c,k,0,0,tile,face,190,walk,phase))
     near(w,size);near(h,size);near(x,-sheet.x*size);near(y,-sheet.y*size)
    }
    await texture(actors[k].frame[0]).decode()
    near(measure(()=>fighter(c,k,0,0,tile))[2],actors[k].span*scale)
   }
   for(let hero=0;hero<8;hero++){
    const p={hero,kills:0,conquests:0,raids:0,age:2}
    const {skin,air}=profile(p)
    for(const pose of ['idle','walk','attack','die']){
     const [,,,dirs]=animations[skin][pose]
     const [,,sw,sh,ax,ay]=dirs[0][0]
     const [x,y,w,h]=measure(()=>championArt(c,p,0,0,tile,face,0,pose==='walk',pose==='attack'?-1:null,pose==='die'?0:null))
     near(w,sw*scale);near(h,sh*scale);near(x,-ax*scale);near(y,-ay*scale-(air?tile*46/32:0))
    }
   }
  }
  const blank=fingerprint(()=>{})
  for(let k=0;k<6;k++){
   const field=(time,reduced)=>fingerprint(()=>fieldArt(c,k,96,96,14,4,time,reduced))
   if(field(120,false)===blank||field(120,true)===blank||field(120,true)!==field(900,true))throw Error('Spell field '+k)
  }
  const worker=ms=>fingerprint(()=>building(c,{k:4,l:1,until:20,x:0,y:0},96,96,80,ms,null,ms,false))
  if(!sheets.u12||worker(120)===worker(320))throw Error('Builder motion')
  const banner=(color,time)=>fingerprint(()=>flag(c,46,168,132,color,time))
  const blue=banner('#45baff',0)
  const wave=new Set(Array.from({length:7},(_,i)=>banner('#45baff',125*i)))
  if(wave.has(blank)||wave.size!==7||blue!==banner('#45baff',875)||blue===banner('#fa574f',0))
   throw Error('Flag animation or player tint is missing '+JSON.stringify([blank,blue,[...wave],banner('#45baff',875),banner('#fa574f',0)]))
  for(let k=0;k<12;k++){
   await texture((await import('./catalog.js')).actors[k].frame[0]).decode()
   const sample=(face,time,phase)=>fingerprint(()=>actor(c,k,96,136,20,face,time,true,phase))
   const right=facing(1,-1)
   if(sample(right,30)===blank||sample(right,30)===sample(right,295)||
      sample(right,30)===sample(facing(-1,1),30)||sample(right,30,-1)===sample(right,30,0))
    throw Error('Missing motion '+k)
  }
  for(let l=1;l<=3;l++){
   const joins=new Set(Array.from({length:4},(_,i)=>fingerprint(()=>building(c,{k:16,l,hp:1,x:0,y:0},
    96,108,36,0,null,0,true,false,i))))
   if(joins.size!==4||joins.has(blank))throw Error('Missing wall connection '+l)
  }
  for(const k of [9,23]){
   const aims=new Set(Array.from({length:8},(_,turret)=>fingerprint(()=>building(c,{k,l:1,hp:1,x:0,y:0},96,108,50,100,
    {face:{turret},at:0},1000,false))))
   if(aims.size!==8||aims.has(blank))throw Error('Missing firing angles '+k)
  }
  for(const k of [0,1,2,3,4,10,11,12,13,14,15]){
   const sample=ms=>fingerprint(()=>combat(c,[0,40,120,110,110,k,1,1,2],ms,(x,y)=>[x,y],26,false))
   if(sample(74)===blank||sample(74)===sample(208)||sample(880)!==blank)throw Error('Effect '+k)
  }
  const base=[
   [0,13,13,3],[1,9,13,2],[4,13,9,3],[19,9,9,2],[8,18,13,2],[9,13,18,3],[23,9,17,2],
   [1,17,9,3],[22,6,12,1],[9,17,17,2],[4,6,16,1],[10,19,5,2],
   ...Array.from({length:14},(_,i)=>[16,20,7+i,2]),...Array.from({length:13},(_,i)=>[16,7+i,20,2])
  ].map(([k,x,y,l])=>({k,x,y,l,hp:health(k,l)}))
  base[7].hp*=.22;base[10].until=25
  await Promise.all([grass,...base.map(b=>texture(levelArt(b.k,b.l)[0]))].map(i=>i.decode()))
  const groups=[[0,21,15,4],[2,22,10,3],[11,15,21,1],[6,11,21,1],[8,7,21,2],[1,21,7,2]]
   .map(([k,x,y,n],i)=>({id:i+1,k,x,y,n,i:1,to:0,start:0,eta:1}))
  groups[1].pose=[18,13,20,20.25]
  const s={round:1,t:20,players:[{base,i:0,reserve:[],color:'#45bbff'},{base:[],i:1,color:'#ff8b79',reserve:[]}],
   sites:[],groups,settings:{theme:0},shells:[{fromX:9,fromY:17,x:21,y:15,to:0,start:19.5,end:20.9}],
   fx:[[0,13,18,11,21,2,10,0,-10,6],[0,18,13,15,21,1,11,0,-9,11],[0,15,21,18,13,2,12,3,11],
    [0,18,13,18,13,4,13],[0,21,15,20,15,0,14,1,0],[0,7,21,7,20,2,15,5,8]]}
  const board=document.createElement('canvas'),view=scene(board,x=>x)
  board.style.cssText='position:fixed;left:-2000px;top:0;width:1280px;height:760px'
  document.body.append(board)
  try{
   view.update({...s,t:19.75,fx:[],groups:groups.map(u=>u.k===1?{...u,x:u.x+.35}:u)})
   view.update(s);view.update(s)
   view.render(s,{focus:0,dx:0,dy:0,zoom:1.55},performance.now()+142)
   return {frames,files:Object.keys(sheets).length,pic:shots?board.toDataURL('image/jpeg',.95):null}
  }finally{board.remove()}
 },!!process.env.LC_SHOTS)
 assert.ok(result.frames>900)
 if(result.pic)fs.writeFileSync('out/kronenkrawall/animations.jpg',Buffer.from(result.pic.split(',')[1],'base64'))
 console.log('PASS',result.frames,'motion frames in',result.files,'sheets, native scale at three zoom levels, flags, all actors, eight turret angles and combat effects')
}
