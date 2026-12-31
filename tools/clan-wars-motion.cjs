// Bake native triangle strips and nested timelines from the supplied archive.
// Run after clan-wars-art.py. Only the sampled WebP sheets ship in LANcade.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp')
const {createHash}=require('node:crypto')
const root=path.resolve(__dirname,'../out/kronenkrawall/web-coc')
const out=path.resolve(__dirname,'../app/public/kronenkrawall/motion')
const catalog={}
const sums=JSON.parse(fs.readFileSync(path.join(root,'checksums.json')))
function read(file){
 const expected=sums[file]
 if(!expected)throw Error('Missing asset: '+file)
 const data=fs.readFileSync(path.join(root,file))
 if(createHash('sha256').update(data).digest('hex')!==expected)throw Error('Asset changed: '+file)
 return data
}
const graph=name=>JSON.parse(read('public/assets/'+name+'/graph.json'))
const identity=[1,0,0,0,1,0],white=[1,1,1,1,0,0,0,0]
const compose=([a,b,x,c,d,y],[e,f,u,g,h,v])=>[a*e+b*g,a*f+b*h,x+a*u+b*v,c*e+d*g,c*f+d*h,y+c*u+d*v]
function pose(s,name,t,angle=0){
 const parts=[]
 function visit(id,frame,m,color,blend){
  const clip=s.clips[id]
  if(clip){
   for(const [slot,mat,tint] of clip.frames[clip.timeline[frame%clip.timeline.length]]){
    const child=clip.children[slot],ctrl=clip.names[slot]
    if(['bounds','gearup','builder_out'].includes(ctrl))continue
    const f=ctrl==='turret'?angle:ctrl==='resource'?60:Math.floor(frame*(s.clips[child]?.fps||clip.fps)/clip.fps)
    const col=s.colors[tint]||white
    visit(child,f,compose(m,s.matrices[mat]||identity),
     col.map((v,i)=>i<4?v*color[i]:v*color[i-4]+color[i]),clip.blending[slot]||blend)
   }
  }else{
   const [a,b,x,c,d,y]=m
   if(!s.shapes[id])throw Error(name+' missing shape '+id)
   for(const [tex,vertices] of s.shapes[id]){
    const points=[]
    for(let i=0;i<vertices.length;i+=4){
     const u=vertices[i],v=vertices[i+1]
     points.push([a*u+b*v+x,c*u+d*v+y,vertices[i+2],vertices[i+3]])
    }
    parts.push({points,color,blend,file:s.textures[tex].path})
   }
  }
 }
 visit(s.exports[name],t,identity,white,0)
 return parts
}

