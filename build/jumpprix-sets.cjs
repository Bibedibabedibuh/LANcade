// Private SMW Central importer. The platform and the race read the same BGR555 values.
// Only sprite slots are changed. Do not install a ROM patch or overwrite shared palettes.
const fs=require('node:fs'),path=require('node:path')
const {execFileSync}=require('node:child_process')
const hex=n=>n.toString(16).padStart(2,'0')
const words=(data,at,n)=>Array.from({length:n},(_,i)=>data.readUInt16LE(at+2*i)&32767)
const css=n=>'#'+[0,5,10].map(bit=>hex(Math.round(((n>>bit)&31)*255/31))).join('')
function pixel(data,base,x,y){
  const pos=base+(y>>3)*512+(x>>3)*32+2*(y&7)
  if(pos<0||pos+17>=data.length)throw Error('Player tile out of bounds '+[base,x,y])
  const shift=7-(x&7)
  return (data[pos]>>shift&1)|(data[pos+1]>>shift&1)<<1|
         (data[pos+16]>>shift&1)<<2|(data[pos+17]>>shift&1)<<3
}
// Expand the US cartridge's 3bpp OBJ tiles without changing their palette
// indices. Wario and Toad ship no auxiliary sheet (hands, shoes, cape tips).
function auxiliary(data){
  const out=Buffer.alloc(4096)
  for(let n=0;n<128;n++){
    data.copy(out,n*32,n*24,n*24+16)
    for(let i=0;i<8;i++)out[n*32+16+i*2]=data[n*24+16+i]
  }
  return out
}
function paint16(data,tile,read){
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){
    const code=read(x,y),bit=1<<(7-(x&7))
    const offset=(tile+(x>>3)+16*(y>>3))*32+2*(y&7)
    for(let b=0;b<4;b++){
      const i=offset+16*(b>>1)+(b&1)
      data[i]=(data[i]&~bit)|((code>>b&1)?bit:0)
    }
  }
}
// Edit native tiles, so DMA playback, spectators and race poses all use
// exactly the same artwork. Dots leave the original pixel untouched.
function detail(g,n,x,y,...lines){
  const base=(n&0xf7)*64+(n&8?0x4000:0),src=Buffer.from(g)
  paint16(g,base/32,(u,v)=>{
    const c=lines[v-y]?.[u-x]
    return !c||c==='.'?pixel(src,base,u,v):parseInt(c,16)
  })
}
function yoshiPoses(g){
  // Separate running arms and the hands cradling a carried shell.
  for(const n of [0x94,0x96])detail(g,n,8,6,'...222','..2cc2','.2cb22','2bb2','.22')
  for(const n of [0xa2,0x97])detail(g,n,1,6,'2222','2cc22','2bbcc2','022bb2','00022')
  detail(g,0x14,9,1,'...222','..2cc2','.2cbb2','2bb22','222')
  detail(g,0x15,2,0,'2c2','2c2','2b2','22')
  // Swim recovery, net grip, and the rear-facing punch are identical
  // to other frames in the supplied set. Keep the hat and foot anchors.
  detail(g,0xb2,4,6,'...222','..2cc2','.2cb22','2bb2','.22')
  detail(g,0x3a,0,6,'2222','2cc22','2bbc2','0222')
  detail(g,0xc6,0,3,'0222','2cc2','2bc2','22bc22','02bbc2','00222')
  // Small rider: draw in the legs on wind-up, then kick forward and
  // open the mouth. The mounted Yoshi draws the actual tongue.
  detail(g,0x38,0,7,'000022','0002e2','002ee2','002dd2','00222','00022')
  detail(g,0x38,5,0,'2222','1112')
  detail(g,0xf1,1,4,'..22222','.2dd711','..22222')
  detail(g,0xf1,0,7,'2222','2ee22','2ded2','22dd2','0222','00222')
  detail(g,0xa5,4,12,'..2122','.27d12','2dd712','22222')
  detail(g,0xb5,0,1,'222','2cc222','2bbccc','022bbb','000222')
}
function complete(name,q,g){
  if(name==='Yoshi')yoshiPoses(g)
  // The missing back stride is a crosshatched editor placeholder. Lift the
  // body by one pixel and alternate feet, keeping the hat/bow silhouette.
  if(name==='Toad'||name==='Birdo'){
    const map=q['GFX10.bin']
    paint16(map,0x20,(x,y)=>pixel(map,14*32,y>=12?15-x:x,y<12?y+1:y))
  }
  // Ending close-ups use 16x16 faces. Match the GFX32 head seam and add
  // blush in each costume's own color indices, including its fire palette.
  if(name==='Yoshi'||name==='Wario'){
    const small=q['GFX22.bin']=Buffer.alloc(4096)
    paint16(small,8,(x,y)=>{
      if(name==='Yoshi'&&y===4&&x>=8&&x<=9)return 13
      if(name==='Wario'&&y===3&&x>=10&&x<=11)return 7
      return pixel(g,(y<5?0x50:0x71)*64,x,y<5?y+11:y-5)
    })
    if(name==='Wario'){
      const big=q['GFX24.bin']=Buffer.alloc(4096)
      paint16(big,0x6e,(x,y)=>y===13&&x>=11&&x<=13?7:pixel(g,0x70*64,x,y))
    }
  }
}
module.exports=function importSets({rom,characters,poses,fire,flight,moves,walkers,addresses,gfx,capes,playerGfx}){
  const source=process.argv[4]||process.env.LANCADE_JUMPPRIX_SPRITES||path.resolve(__dirname,'../Privatarchiv/Quellen/SMW/JumpPrix')
  const sets=JSON.parse(execFileSync(process.env.LANCADE_PYTHON||'python',
    [path.join(__dirname,'jumpprix-sets.py'),source],{maxBuffer:1024*1024}))
  const imported=new Set(),header=['// Generated from local player archives.']
  function table(name,values,word=false){
    header.push('static const '+(word?'uint16_t':'uint8_t')+' '+name+'[]={')
    for(let i=0;i<values.length;i+=64)header.push(values.slice(i,i+64).join(',')+',')
    header.push('};')
  }
  const names=Object.keys(sets)
  const number=characters.map(name=>names.indexOf(name)+1)
  table('jp_set',number)
  // Matching the first two bitplanes keeps ending tiles isolated from other
  // graphics using the same OBJ page. Both sizes use four small tiles.
  const ending=[]
  for(const [id,index] of [['22',8],['24',0x6e]]){
    const i=parseInt(id,16)
    addresses['GFX'+id]=rom[0x3992+i]+(rom[0x39c4+i]&127)*256+rom[0x39f6+i]*32768
    for(const n of [index,index+1,index+16,index+17])ending.push(...gfx(id).subarray(n*24,n*24+16))
  }
  table('jp_original_ending',ending)
  const colors=[],hud=[],objects=[],maps=[],parts=[],bodies=[],layout=[],cells=[],frames=[]
  for(const name of names){
    const id=characters.indexOf(name),q=sets[name]
    if(id<2||!q)throw Error('Unknown character '+name)
    imported.add(id)
    for(const k of Object.keys(q))q[k]=Buffer.from(q[k],'base64')
    const wide=!!q['PlayerGFX.bin'],g=q['GFX32.bin']||q['Wario.bin']||q['PlayerGFX.bin']
    const shared=Object.values(q).find(data=>data.length===2018||data.length===2016)
    const ow=Object.values(q).find(data=>data.length===768)
    q['GFX00.bin']??=auxiliary(gfx('00'))
    complete(name,q,g)
    // The older Yoshi palette omits a trailing word, not the first color.
    // The player rows have the same offsets in both shared formats.
    const common=[0,0x7fdd,...(shared?words(shared,480,4):words(rom,12928,4))]
    const palettes=[0,40].map(offset=>[...common,...words(shared||rom,(shared?552:0x32c8)+offset,10)])
    const map=Array.from({length:16},(_,i)=>{
      if(!ow)return i&&i<8?shared.readUInt16LE(1270+i*2):0
      const p=480+i*3
      return (ow[p]>>3)|((ow[p+1]>>3)<<5)|((ow[p+2]>>3)<<10)
    })
    colors.push(...palettes.flat(),...map)
    hud.push(...(q['GFX28.bin']?.subarray(0x300,0x350)??Buffer.alloc(80)))
    objects.push(...q['GFX00.bin'])
    maps.push(...q['GFX10.bin'])
    for(const [file,index] of [['22',8],['24',0x6e]])
      for(const n of [index,index+1,index+16,index+17])
        parts.push(...q['GFX'+file+'.bin'].subarray(n*32,n*32+32))
    // Each pack indexes either the compact GFX32 or the full-cell bank.
    layout.push(wide?128+frames.length/65536:bodies.length/23808)
    if(!wide)bodies.push(...g)
    const inks=palettes.map(p=>p.map(css)),mapInk=map.map(css)
    for(let frame=0;frame<11;frame++){
      const n=rom[0x623a+frame*4]
      for(let y=0;y<16;y++)for(let x=0;x<16;x++){
        const code=pixel(wide?playerGfx:g,n*32,x,y)
        if(code)capes.pixel(frame*32+x+8,id*32+y+16,inks[0][code])
      }
    }
    // Finish the cropped top of the vertical cape above the 32px cell.
    const tip=['000008888800000','00088ffffe88000','008fffffffee800',
      '08fffffffffee80','08fffffffffee80','8ffffffffffeee8',
      '8ffffffffffeee8','8ffffffffffeee8'].join('').split('').map(v=>parseInt(v,16))
    if(wide&&frames.length===0)table('jp_tip',tip)
    // The second half of PlayerGFX.bin is a template of numbered cells.
    // Small $02, $06, $09 and $13 repeat the previous stride in vanilla.
    function cell(p,big){
      if(p===0x44)return 0x65
      if(p===0x45)return 0x4f
      if(p===0x42||p===0x43)return big?0x4f:0x0f
      if(p>=0x3d)return p
      if(big)return p+64
      return ({2:1,6:5,9:8,19:18,41:32,47:32})[p]??p
    }
    if(wide){
      const ids=[false,true].flatMap(big=>Array.from({length:70},(_,p)=>cell(p,big)))
      cells.push(...ids)
      // Use full 32x32 cells for all the native game poses, excluding unused templates.
      for(let f=0;f<128;f++)for(let y=0;y<32;y++)for(let x=0;x<32;x+=2){
        const off=(f>>2)*2048+(f&3)*128
        frames.push(pixel(g,off,x,y)|pixel(g,off,x+1,y)<<4)
      }
    }
    function render(target,size,column,row,p,big,flame=false){
      const ink=inks[+flame],margin=(size-32)/2
      function put(x,y,code){
        if(code&&x>=0&&y>=0&&x<size&&y<size)target.pixel(column*size+x,row*size+y,ink[code])
      }
      if(wide){
        const f=cell(p,big),off=(f>>2)*2048+(f&3)*128
        if(size===48&&f===111)tip.forEach((v,i)=>put(16+i%15,Math.floor(i/15),v))
        for(let y=0;y<32;y++)for(let x=0;x<32;x++)put(x+margin,y+margin,pixel(g,off,x,y))
        return
      }
      const index=p+(big&&p<0x3d?70:0)
      const off=rom[0x5d32+rom[0x5cec+p]]
      function piece(offset,ptr,width=16,data=g){
        const dx=rom.readInt16LE(0x5d4e+offset),dy=rom.readInt16LE(0x5e32+offset)
        for(let y=0;y<width;y++)for(let x=0;x<width;x++)
          put(x+8+margin+dx,y+margin+dy-(size===32?1:0),pixel(data,ptr,x,y))
      }
      if(size===48){
        const k=rom[0x618e+p],arc=rom[0x621a+rom[0x61d6+k]]
        piece(arc,rom[0x61d5+k]*32)
      }
      for(let part=3;part>=0;part--){
        if(part>=2){
          const n=rom[0x5fda+rom[0x5f1a+index]+part]
          if(n<128)piece(off+2*part,n*32,8,q['GFX00.bin'])
        }else{
          // $2B uses the head embedded in the cape (DMA $3900) in flight.
          const n=p===0x2b&&!part?0x64:rom[(part?0x60cc:0x600c)+index]
          piece(off+2*part,(n&0xf7)*64+(n&8?0x4000:0))
        }
      }
      // OBJ slots $42/$43 are in front of the head and body. Only
      // the large cape tile in slot $48 belongs behind the player.
      if(size===48){
        const phase=p-0x2a,k=rom[0x618e+p],arc=rom[0x621a+rom[0x61d6+k]]
        if(phase<4)piece(arc+4,rom[0x5fda+rom[0x61d8+k]]*32,8,q['GFX00.bin'])
        if(phase<5)piece(arc+2,rom[0x61d7+k]*32,8)
      }
    }
    for(let big=0;big<2;big++){
      for(let col=0;col<(big?23:21);col++){
        const p=col<16?col:[big?0x44:0x25,big?0x45:0xf,0x20,0x27,0x28,0x3f,0x16][col-16]
        if(col<21)render(poses,32,col,id*2+big,p,big)
        if(big)render(fire,32,col,id,p,true,true)
      }
      for(const [n,p] of [0x3c,0x1c,0x16,0x18,0x1a,0x1e,0x1f,0x25].entries()){
        render(moves,32,n,3*id+big,p,big)
        if(big)render(moves,32,n,3*id+2,p,true,true)
      }
    }
    for(let n=0;n<6;n++)render(flight,48,n,id,0x2a+n,true)
    for(const [n,tile] of [10,12,6,8,14,32].entries()){
      for(let y=0;y<16;y++)for(let x=0;x<16;x++){
        const code=pixel(q['GFX10.bin'],32*tile,x,y)
        if(code)walkers.pixel(n*16+x,id*16+y,mapInk[code])
      }
    }
  }
  // Match each loose cape to the source colors of the deployed cloth.
  const cloth=new Array(characters.length*16).fill(0)
  for(const [name,shadow,fold,light] of [
    ['Kirby',0x0d0d0e,0x922525,0xff2222],['Tails',0x885818,0xcf4e07,0xf8c000],
    ['Captain Toad',0x500000,0xff7068,0xffd900],['Toadsworth',0x500000,0xf87068,0xffff60],
    ['Sonic',0x500000,0xff706f,0xf8f801]
  ]){
    const id=characters.indexOf(name)
    if(id<0)throw Error('Missing cape owner '+name)
    const p=[0,0x7fdd,...words(rom,12928,4),...words(rom,0x32c8,10)]
    for(const [k,rgb] of [[3,fold],[8,shadow],[14,fold],[15,light]])
      p[k]=[16,8,0].reduce((v,b,i)=>v|(Math.round((rgb>>b&255)*31/255)<<(5*i)),0)
    cloth.splice(16*id,16,...p)
    for(let f=0;f<11;f++)for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      const code=pixel(playerGfx,rom[0x623a+f*4]*32,x,y)
      if(code)capes.pixel(f*32+x+8,id*32+y+16,css(p[code]))
    }
  }
  table('jp_cloth',cloth,true)
  table('jp_colors',colors,true)
  table('jp_names',hud)
  table('jp_objects',objects)
  table('jp_maps',maps)
  table('jp_endings',parts)
  table('jp_layout',layout)
  table('jp_cells',cells)
  table('jp_frames',frames)
  table('jp_bodies',bodies)
  const dir=path.resolve(__dirname,'../out/jumpprix/wasm')
  fs.mkdirSync(dir,{recursive:true})
  fs.writeFileSync(path.join(dir,'custom.h'),header.join('\n')+'\n')
  return imported
}
