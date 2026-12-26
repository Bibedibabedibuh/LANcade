// The same two OBJ pages as the classic courses, plus the two DMA
// destinations used by $00:F636 (cape) and $01:EE (Yoshi).
module.exports=function buildItems({rom,file,flight,tile,pal,itemSheet:sheet,playerGfx,imported,scene,foreground,paintTile}){
  const read=(addr,n=0)=>rom[file(addr)+n]
  const colors=Array.from({length:6},(_,i)=>['','#eff7ff',...pal('StandardColors',24+i*6)])
  colors[0].splice(6,2,...pal('PlayerColors',0,2))
  function stamp(cell,n,attr,x=8,y=16,w=16,h=16,flipY=false){
    for(let i=0;i<w;i++)for(let j=0;j<h;j++){
      if(x+i<0||x+i>=32||y+j<0||y+j>=32)continue
      const index=n+(i>>3)+(j>>3)*16
      const page=attr===-1?'33':['00','01','13','09'][(attr&1)*2+(index>>7)]
      const pixels=tile(page,attr===-1?64+index:index&127)
      const ink=colors[attr===-1?5:attr>>1&7][+pixels[(j&7)*8+(i&7)]]
      if(ink)sheet.pixel((cell%16)*32+x+i,(cell>>4)*32+y+(flipY?h-j-1:j),ink)
    }
  }
  // $01:C60A, $01:F799, $01:A218, $01:E23A, $02:99F1.
  stamp(0,0x24,8);stamp(1,0x24,10);stamp(2,0x0e,4)
  stamp(3,0,11);stamp(4,2,11);stamp(5,0x62,10)
  stamp(6,0x42,6);stamp(7,0xec,0);stamp(8,0xeb,0,12,16,8)
  stamp(9,0xe8,4)
  for(const [i,n] of [0xea,0xfa].entries())for(let v=0;v<2;v++)stamp(10+i,n,4,12,16+v*8,8,8,!!v)
  stamp(12,0xac,10);stamp(13,0xae,10)
  const {style,groups,palettes}=scene(0x106)
  paintTile(foreground(style)[6],groups,palettes,(x,y,c)=>sheet.pixel(456+x,16+y,c),style)
  stamp(15,0x56,10,8,24,16,8)
  for(let f=0;f<=12;f++){
    const pose=n=>read(0x019b83,read(0x019c7f,0x35)+n)
    const head=read(0x01edf9,f),body=read(0x01ee06,f)
    const x=read(0x01ee13,f)
    stamp(16+f,pose(body),-1,12,16)
    const offset=Math.min(x,12)
    if(head!==255)stamp(16+f,pose(head),-1,12-offset,read(0x01ee54,f))
    // $01:F038 replaces only the head while the swallow timer runs.
    if(f<6){
      stamp(52+f,pose(body),-1,12,16)
      stamp(52+f,4,-1,12-offset,read(0x01ee54,f))
    }
  }
  stamp(29,0x2a,-1,2,0);stamp(29,2,-1,12,16)
  stamp(30,0x0c,-1,2,0);stamp(30,2,-1,12,16)
  const map=foreground(style)
  const berries=palettes.map((p,i)=>i>=2&&i<=4?['',...pal('BerryColors',(i-2)*7,7)]:p)
  for(const [i,n] of [0x45,0x46,0x35,0x38,0x30].entries())
    paintTile(map[n],groups,i<2?berries:palettes,(x,y,c)=>sheet.pixel(360+32*i+x,80+y,c),style)
  const pressed=tile('01',0x7e)
  for(let i=0;i<64;i++)for(const u of [8+i%8,23-i%8])sheet.pixel(480+u,56+(i>>3),colors[3][+pressed[i]])
  // $00:E23A is a list of 8x8 indices, not compressed pose numbers.
  const palette=['','#eff7ff',...pal('StandardColors',24,4),...pal('PlayerColors',0,10)]
  for(let f=0;f<11;f++){
    const n=read(0x00e23a,f*4)
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      const at=(n+(x>>3)+16*(y>>3))*32+2*(y&7)
      let k=0
      for(let b=0;b<4;b++)k|=(playerGfx[at+16*(b>>1)+(b&1)]>>(7-(x&7))&1)<<b
      if(k)sheet.pixel(f*32+8+x,80+y,palette[k])
    }
  }
  stamp(48,0x76,9,12,24,8,8);stamp(49,0x66,9,12,24,8,8)
  // Yoshi fireball, $02:9F6A. Alternate both 16x16 frames on OBJ page 1.
  stamp(50,0x04,5);stamp(51,0x2b,5)
  // $01:C60A flower and $02:A15B fireball. The last two animation
  // frames are the same tiles flipped vertically and horizontally.
  stamp(58,0x26,10)
  stamp(59,0x2c,4,12,24,8,8);stamp(60,0x2d,4,12,24,8,8)
  stamp(61,0x2c,4,12,24,8,8,true);stamp(62,0x2d,4,12,24,8,8,true)
  sheet.save('items.png')

  // $00:CE99. Compose poses $2A-$2F with the same tile offsets and DMA
  // source tables as the player.
  for(let actor=0;actor<2;actor++)for(let f=0;f<6;f++){
    const pose=0x2a+f,index=pose+0x46
    const body=rom[0x5d32+rom[0x5cec+pose]],k=rom[0x618e+pose]
    const cap=rom[0x621a+rom[0x61d6+k]]
    const ink=['','#eff7ff',...pal('StandardColors',24,4),...pal('PlayerColors',actor===1?10:0,10)]
    function part(offset,ptr,size=16,staticTile=false){
      const dx=rom.readInt16LE(0x5d4e+offset),dy=rom.readInt16LE(0x5e32+offset)
      const pixels=staticTile&&tile('00',ptr)
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const byte=ptr+(y>>3)*512+(x>>3)*32+2*(y&7)
        let colour=0
        if(staticTile)colour=+pixels[y*8+x]
        else for(let b=0;b<4;b++)colour|=(playerGfx[byte+(b>>1)*16+(b&1)]>>(7-(x&7))&1)<<b
        const u=16+dx+x,v=8+dy+y
        if(colour&&u>=0&&u<48&&v>=0&&v<48)flight.pixel(f*48+u,actor*48+v,ink[colour])
      }
    }
    part(cap,rom[0x61d5+k]*32)
    if(f<5)part(cap+2,rom[0x61d7+k]*32,8)
    if(f<4)part(cap+4,rom[0x5fda+rom[0x61d8+k]],8,true)
    for(let half=1;half>=0;half--){
      const n=rom[(half?0x60cc:0x600c)+index]
      part(body+2*half,(n&0xf7)*64+(n&8?0x4000:0))
    }
  }
  // Mario's tiles combine the cape with his hair, face and clothes.
  // Keep the outside of each arc, then close the folds behind each new
  // torso. Each pair marks the inclusive left/right edge in facing-right
  // coordinates, starting at the first scanline that touches the body.
  const lining=[
    [16,[[8,28],[8,27],[7,26],[7,25],[6,24],[6,23],[6,22],[6,22],[6,22],[6,22],[7,21],[7,21],[7,20],[8,20],[8,19],[9,19],[10,18],[11,17],[13,17]]],
    [20,[[7,29],[6,29],[6,28],[6,27],[6,26],[7,25],[7,24],[7,23],[8,22],[9,21],[10,20],[11,19],[13,18]]],
    [24,[[8,31],[8,30],[8,29],[9,28],[10,26],[11,25],[12,24],[13,22],[14,20]]],
    [21,[[11,34],[11,34],[11,34],[11,33],[11,32],[11,31],[12,30],[13,29],[14,28],[15,26],[16,23]]],
    [16,[[12,31],[12,32],[12,32],[12,32],[12,32],[13,32],[13,32],[13,31],[14,31],[14,30],[15,30],[15,29],[16,28],[17,27],[18,26]]],
    [13,[[17,31],[17,31],[17,31],[17,31],[17,31],[17,31],[17,31],[17,30],[17,30],[17,30],[17,30],[17,30],[18,29],[18,29],[19,28],[20,27],[21,26]]]
  ]
  const cloth=new Map([8,14,15].map(i=>[parseInt(palette[i].slice(1),16),palette[i]]))
  for(const [f,[start,rows]] of lining.entries())for(let y=0;y<start+rows.length;y++){
    const [left,right]=rows[y-start]||[0,47]
    for(let u=left;u<=right;u++){
      const x=f*48+47-u
      let ink=cloth.get(flight.read(x,y)>>>8)
      if(y>=start){
        const edge=u===left||u===right||y===start+rows.length-1
        if(edge)ink=palette[8]
        else if(!ink)ink=palette[u-left<3?14:3]
      }
      if(ink)for(let v=y+96;v<flight.height;v+=48)if(!imported.has(Math.floor(v/48))&&!flight.read(x,v))flight.pixel(x,v,ink)
    }
  }
  flight.save('flight.png')
}
