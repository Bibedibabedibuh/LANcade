import {items} from './items.js'

// The cards are cut individually so that the painted bevels stay intact.
const sheet=new Image(),extra=new Image(),tiles=new Map()
sheet.src='./cards.webp'
extra.src='./cards-revenge.webp'
const rows=[
  ['bomb','power','speed','full','kick','glove'],
  ['remote','pierce','bombPass','wallPass','suit','heart'],
  ['life','refill','time','mystery','skull','roll'],
  ['rice','kendama','cake','ice','apple','pop'],
  ['magnet','decoy']
]
export const cardsReady=Promise.all([sheet.decode(),extra.decode()]).then(()=>{
  const xs=[24,276,526,776,1026,1278],ys=[25,274,520,763]
  for(const [row,ids] of rows.entries())for(const [col,id] of ids.entries()){
    const tile=document.createElement('canvas')
    tile.width=tile.height=160
    const c=tile.getContext('2d')
    c.imageSmoothingQuality='high'
    c.beginPath();c.roundRect(0,0,160,160,21);c.clip()
    if(row===4)c.drawImage(extra,14+376*col,12,364,358,0,0,160,160)
    else c.drawImage(sheet,xs[col],ys[row],236,row===0?237:233,0,0,160,160)
    tiles.set(id,tile)
  }
})
export function woodHeart(c,x,y){
  c.save();c.translate(x,y);c.scale(.0025,.0025);c.translate(-80,-80)
  c.beginPath();c.moveTo(80,141)
  c.bezierCurveTo(64,129,12,90,12,58)
  c.bezierCurveTo(12,21,54,7,80,40)
  c.bezierCurveTo(105,7,148,21,148,58)
  c.bezierCurveTo(148,90,97,129,80,141)
  c.closePath();c.lineWidth=10;c.strokeStyle='#ffefa4';c.stroke()
  c.clip();c.drawImage(tiles.get('heart'),0,0);c.restore()
}
export function drawItem(c,id,x,y,size){
  c.drawImage(tiles.get(id),x-size/2,y-size/2,size,size)
}
export function icon(id){
  const copy=document.createElement('canvas')
  copy.width=copy.height=120;copy.title=items[id].join(' · ')
  copy.getContext('2d').drawImage(tiles.get(id),0,0,120,120)
  return copy
}
