// Static brushed frames at the native 3x scale. Hall colours change continuously,
// so only cache the neutral housing for the fixed set of HUD dimensions.
const frames=new Map()

function casing(w,h){
  const key=w*128+h
  if(frames.has(key))return frames.get(key)
  const tile=document.createElement('canvas')
  tile.width=w*3;tile.height=h*3
  const c=tile.getContext('2d')
  c.scale(3,3)
  function bevel(d,cut,fill){
    const l=d,r=w-d,b=h-d
    c.fillStyle=fill;c.beginPath()
    c.moveTo(l+cut,l);c.lineTo(r-cut,l);c.lineTo(r,l+cut);c.lineTo(r,b-cut)
    c.lineTo(r-cut,b);c.lineTo(l+cut,b);c.lineTo(l,b-cut);c.lineTo(l,l+cut);c.fill()
  }
  const rim=c.createLinearGradient(0,0,0,h)
  rim.addColorStop(0,'#83a3be');rim.addColorStop(.21,'#425779')
  rim.addColorStop(.78,'#1c2948');rim.addColorStop(1,'#57718b')
  const face=c.createLinearGradient(0,2,0,h-2)
  face.addColorStop(0,'#192a47');face.addColorStop(.55,'#0e1a31');face.addColorStop(1,'#080e20')
  bevel(0,4,'#05091a');bevel(1,3,rim);bevel(2,2,'#040c19');bevel(3,1,face)
  c.fillStyle='#d5efff12'
  c.beginPath();c.moveTo(5,3);c.lineTo(w*.44,3);c.lineTo(w*.44-h*.46,h-3)
  c.lineTo(5,h-3);c.fill()
  c.fillStyle='#ecf8ff66'
  for(const x of [4,w-5])c.fillRect(x,4,1,1)
  frames.set(key,tile)
  return tile
}

export function drawPanel(c,x,y,w,h,accent){
  c.drawImage(casing(w,h),x,y,w,h)
  c.fillStyle=accent
  c.fillRect(x+7,y+1,w-14,1)
  c.fillRect(x+1,y+5,1,h-10)
  c.fillRect(x+w-2,y+5,1,h-10)
}
