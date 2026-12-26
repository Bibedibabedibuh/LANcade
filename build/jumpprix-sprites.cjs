// Private Jump Prix artwork. Run with node build/jumpprix-sprites.cjs <US .sfc> <SMWar data> [JumpPrix ZIP folder].
// Extract only the required tile regions, never embed the cartridge in the game.
const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path')
const rom=fs.readFileSync(process.argv[2])
if(require('node:crypto').createHash('sha256').update(rom).digest('hex')!=='0838e531fe22c077528febe14cb3ff7c492f1f5fa8de354192bdff7137c27f5b')
  throw Error('Expected the headerless USA version of Super Mario World')
const addresses={BackAreaColors:0x30a0,BackgroundPalettes:0x30b0,FlashingColors:0x360c,
  GFX07:302352,GFX0C:314723,GFX16:336756,GFX17:338356,GFX18:340653,GFX19:343012,
  GFX1A:344960,GFX1B:347238,GFX1F:355907,
  ForegroundPalettes:12688,StandardColors:12880,
  GFX33:278464,GFX00:285177,GFX01:287281,GFX14:332616,GFX15:334568}
const ptr=name=>addresses[name]
// LC_LZ2. A reference can overlap the output being written.
const cache={}
function gfx(id){if(cache[id])return cache[id];
 let off=ptr('GFX'+id),out=[]
 while(off<rom.length&&out.length<65536){
  let h=rom[off++];if(h===255)break
  let c=h>>5,n=(h&31)+1
  if(c===7){c=h>>2&7;n=((h&3)<<8)+rom[off++]+1}
  if(c>4)throw Error(c)
  let a=c?rom[off++]:0,b=c===2||c===4?rom[off++]:0
  for(let i=0;i<n;i++)out.push(c===0?rom[off++]:c===1?a:c===2?(i%2?b:a):c===3?(a+i)&255:out[a*256+b+i])
 }
 return cache[id]=Buffer.from(out)
}
function pal(base,i,n=6){return Array.from({length:n},(_,k)=>{const a=rom.readUInt16LE(ptr(base)+2*(k+i));return '#'+[0,5,10].map(s=>Math.round((a>>s&31)*255/31).toString(16).padStart(2,'0')).join('')})}
const other=i=>['transparent','#fff',...pal('StandardColors',i*6)]
function tile(id,index){
 const b=gfx(id),step=24
 let s=''
 for(let y=0;y<8;y++)for(let x=7;x>=0;x--){
 const j=index*step
 const v=((b[j+2*y]>>x)&1)+2*((b[j+2*y+1]>>x)&1)+4*((b[j+16+y]>>x)&1)
 s+=v.toString(16)}
 return s
}


const {characters}=require('../app/public/jumpprix/characters.js')
const tilesY=characters.length*32
const actors=bitmap(256,tilesY+64)
const pixel=actors.pixel
function bitmap(width,height){
const stride=4*width+1
const buf=Buffer.alloc(height*stride)
function pixel(x,y,col){
 if(!col||col==='transparent')return
 const rgb=parseInt(col.length===4?col.slice(1).replace(/./g,a=>a+a):col.slice(1),16)
 buf.writeUInt32BE(rgb*256+255,y*stride+1+4*x)
}
return {height,pixel,read(x,y){return buf.readUInt32BE(y*stride+1+4*x)},save(name){savePNG(name,width,height,buf)}}
}
function stamp(id,idx,x,y,pal,w=2,h=2,flip=false,top=0,bottom=h*8){
 for(let v=0;v<h;v++)for(let u=0;u<w;u++){
   const pixels=tile(id,idx+u+16*v)
   for(let j=0;j<64;j++){
     const dx=8*u+j%8,dy=8*v+(j>>3)
     if(dy>=top&&dy<bottom)pixel(x+(flip?w*8-1-dx:dx),y+dy,pal[parseInt(pixels[j],16)])
   }
 }
}
// The local skin pack provides the side/front face pixels.

