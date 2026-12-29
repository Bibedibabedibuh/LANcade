// 20 px inventory tiles shared between the garage, HUD, orbit and on-track objects.
const cache=new Map()
// Striker212's supplied SMW sheet. The quantity belongs to the inventory art,
// never to a single projectile or to the kart during autopilot.
const badges={4:[12,49],5:[41,49],6:[70,49],7:[99,49],8:[99,70],
  11:[70,70],12:[41,70],13:[12,91],14:[308,49],15:[279,49]}
const inventory=new Map()
let autopilot
export function autopilotSprite(){return autopilot}

// The supplied 12-row badge is a white outline on a black slot. The
// on-track silhouette needs opaque dark pixels inside that outline.
function bodySprite(source){
  const tile=document.createElement('canvas')
  tile.width=tile.height=20
  const c=tile.getContext('2d')
  for(let y=4;y<16;y++){
    let left=20,right=-1
    for(let x=0;x<20;x++)if(source.data[(y*20+x)*4+3]){
      left=Math.min(x,left);right=x
    }
    for(let x=left;x<=right;x++){
      const rim=source.data[(y*20+x)*4+3]
      c.fillStyle=rim?'#fffef1':y<8?'#343953':'#12152a'
      c.fillRect(x,y,1,1)
    }
  }
  outline(tile)
  return tile
}
function outline(el){
  const tile=document.createElement('canvas')
  tile.width=tile.height=20
  const c=tile.getContext('2d')
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]])c.drawImage(el,x,y)
  c.globalCompositeOperation='source-in';c.fillStyle='#000';c.fillRect(0,0,20,20)
  c.globalCompositeOperation='source-over';c.drawImage(el,0,0)
  el.getContext('2d').drawImage(tile,0,0)
}
// Palette zero is transparent in the sheet, but the seams and underside of
// a single shell must remain opaque over the road. Keep air outside each row.
function inkGreenShell(tile){
  const c=tile.getContext('2d')
  const image=c.getImageData(0,0,20,20),d=image.data
  for(let y=0;y<20;y++){
    let left=20,right=-1
    for(let x=0;x<20;x++)if(d[(y*20+x)*4+3]){
      left=Math.min(left,x);right=x
    }
    for(let x=left+1;x<right;x++){
      const i=(y*20+x)*4
      if(!d[i+3]){d[i]=d[i+1]=d[i+2]=0;d[i+3]=255}
    }
  }
  c.putImageData(image,0,0)
  outline(tile)
}

const shellFrames=new WeakMap()
export function greenShellFrame(sheet,row){
  if(!shellFrames.has(sheet))shellFrames.set(sheet,new Map())
  const frames=shellFrames.get(sheet)
  if(!frames.has(row)){
    const tile=document.createElement('canvas')
    tile.width=tile.height=20
    tile.getContext('2d').drawImage(sheet,0,row*16,16,16,2,2,16,16)
    inkGreenShell(tile)
    frames.set(row,tile)
  }
  return frames.get(row)
}
export function loadItemSheet(url,ready){
  autopilot=null
  if(!url)return
  const sheet=new Image()
  sheet.onload=()=>{
    for(const [id,[x,y]] of Object.entries(badges)){
      const el=document.createElement('canvas')
      el.width=el.height=20
      const c=el.getContext('2d')
      c.drawImage(sheet,x,y,20,12,0,4,20,12)
      const pixels=c.getImageData(0,0,20,20)
      const data=pixels.data
      for(let j=0;j<data.length;j+=4)if(!(data[j]|data[j+1]|data[j+2]))data[j+3]=0
      if(+id===13)autopilot=bodySprite(pixels)
      c.putImageData(pixels,0,0)
      outline(el)
      inventory.set(+id,el)
    }
    ready()
  }
  sheet.src=url
}
const deluxe=new Image()
import {deluxeOrder} from './item-catalog.js'
const deluxeFrames=Object.fromEntries(deluxeOrder.map((k,n)=>[k,n]))
function paintDeluxe(el,id){
  const n=deluxeFrames[id===34?33:id]
  if(n==null||!deluxe.naturalWidth)return false
  const c=el.getContext('2d')
  c.clearRect(0,0,20,20)
  c.drawImage(deluxe,n%4*16,(n>>2)*16,16,16,2,2,16,16)
  if(id===3)inkGreenShell(el)
  else if(id===12||id===33)outline(el)
  if(id===34){
    // The extra red pair uses the two-shell layout with the red shell palette.
    const image=c.getImageData(0,0,20,20),d=image.data
    for(let i=0;i<d.length;i+=4)if(d[i+1]>d[i]&&d[i+1]>d[i+2]){
      const green=d[i+1];d[i+1]=d[i];d[i]=green
    }
    c.putImageData(image,0,0)
  }
  return true
}
deluxe.onload=()=>{for(const [k,c] of cache)paintDeluxe(c,k>>1)}
export const itemBadge=id=>deluxeFrames[id]!=null?icon(id):inventory.get(id)
const sprites=new Image()
export function loadInventoryArt(){sprites.src='./items.png';deluxe.src='./deluxe-items.png'}
// Source rectangles on the supplied inventory sheet. Missing effects use the garage art.
const frames={1:[353,240,76,60],2:[945,240,78,59],3:[347,311,86,64],
  17:[548,309,83,66],18:[554,239,77,64],19:[749,239,78,64],20:[949,309,72,65],
  21:[354,381,67,62],22:[749,309,80,65],4:[946,451,83,60],5:[547,523,86,62],6:[745,523,83,62],7:[744,451,88,67],
  8:[350,590,80,62],9:[954,519,69,62],10:[744,587,91,67],11:[950,380,70,62],12:[546,451,82,66]}
