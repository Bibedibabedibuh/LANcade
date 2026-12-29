import {charge,rad} from './rules.js'

// Hull coordinates use a 200-unit wheelbase drawing. The trunnion is 78
// units above ground and the muzzle 142 units from it, as in rules.muzzle.
const dark='#040c18',white='#efffff',steel='#7794ab'
const tread='M-81 -17H81Q99 -16 88 1L76 13Q69 19 58 19H-60Q-71 19 -78 11L-90 -3Q-98 -17 -81 -17Z'
const hull='M-98 -17L-91 -43 -65 -54H49L88 -40 101 -22 89 -9H15L7 -5H-30L-45 -10H-90Z'
const hatch='M-46 -20L-37 -36H-15L-7 -26H19L29 -16Z'
const dome='M-67 -7L-56 -23 -27 -30H14L41 -14 48 4 35 17H-39L-61 8Z'
const barrel='M8 -15H60L72 -9H116L123 -14H140L143 -8V9L139 14H118L112 9H69L60 15H8Z'
const shortBarrel='M6 -15H54L69 -9H110L118 -15H142V15H118L110 9H69L54 15H6Z'
const belt='M-89 -4L-74 11Q-69 16 -59 16H59Q70 16 77 9L90 -5'
const wheelX=[-64,-32,0,32,64]

function panel(c,d,fill,edge,width=1.5){
  const path=new Path2D(d)
  if(fill){c.fillStyle=fill;c.fill(path)}
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke(path)}
}
function disc(c,x,y,r,fill,edge,width=1.5){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill()
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke()}
}
function finish(c,y1,y2,...colors){
  const g=c.createLinearGradient(0,y1,0,y2)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
}
function light(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color);g.addColorStop(1,'transparent')
  disc(c,x,y,r,g)
}

function chassis(c,color,rim,small){
  const alloy=finish(c,-45,10,'#b8cfe1','#536c87','#233950','#102031')
  const enamel=finish(c,-54,0,white,color,color,'#233047')
  panel(c,tread,dark,rim,small?8:5)
  panel(c,tread,dark,steel,1.5)
  for(const x of wheelX){
    disc(c,x,-1,14.4,finish(c,-14,12,'#23364f','#7a92a6','#31455f'),dark,2)
    disc(c,x,-1,10,dark,'#a1bccb',1.3)
    disc(c,x,-1,5.7,'#253c52',color,2.1)
    disc(c,x,-1,2.3,white)
  }
  // Load-bearing frame and the separate front and rear armour skirts.
  panel(c,hull,alloy,rim,small?9:5)
  if(small){
    panel(c,'M-97 -20L-90 -42 -67 -52H53L85 -39 99 -23 91 -12H-89Z',enamel)
    panel(c,'M-91 -39L-58 -50H55L82 -39Z','#ffffff9c')
    panel(c,'M-39 -13L-23 -41H13L-4 -13ZM20 -13L37 -41H51L34 -13Z','#112538')
    panel(c,'M60 -33L87 -32 93 -22H70Z',white)
    return
  }
  panel(c,'M-94 -24L-62 -40H60L94 -27 83 -11H12L3 -7H-29L-43 -13H-90Z',dark)
  panel(c,'M-93 -44L-80 -53H-50L-42 -47H39L50 -54H65L89 -41 98 -29H-90Z',alloy,dark,2)
  panel(c,'M-89 -45L-79 -50H-54L-45 -44H-23L-41 -31H-92Z',enamel)
  panel(c,'M-99 -23L-93 -41H-28L-44 -15H-93Z',enamel,dark,2.5)
  panel(c,'M-96 -34L-91 -40H-30L-33 -35H-70L-76 -32Z','#ffffff9c')
  panel(c,'M-98 -23L-66 -23 -59 -30H-38L-46 -15H-91Z','#00142c55')
  panel(c,'M-88 -31H-61L-68 -20H-91Z',dark)
  for(let i=0;i<4;i++){
    const x=-86+i*6
    panel(c,'M'+x+' -30l-3 8',null,i===0?'#ff8b53':steel,2.8)
  }
  panel(c,'M-40 -17L-26 -40H20L6 -16 -3 -12H-31Z',alloy,dark,2)
  panel(c,'M-29 -22L-22 -35H6L-2 -22Z',dark)
  for(const x of [-21,-13,-5])panel(c,'M'+x+' -32l-4 7',null,color,3.8)
  panel(c,'M9 -14L26 -43 50 -53H65L88 -41 102 -23 92 -11H59L49 -15Z',enamel,dark,2.5)
  panel(c,'M26 -42L51 -52H65L84 -42 56 -44 45 -39H25Z','#fffb')
  panel(c,'M10 -15L26 -41H39L22 -15Z','#001632b0')
  panel(c,'M28 -15L44 -41H49L33 -15Z','#fff9')
  panel(c,'M39 -17L53 -25 93 -27 99 -23 92 -12H59L49 -16Z','#02162b6b')
  panel(c,'M61 -37L90 -35 98 -24H72Z',dark)
  panel(c,'M69 -34L89 -32 92 -28H75Z',white)
  light(c,83,-31,17,'#acffffbb')
  panel(c,'M-98 -27L-94 -36',null,'#ff6a46',4)
  for(const x of [-51,56])disc(c,x,-24,2.2,dark,steel)
}