// Rasterise the mesh in source order. The intermediate buffer stores straight
// alpha. Downsampling the whole padded cell also smooths the triangle edges.
function triangle(dst,n,tex,color,blend,A,B,C){
 const [x,y,u,v]=A,a=B[0]-x,b=C[0]-x,c=B[1]-y,d=C[1]-y,det=a*d-b*c
 if(Math.abs(det)<.001)return
 const x0=Math.max(0,Math.floor(Math.min(x,B[0],C[0]))),x1=Math.min(n,Math.ceil(Math.max(x,B[0],C[0])))
 const y0=Math.max(0,Math.floor(Math.min(y,B[1],C[1]))),y1=Math.min(n,Math.ceil(Math.max(y,B[1],C[1])))
 const {data,info:{width:w,height:h}}=tex
 for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
  const p=i+.5-x,q=j+.5-y,r=(p*d-q*b)/det,s=(q*a-p*c)/det
  if(r<0||s<0||r+s>1)continue
  const tx=Math.min(w-1,Math.max(0,Math.floor((u+r*(B[2]-u)+s*(C[2]-u))*w)))
  const ty=Math.min(h-1,Math.max(0,Math.floor((v+r*(B[3]-v)+s*(C[3]-v))*h)))
  const k=4*(ty*w+tx),o=4*(j*n+i),alpha=Math.min(1,data[k+3]/255*color[3]+color[7])
  if(alpha<=0)continue
  const back=dst[o+3]/255,total=alpha+back*(1-alpha)
  for(let l=0;l<3;l++){
   let src=Math.min(255,Math.max(0,data[k+l]*color[l]+255*color[4+l]))
   const base=dst[o+l]
   if(blend===8)src+=back*Math.min(base,255-src)
   if(blend===3)src*=1-back+back*base/255
   if(blend===4)src+=back*base*(1-src/255)
   dst[o+l]=Math.round((src*alpha+base*back*(1-alpha))/total)
  }
  dst[o+3]=Math.round(total*255)
 }
}
function bounds(frames){
 let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
 for(const parts of frames)for(const {points} of parts)for(const [x,y] of points){
  l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
 }
 return [l,t,r,b]
}
async function bake(key,size,clips){
 const frames=[],seq={}
 for(const [tag,{duration,count,fps,action=0,draw}] of Object.entries(clips)){
  seq[tag]=[frames.length,count,Math.round(duration*1000/fps),action/duration]
  for(let i=0;i<count;i++){
   const hit=action>0&&i===Math.floor(action*count/duration)
   frames.push(draw(hit?action:Math.floor(i*duration/count)))
  }
 }
 if(seq.idle&&frames.length>1&&frames.every(f=>JSON.stringify(f)===JSON.stringify(frames[0]))){
  frames.length=seq.idle[1]=1
 }
 const [l,t,r,b]=bounds(frames),n=size*2,scale=(n-6)/Math.max(r-l,b-t)
 if(!(scale>0))throw Error(key+' empty')
 const ox=(n-(l+r)*scale)/2,oy=(n-(t+b)*scale)/2
 const cols=Math.ceil(Math.sqrt(frames.length)),width=cols*n,height=n*Math.ceil(frames.length/cols)
 const sheet=Buffer.alloc(width*height*4),textures=new Map()
 let left=n,right=0,bottom=0
 for(const [idx,parts] of frames.entries()){
  const cell=Buffer.alloc(n*n*4)
  for(const {points,color,blend,file} of parts){
   if(!textures.has(file)){
    textures.set(file,await sharp(read('public/'+file)).ensureAlpha().raw().toBuffer({resolveWithObject:true}))
   }
   const pts=points.map(([x,y,u,v])=>[x*scale+ox,y*scale+oy,u,v])
   for(let j=2;j<pts.length;j++)triangle(cell,n,textures.get(file),color,blend,pts[j-2],pts[j-1],pts[j])
  }
  // Align masonry independently of the shadow and animated chimney smoke.
  if(!idx&&key.startsWith('build')){
   for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(cell[(j*n+i)*4+3]>200){
    left=Math.min(left,i);right=Math.max(right,i);bottom=j
   }
  }
  for(let i=0;i<n;i++)cell.copy(sheet,4*((Math.floor(idx/cols)*n+i)*width+idx%cols*n),i*n*4,(i+1)*n*4)
 }
 await sharp(sheet,{raw:{width,height,channels:4}}).resize(width/2,height/2).webp({quality:91,effort:3}).toFile(path.join(out,key+'.webp'))
 const normal=v=>Math.round(v/n*1000)/1000
 const [x0,y0,x1,y1]=bounds([frames.find(f=>f.length)])
 catalog[key]={size,cols,x:normal(ox),y:normal(oy),body:normal(scale*Math.max(x1-x0,y1-y0)),seq}
 // Preserve the full scene span around the native pivot, including transparent padding.
 if(/^[bu]\d/.test(key))catalog[key].span=Math.round(n/scale*1000)/1000
 else if(right>left)Object.assign(catalog[key],{x:normal((left+right)/2),y:normal(bottom),body:normal(right-left+1)})
 console.log(key,[l,t,r,b].map(Math.round).join(','),catalog[key].body)
}
async function main(){
 fs.mkdirSync(out,{recursive:true})
 for(const [k,name] of ['swordsman','pekka','archer','hogrider','goblin','wallbreaker','wallwrecker','flameflinger','wizard','healer','minion','dragon','defendingbuilder'].entries()){
  if(!name)continue
  const g=graph('troops-native/'+name),clips={}
  for(const tag of ['walk','attack','idle']){
   const state=g.levels[0].states[tag],s=g.scenes[state.scene]
   for(let i=0;i<3;i++){
    const id=state.exports[state.exports.length===9?2+2*i:i%state.exports.length],clip=s.clips[s.exports[id]]
    let duration=clip.timeline.length
    if(duration===1)duration=k===11?16:tag==='walk'?(k===6?24:36):1
    clips[tag+i]={duration,count:Math.min(duration,tag==='attack'?12:tag==='walk'||k>=9?10:5),
     fps:clip.fps,action:state.actionFrame,draw:t=>pose(s,id,t)}
   }
  }
  const states=g.levels[0].states
  const factor=states.idle.scale
  if(!(factor>0)||states.walk.scale!==factor||states.attack.scale!==factor)throw Error('Check actor scale: '+name)
  const key='u'+k
  await bake(key,[6,7,11].includes(k)?224:[1,3,9,10].includes(k)?160:112,clips)
  catalog[key].factor=factor
 }
 for(const [k,name,levels,cycle] of [[0,'townhall',[1,5,8,12,15],60],[1,'goldmine',[1,6,12],202],[4,'barracks',[1,5,10],30],[10,'laboratory',[3,7,11],48],[19,'camp',[1,4,7],37],[22,'builder',[1,3,5],94],
  [7,'workshop',[1,4,7],64],[12,'blacksmith',[1,4,8],60],[15,'monolith',[1,2,3],64],
  [16,'wall',[1,3,9],1],[18,'bomb',[1,5,9],30],[20,'goldstorage',[1,6,12],48],[21,'airdefense',[1,6,12],48]]){
  const g=graph('village-native/'+name)
  for(const [i,level] of levels.entries()){
   const refs=g.levels[level-1].refs
   const part=(ref,t)=>ref?pose(g.scenes[ref.scene],ref.export,t):[]
   const {scene,export:id}=refs.ExportName,s=g.scenes[scene],clip=s.clips[s.exports[id]]
   if(k===16){
    // Bit 0 and bit 1 connect to the back left and back right neighbour.
    await bake('b16-'+(i+1),128,{wall:{duration:4,count:4,fps:4,
     draw:mask=>part(refs[mask?'ExportName_'+mask:'ExportName'],0)}})
    continue
   }
   const duration=clip?.timeline.length>1?clip.timeline.length:cycle
   await bake('b'+k+'-'+(i+1),k?160:320,{idle:{duration,count:Math.min(duration,k===1?20:10),fps:clip?.fps??24,
    draw:t=>[...(k===7?[]:part(refs.ExportNameBase,t)),...part(refs.ExportName,k===7?0:t)]}})
   if(i===0&&[0,1,4].includes(k))await bake('build'+k,160,{idle:{duration:1,count:1,fps:24,draw:()=>part(refs.ExportNameConstruction,0)}})
  }
 }
 for(const [k,name,levels] of [[9,'cannon',[1,6,12]],[23,'mortar',[1,4,10]]]){
  const s=JSON.parse(read('reference/'+name+'/runtime.json'))
  for(const [i,l] of levels.entries()){
   const base=k===9?'basic_cannon_lvl'+Math.min(l,11)+'_base':'mortar_base',body=(k===9?'basic_turret_lvl':'mortar_lvl')+l
   await bake('b'+k+'-'+(i+1),160,{aim:{duration:8,count:8,fps:8,draw:t=>[...pose(s,base,0),...pose(s,body,0,t*45+(k===9?5:0))]}})
  }
 }
 for(const [key,asset,id] of [
  ['blast','super-bomb','fireball3b'],['smoke','super-bomb','smoke02'],['rock','super-bomb','debris12'],
  ['spark','artillery-hit','spark_flame'],['ice','frostmite-splat','frost_star_1'],
  ['arrow','arrow-small'],['ball','cannonball'],['fire','babydragon-projectile'],['magic','ps-chr-wizardattack-projectile']
 ]){
  const g=graph((id?'effects':'projectiles')+'-native/'+asset)
  const s=Object.values(g.scenes).find(v=>!id||id in v.exports),name=id||Object.keys(s.exports)[0]
  const clip=s.clips[s.exports[name]],duration=clip?.timeline.length||1
  await bake(key,key==='blast'?144:80,{idle:{duration,count:Math.min(16,duration),fps:clip?.fps||24,draw:t=>pose(s,name,t)}})
 }
 for(const [key,family,id] of [
  ['crater','lightning','bomb_crater'],['cracks','earthquake','earthquake_crack_center'],
  ['frost','icegolemfreeze','frost_crystal1'],['snow','iceblock','vfx_spell_iceblock_SnowSurface'],
  ['aura','rage','rage_glowPurple'],['beam','heal','HealSpell_lightbeam']
 ]){
  const g=graph('field-spells-native/'+family)
  const s=Object.values(g.scenes).find(v=>id in v.exports),clip=s.clips[s.exports[id]]
  const duration=clip?.timeline.length||1
  await bake(key,160,{idle:{duration,count:Math.min(12,duration),fps:clip?.fps||24,draw:t=>pose(s,id,t)}})
 }
 // Keep the mast and its brass fittings separate from the dyeable cloth.
 const flag=graph('decorations-native/white-flag'),scene=flag.scenes.buildings
 const waving=scene.clips[scene.clips[scene.exports[flag.body]].children[1]]
 const parts=t=>pose(scene,flag.body,t)
 await bake('flag',160,{
  pole:{duration:1,count:1,fps:waving.fps,draw:t=>parts(t).slice(0,1)},
  idle:{duration:waving.timeline.length,count:waving.frames.length,fps:waving.fps,draw:t=>parts(t).slice(1)}
 })
 fs.writeFileSync(path.join(out,'../motion-data.js'),'// Generated by tools/clan-wars-motion.cjs\nexport const sheets='+JSON.stringify(catalog,null,0).replaceAll('},"','},\n"')+'\n')
}
main().catch(e=>{console.error(e);process.exitCode=1})
