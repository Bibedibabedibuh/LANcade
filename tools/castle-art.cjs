// Run from the repository root with pngjs. Only the compiled atlases
// are shipped. Sources are the local War2BNE export, never a network dependency.
const fs=require('node:fs'),path=require('node:path'),{PNG}=require('pngjs')
const source=process.argv[2]||'out/War2BNE',dest=process.argv[3]||'app/public/castle/art'
fs.mkdirSync(dest,{recursive:true})
const file=name=>path.join(source,name)
const cache=new Map()
function load(name){
 if(!cache.has(name)){
  const png=PNG.sync.read(fs.readFileSync(file('PNG/art/'+name+'.png')))
  const grp=file('Original/art/'+name+'.grp')
  if(fs.existsSync(grp)){
   const d=fs.readFileSync(grp)
   ;[png.n,png.w,png.h]=[0,2,4].map(i=>d.readUInt16LE(i))
  }else Object.assign(png,{n:1,w:png.width,h:png.height})
  cache.set(name,png)
 }
 return cache.get(name)
}
const sheet=(width,height)=>new PNG({width,height})
const save=(name,p)=>fs.writeFileSync(dest+'/'+name+'.png',PNG.sync.write(p))
const clamp=x=>Math.max(0,Math.min(255,Math.round(x)))
function stamp(dst,img,frame,x,y,w=img.w,h=img.h,tint=null){
 if(frame>=img.n)throw Error('Undefined frame '+frame)
 const u=frame*img.w%img.width,v=Math.floor(frame*img.w/img.width)*img.h
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const a=4*((v+Math.floor((j+.5)*img.h/h))*img.width+u+Math.floor((i+.5)*img.w/w))
  if(!img.data[a+3])continue
  const b=4*((y+j)*dst.width+x+i)
  const r=img.data[a],g=img.data[a+1],blue=img.data[a+2]
  const color=tint?tint(r,g,blue,i,j):[r,g,blue]
  if(color)dst.data.set([...color.map(clamp),img.data[a+3]],b)
 }
}
const themes=['forest','iceland','swamp','xswamp']
const layouts=[],pairs=[[6,4],[4,2],[6,7],[4,8],[6,5],[2,1],[4,3]]
for(const theme of themes){
 const base='bgs/'+theme+'/'+theme
 const cv=fs.readFileSync(file('Original/art/'+base+'.cv4'))
 // A CV4 group has sixteen alternatives, four edge words and a flag word.
 // Forest entry 187 contains a single non-black pixel. Use its two valid siblings.
 const group=k=>Array.from({length:16},(_,i)=>cv.readUInt16LE(k*42+i*2)).filter(n=>n&&!(theme==='forest'&&n===187))
 // Read the two endpoint bytes of each CV4 edge. Avoid walls and any
 // groups with inconsistent corner codes. No assumptions about group order.
 const variants=new Map()
 for(let k=0;k*42<cv.length;k++){
  const [nw,sw,a,ne,b,se,c,d]=cv.subarray(k*42+32,k*42+40)
  const key=[nw,ne,sw,se].join(',')
  if(nw!==a||ne!==b||sw!==c||se!==d||variants.has(key))continue
  const options=group(k)
  if(options.length)variants.set(key,options)
 }
 const rows=pairs.map(([base,overlay])=>Array.from({length:16},(_,mask)=>{
  const key=[1,2,4,8].map(bit=>mask&bit?overlay:base).join(',')
  return variants.get(key)??[]
 }))
 if(rows.flat().some(row=>!row.length))throw Error('Missing transitions in '+theme)
 layouts.push(rows)
 save(theme,load(base))
}
fs.writeFileSync(dest+'/terrain.js','// CV4 alternatives indexed by biome, terrain pair and corner mask.\nexport const pairs='+JSON.stringify(pairs)+'\nexport const groups='+JSON.stringify(layouts)+'\n')
for(const name of ['h_top','h_btm','h_lft0','h_lft1','h144x128','h176x176','h192x128','h_arrow','h_arrow2','select','cross','htarget','htarget2','htarget3','watch','unit/portrait/portrait']){
 save(path.basename(name),load(name))
}
const ref=name=>load('unit/'+name.replace(/^h\//,'human/').replace(/^o\//,'orc/').replace(/^m\//,'monster/').replace(/^f\//,'other/'))
const fxNames='arrow cannon snowball lightng poison fireball bolt heal boom canfire sparkle hammer rune redx blizzard exorcism death build_1 cathit ltfire dkatak'.split(' ')
const effects=sheet(35*72,fxNames.length*72)
for(const [row,key] of fxNames.entries()){
 const img=ref('f/'+key)
 for(let i=0;i<img.n;i++)stamp(effects,img,i,i*72+(72-img.w)/2,row*72+(72-img.h)/2)
}
save('effects',effects)
const palette=(r,g,b)=>[r,g,b]
const colors=[[73,192,255],[255,197,54],[105,238,58],[215,105,242],[255,92,28],[99,248,213]]
const shade=(color,amount=1)=>(r,g,b)=>{
 const v=(Math.max(r,g,b)+Math.min(r,g,b))/320
 return [r,g,b].map((c,k)=>c*(1-amount)+amount*color[k]*v)
}
// Each site has a full and a scaffold frame. The extensions share masonry,
// roof angles and shadows with the native buildings.
// Eight compass headings share five views. Keep the launcher separate from
// the stonework so it can turn and recoil independently.
const barrel=sheet(320,64)
Object.assign(barrel,{n:5,w:64,h:64})
for(let dir=0;dir<5;dir++){
 const a=(dir-2)*Math.PI/4,dx=Math.cos(a),dy=Math.sin(a)
 for(let j=0;j<64;j++)for(let i=0;i<64;i++){
  const x=i-32,y=(j-32)*1.22,u=x*dx+y*dy,v=y*dx-x*dy
  const rim=Math.abs(u-21)<2||Math.abs(u-4)<2||Math.abs(u+10)<2
  const radius=rim?11:9
  let ink
  if(x*x+y*y<225)ink=[72,42,18]
  if(x*x+y*y<180)ink=[124,84,38]
  if(u>=-15&&u<=23&&Math.abs(v)<radius){
   const t=v/radius
   const level=Math.round(6*(.45+.32*Math.sqrt(1-t*t)-.34*t*dx+.15*Math.sin(u*2)*.24))/6
   const color=rim?[245,171,50]:[129,143,158]
   ink=Math.abs(v)>radius-1.3||u<-14?[18,16,19]:color.map(n=>clamp(n*level))
   if(Math.abs(t+dx*.38)<.1)ink=[236,226,194]
  }
  if(((u-23)/5)**2+(v/10)**2<1)ink=[183,184,184]
  if(((u-24)/4)**2+(v/8)**2<1)ink=[20,19,23]
  if(ink)barrel.data.set([...ink,255],4*(j*320+64*dir+i))
 }
}
const mounts={1:barrel,6:ref('h/catapult')}
const weapons=sheet(5*64,5*64)
for(const [k,a] of Object.entries(mounts))for(let i=0;i<a.n;i++)
 stamp(weapons,a,i,i%5*64,(Math.floor(i/5)+(k==='6'?1:0))*64)
save('weapons',weapons)
const towers=sheet(16*128,12*128),keeps=sheet(5*160,4*160)
const sites=['h/towera','h/towerc','h/wtower','o/dtower','o/towera','h/wtower','o/towerc','f/mine','h/tower','h/church','h/barr','o/ogrecamp','o/temple','h/black','h/aviary','h/lmill']
for(let theme=0;theme<4;theme++){
 const prefix=['','s_','l_','x_'][theme]
 const building=id=>{
  const [race,base]=id.split('/')
  const alias=({invent:'inv',blakrock:'blakrk',ogrecamp:'ogre'})[base]||base
  const name=race+'/'+prefix+alias
  if(prefix&&fs.existsSync(file('PNG/art/unit/'+({h:'human',o:'orc',f:'other'})[race]+'/'+prefix+alias+'.png')))return ref(name)
  return ref(id)
 }
 for(const [k,id] of sites.entries()){
  const a=building(id),x=k*128,y=theme*256
  const color=({2:0,3:1,4:2,5:3,8:5,12:0})[k]
  const recolor=color==null?palette:(r,g,b)=>Math.max(r,g,b)-Math.min(r,g,b)>41?shade(colors[color])(r,g,b):[r,g,b]
  stamp(towers,a,0,x+6,y+10,116,116,recolor)
  stamp(towers,a,1,x+6,y+138,116,116)
  if(k===1||k===6){
   stamp(towers,a,0,x+6,1024+theme*128+10,116,116)
   stamp(towers,mounts[k],2,x+20,y+1,88,88)
  }
  if(color!=null){
   const gem=ref(k===8?'o/eyeofkil':'f/bolt')
   stamp(towers,gem,0,x+40,y+1,48,48,k===8?null:shade(colors[color]))
  }
  if(k===11){
   const flag=['..kkkkkkkkkkkkk','..gwrrrrrrrddk','..gwrrrrrdddk','..gwrryyrrddk','..gwryyyyrdddk','..gwrryyrrddk','..gwrrrdddk','..gwddddkk','..gwkkkk']
   for(let j=0;j<21;j++)for(const [i,s] of [...(flag[j]||'..gw')].entries()){
    const color=({k:[28,12,8],g:[140,76,12],w:[255,216,108],r:[201,12,0],d:[108,4,0],y:[255,187,12]})[s]
    if(color)for(let dy=0;dy<3;dy++)for(let dx=0;dx<3;dx++)towers.data.set([...color,255],4*((y+j*3+dy)*towers.width+x+45+i*3+dx))
   }
  }
  if(k===12)stamp(towers,ref('f/phoon'),2,x+35,y+41,60,60,shade(colors[0],.85))
 }
 for(const [k,id] of ['h/thall','h/keep','h/castle','h/castle','f/gate'].entries()){
  const x=k*160,y=theme*160
  if(k===3)for(const offset of [2,98])stamp(keeps,building('h/towera'),0,x+offset,y+3,60,60)
  stamp(keeps,building(id),0,x+10,y+10,140,140)
  if(k===3)for(const offset of [0,108])stamp(keeps,building('h/towerc'),0,x+offset,y+95,52,52)
 }
}
save('structures',towers);save('forts',keeps)
// Creature poses on a 5-direction grid. Gait and bite are separate poses,
// so legs stay attached to the hips while heads move into a strike.
function beast(dst,x,y,species,pose,dir){
 const colors={
  spider:[98,54,132],wolf:[132,144,164],cobra:[122,174,42],rat:[154,105,87],bear:[151,85,40]
 }[species]
 const a=dir*Math.PI/4,s=Math.sin(a),c=-Math.cos(a)
 const fall=Math.max(0,pose-8),stride=[0,1,0,-1,0,0,0,0][pose]??0,lunge=[0,0,0,0,0,-3,6,2][pose]??0
 const project=(u,v,z)=>[40+u*s-v*c,49+(u*c+v*s)*.56-z]
 const dot=(X,Y,color)=>dst.data.set([...color,255],((y+Y)*dst.width+x+X)*4)
 function lump(u,v,z,w,h,base=colors){
  const [px,py]=project(u,v,z)
  for(let j=-h;j<=h;j++)for(let i=-w;i<=w;i++){
   const d=(i/w)**2+(j/h)**2
   if(d>1)continue
   const l=d>.85?.19:Math.max(.32,Math.round((1.05-.33*d-.25*i/w-.39*j/h+Math.sin(i*12+j*32)*.08)*5)/5)
   dot(Math.round(px)+i,Math.round(py)+j,base.map(k=>clamp(k*l)))
  }
 }
 const ink=[34,18,23],bone=[251,214,149],red=[247,54,8]
 const leg=(p,q,r,tone=colors)=>{
  const n=Math.ceil(Math.hypot(...p.map((v,i)=>v-q[i])))
  for(let i=0;i<=n;i++)lump(...p.map((v,k)=>v+(q[k]-v)*i/n),r,r,tone)
 }
 const spider=species==='spider',bear=species==='bear',rat=species==='rat',snake=species==='cobra'
 // Distinct silhouettes for the impact, collapse and resting pose.
 if(fall){
  const down=fall/3,head=fall===1?-3:fall===2?2:0
  if(snake){
   for(let j=0;j<36;j++)lump(j*.84-16,Math.sin(j*.26+down)*7,2+Math.max(0,j-20)*(1-down),j<10?2:3,3,j%6<3?colors:bone)
   lump(14,3,4+12*(1-down),7,4)
   lump(18,3,4+12*(1-down),2,1,ink)
  }else if(spider){
   for(const side of [-1,1])for(let i=0;i<4;i++){
    const u=(i-1.5)*7,knee=[u,side*(15-down*6),9+head]
    leg([0,0,6],knee,2);leg(knee,[u*(1.6-down),side*(18-down*14),2+down*10],2)
   }
   lump(-5,0,7,10,7);lump(6,1,6,7,5)
   for(let i=0;i<3;i++)lump(-10+i*4,1,7,1,4,ink)
  }else{
   if(!bear)leg([-8,0,5],[-22,6,fall===1?10:1],2,rat?[176,110,95]:colors)
   for(const side of [-1,1])for(const end of [-1,1]){
    const u=end*6+side*2,v=side*6+down*9
    leg([u,0,7],[u+end*4,v,2+Math.abs(head)],bear?4:3)
    lump(u+end*4,v,2,3,2,ink)
   }
   for(let j=-7;j<=7;j+=3)lump(j,0,5+(1-down)*(bear?9:5),bear?11:8,bear?8:6)
   const z=(bear?16:12)*(1-down)+4
   lump(11,3,z,bear?9:7,bear?7:5);lump(15,4,z-1,5,3,bone)
   lump(17,5,z,3,2,ink);lump(12,4,z+2,2,1,ink)
  }
  return
 }
 if(snake){
  for(let j=0;j<34;j++)lump(j*.68-16,Math.sin(j*.29+stride*.7)*7,2,2+Math.floor(j/12),3,j%6<3?colors:bone)
  for(let j=0;j<16;j++)lump(6+Math.sin(j*.35)*3+lunge*j/16,0,2+j,4,4)
  lump(6+lunge,0,19,8,7)
 }else if(spider){
  for(const sign of [-1,1])for(let i=0;i<4;i++){
   const u=(i-1.5)*7,v=sign*stride*(i%2?3:-3),knee=[u+v,sign*11,12]
   leg([u*.35,0,6],knee,2);leg(knee,[u*1.6+v,sign*16,0],2)
  }
  lump(-6,0,9,10,9);lump(-6,0,14,4,2,red);lump(3,0,8,7,6)
 }else{
  if(!bear){
   leg([-7,0,7],[-16,4*stride,5],rat?2:4)
   leg([-16,4*stride,5],[-23,4*stride+3,rat?2:11],2,rat?[176,110,95]:colors)
  }
  for(const sign of [-1,1])for(const side of [-1,1]){
   const u=sign*7,v=side*5,step=sign*side*stride
   leg([u,v,9],[u+step*4,v,2+Math.max(0,step*2)],bear?4:3)
   lump(u+step*4+1,v,1+Math.max(0,step*2),3,2,ink)
  }
  for(let j=-6;j<=6;j+=3)lump(j,0,(bear?12:9)+Math.abs(stride),bear?11:8,bear?11:7)
 }
 const u=(snake?7:spider?9:11)+lunge,z=snake?20:spider?7:bear?15:11
 if(!spider&&!snake)for(const side of [-1,1])lump(u-2,side*4,z+6,rat?4:3,bear?3:5)
 lump(u,0,z,bear?9:7,bear?8:6)
 if(!spider)lump(u+4,0,z-2,5,4,snake?colors:bone)
 if(!snake)lump(u+7,0,z-1,3,2,ink)
 for(const side of [-1,1]){
  lump(u+4,side*3,z+2,2,2,red)
  if(spider||lunge>0||snake)lump(u+6,side*3,z-4,1,3,bone)
 }
}
// Idle, four walking frames, four strikes, three death frames. GRPs store
// N, NE, E, SE, S. West-facing poses are reflected at draw time.
const roster=[
 ['h/knight',5,9,10],['h/wizard',5,9,10],['o/dknight',5,8,9],['h/grunt',5,8,9],
 ['h/spear',5,7,8],['h/wizard',5,9,10,'leaf'],
 ['o/grunt',5,8,9],['o/skeleton',5,8,9],['o/goblins',5,8,10],['o/knight',5,9,10],
 ['o/spear',5,8,9],['o/grunt',5,8,9,'rot'],['h/wizard',5,9,10,'ghost'],['h/wizard',5,9,10,'frost'],
 ['m/hellhog',0,1,1],['m/demon',5,8,10,'ember'],['wolf'],['cobra'],
 ['h/griffon',5,7,8,'venom'],['o/dragon',3,4,5,'ember'],['h/peon',5,8,9],['h/wizard',5,9,10,'ember'],
 ['rat'],['bear'],['m/demon',5,8,10],['spider'],['o/dragon',3,4,5],['o/dknight',5,8,9,'iron'],
 ['h/wizard',5,9,10,'storm'],['h/spear',5,7,8,'bard'],['h/dwarves',4,6,9],['h/wizard',5,9,10,'leaf']
]
const tint={leaf:[60,189,72],rot:[107,131,82],ghost:[104,223,246],frost:[88,153,254],ember:[255,78,17],venom:[165,126,218],iron:[127,113,168],storm:[71,165,249],bard:[232,112,210]}
const units=sheet(3200,3840)
for(const [row,[id,first,last,death,tone]] of roster.entries()){
 const a=id.includes('/')?ref(id):null
 for(let pose=0;pose<12;pose++)for(let dir=0;dir<5;dir++){
  const x=(row%8*5+dir)*80,y=(Math.floor(row/8)*12+pose)*80
  if(!a){beast(units,x,y,id,pose===8?7:pose,dir);continue}
  const end=a.n/5-1
  const i=pose<5?pose%(first||2):pose<9?Math.round(first+(last-first)*(pose-5)/3):Math.round(death+(end-death)*(pose-9)/2)
  const frame=i*5+dir
  const k=Math.min(80/a.w,80/a.h,a.w===32?1.32:1.1),w=Math.round(a.w*k),h=Math.round(a.h*k)
  const dye=tone?shade(tint[tone],tone==='ghost'?1:.72):null
  stamp(units,a,frame,x+Math.floor((80-w)/2),y+Math.floor((80-h)/2),w,h,(r,g,b)=>{
   if(!dye||row<6&&r>=68&&g<=4&&b===0)return [r,g,b]
   if(tone==='bard'&&g>r&&g>b)return [240,180,60]
   return dye(r,g,b)
  })
  if((row===5||row===13||row===31)&&pose<9){
   // Mantles identify the healer and the two spellcasters from above.
   const ax=x+40+Math.round(2*Math.sin(dir*Math.PI/4)),ay=y+22+(pose===1||pose===3?1:0)
   const crown=row===13?['.w...w...w.','.bw.bwb.wb.','..bbwbwbb..','..kkkkkkk..','..wkgwgkw..','..wkrrrkw..','...wwwww...']:
    row===5?['.g.........g.','.gg.......gg.','..gy..g..yg..','..gggygyggg..','...bgggggb...','....bbybb....']:
    ['.....w.....','....www....','..wwgygww..','.bgwwwwwgb.','..bbgwgbb..']
   const colors={g:[68,157,25],b:[27,67,65],k:[27,24,51],w:[189,232,248],y:[255,216,78],r:[228,24,0]}
   crown.forEach((line,j)=>[...line].forEach((ch,i)=>{
    if(ch!=='.')units.data.set([...colors[ch],255],4*((ay+j)*units.width+ax+i-Math.floor(line.length/2)))
   }))
  }
  if(row===29&&pose<9){
   // A miniature lyre, carried in the same hand as the original bow.
   const ax=x+40+Math.round(9*Math.sin(dir*Math.PI/4)),ay=y+32-Math.round(6*Math.cos(dir*Math.PI/4))-(pose%2)
   const harp=['KK.......KK','KGK.....KGK','KGGGGGGGGGK','.G.Y.Y.Y.G.','.G.Y.Y.Y.G.','.G.Y.Y.Y.G.','.G.Y.Y.Y.G.','.KGY.Y.YGK.','..KGGGGGK..','...KKGKK...','...KGGGK...']
   harp.forEach((line,j)=>[...line].forEach((ch,i)=>{
    if(ch!=='.')units.data.set([...(ch==='K'?[64,24,4]:ch==='G'?[220,126,21]:[255,226,132]),255],4*((ay+j)*units.width+ax+i-5))
   }))
  }
 }
}
save('actors',units)
const portraits=sheet(8*64,4*64)
const sourceFaces=[12,10,15,2,6,32,1,114,7,9,5,1,8,13,35,37,null,null,30,31,0,10,null,null,37,null,31,15,8,187,14,13]
for(const [row,n] of sourceFaces.entries()){
 const x=row%8*64,y=Math.floor(row/8)*64
 if(n==null){
  const creature=sheet(80,80)
  beast(creature,0,0,roster[row][0],0,3)
  PNG.bitblt(creature,portraits,8,8,64,64,x,y)
 }else{
  const a=ref('portrait/portrait'),tone=roster[row][4]
  stamp(portraits,a,n,x,y,64,64,tone&&row>=6&&row<28?shade(tint[tone],.5):null)
 }
}
save('faces',portraits)
// The independent Castle Carnage splash artwork is maintained separately.