const {PNG}=require('pngjs')
const data=process.argv[3]
if(!data)throw Error('Provide the Super Mario War data folder after the US ROM path')
const skins={
  'Donkey Kong':['SuperWario_DK',0],
  'Koopa Troopa':['SuperWario_Koopa',1],
}
function png(file){return PNG.sync.read(fs.readFileSync(path.join(data,'gfx',file+'.png')))}
const palette=png('packs/Classic/palette')
if(palette.height!==37)throw Error('Expected Classic palette with 4 teams and 9 states')
const rgb=(img,i)=>img.data.readUIntBE(i*4,3)
function skin(file,team){
  const img=png('skins/'+file)
  if(img.width!==192||img.height!==32)throw Error('Expected 192x32 for '+file)
  // Row zero holds lookup keys. Use the normal row of each team's
  // nine states. Apply the transparent key after palette substitution.
  const colors=new Map()
  for(let i=0;i<palette.width;i++)colors.set(rgb(palette,i),rgb(palette,(team*9+1)*palette.width+i))
  for(let i=0;i<192*32;i++){
    const color=rgb(img,i)
    const out=colors.get(color)??color
    if(out===0xff00ff)img.data.writeUInt32BE(0,i*4)
    else img.data.writeUIntBE(out,i*4,3)
  }
  return img
}
// Unlike player skins, Classic object strips already have their final RGB
// colours. Only the magenta colour key is transparent.
const {art,atlasHeight}=require('../app/public/jumpprix/objects.js')
const objects=new PNG({width:256,height:atlasHeight})
objects.data.fill(0)
for(const {file,count,row,w,h,y} of Object.values(art)){
  const source=png('packs/Classic/'+file)
  if(source.width!==count*w||source.width>objects.width||source.height<(row+1)*h)
    throw Error('Unexpected sprite strip: '+file)
  PNG.bitblt(source,objects,0,row*h,count*w,h,0,y)
  if(file==='eyecandy/frictionsmoke'){
    for(let i=y;i<y+h;i++)for(let x=0;x<count*w;x++)
      objects.data[4*(i*objects.width+x)+3]=160
  }
}
for(let i=0;i<objects.data.length;i+=4)
  if(objects.data.readUIntBE(i,3)===0xff00ff)objects.data.writeUInt32BE(0,i)
fs.writeFileSync(path.resolve(__dirname,'../app/public/jumpprix/objects.png'),PNG.sync.write(objects))
const obj=(i,id,idx,pal,w=2,h=2,flip=false)=>stamp(id,idx,i%16*16,tilesY+(i>>4)*16,pal,w,h,flip)
const gold=other(6)
obj(0,'01',104,gold);obj(1,'00',42,other(6));obj(2,'01',40,other(6));obj(3,'01',10,other(9))
obj(4,'01',10,other(8));obj(5,'00',72,gold);obj(6,'01',42,gold);obj(7,'00',66,other(7))
obj(8,'00',64,other(6));obj(9,'01',8,other(9));obj(10,'01',12,other(8))
const pipe=['','#eff7ff',...pal('StandardColors',6)]
obj(11,'14',0,pipe);obj(12,'14',2,pipe);obj(13,'14',32,pipe,2,1);obj(14,'14',34,pipe,2,1)
obj(15,'14',6,gold)
// GFX33 stores the four 8x8 quadrants consecutively, unlike a normal sprite sheet.
// Offsets in the SNES driver's expanded (4bpp) AnimatedTiles bank.
// Question, note, coin, water, turn, spent block, switch on and off.
function animated(slot,address,row,frames=4,flash=0){
  const colors=['','#eff7ff',...pal('StandardColors',row*6)]
  // CGRAM $64 starts out magenta. The driver overwrites it every four ticks.
  if(row===2)colors[4]=pal('FlashingColors',flash,1)[0]
  for(let f=0;f<frames;f++)for(let q=0;q<4;q++){
    const n=slot+f
    stamp('33',address/32+f*16+q,n%16*16+(q%2)*8,tilesY+(n>>4)*16+(q>>1)*8,colors,1,1)
  }
}
animated(16,0x1800,2)
animated(20,0x1880,0)
animated(24,0x1980,2)
animated(28,0x2000,3)
animated(32,0x1900,2)
animated(36,0x1680,2,1)
obj(37,'00',36,other(8)) // Super mushroom
for(let i=0;i<8;i++){
  animated(40+i,0x1400,2,1,i)
  animated(48+i,0x1600,2,1,i)
}
// Truecolour PNG with unfiltered rows, no external tools required.
function chunk(type,data){
 const b=Buffer.alloc(12+data.length)
 b.writeUInt32BE(data.length);b.write(type,4);data.copy(b,8)
 b.writeUInt32BE(zlib.crc32(b.subarray(4,-4)),b.length-4)
 return b
}
function savePNG(name,width,height,buf){
const header=Buffer.alloc(13)
header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6
fs.writeFileSync(path.resolve(__dirname,'../app/public/jumpprix',name),Buffer.concat([
 Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(buf)),chunk('IEND',Buffer.alloc(0))]))

}

