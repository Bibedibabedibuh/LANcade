// Two horizontal, grass-tileset main rooms. Invoked by jumpprix-sprites.cjs
// with the user's headerless US image. No sublevel or exit is exported.
module.exports=function classics({rom,file,scene,layer,foreground,paintTile,bitmap,pal}){
  const fs=require('node:fs'),path=require('node:path')
  const bg=bitmap(512,864),fg=bitmap(5120,864),races=[]
  for(const [index,id] of [0x106,0x015].entries()){
    const {address,groups,palettes,backdrop,style}=scene(id)
    const offsets=foreground(style),base=index*432
    const table=(addr,n)=>rom[file(addr)+n]
    layer(address).forEach((tile,i)=>{
      const x=i%16*16+(i>=432?256:0),y=base+Math.floor(i%432/16)*16
      paintTile(file(0xd9100)+tile*8,groups,palettes,(u,v,c)=>bg.pixel(x+u,y+v,c||backdrop),style)
    })
    let ptr=file(rom.readUIntLE(file(0x5e000)+id*3,3)),screen=0
    const width=((rom[ptr]&31)+1)*16
    if(width!==320||style!==0)throw Error('Unexpected classic room')
    ptr+=5
    const grid=Array.from({length:27},()=>Array(width).fill(0x25))
    const data={ledges:[],pipes:[],coins:[],dragons:[],turns:[],items:[],sprites:[],fruit:[],checks:[],midway:null,vines:[]}
    // Bank 05 object stream. Expand only the bank 0D object types used here.
    while(rom[ptr]!==255){
      const a=rom[ptr++],b=rom[ptr++],size=rom[ptr++],type=((a&96)>>1)|(b>>4)
      if(a&128)screen++
      if(!type&&!size){ptr++;continue}
      if(!type&&size===1){screen=a&31;continue}
      const x=screen*16+(b&15),y=a&31,w=size&15,h=size>>4
      function put(u,v,tile){if(grid[y+v]&&x+u<width)grid[y+v][x+u]=tile}
      switch(type){
        case 0x21:case 0x14:
          for(let u=0;u<=(type===0x21?size:w);u++)
            for(let v=0;v<=(type===0x21?2:h);v++)put(u,v,v?0x3f:0x100)
          break
        case 0x13:
          for(let v=0;v<=h;v++){
            let tile=table(v===0?0xdb039:v===1?0xdb048:0xdb057,w)
            if(!v&&grid[y][x]!==0x25&&[1,3,0x45,0x48].includes(tile))tile++
            put(0,v,tile+(v&&(w===7||w===8)?0:256))
          }
          if(w>=11)put(0,h+1,256+table(0xdb066,w))
          break
        case 0x15:
          for(let u=0;u<3;u++)for(let v=0;v<=h;v++)
            put(u,v,table(w?0xdb21b:0xdb212,(v===0?0:v===h?6:3)+u))
          break
        case 0x17:case 0x20:{
          // The key alcove used to end at a warp. Leave a drop before the
          // hanging pipe so a powered-up racer can continue to the goal.
          const end=id===0x15&&type===0x20&&x===288?w-3:w
          for(let u=0;u<=end;u++)put(u,0,type===0x17?0x105+h:u===0?0x156:u===end?0x158:0x157)
          break
        }
        case 0x3f:
          for(let u=0;u<=w;u++)put(u,0,table(u===0?0xdb5a8:u===w?0xdb5b2:0xdb5ad,h))
          break
        case 0xf:
          // Keep the mouth and orientation. Neither end is a warp.
          for(let v=0;v<=h;v++)for(let u=0;u<2;u++){
            const start=v===0&&w<3,end=v===h&&w>=2
            put(u,v,start||end?256+table((start?0xdaa12:0xdaa1c)+u*5,w):0x135+u)
          }
          data.pipes.push([x,y,h+1])
          break
        case 14:data.vines.push([x,y]);break
        case 5:case 9:case 10:case 13:
          for(let v=0;v<=h;v++)for(let u=0;u<=w;u++)put(u,v,(type>=8?256:0)+table(0xda8b4,type-1))
          break
        case 0:
          if(size===0x82||size===0x83){
            const big=size===0x82,cols=big?9:6
            for(let i=0;i<cols*(big?5:4);i++){
              const u=i%cols,v=Math.floor(i/cols),old=grid[y+v][x+u]
              let tile=table(big?0xda6ee:0xda748,i)
              if(tile>=0x54&&old!==0x25)tile+=old===0x49?1:2
              if(tile!==0x25)put(u,v,tile)
            }
          }else if(size===0x86){
            for(let i=0;i<4;i++)put(i%2,i>>1,0x66+i)
          }else if(size===0x41)data.dragons.push([x,y])
          else if(size===0x87||size===0x8e)put(0,0,size===0x87?0x6a:0x6b)
          else if(size===0x44){put(0,0,0x1b4)}
          else if(size===0x1d||size===0x1e)data.fruit.push([x,y,size-0x1d])
          else if(size>=0x19&&size<=0x1c)data.checks[size-0x19]=[x,y]
          else if(size===0x46)data.midway=[x,y]
          else if(size<=0x40)put(0,0,table(0xda548,size-16)+(size>=0x23?256:0))
          else throw Error('Unknown extended object '+size)
          break
        default:throw Error('Unknown object '+type)
      }
    }
    // Merge contiguous walkable tiles only after later objects have carved
    // through earlier ones. Dynamic tiles are drawn by the game instead.
    for(const [y,row] of grid.entries()){
      let last=null
      row.forEach((tile,x)=>{
        if(tile===0x25)return
        if(tile===0x2b)return data.coins.push([x,y])
        if(tile===0x11e)return data.turns.push([x,y])
        // $00:F120, $00:F1AE and $02:88DC. Both positional blocks
        // in these rooms fall on the vine entries of IntBlk_PositionalPowerup.
        if([0x124,0x126,0x11c,0x11a].includes(tile))return data.items.push([x,y,tile])
        if([0x100,0x101,0x102,0x103,0x104,0x145,0x146,0x148,0x149,0x106,0x130,0x132,0x156,0x157,0x158].includes(tile)){
          if(last&&last[1]===x)last[1]++
          else{last=[x,x+1,y];data.ledges.push(last)}
        }
        paintTile(offsets[tile],groups,palettes,(u,v,c)=>fg.pixel(16*x+u,base+16*y+v,c),style)
      })
    }
    let sp=file(0x70000+rom.readUInt16LE(file(0x5ec00)+id*2))+1
    while(rom[sp]!==255){
      const a=rom[sp++],b=rom[sp++],sprite=rom[sp++]
      const x=(a&2)*128+(b&15)*16+(b>>4),y=(a&1)*16+(a>>4)
      if(sprite===0x7b)data.goal=x
      else data.sprites.push([x,y,sprite])
    }
    races.push(data)
  }
  bg.save('classic-bg.png');fg.save('classic-fg.png')
  fs.writeFileSync(path.join(__dirname,'../app/public/jumpprix/classic-data.js'),
    '// Generated by build/jumpprix-classics.cjs. Coordinates are Map16 cells.\nexport const rooms=[\n'+
    races.map(room=>'  {\n'+Object.entries(room).map(([k,v])=>'    '+k+':'+JSON.stringify(v)).join(',\n')+'\n  }').join(',\n')+'\n]\n')
}
