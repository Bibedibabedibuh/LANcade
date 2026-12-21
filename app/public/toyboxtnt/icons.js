import {items} from './items.js'

// The cards are cut individually so that the painted bevels stay intact.
const sheet=new Image(),tiles=new Map()
sheet.src='./cards.webp'
const rows=[
  ['bomb','power','speed','full','kick','glove'],
  ['remote','pierce','bombPass','wallPass','suit','heart'],
  ['life','refill','time','mystery','skull','roll'],
  ['rice','kendama','cake','ice','apple','pop']
]
export const cardsReady=sheet.decode().then(()=>{
  const xs=[24,276,526,776,1026,1278],ys=[25,274,520,763]
  for(const [row,ids] of rows.entries())for(const [col,id] of ids.entries()){
    const tile=document.createElement('canvas')
    tile.width=tile.height=160
    const c=tile.getContext('2d')
    c.imageSmoothingQuality='high'
    c.beginPath();c.roundRect(0,0,160,160,21);c.clip()
    c.drawImage(sheet,xs[col],ys[row],236,row===0?237:233,0,0,160,160)
    tiles.set(id,tile)
  }
})
export function drawItem(c,id,x,y,size){
  c.drawImage(tiles.get(id),x-size/2,y-size/2,size,size)
}
export function icon(id){
  const copy=document.createElement('canvas')
  copy.width=copy.height=120;copy.title=items[id].join(' · ')
  copy.getContext('2d').drawImage(tiles.get(id),0,0,120,120)
  return copy
}
