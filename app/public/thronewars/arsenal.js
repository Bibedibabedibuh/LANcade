import {actorFrame,direction} from '../castle/motion.js'
import {art,ready,playerTile,structure} from '../castle/art.js'
import {troops} from './kingdoms.js'
import {champions} from './champions.js'
import {cleanAtlas} from '../castle/shadows.js'

const sheets={}
const assets={stable:'../castle/art/patch/human-stable',invent:'../castle/art/patch/human-invent',
  barr:'arsenal/barr',lmill:'arsenal/lmill',black:'arsenal/black',catapult:'arsenal/catapult'}
await Promise.all([ready,...Object.entries(assets).map(async([key,path])=>{
  const img=new Image()
  img.src=new URL(path+'.png',import.meta.url)
  await img.decode()
  sheets[key]=key==='catapult'?img:cleanAtlas(img)
})])

export const houseSheet=key=>sheets[key]

export function house(c,kind,race,theme,x,y,size,color,building=false,upgraded=false){
  const key=troops[kind].building[race]
  if(typeof key==='number')structure(c,art.structures,theme,key,x,y+size*.3,size,building,false,color)
  else{
    const img=playerTile(sheets[key],0,building?96:0,96,96,color)
    c.drawImage(img,Math.round(x-size/2),Math.round(y-size/2),size,size)
  }
  if(upgraded){
    c.fillStyle='#182234'
    c.fillRect(x-9,y+size*.26,18,14)
    c.fillStyle='#ffdc78'
    c.font='bold 12px Georgia';c.textAlign='center'
    c.fillText('II',x,y+size*.26+11)
  }
}

// Each pose has five facings, packed across the row boundaries. The catapult
// has just two rolling poses and two firing poses (20 cells, not 25).
const siegePoses={
  40:[0,1,2,1,2,3,4,4,0],
  41:[0,1,0,1,0,0,2,3,3]
}
export function fighter(c,row,pose,angle,x,y,size,color,hero){
  if(hero!=null){
    const s=champions[hero]
    return actorFrame(c,art.actors,row,s.poses?.[pose]??pose,angle,x,y,size,color,s.skin??row,s.pack)
  }
  if(row===40||row===41){
    const {dir,flip}=direction(angle)
    const sheet=row===40?art['packs/ballista']:sheets.catapult
    const index=siegePoses[row][pose]*5+dir
    const img=playerTile(sheet,index*64%sheet.width,Math.floor(index*64/sheet.width)*64,64,64,color)
    c.save()
    c.translate(x,y-size*.31)
    if(flip)c.scale(-1,1)
    c.drawImage(img,-size*.57,-size*.57,size*1.14,size*1.14)
    c.restore()
    return
  }
  const pack=row===9?'twin':row===2?'bonecaller':undefined
  actorFrame(c,art.actors,row,pose,angle,x,y,size,color,row,pack)
}

export function blueprint(canvas,kind,race,theme,color){
  canvas.width=98;canvas.height=52
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  house(c,kind,race,theme,26,26,50,color)
  fighter(c,troops[kind].row[race],0,.75,72,39,42,color)
}