// The US player renderer builds the head and body from separate GFX32
// pairs. $00:F636 maps the packed tile byte into two 16-pixel rows.
// Read the offsets for the left-facing pose, mirror the complete pose at draw time.
addresses.GFX32=0x40000
addresses.PlayerColors=0x32c8
addresses.GFX09=0x4afa1
addresses.GFX13=0x50910
const playerGfx=gfx('32')
const itemSheet=bitmap(512,128)
const fire=bitmap(32*23,32*characters.length)
const poses=bitmap(32*21,32*characters.length*2)
const flight=bitmap(48*6,48*characters.length)
for(let actor=0;actor<2;actor++)for(let big=0;big<2;big++){
  const palette=['','#eff7ff',...pal('StandardColors',24,4),...pal('PlayerColors',actor*10,10)]
  const fireColors=[...palette.slice(0,6),...pal('PlayerColors',20+actor*10,10)]
  for(let column=0;column<(big?23:21);column++){
    // $CE99 interleaves small and powered-up frames at each rotation.
    const pose=column<16?column:[big?0x44:0x25,big?0x45:0xf,0x20,0x27,0x28,0x3f,0x16][column-16]
    const index=pose+(big&&pose<0x3d?0x46:0)
    const offset=rom[0x5d32+rom[0x5cec+pose]]
    for(let half=1;half>=0;half--){
      const n=rom[(half?0x60cc:0x600c)+index]
      const ptr=(n&0xf7)*64+(n&8?0x4000:0)
      const dx=rom.readInt16LE(0x5d4e+offset+2*half)
      const dy=rom.readInt16LE(0x5e32+offset+2*half)
      for(let y=0;y<16;y++)for(let x=0;x<16;x++){
        const byte=ptr+(y>>3)*512+(x>>3)*32+2*(y&7)
        let colour=0
        for(let bit=0;bit<4;bit++)colour|=(playerGfx[byte+(bit>>1)*16+(bit&1)]>>(7-(x&7))&1)<<bit
        const u=8+dx+x,v=dy+y-(big?0:1)
        if(u<0||u>=32||v<0||v>=32)continue
        if(column<21)poses.pixel(column*32+u,(actor*2+big)*32+v,palette[colour])
        if(big)fire.pixel(column*32+u,actor*32+v,fireColors[colour])
      }
    }
    // The airborne throw also uses static 8x8 OBJ tiles.
    if(column===22)for(let part=0;part<2;part++){
      const n=rom[0x5fda+rom[0x5fda-192+index]+2+part]
      if(n>=128)continue
      const x=8+rom.readInt16LE(0x5d52+offset+2*part),y=rom.readInt16LE(0x5e36+offset+2*part)
      const pixels=tile('00',n)
      for(let j=0;j<64;j++)if(y+(j>>3)<32)fire.pixel(column*32+x+j%8,actor*32+y+(j>>3),fireColors[+pixels[j]])
    }
  }
}
const walkers=bitmap(16*6,16*characters.length)
const moves=bitmap(32*8,32*characters.length*3)
const buildActor=require('./jumpprix-poses.cjs')
const capes=bitmap(11*32,32*characters.length)
const imported=require('./jumpprix-sets.cjs')({rom,characters,poses,fire,flight,moves,walkers,addresses,gfx,capes,playerGfx})
const ending=bitmap(32*7,32*characters.length)
const custom=require('./jumpprix-sheets.cjs')({characters,poses,fire,flight,moves,walkers,ending})
ending.save('ending.png')
for(const id of custom.flight)imported.add(id)
for(const [id,name] of characters.entries())if(id>=2&&!imported.has(id)&&!custom.ids.has(id))buildActor(poses,skin(...skins[name]),name,id,flight,fire,moves,walkers)
walkers.save('walkers.png')
capes.save('capes.png')
moves.save('moves.png')
fire.save('fire.png')
poses.save('native.png')
// Keep lobby portraits and the poster on the same poses as the playing field.
// The poster faces right. The native atlas is stored facing left.
for(const id of characters.keys())for(const [slot,column] of [0,1,11,13,15,17].entries()){
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
    const rgba=poses.read(column*32+31-x,(id*2+1)*32+y)
    if(rgba&255)pixel(slot*32+x,id*32+y,'#'+(rgba>>>8).toString(16).padStart(6,'0'))
  }
}

