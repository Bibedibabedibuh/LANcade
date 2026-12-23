import {bitmap,rect,glow} from './art.js'

// Each collectible has its own silhouette as well as a color. The handbook
// and the playfield draw the very same native-resolution image.
const icons={
  salvage:{
    palette:['#147855','#70ffc3','#e0ffef'],
    rows:[
      '.......##..','......##...','.....###..#','.....######',
      '....######.','...####....','..####.....','.####......',
      '####.......','#.##.......','###........'
    ]
  },
  cell:{
    palette:['#8e3f0e','#ffbd40','#fff3ad'],
    rows:[
      '.....#.....',
      '...#####...',
      '.#########.',
      '####...####',
      '##.......##',
      '.....#.....',
      '...#####...',
      '.#########.',
      '####...####',
      '##.......##',
      '...........'
    ]
  },
  repair:{
    palette:['#127259','#5eff96','#d4ffe5'],
    rows:[
      '....###....',
      '....###....',
      '....###....',
      '....###....',
      '###########',
      '###########',
      '###########',
      '....###....',
      '....###....',
      '....###....',
      '....###....'
    ]
  },
  nova:{
    palette:['#1b67af','#56eaff','#e3ffff'],
    rows:[
      '.....#.....',
      '....###....',
      '....###....',
      '###########',
      '.#########.',
      '..#######..',
      '...#####...',
      '..#######..',
      '..###.###..',
      '..##...##..',
      '.#.......#.'
    ]
  },
  cash:{
    palette:['#aa166a','#ff49bc','#ffe1fa'],
    rows:[
      '.....#.....',
      '...######..',
      '..#######..',
      '.##..#.....',
      '..##.#.....',
      '...#####...',
      '.....#.##..',
      '.....#..##.',
      '..#######..',
      '..######...',
      '.....#.....'
    ]
  },
  teleport:{
    palette:['#7132bd','#b38aff','#f2e7ff'],
    rows:[
      '.....#.....',
      '....###....',
      '...#####...',
      '..#######..',
      '....###....',
      '....###....',
      '..#.###.#..',
      '.#..###..#.',
      '##.......##',
      '.##.....##.',
      '...#####...'
    ]
  }
}
export const pickupColor=type=>icons[type].palette[1]
export function pickupIcon(type){
  const icon=icons[type]
  if(icon.image)return icon.image
  const c=bitmap(19,19)
  const [dark,color,light]=icon.palette
  for(let i=0;i<19;i++){
    const edge=Math.max(0,Math.abs(i-9)-6)
    rect(c,edge,i,19-edge*2,1,'#060915')
    if(i>0&&i<18)rect(c,edge+1,i,17-edge*2,1,i<3?light:i<14?color:dark)
    if(i>1&&i<17)rect(c,edge+2,i,15-edge*2,1,'#0c182b')
  }
  icon.rows.forEach((row,y)=>{
    for(let x=0;x<row.length;x++){
      if(row[x]!== '#')continue
      rect(c,x+4,y+5,1,1,dark)
      rect(c,x+4,y+4,1,1,icon.rows[y-1]?.[x]==='#'?color:light)
    }
  })
  return icon.image=c.canvas
}
export function pickup(c,item,time){
  const {x,y,type}=item
  if(type==='salvage'){
    c.save()
    c.globalAlpha=.72+.28*Math.cos(item.left*(item.left<2?22:10))
  }
  glow(c,x,y,18+Math.sin(time*6)*2,pickupColor(type)+'ab')
  c.drawImage(pickupIcon(type),Math.round(x)-9,Math.round(y)-9)
  if(type==='salvage')c.restore()
}
