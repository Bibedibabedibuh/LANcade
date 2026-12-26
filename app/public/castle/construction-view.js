import {effect} from './art.js'

export function meter(c,x,y,w,f,color){
 if(w<40){
  c.fillStyle='#140d10';c.fillRect(x-w/2-1,y-1,w+2,4)
  c.fillStyle=color;c.fillRect(x-w/2,y,Math.round(w*Math.max(0,f)),2)
  return
 }
 c.fillStyle='#140d10';c.fillRect(x-w/2-2,y-2,w+4,9)
 c.fillStyle=color;c.fillRect(x-w/2,y,w*Math.max(0,f),5)
}

// Reveal the finished tile from the ground up over an existing scaffold.
export function constructionFrame(c,x,y,size,progress,now,drawFinished){
 c.save()
 c.beginPath();c.rect(x-size/2,y+size*(.2-progress),size,size);c.clip()
 drawFinished()
 c.restore()
 effect(c,10,Math.floor(now/85)%6,x,y-30,65)
}
