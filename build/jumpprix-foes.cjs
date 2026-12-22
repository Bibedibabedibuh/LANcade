// Sprite set 5 of US rooms $106 and $015. Each cell has the same foot
// anchor (24,32). Resolve OAM priority and flips before exporting the atlas.
module.exports=function buildFoes({rom,file,bitmap,tile,pal}){
  const sheet=bitmap(768,400)
  const read=(addr,n=0)=>rom[file(addr)+n]
  const signed=(addr,n)=>rom.readInt8(file(addr)+n)
  const colors=Array.from({length:6},(_,i)=>['','#eff7ff',...pal('StandardColors',24+i*6)])
  colors[0].splice(6,2,...pal('PlayerColors',0,2))
  const pages=['00','01','13','09']
  const sprite=(type,frame)=>read(0x19b83,read(0x19c7f,type)+frame)
  // Tile number, OBJ attributes, displacement from the guest's sprite
  // origin. Big entries comprise four adjacent 8x8 tiles on the same page.
  function part(row,col,n,attr,x=0,y=0,size=16){
    const palette=colors[attr>>1&7],page=pages[(attr&1)*2+(n>>7)]
    if(!palette)throw Error('Missing palette '+attr)
    for(let v=0;v<size;v+=8)for(let u=0;u<size;u+=8){
      const pixels=tile(page,(n+v*2+u/8)&127)
      for(let j=0;j<64;j++){
        const color=palette[+pixels[j]]
        if(!color)continue
        const dx=16+x+(attr&64?size-1-u-j%8:u+j%8)
        const dy=16+y+(attr&128?size-1-v-(j>>3):v+(j>>3))
        if(dx<0||dx>=48||dy<0||dy>=40)throw Error('Sprite outside cell '+[row,col,n,dx,dy])
        sheet.pixel(col*48+dx,row*40+dy,color)
      }
    }
  }
  for(const [row,id] of [5,4].entries()){
    const attr=read(0x7f3fe,id)&15
    for(let i=0;i<3;i++){
      part(row,i,sprite(id,i*2),attr,0,-16+(i&1))
      part(row,i,sprite(id,i*2+1),attr)
    }
    for(let i=0;i<2;i++){
      part(row,3+i,sprite(id-4,i),attr)
      part(row,5+i,0x82,attr,0,-16+i)
      part(row,5+i,0xa0+2*i,attr)
      part(row,5+i,read(0x19e1c,2+i),read(0x19e20,2+i),9,signed(0x19e18,2+i),i?16:8)
    }
    for(let i=0;i<4;i++)part(row,7+i,[0x8c,0x8a,0x8e,0x8a][i],attr|(i===3?64:0))
  }
  for(let i=0;i<4;i++)part(2,i,sprite(0x4d,i),1)
  // Jumping Piranha uses two head poses and a separate stem animation.
  for(let i=0;i<4;i++){
    for(let j=0;j<4;j++)part(2,4+i,sprite(0x4f,4+4*(i&1)+j),10|((j&1)*64),(j&1)*8,8+(j>>1)*8,8)
    part(2,4+i,sprite(0x4f,(i>>1)*2),8)
  }
  for(let i=0;i<6;i++){
    part(2,8+i,0xce,11,-8)
    part(2,8+i,0xce,75,8)
    const n=read(0x2e008,i%3)
    for(let j=0;j<2;j++)part(2,8+i,n+j,i<3?9:5,j*8,0,8)
  }
  for(let i=0;i<4;i++){
    part(3,i,0xad,9|(i<<6),4,4,8)
    part(3,4+i,i&1?0xb6:0xa6,9,4,4,8)
  }
  // Dirt and the two alternate ground ripples before a Monty jumps.
  for(let i=0;i<2;i++)for(let j=0;j<4;j++)
    part(3,8+i,sprite(0x4d,4+4*i+j),1|(i?64:0),(j&1)*8,(j>>1)*8,8)
  part(3,10,0x0e,4) // $77 feather
  for(let i=0;i<2;i++)part(3,11+i,sprite(2,i),6)
  // $02:ECDE Super Koopa: four OAM entries, including the flashing cape.
  for(let variant=0;variant<4;variant++)for(let frame=0;frame<9;frame++){
    for(let i=frame*4+3;i>=frame*4;i--){
      const flags=read(0x2ec96,i)
      const attr=(flags&0xfd)|((flags&2)?[4,0,10,4][variant]:variant===3?8:6)
      part(variant===3?9:4+variant,frame,read(0x2ec72,i),attr,signed(0x2ec06,i),signed(0x2ec4e,i),read(0x2ecba,i)?16:8)
    }
  }
  // $02:C81A Chucks. Smaller OAM indices are in front. Head and body
  // positions vary independently between the wind-up, release and recovery.
  const body=[0,3,5,6,9,10,11,12,13,18,19,20,21,22,23,24,25,3,3,3,3,3,13,13]
  for(const [i,f] of body.entries()){
    const row=7+(i>>4),col=i%16
    const draw=(...args)=>part(row,col,...args)
    const head=i>=17?[0,1,2,3,4,1,3][i-17]:f>=10&&f<=13||f===5?2:4
    const pieces=[
      [read(0x2c864,f),read(0x2c87e,head),11|read(0x2c885,head),signed(0x2c830,f),signed(0x2c84a,f),16],
      [read(0x2ca0d,f),read(0x2c98b,f),11^read(0x2c9bf,f),signed(0x2c909,f),signed(0x2c971,f),read(0x2c9f3,f)?16:8],
      [read(0x2ca0d,f)+4,read(0x2c9a5,f),11^read(0x2c9d9,f),signed(0x2c93d,f),0,16]
    ]
    if(f===18||f===19)pieces.push([0,0x1c,7,0,-8,8],[4,0x1d,7,8,-8,8])
    if(f>=20&&signed(0x2cb39,f))pieces.push([8,0xad,9,signed(0x2cb2d,f),signed(0x2cb39,f),8])
    for(const [, ...args] of pieces.sort((a,b)=>b[0]-a[0]))draw(...args)
  }
  sheet.save('foes.png')
}
