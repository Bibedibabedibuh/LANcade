// Shadow.asm big_shadow uses $EB $EC $EC and a mirrored $EB. The
// nontransparent spans of these two SNES tiles form a 32 x 8 mask.
const edge=[8,4,1,0,0,1,4,8]
export function shadow(c,radius,small=false){
  c.fillStyle=small?'#100c226b':'#0a092d88'
  const unit=radius/(small?8:16)
  // Fill the complete mask in one pass so subpixel row boundaries
  // never accumulate alpha or leave seams on a moving kart.
  c.beginPath()
  for(let i=0;i<8;i++){
    const width=radius-edge[i]*unit
    if(width>0)c.rect(-width,(i-5)*unit,2*width,unit)
  }
  c.fill()
}

// $8280, $8500, $8500|HFLIP, four fields per pose (Item.asm).
export function shellPose(kind,age){
  const step=Math.floor(Math.max(0,age-2)/4)%3
  return {row:(kind===17||kind===6?3:1)+(step?1:0),flip:step===2}
}
// Coin.asm, init_catch / main_catch2, velocities in 8.8 fixed point.
export function prizeCoins(age){
  const list=[]
  for(const wait of [0,8]){
    const t=Math.floor(age)-wait
    if(t<1||t>33)continue
    list.push({y:72+Math.floor((-1536*t+48*t*(t-1))/256),tile:Math.floor(t/4)%3})
  }
  return list
}

const flecks={grass:['#163718','#4d9d13','#b4ed3d'],gravel:['#603816','#bd7835','#ffdb87'],snow:['#679de2','#c0eeff','#fff']}
export function spray(c,key,tick){
  const colors=flecks[key]
  for(const side of [-1,1])for(let i=0;i<9;i++){
    const t=((tick+6*i+(side>0?4:0))%17)/17
    const x=side*Math.round(10+t*(7+i)),y=Math.round(4*t-(i%3+2)*3.3*Math.sin(t*Math.PI))
    const n=t>.72?1:2
    c.fillStyle=colors[i%3];c.fillRect(x,y,n,n)
    if(key==='grass'&&n===2)c.fillRect(x+side,y-1,1,2)
  }
}

const blasts=[]
export function explosionFrame(life){
  const frame=Math.max(0,Math.min(7,Math.floor((24-life)/3)))
  if(blasts[frame])return blasts[frame]
  const tile=document.createElement('canvas')
  tile.width=tile.height=48
  const c=tile.getContext('2d')
  const radius=[6,12,17,20,19,16,13,9][frame]
  for(let y=-24;y<24;y++)for(let x=-24;x<24;x++){
    const a=Math.atan2(y,x),r=Math.hypot(x,y)
    const flare=1+.14*Math.sin(11*a+frame)+.08*Math.sin(7*a+.5)
    const d=r/flare
    if(d>radius||frame>4&&d<radius*(frame-4)*.27)continue
    c.fillStyle=d>radius-1.6?'#100d29':d>radius*.78?'#b91e21':d>radius*.6?'#ff6000':d>radius*.38?'#ffda15':'#fffbd9'
    c.fillRect(x+24,y+24,1,1)
  }
  for(let j=0;j<12;j++){
    const a=j*2.4,r=Math.min(22,9+frame*2+j%5)
    const x=23+Math.round(Math.cos(a)*r),y=23+Math.round(Math.sin(a)*r)
    c.fillStyle=j%3?'#fffbd9':'#ffb700'
    c.fillRect(x-1,y,3,1);c.fillRect(x,y-1,1,3)
  }
  blasts[frame]=tile
  return tile
}

// Sample the cylindrical panorama with the same horizontal lens as
// the floor. Anchor its baseline to the moving horizon when zooming.
export function panorama(c,sky,cam,yaw,horizon,gba=false){
  // Super Circuit stores two identical 512px strips with square pixels.
  // Five repeats per turn keep the pan close to the camera's angular speed.
  const center=131+(yaw+Math.PI/2)*(gba?5*512:1024)/(Math.PI*2)
  const scale=cam.f/546
  const height=Math.min(108,Math.round(horizon/scale))
  for(let x=0;x<cam.w;x++){
    const dx=x+.5-cam.w*.5
    const offset=gba?dx*height/horizon:Math.atan(dx/cam.fx)*1024/(Math.PI*2)
    const sx=Math.floor(center+offset)&1023
    c.drawImage(sky,sx,108-height,1,height,x,0,1,horizon)
  }
}
