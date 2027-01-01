// Local PNG sheets. Pixel bounds are half-open. Read only the documented
// animation rows, excluding captions, palette keys, bonus art and signatures.
const fs=require('node:fs'),path=require('node:path')
const {PNG}=require('pngjs')
const toadRows=[[9,33],[43,33],[78,32],[112,33],[147,32],[181,32],[215,33],[250,31],[284,32],[318,49]]
const mascot=[ [8,24],[40,24],[72,24],[104,24],[136,32],[168,32],[200,32],[232,32],[272,40],[328,32],[360,32],[392,32],[424,32] ]
const toadBackground=[0x38b3b8,0x277578,0x79e6ea]
const sources={
  Kirby:[416,664,[0x035eb5],[[40,16],[72,16],[104,16],[136,16],[176,16],[200,24],[240,16],[272,16],[312,16],[336,24],[376,16],[408,16],[448,48]]],
  'Captain Toad':[1407,672,toadBackground,toadRows],
  Toadsworth:[1407,456,toadBackground,toadRows],
  'Wario & Waluigi':[420,440,[0x0088ff],[[0,38],[40,36],[80,35],[120,39],[160,32],[194,38],[237,37],[278,39],[318,36]]],
  Tails:[496,576,[0x039f00,0x04571d,0x007800],[[40,32],[80,32],[120,32],[168,32],[208,32],[248,32],[288,32],[336,32],[376,32],[416,32],[456,32],[504,40]]],
  Sonic:[416,744,[0x035eb5],mascot]
}
// Match the WASM RGB555 conversion, including non-SNES source colors.
const levels=Array.from({length:256},(_,i)=>Math.round(Math.round(i*31/255)*255/31).toString(16).padStart(2,'0'))
const rgb=v=>'#'+levels[v>>16]+levels[v>>8&255]+levels[v&255]
function load(folder,name){
  const files=fs.readdirSync(folder).filter(f=>f.endsWith(' - '+name+' (Super Mario World-Style).png'))
  if(files.length!==1)throw Error('Expected one '+name+' sheet in '+folder)
  const p=PNG.sync.read(fs.readFileSync(path.join(folder,files[0])))
  const [width,height,bg,bands]=sources[name]
  if(width!==p.width||height!==p.height)throw Error('Unexpected dimensions for '+name)
  function read(x,y){
    const c=p.data.readUInt32BE(4*(width*y+x))
    return !(c&255)||bg.includes(c>>>8)?null:c>>>8
  }
  function box(x0,y0,x1,y1){
    const dots=[]
    let l=x1,r=x0,t=y1,b=y0
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const c=read(x,y)
      if(c===null)continue
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
      dots.push([x,y,c])
    }
    return {w:r-l+1,h:b-t+1,dots:dots.map(([x,y,c])=>[x-l,y-t,c])}
  }
  const rows=bands.map(([y,h])=>{
    let start=-1
    const frames=[]
    for(let x=0;x<=width;x++){
      let lit=false
      if(x<width)for(let j=y;j<y+h;j++)if(read(x,j)!==null){lit=true;break}
      if(lit&&start<0)start=x
      if(!lit&&start>=0){
        frames.push(box(start,y,x,y+h))
        start=-1
      }
    }
    return frames
  })
  return {rows,box}
}
// Resample directly from source pixels only when making a missing size.
// For a 33px pose remove a single torso scanline to retain the hat and shoes.
function resize(p,w,h){
  if(w===p.w&&h===p.h)return p
  const pixels=new Map(p.dots.map(([x,y,c])=>[y*p.w+x,c])),dots=[]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const sx=Math.floor((x+.5)*p.w/w),sy=Math.floor((y+.5)*p.h/h)
    const c=pixels.get(sy*p.w+sx)
    if(c!=null)dots.push([x,y,c])
  }
  return {w,h,dots}
}
function paint(target,size,col,row,p,flip,dy=0,dx=0){
  if(!p||!p.dots.length||p.h>size||p.w>size)throw Error('Invalid PNG pose '+[col,row,p?.w,p?.h])
  for(const [u,v,c] of p.dots){
    const x=Math.floor((size-p.w)/2)+(flip?p.w-1-u:u)+dx,y=size-p.h+v+dy
    if(x<0||x>=size||y<0||y>=size)throw Error('Clipped PNG pose '+[col,row,x,y])
    target.pixel(col*size+x,row*size+y,rgb(c))
  }
}
// Pose lists follow the shared native, fire, moves and flight atlas columns.
// Each number is a row times 100 plus a zero-based cell in that row.
function mushrooms(form){
  const small=!form,f=form===2?1:0
  const a=form*300,c=a+200
  const poses=small?[0,2,3,1,6,7,8,101,103,105,102,4,5,13,21,23,11,12,200,206,207]:
    [0,2,3,1,7,8,9,101,103,104,102,5,6,15,23+f,25+f,13,14,200,206,207].map(k=>a+k)
  if(f)poses.push(a+16,c+7)
  const moves=small?[14,22,15,16,17,18,19,20]:[16,24,17,18,19,20,21,22].map(k=>a+k+f)
  return {poses,moves}
}
function round(form,tails){
  if(!form)return {
    poses:[0,1,2,2,6,7,8,100,101,104,102,4,5,9,105,tails?204:211,10,11,106,108,109],
    moves:[3,9,12,13,14,tails?202:209,tails?203:210,tails?201:208]
  }
  const a=(tails?3:4)*100+(form===2?(tails?400:500):0)
  const poses=[0,1,2,3,7,8,9,104,105,106,107,5,6,11,110,301,12,13,200,201,204]
  if(form===2)poses.push(206,209)
  return {poses:poses.map(v=>v+a),moves:[4,100,101,102,103,215,216,214].map(v=>v+a)}
}
function kirby(form){
  if(!form)return {poses:[0,1,2,2,6,7,8,100,101,104,102,4,5,9,105,211,10,11,106,108,109],
    moves:[3,9,12,13,14,209,210,208]}
  const a=form*400
  const poses=[0,1,2,3,7,8,9,104,105,106,107,5,6,11,110,301,12,13,200,201,202]
  if(form===2)poses.push(206,209)
  return {poses:poses.map(v=>a+v),moves:[4,100,101,102,103,215,216,214].map(v=>a+v)}
}
function brothers(form,luigi){
  const a=luigi?500:0
  const poses=[4,3,2,1,104,103,102,204,203,202,205,0,101,100,201,206,5,105,304,303,302].map(v=>a+v)
  if(form===2)poses.push(a+305,a+101)
  if(!form)poses[0]=luigi?402:401
  return {poses,moves:[200,302,302,303,304,300,301,110].map(v=>v+a)}
}
function sizeBrother(p,form,luigi,short=false){
  if(short)return p
  if(!form)return resize(p,Math.round(p.w*.76),Math.round(p.h*(luigi ? .73 : .76)))
  if(p.h>32)p=resize(p,p.w,32)
  if(form!==2)return p
  // The shared sheet has no flower row. Keep face and shoe colors, switch
  // the cap and shirt to white, then recolor the overalls in the hero hue.
  const key=luigi?{0x9717f4:0xf8f8f8,0x5a298f:0xb8a8e8,0x241139:0x40205c,
    0x494775:0xe050f0,0x27253e:0x8020d0,0x100f1a:0x380860}:
    {0xf7f765:0xffffff,0xe6a055:0xd8d8e0,0xd7cf6f:0xfff8d8,0x9717f4:0xe85018,0xb155f7:0xffc028,0x2d0a47:0x782008}
  return {...p,dots:p.dots.map(([x,y,c])=>[x,y,key[c]??c])}
}
function crouch(p){
  // Preserve the eyes and cap. Tuck the legs up beneath the chin.
  const head=Math.floor(p.h*.47),h=head+5
  return {...p,h,dots:p.dots.filter(([,y])=>y<head||y>=p.h-5)
    .map(([x,y,c])=>[x,y<head?y:y-p.h+h,c])}
}
function throwPose(p,air){
  const w=p.w+5,dots=p.dots.map(([x,y,c])=>[x+5,y,c])
  // Connect the glove to the chest across the jump pose's wider stance.
  for(let y=1;y<=4;y++)for(let x=4;x<=11;x++)
    dots.push([x,Math.floor(p.h*.5)+y+(air?1:0),y===1||y===4?0x362414:0xf8f8f8])
  const glove=['..###..','.##ww##','##wwws#','#wwwss#','.##ss##','..###..']
  const colors={'#':0x362414,w:0xf8f8f8,s:0xd7cf6f}
  glove.forEach((line,j)=>[...line].forEach((ch,i)=>{
    if(ch!=='.')dots.push([i,Math.floor(p.h*.5)+j+(air?1:0),colors[ch]])
  }))
  return {...p,w,dots}
}
function dive(p,phase){
  // Rotate a swimming pose in integer pixel space. The cartridge cape
  // lining is inserted behind these silhouettes by jumpprix-items.cjs.
  p=resize(p,Math.round(p.w*.84),Math.round(p.h*.84))
  const angle=[0,.18,.42,.71,1.08,Math.PI/2][phase],s=Math.sin(angle),c=Math.cos(angle)
  const w=Math.ceil(c*p.w+s*p.h),h=Math.ceil(c*p.h+s*p.w)
  const pixels=new Map(p.dots.map(([x,y,v])=>[y*p.w+x,v])),dots=[]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const dx=x-(w-1)/2,dy=y-(h-1)/2
    const u=Math.round(c*dx-s*dy+(p.w-1)/2),v=Math.round(s*dx+c*dy+(p.h-1)/2)
    if(u<0||u>=p.w||v<0||v>=p.h)continue
    const color=pixels.get(v*p.w+u)
    if(color!=null)dots.push([x,y,color])
  }
  return {w,h,dots}
}
module.exports=function buildSheets({characters,poses,fire,flight,moves,walkers,ending}){
  const folder=process.argv[5]||process.env.LANCADE_JUMPPRIX_PLAYERS||path.resolve(__dirname,'../Privatarchiv/Quellen/SMW/Players')
  const ids=new Set(),fullFlight=new Set()
  for(const name of Object.keys(sources)){
    const {rows,box}=load(folder,name)
    const bros=name==='Wario & Waluigi',mushroom=name==='Captain Toad'||name==='Toadsworth'
    for(const actor of bros?['Waluigi','Wario Classic']:[name]){
      const luigi=actor==='Waluigi',tails=name==='Tails',ball=name==='Kirby'
      const id=characters.indexOf(actor)
      if(id<0)throw Error('Missing '+actor)
      ids.add(id)
      const frame=k=>{
        const p=rows[Math.floor(k/100)]?.[k%100]
        if(!p)throw Error('Missing '+actor+' source frame '+k)
        return p
      }
      for(let form=0;form<3;form++){
        const seq=bros?brothers(form,luigi):mushroom?mushrooms(form):ball?kirby(form):round(form,tails)
        const source=k=>bros?sizeBrother(frame(k),form,luigi,k===402||k===401):frame(k)
        // Rescue, the front turn at Yoshi's House, two victory cels and
        // the final portrait. Use the actual flower row for the rescue.
        const face=source(seq.poses[16])
        const cheek={...face,dots:face.dots.map(([x,y,c])=>{
          const dx=Math.abs(x-(face.w-1)/2)
          const line=Math.round(face.h*(ball?.63:mushroom?.55:.39))
          return y>=line&&y<line+2&&dx>=3&&dx<6&&c>0x502020?
            [x,y,y===line?0xff8484:0xd54a52]:[x,y,c]
        })}
        paint(ending,32,form,id,cheek,!bros)
        if(form===1){
          const wave=source(bros?(luigi?705:205):mushroom?325:tails?514:614)
          const fit=p=>resize(p,Math.min(p.w,32),Math.min(p.h,32))
          paint(ending,32,3,id,face,!bros)
          paint(ending,32,4,id,fit(wave),!bros)
          paint(ending,32,5,id,resize(wave,Math.min(32,wave.w+1),Math.min(30,wave.h)),!bros,-2)
          paint(ending,32,6,id,fit(face),!bros)
        }
        seq.poses.forEach((k,i)=>{
          const p=bros&&i>=21?throwPose(source(k),i===22):source(k)
          paint(form===2?fire:poses,32,i,form===2?id:2*id+form,p,!bros,
            i===19&&p.h<32?-1:0,i===20?-1:0)
        })
        seq.moves.forEach((k,i)=>{
          const p=source(k)
          paint(moves,32,i,3*id+form,bros&&i===0?crouch(p):p,!bros,bros&&i===2?-2:0)
        })
      }
      for(let f=0;f<6;f++){
        if(bros){
          const p=dive(frame((luigi?800:300)+[2,3,4,3,2,4][f]),f)
          paint(flight,48,f,id,p,false,-7,[-1,-3,-3,-2,0,0][f])
        }else{
          const band=mushroom?9:ball?12:tails?11:8
          const first=mushroom?rows[band].length-7:0
          const p=rows[band][first+(mushroom?f:5-f)]
          paint(flight,48,f,id,p,true,Math.max(-7,p.h-48))
          fullFlight.add(id)
        }
      }
      for(let i=0;i<6;i++){
        if(mushroom||bros){
          const k=bros?(luigi?500:0)+[5,5,4,2,105,105][i]:[10,11,0,2,18,19][i]
          const p=frame(k)
          const little=resize(p,Math.min(16,Math.round(p.w*16/p.h)),16)
          paint(walkers,16,i,id,little,(!bros)!==(i===1||i===5))
        }else{
          const x=(ball?8:56)+16*[2,3,0,1,4,5][i],y=ball?584:tails?8:672
          paint(walkers,16,i,id,box(x,y,x+16,y+16),false)
        }
      }
    }
  }
  return {ids,flight:fullFlight}
}