function sprite(el,id,badge){
  if(paintDeluxe(el,id)||!sprites.naturalWidth||!frames[id])return
  const c=el.getContext('2d')
  const small=!badge&&id>=4&&id<=7
  const region=small?[[945,240,78,59],[347,311,86,64],[548,309,83,66],[353,240,76,60]][id-4]:
    !badge&&id===9?[753,380,72,61]:frames[id]
  c.imageSmoothingEnabled=false
  c.drawImage(sprites,...region,0,1,20,18)
  const pixels=c.getImageData(0,0,20,20)
  for(let i=0;i<pixels.data.length;i+=4){
    if(pixels.data[i]+pixels.data[i+1]+pixels.data[i+2]<65)pixels.data[i+3]=0
  }
  c.putImageData(pixels,0,0)
  if(id===3||id===5&&!badge)inkGreenShell(el)
  else if(id===12||id===5)outline(el)
}
const drawnBadge=(id,badge)=>badge&&[9,10,16].includes(id)
sprites.onload=()=>{for(const [k,c] of cache)if(!drawnBadge(k>>1,k%2))sprite(c,k>>1,k%2)}
export function icon(id,badge=true){
  const key=id*2+Number(badge)
  if(cache.has(key))return cache.get(key)
  const el=document.createElement('canvas')
  el.width=el.height=20
  const c=el.getContext('2d'),ink='#14142e',white='#fffee7',gold='#ffd833',orange='#ff7726',cyan='#47f8fd'
  const r=(x,y,w,h,t)=>{c.fillStyle=t;c.fillRect(x,y,w,h)}
  function disk(x,y,radius,t){
    for(let i=-radius;i<=radius;i++){
      const n=Math.round(Math.sqrt(radius*radius-i*i))
      r(x-n,y+i,n*2+1,1,t)
    }
  }
  function gem(x,y,n,t){
    disk(x,y,n,ink);disk(x,y,n-1,t);r(x-n+2,y-n+3,3,2,white)
  }
  if(id===23){
    disk(10,10,8,ink);disk(10,10,7,gold)
    r(2,9,17,5,ink);r(3,8,15,5,orange);r(4,6,13,5,gold)
    for(const x of [3,8,15])r(x,x===8?4:8,x===8?5:3,4,'#e92817')
    r(5,12,11,7,ink);r(6,13,9,5,white)
    for(const x of [8,12])r(x,13,1,3,ink)
  }else if(id===24){
    r(1,1,18,18,ink);r(2,2,16,16,'#bd1235');r(3,3,14,13,'#ff5539')
    r(9,4,3,2,white);r(9,7,3,3,white);r(7,9,4,2,white)
    r(6,10,3,4,white);r(8,13,5,2,white);r(12,11,2,3,white)
    r(2,2,16,1,'#ffdfa0')
  }else if(id===25){
    r(0,3,20,15,ink);r(1,4,18,13,'#225de1');r(1,4,18,2,cyan);r(2,6,16,9,ink)
    for(const x of [3,8,11,13,17])r(x,7,1,6,white)
    r(3,7,4,1,white);r(6,7,1,4,white);r(3,10,4,1,white)
    r(8,7,4,1,white);r(8,12,4,1,white)
    r(15,10,1,3,white);r(14,12,3,1,white)
  }else if(id===26){
    disk(10,6,5,ink);disk(5,9,4,ink);disk(15,9,4,ink);r(4,8,12,6,ink)
    disk(10,6,4,'#c4d6ff');disk(5,9,3,'#939ecf');disk(15,9,3,'#939ecf')
    r(5,7,10,5,'#939ecf');r(7,6,2,4,ink);r(11,6,2,4,ink)
    r(9,12,4,2,gold);r(7,14,6,2,gold);r(9,16,2,2,gold);r(8,18,2,1,orange)
  }else if(id===1){
    for(let y=1;y<19;y++){const x=15-Math.floor(y*.61);r(x,y,5,1,orange);r(x,y,3,1,gold)}
    r(3,8,14,4,orange);r(3,8,13,2,gold)
  }else if(id===2||id===8){
    const t=id===2?'#8f5cff':'#35d9e3'
    for(let i=0;i<6;i++)disk(9+Math.round(6*Math.cos(i*2)),11+Math.round(5*Math.sin(i*2)),2,t)
    gem(9,10,7,t);disk(9,11,4,'#291459')
    if(id===8)for(let i=0;i<3;i++)r(5+i*4,13,2,5-i,cyan)
  }else if(id===3){
    gem(9,10,9,'#5d6a86');disk(9,10,6,ink);disk(9,10,4,orange);disk(9,10,2,ink)
  }else if(id===4){
    r(9,2,3,10,gold);r(9,1,3,2,'#9b6418')
    for(let i=0;i<8;i++){
      const y=Math.round(9+i*.95-i*i*.15)
      r(9-i,y,2,4,orange);r(9-i,y,2,3,gold);r(10+i,y,2,4,orange);r(10+i,y,2,3,gold)
      r(9-i*.5|0,10+i,3,1,gold)
    }
    r(9,5,1,7,white)
  }else if([5,6,12].includes(id)){
    const t=id===5?'#56e04c':id===6?'#ff3e36':'#3585ff'
    if(id===12)for(const x of [3,9,15])r(x,2,2,8,white)
    gem(9,10,8,t);r(2,11,15,4,ink);r(1,13,17,3,white);r(3,16,13,1,'#93b7dd')
    r(6,5,8,1,ink);r(6,6,1,4,ink);r(13,6,1,4,ink);r(7,10,6,1,ink);r(8,6,3,1,white)
  }else if([7,11,16].includes(id)){
    const t=id===11?gold:id===16?cyan:'#fd4d38'
    gem(9,9,8,t);r(2,11,15,4,t);r(2,14,15,1,ink);r(6,14,7,4,white)
    r(11,15,2,3,'#bba593');disk(9,7,3,white);r(3,9,2,3,white);r(14,9,2,3,white)
    if(id===11){r(4,2,11,2,orange);for(const x of [4,9,13])r(x,0,2,3,gold)}
    if(id===16)r(7,7,5,1,ink)
  }else if(id===9){
    for(let i=0;i<8;i++)disk(9+Math.round(6*Math.cos(i*.785)),9+Math.round(6*Math.sin(i*.785)),3,orange)
    gem(9,9,6,gold);disk(9,10,3,'#ff4323');r(9,5,2,6,white)
  }else if(id===10){
    r(9,3,5,3,'#bda875');r(12,1,2,4,gold);r(15,1,3,2,orange)
    gem(9,11,8,'#465079');disk(10,12,5,'#272344');r(4,8,4,2,white);r(9,9,2,6,orange)
  }else if(id===13){
    for(let j=0;j<7;j++)r(1+j,16-j,3,3,j%2?gold:orange)
    for(let j=0;j<9;j++)r(6+j,8-j,6,6,'#a4b7df')
    disk(15,4,3,'#ff5337');gem(11,8,3,cyan);r(4,9,3,6,'#ff5b29');r(6,13,6,3,'#ff5b29')
  }else if(id===14){
    for(let j=0;j<15;j++){
      const x=14-Math.abs(7-j)
      r(x-3,j+2,6,1,'#275def');r(x-3,j+2,4,1,cyan)
    }
    r(4,2,5,2,white);r(4,15,5,2,white)
  }else if(id===15){
    r(4,9,4,9,orange);r(2,6,12,6,'#ed4325')
    for(let i=0;i<7;i++)r(7+i,6-Math.floor(i/2),1,6+Math.floor(i/2)*2,gold)
    r(13,2,2,14,orange);r(16,6,2,6,white);r(4,7,5,2,white)
  }
  if(badge&&id>=4&&id<=7){
    r(11,10,9,10,ink)
    for(const y of [11,14,17])r(13,y,6,2,white)
    r(17,11,2,8,white)
  }
  if(paintDeluxe(el,id)){cache.set(key,el);return el}
  if(drawnBadge(id,badge)||(id===3||id===12)&&!sprites.naturalWidth)outline(el)
  else sprite(el,id,badge)
  cache.set(key,el)
  return el
}