// SNES LoROM offsets in the headerless USA image. No external tile maps are needed.
// Each scene takes both palette selectors and graphics banks from the same header.
const file=s=>((s>>16)*32768)+(s&32767)
function scene(level){
 const offset=file(rom.readUIntLE(file(0x5e000)+level*3,3))
 const pointer=rom.readUIntLE(file(0x5e600)+level*3,3)
 if(pointer>>16!==0xff)throw Error('Not a background')
 const style=rom[offset+4]&15
 const palette=(base,n)=>['', '#eff7ff',...pal(base,n*6)]
 const bg=(rom[offset]>>5)*2,fg=(rom[offset+3]&7)*2
 return {
   backdrop:pal('BackAreaColors',rom[offset+1]>>5,1)[0],style,
   address:pointer&65535,groups:graphics(style),
   palettes:[palette('BackgroundPalettes',bg),palette('BackgroundPalettes',bg+1),
     palette('ForegroundPalettes',fg),palette('ForegroundPalettes',fg+1),
     ...[0,1,2,3].map(n=>palette('StandardColors',n))]
 }
}
// Layer 2 stores two 16x27 screens as length-prefixed literal and repeated runs.
function layer(addr){
 let p=file(0xc0000+addr),out=[]
 while(out.length<864&&(rom[p]!==255||rom[p+1]!==255)){
   const h=rom[p++],v=rom[p++]
   for(let j=0;j<=(h&127);j++)out.push((addr>=0xe8fe?256:0)+(h>=128||!j?v:rom[p++]))
 }
 if(out.length<864)throw Error('Incomplete layer')
 return out.slice(0,864)
}
// Map16 definitions are little-endian top left, bottom left, top right, bottom right.
// Select shared or tileset-specific entries using the bitmask in bank 05.

function foreground(style){
 let shared=file(0xd8000),local=file(0xd0000+rom.readUInt16LE(file(0x58000)+2*style))
 const out=[]
 for(let n=0;n<512;n++){
   if(rom[file(0x581bb)+(n>>3)]&(128>>(n&7))){out.push(shared);shared+=8}
   else{out.push(local);local+=8}
 }
 return out
}
function graphics(style){
 return [...rom.subarray(0x292b+style*4,0x292f+style*4)].map(n=>n.toString(16).padStart(2,'0').toUpperCase())
}
// Bank 05 uploads GFX33 over static placeholder tiles in GFX14. Resolve the
// actual VRAM slot, tileset and animation phase before applying Map16 flips.
function animation(style,idx,phase){
 // $05:B93B slot 3 supplies the striped midway posts to VRAM $0740.
 if((idx&~3)===0x74){
   const offset=rom.readUInt16LE(file(0x5b999)+8*3+phase*2)-0x7d00
   return tile('33',offset/32+(idx&3))
 }
 const slot=[0x70,0x4c,0x44,0x48,0x40].indexOf(idx&~3)
 if(slot<0)return null
 const group=14+slot+rom[file(0x5b98b)+style]
 const offset=rom.readUInt16LE(file(0x5b999)+8*group+phase*2)-0x7d00
 return tile('33',offset/32+(idx&3))
}
function paintTile(offset,groups,palettes,pixel,style,phase=0){
 for(let q=0;q<4;q++){
   const entry=rom.readUInt16LE(offset+2*q),idx=entry&1023
   const pixels=(style==null?null:animation(style,idx,phase))??tile(groups[idx>>7],idx&127),p=palettes[entry>>10&7]
   for(let j=0;j<64;j++){
     const x=entry&0x4000?7-j%8:j%8,y=entry&0x8000?7-(j>>3):j>>3
     pixel((q>>1)*8+x,(q%2)*8+y,p[+pixels[j]])
   }
 }
}