function turret(c,color,rim,small){
  const armor=finish(c,-33,21,'#e1faff',color,color,'#1d334a')
  panel(c,'M-48 12L-34 25H27L40 11Z',finish(c,11,25,steel,dark),dark,3)
  panel(c,hatch,'#304459',dark,3)
  panel(c,'M-37 -34H-17L-12 -29H-40Z',white)
  panel(c,dome,armor,rim,small?8:5)
  if(small){
    panel(c,'M-62 -8L-54 -20H-22L-29 -8Z',dark)
    return
  }
  panel(c,'M-66 -7L-56 -23 -27 -30H14L41 -14 48 4 35 17H-39L-61 8Z',null,dark,2)
  panel(c,'M-56 -21L-26 -29H14L24 -23H-18L-29 -19Z','#fffb')
  panel(c,'M-63 -7L-55 -17H-23L-29 -5H-55L-47 8 -59 4Z',dark)
  panel(c,'M-55 -14H-28L-31 -10H-57Z',white)
  light(c,-44,-12,16,color+'a0')
  panel(c,'M-51 -1H-30L-22 8H30L39 0H46L34 16H-38Z','#04142683')
  panel(c,'M-27 -17L-19 -22H6L-7 6H-21L-30 -4Z',color,dark,1.6)
  panel(c,'M-25 -14L-17 -19H-6L-13 -13Z','#fff9')
  panel(c,'M-49 10H-29M15 -22L35 -11',null,white,1.6)
  disc(c,-19,-2,2,dark)
}

function rail(c,color,rim,small){
  const metal=finish(c,-10,11,white,'#8fa9bd','#26394c','#122336','#7190ad')
  if(small){
    panel(c,shortBarrel,color,rim,7)
    panel(c,'M40 -6H114V4H40Z',dark)
    return
  }
  panel(c,barrel,metal,rim,4)
  panel(c,'M9 -14H60L71 -8H119L122 -13H140L142 -8V8L139 13H119L113 8H69L60 14H9Z',null,dark,2)
  panel(c,'M19 -12H59L67 -6H30L24 3H14Z',color)
  panel(c,'M28 -4H116V4H28Z',dark)
  panel(c,'M64 -8H116L112 -5H70Z',white)
  panel(c,'M12 5H60L55 12H12Z','#152b42')
  panel(c,'M114 -9L122 -13H137V12H119L113 6Z',color,dark,2)
  panel(c,'M113 -7H137V-3H113ZM113 3H137V7H113Z',dark)
  panel(c,'M137 -12L142 -8V8L137 12Z',metal,dark,1.5)
  for(let x=36;x<60;x+=8)panel(c,'M'+x+' -13l-4 7',null,dark,3)
}

// Bake the intricate stationary parts once per livery. Wheels, charge,
// elevation, recoil and suspension are still animated independently.
const cache=new Map()
function livery(color,own,size){
  const small=size<48,ratio=small?.25:size<94?.5:1
  const key=color+own+ratio
  if(cache.has(key))return cache.get(key)
  const rim=own?white:dark
  function layer(draw,x,y,w,h){
    if(typeof document==='undefined')return ctx=>draw(ctx,color,rim)
    const image=document.createElement('canvas')
    image.width=w;image.height=h
    const ctx=image.getContext('2d')
    ctx.translate(-x,-y);ctx.lineJoin='round'
    draw(ctx,color,rim,small)
    if(ratio===1)return target=>target.drawImage(image,x,y)
    // Prefilter thin edges before rotating them at map scale.
    const tile=document.createElement('canvas')
    tile.width=Math.round(w*ratio);tile.height=Math.round(h*ratio)
    const dc=tile.getContext('2d')
    dc.imageSmoothingQuality='high'
    dc.drawImage(image,0,0,tile.width,tile.height)
    return target=>target.drawImage(tile,x,y,w,h)
  }
  const parts={body:layer(chassis,-108,-60,216,84),head:layer(turret,-72,-40,128,72),gun:layer(rail,0,-20,148,40)}
  if(cache.size>=72)cache.delete(cache.keys().next().value)
  cache.set(key,parts)
  return parts
}

