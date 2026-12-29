// Paint contact and team colours into one small, reusable footprint.
// The team crescent is independent of the ambient tint on the figure.
const feet=new Map()
export function footprint(c,u,x,y,color){
  const kind=u[10]
  const id=color+':'+kind
  let tile=feet.get(id)
  if(!tile){
    tile=document.createElement('canvas')
    tile.width=80;tile.height=36
    const g=tile.getContext('2d')
    const r=[13,13,16,13,21,18][kind]??13
    g.translate(40,18)
    g.save()
    g.scale(1,.4)
    for(const [dx,dy,size,alpha] of [[-r*.38,-5,r*1.4,'#140c206e'],[0,0,r*.98,'#090815cd']]){
      const gradient=g.createRadialGradient(dx,dy,0,dx,dy,size)
      gradient.addColorStop(0,alpha);gradient.addColorStop(.54,alpha);gradient.addColorStop(1,'#0e071800')
      g.fillStyle=gradient;g.fillRect(dx-size,dy-size,size*2,size*2)
    }
    g.restore()
    g.beginPath()
    g.ellipse(0,0,r,r*.39,0,0,Math.PI)
    g.ellipse(0,0,r,r*.19,0,Math.PI,0,true)
    g.closePath()
    g.strokeStyle='#120b1b';g.lineWidth=2;g.stroke()
    g.fillStyle=color;g.fill()
    feet.set(id,tile)
  }
  c.drawImage(tile,Math.round(x)-40,Math.round(y)-18)
}

// Cache a cool night pass, retaining the original alpha and the warm
// team-colour details. No per-frame readbacks, filters or palette swaps.
const nightFrames=new WeakMap()
export function moonlight(img){
  let shade=nightFrames.get(img)
  if(!shade){
    shade=document.createElement('canvas')
    shade.width=img.width;shade.height=img.height
    const g=shade.getContext('2d')
    g.drawImage(img,0,0)
    g.globalCompositeOperation='source-atop'
    const grad=g.createLinearGradient(0,img.height*.23,0,img.height*.74)
    grad.addColorStop(0,'#8ebcff29')
    grad.addColorStop(.55,'#1b2c6238')
    grad.addColorStop(1,'#0a143949')
    g.fillStyle=grad;g.fillRect(0,0,img.width,img.height)
    nightFrames.set(img,shade)
  }
  return shade
}