const levels=[0x105,0xc6,0x11e,0xc2,0x007,0x101,0x004,0x0be,0x10b,0x12b,0x125,0x1c6]
const animatedScenes=[3,5,6,8]
const worlds=bitmap(1024,2848+6*432)
for(const [i,level] of levels.entries()){
 const {address,groups,palettes,backdrop,style}=scene(level)
 const panel=animatedScenes.indexOf(i),map=layer(address)
 for(let phase=0;phase<(panel<0?1:4);phase++){
   const left=(phase?panel:i)%2*512
   const top=phase?2848+((phase-1)*2+(panel>>1))*432:(i>>1)*432
   map.forEach((index,pos)=>{
     const x=left+(pos%16)*16+(pos>=432?256:0),y=top+Math.floor(pos%432/16)*16
     paintTile(file(0xd9100)+index*8,groups,palettes,(u,v,c)=>worlds.pixel(x+u,y+v,c||backdrop),style,phase)
   })
 }
}
// Surface and solid fill of the castle lava share foreground palette 3.
const castle=scene(0x101),castleTiles=foreground(castle.style)
for(let i=0;i<5;i++)paintTile(castleTiles[i===4?0x1ff:4],castle.groups,castle.palettes,
 (u,v,c)=>pixel((8+i)*16+u,tilesY+48+v,c),castle.style,i%4)
// 64 foreground metatiles per row. The visible playfield is laid out in course.js.
const ground=[0x100,0x145,0x148,0x3f,0x41,0x42,0x43,0x40,0x14b,0x14c,0x150,0x151,0x14d,0x14e,0x14f,0x106]
const details=[...Array.from({length:16},(_,n)=>0x73+n),...Array.from({length:12},(_,n)=>0x153+n),
  0x107,0x108,0x109,0x10a,0x130,0x133,0x134,0x135,0x136,0x137,0x138,0x139,
  0x16a,0x16b,0x16c,0x16d,0x6,0x30,0x105,0x12e]
const rows=[0x105,0x11e,0xc2,0x7,0xbe,0x10b,0x12b,0x125,0x4,0x101,0x1c6,0x1c]
for(const [row,level] of rows.entries()){
 const {style,groups,palettes}=scene(level)
 const offsets=foreground(style)
 ;[...ground,...details].forEach((n,x)=>{
   paintTile(offsets[n],groups,palettes,(u,v,c)=>worlds.pixel(x*16+u,2592+row*16+v,c))
 })
}
// Bushes, hills, and the unobstructed slope pieces for the small foreground details.
const decor=[...Array.from({length:28},(_,i)=>0x4a+i),0x6e,0x6f,0x91,0x92,
  ...Array.from({length:12},(_,i)=>0x170+i),...Array.from({length:12},(_,i)=>0x180+i),
  0x13,0x14,0x15,0x16,0x17,0x18,0x2d,0x2e] // Dragon coin, upper and lower halves
for(const [row,level] of [0x105,0xc2,0x10b,0x1c].entries()){
 const {style,groups,palettes}=scene(level)
 palettes[6][4]=pal('FlashingColors',row,1)[0]
 const offsets=foreground(style)
 decor.forEach((n,x)=>paintTile(offsets[n],groups,palettes,(u,v,c)=>worlds.pixel(x*16+u,2784+row*16+v,c)))
}
actors.save('racers.png')
worlds.save('worlds.png')
require('./jumpprix-foes.cjs')({rom,file,bitmap,tile,pal})
addresses.BerryColors=0x3674
require('./jumpprix-items.cjs')({rom,file,flight,tile,pal,itemSheet,playerGfx,imported,scene,foreground,paintTile})
require('./jumpprix-classics.cjs')({rom,file,scene,layer,foreground,paintTile,bitmap,pal})