// Trace the actual parts under their paint. The dark outer edge separates
// the bright contour from a blast, even when the tank is only a few pixels wide.
let outlines
function contour(c,tilt,aim,recoil,size,alpha,dead){
  outlines??={body:new Path2D(tread+hull),head:new Path2D(hatch+dome),
    gun:new Path2D(barrel),smallGun:new Path2D(shortBarrel)}
  const small=size<48,unit=200/size
  c.save()
  c.globalAlpha*=alpha
  for(const outer of [true,false]){
    c.strokeStyle=outer?dark:'#fffbd4'
    // At KO there is no painted hull on top to hide the inside of a stroke.
    c.lineWidth=dead?(outer?5:2.5)*unit:(small?9:5)+(outer?8:5)*unit
    c.save();c.rotate(tilt);c.stroke(outlines.body);c.restore()
    c.save();c.translate(0,-58+recoil*3)
    c.save();c.rotate(tilt*.55);c.stroke(outlines.head);c.restore()
    c.rotate(-aim);c.translate(-recoil*18,0)
    c.stroke(small?outlines.smallGun:outlines.gun)
    c.restore()
  }
  c.restore()
}

export function vehicle(c,p,t,own,reduced,size,hit=0){
  const {color}=p
  const side=p.angle>90?-1:1,tilt=(p.tilt||0)*side
  const aim=rad(side===1?p.angle:180-p.angle)
  const age=p.fired==null?-1:t-p.fired
  const recoil=reduced||age<0?0:Math.max(0,1-age/12)
  const power=p.since==null?0:charge(p,t)/100
  c.save();c.scale(side/5,.2)
  if(hit)contour(c,tilt,aim,recoil,size,hit,p.dead)
  if(p.dead){c.restore();return}
  const parts=livery(color,own,size)
  c.save();c.rotate(tilt)
  if(!p.air){
    c.save();c.translate(0,19);c.scale(1,.13)
    light(c,0,0,111,'#000814e0');c.restore()
  }
  parts.body(c)
  const travel=p.x*5*side
  if(size>=48){
    c.save();c.setLineDash([5,4]);c.lineDashOffset=travel
    panel(c,belt,null,'#7f9cb5',3.2);c.restore()
    c.fillStyle='#cee8ee'
    for(const x of wheelX){
      c.save();c.translate(x,-1);c.rotate(travel/14)
      for(let i=0;i<3;i++){c.fillRect(-1.3,7,2.6,2.6);c.rotate(Math.PI*2/3)}
      c.restore()
    }
  }
  c.restore()
  c.translate(0,-58+recoil*3)
  c.save();c.rotate(tilt*.55);parts.head(c);c.restore()
  c.save();c.rotate(-aim);c.translate(-recoil*18,0)
  parts.gun(c)
  c.fillStyle=color;c.fillRect(61,-1.7,51,3.4)
  if(power){
    c.fillStyle=white;c.fillRect(61,-2.4,51*power,4.8)
    light(c,61+51*power,0,15,white)
  }
  if(recoil>.5){
    c.globalAlpha=(recoil-.5)*2
    light(c,150,0,53,'#ffb945')
    panel(c,'M142 -7L158 -10 152 -4 190 0 153 5 160 10 142 6Z','#fff7cc')
  }
  c.restore()
  if(size<94){
    disc(c,0,0,17,dark,color,6)
    disc(c,0,0,7,white)
  }else{
    disc(c,0,0,19,finish(c,-19,19,white,steel,dark),dark,2.5)
    disc(c,0,0,14,dark)
    disc(c,0,0,10,finish(c,-9,10,dark,'#1c344b'),color,3.2)
    c.rotate(-aim)
    panel(c,'M-4 -5L4 0 -4 5Z',white)
  }
  light(c,0,0,15+power*14,color+'72')
  c.restore()
}
