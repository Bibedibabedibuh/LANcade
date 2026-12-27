import {bitmap,rect,bevel,ellipse,panel,tint,hash,glow,explosion} from './art.js'
import {structures,batteries,docks} from './sites.js'
import {facility,armor} from './facilities.js'

const round=Math.round,cache=new Map()
const iron='#545563',shadow='#08071280',black='#171822',steel='#9697a0'
function dome(c,x,y,r,color){
  ellipse(c,x-2,y+2,r+1,r,shadow)
  for(let i=0;i<r;i++){
    const a=i/r
    ellipse(c,x+i*.38,y-i*.42,r-i,r-i,tint(color,.26+.88*a))
  }
}
function hazard(c,x,y,n){
  rect(c,x,y,n*4,4,black)
  for(let i=0;i<n;i++)for(let j=0;j<4;j++)rect(c,x+4*i+1-j*.5,y+j,2,1,'#e6982b')
}
function intact(c,type){
  switch(type){
    case 'bridge':
      rect(c,-40,-3,80,24,shadow)
      rect(c,-40,-12,80,24,black)
      for(let i=-7;i<=7;i++){
        rect(c,-40,i,80,1,tint('#55545b',.68+.37*Math.cos((i+1)*.19)))
        for(let x=-40;x<40;x++){
          if(hash(x,i)<.16)rect(c,x,i,1,1,'#15141c34')
        }
      }
      for(let x=-40;x<40;x+=10)rect(c,x+2,0,5,1,'#c8b27f')
      for(const d of [-1,1]){
        const v=d*10
        rect(c,-40,d*6,80,1,'#a09b8b')
        rect(c,-40,v-2,80,5,'#201e27')
        for(let x=-40;x<40;x+=8){
          for(let j=0;j<8;j++){
            const y=v-2+Math.min(j,7-j)
            rect(c,x+j,y,1,2,'#696975')
            rect(c,x+j,y,1,1,'#969699')
          }
          rect(c,x,v-3,1,6,'#424047')
          rect(c,x,v-3,1,1,'#fff0cc')
        }
        for(const j of [-3,2]){
          rect(c,-40,v+j,80,1,'#a6a4a4')
          rect(c,-40,v+j+1,80,1,'#302f37')
        }
        for(const x of [-39,31]){
          bevel(c,x,v-4,9,9,'#817870')
          hazard(c,x+1,v-2,2)
          rect(c,x+3,v+3,3,1,'#ffb13c')
        }
      }
      break
    case 'relay':
      bevel(c,-27,-2,55,5,steel)
      for(const x of [-26,11]){
        bevel(c,x,-12,16,25,'#253b56')
        for(let j=-10;j<=11;j+=4)rect(c,x+1,j,14,1,'#598199')
        for(let i=2;i<15;i+=5)rect(c,x+i,-11,1,23,'#142238')
      }
      bevel(c,-8,-14,17,29,iron)
      for(let x=-7;x<=7;x++){
        const k=.48+.58*Math.sqrt(1-x*x/50)+.028*x
        rect(c,x,-13,1,27,tint(steel,k))
      }
      for(const y of [-12,6])rect(c,-8,y,17,2,black)
      dome(c,0,-2,9,'#a9b0ba')
      dome(c,0,-2,5,'#dc5926')
      hazard(c,-6,8,3)
      break
    case 'nest':
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6
        dome(c,12*Math.cos(a),11*Math.sin(a),6,i%2?'#a84460':'#ba6674')
      }
      dome(c,0,0,12,'#632039')
      dome(c,0,0,8,'#ce5825')
      ellipse(c,0,0,3,6,'#321720')
  }
}
function wreck(c,type,seed){
  const {w,h}=structures[type]
  const gap=type==='bridge'
  // Scorched sand, oil slick or a gap between the torn ends of a span.
  for(let i=0;i<70;i++){
    const x=(hash(i,seed)-.5)*w*1.95,y=(hash(seed,i)-.5)*h*1.68
    if(gap&&Math.abs(x)<20)continue
    ellipse(c,x,y,4+i%6,3+i%4,'#120e1692')
  }
  if(gap){
    for(const d of [-1,1])for(let y=-12;y<=12;y++){
      const n=round(8+hash(y,seed)*13)
      rect(c,d<0?-40:40-n,y,n,1,Math.abs(y)>9?iron:'#302a2b')
      rect(c,d*(40-n),y,2,1,y%3?black:'#ab6c42')
    }
    for(const x of [-39,35])bevel(c,x,-12,4,25,'#463839')
  }else{
    for(let i=0;i<7;i++){
      const x=round((hash(seed,i)-.5)*w*1.6),y=round((hash(i,seed)-.5)*h*1.4)
      bevel(c,x-5,y-3,10,7,i%2?'#393138':'#514449')
      rect(c,x-5,y-2,7,3,black)
    }
  }
  for(let i=0;i<w*2;i++){
    const x=(hash(i,seed+7)-.5)*w*2.35,y=(hash(seed+2,i)-.5)*h*2.35
    if(gap&&Math.abs(x)<14)continue
    rect(c,x-1,y+1,4,2,'#080810ad')
    rect(c,x,y,1+i%4,1+i%2,['#786966','#413e40','#28252e','#9e5a36'][i%4])
  }
}
function sprite(type,broken,variant=0){
  const key=type+':'+(broken?'wreck'+variant:'front')
  if(!cache.has(key)){
    const a=bitmap(128,96)
    a.translate(64,48)
    if(broken)wreck(a,type,variant+37)
    else intact(a,type)
    cache.set(key,a.canvas)
  }
  return cache.get(key)
}
function burn(c,x,y,age,seed,strength){
  const t=age+seed
  const size=round((7+Math.sin(t*21)*1.5)*strength)
  if(size<1)return
  for(let i=0;i<6;i++){
    const u=(t*.86+i/6)%1,dx=Math.sin(t*3+i)*3-u*u*12
    const radius=round(2+u*size)
    ellipse(c,x+dx,y-u*30,radius,radius,u<.55?'#17111bb3':'#28263451')
    ellipse(c,x+dx+radius*.3,y-u*30-radius*.33,radius-1,radius-1,u<.55?'#67433274':'#7b716a3e')
    if(u<.7)rect(c,x+dx+Math.sin(i*9+t*6)*4,y-u*30,1,2,u<.3?'#ffee93':'#f67b23')
  }
  glow(c,x,y,size*2,'#ff4314b8')
  for(let i=0;i<9;i++){
    const h=(t*2.7+i/9)%1
    const dx=Math.sin(i*17+t*6)*size*.6
    const w=round(size*(1-h)*.41)
    rect(c,x+dx-w,y-size*h*1.72,w*2+1,2+w,h>.7?'#d64511':h>.28?'#ff7912':'#ffce3c')
  }
  rect(c,x-1,y-3,3,4,'#ffffb3')
}
const metals=[...armor,0xa6a7ad].map(col=>Array.from({length:32},(_,i)=>tint('#'+col.toString(16),i/16)))
function turret(c,x,y,angle,type,age,charge,variant){
  const sx=Math.sin(angle),sy=Math.cos(angle)
  const length=batteries[type].length
  const tank=type==='tank'
  const recoil=age<.2?round(3*(1-age/.2)):0
  const end=length-recoil
  // Resolve the moving gun in barrel space. Armor facets rotate with it,
  // but the highlight and cast shadow stay aligned to the map light.
  const metal=metals[tank?variant:armor.length]
  const body=tank?7:5
  const center=round(recoil*.5)
  for(let i=0;i<=end;i++){
    const u=x+sx*i,v=y+sy*i
    rect(c,u-4,v+1,4,3,'#08061277')
  }
  ellipse(c,x-3,y+3,body+1,body,shadow)
  for(let j=-body-1;j<=body+1;j++)for(let i=-body-1;i<=body+1;i++){
    const u=i*sy-j*sx,v=i*sx+j*sy+center
    const width=body-Math.max(0,Math.abs(v)-body*.48)*.7
    if(Math.abs(v)>body||Math.abs(u)>width)continue
    const rim=Math.min(width-Math.abs(u),body-Math.abs(v))
    let scale=.89+.22*(i-j)/body
    if(rim<.8)scale*=.33
    else if(rim<1.9)scale+=(i>j?.32:-.24)
    if(Math.abs(u)>body-3&&v<1&&round(v)%2===0)scale*=.42
    const color=Math.abs(u)<2&&v<-2?black:metal[round(scale*16)]
    rect(c,x+i,y+j,1,1,color)
  }
  const capX=x-sx*2+sy*1.5,capY=y-sy*2-sx*1.5
  dome(c,capX,capY,tank?3:2,'#bdb7ad')
  rect(c,capX-1,capY,3,1,black)
  rect(c,x-2*sy,y+2*sx,2,1,'#ffb457')
  // Sample the gun across its axis so turning never wipes out the highlight.
  const lit=sy+sx>=0?1:-1
  for(let j=Math.min(0,round(sy*end))-3;j<=Math.max(0,round(sy*end))+3;j++){
    for(let i=Math.min(0,round(sx*end))-3;i<=Math.max(0,round(sx*end))+3;i++){
      const u=round((i*sy-j*sx)*lit),v=round(i*sx+j*sy)
      if(v<2||v>end)continue
      const collar=v<6||v>=end-2
      if(Math.abs(u)>(collar?2:1))continue
      const shade=collar?['#191822','#414149','#87898b','#c4c6c3','#404043'][u+2]:
        ['#1a1922','#77777a','#d3cfc5'][u+1]
      rect(c,x+i,y+j,1,1,v===end||v===5?black:shade)
    }
  }
  if(charge){
    const u=x+length*sx,v=y+length*sy
    glow(c,u,v,3+charge*.19,'#ff4a19cb')
    rect(c,u-1,v-1,3,3,charge>36?'#fff5b0':'#ff9640')
  }
  if(age<.12){
    const u=x+length*sx,v=y+length*sy
    glow(c,u,v,13-age*60,'#ff7b32df')
    rect(c,u-2,v-2,5,5,'#ffbd48')
    rect(c,u-1,v-1,3,3,'#ffffde')
  }
}
function wake(c,x,y,reverse,time,mapY){
  const dir=reverse?-1:1
  const quay=docks.find(([,v])=>mapY===v+6||mapY===v+58)
  for(const d of [-1,1])for(let i=0;i<30;i++){
    const t=(time*1.45+i/30)%1
    const u=x+dir*(35+29*t),v=y+d*(5+9*t+2*Math.sin(i*12+time*5))
    if(!quay||u+5<quay[0]-16)rect(c,u,v,2+i%4,1,t<.4?'#b4edf2a3':'#81bedc59')
    const foam=Math.min(11,2+i*.55)+hash(i,d)*2
    rect(c,x+dir*(i-38),y+d*foam,2,1,i%3?'#8ebfca66':'#e2ffff9c')
  }
}
export function drawGround(c,ground,time,top=0,stage=0){
  for(const [type,x,y,hp,hitAt,reverse,angles,firedGun,firedAt,nextGun,charge] of ground||[]){
    const {w,h,hp:max}=structures[type]
    const age=time-hitAt
    const building=type==='hangar'||type==='depot'
    const mapY=y+top
    const variant=type==='hangar'?(x+Math.floor(mapY/52))%4:
      type==='tank'?[0,0,1,1,2,3,4][stage]??0:
      type==='ship'?Math.floor(mapY/52)%2:Math.floor(hash(x+stage,round(mapY))*6)
    const model=building||batteries[type]?facility(type,variant,hp<=0?2:hp<max*.55?1:0,reverse):null
    if(hp>0){
      if(type==='ship')wake(c,x,y,reverse,time,mapY)
      if(type==='tank')for(const d of [-1,1]){
        const dir=reverse?-1:1
        for(let j=0;j<7;j++){
          const v=y+dir*(10+j*3+Math.floor(time*15)%3)
          rect(c,x+d*9-2,v,5,2,j<3?'#1e182a61':'#251b2735')
          rect(c,x+d*10-1,v,2,1,'#b19e7752')
        }
      }
      const flash=!globalThis.LANcadeMotion?.matches&&hitAt>=0&&age<.075
      if(flash)c.filter='brightness(1.7)'
      c.drawImage(model??sprite(type,false),x-64,y-48)
      if(type==='tank'){
        const phase=(reverse?-1:1)*Math.floor(time*24)
        for(const d of [-1,1])for(let j=-11;j<=11;j++){
          if(Math.abs(j)>7&&(phase+j)%3===0)rect(c,x+10*d-1,y+j,3,1,'#b4aaa0')
        }
      }
      if(type==='ship'){
        const u=x+(reverse?-1:1)*10
        rect(c,u,y-8,2,1,'#75ffc3')
        rect(c,u,y+8,2,1,'#ff6944')
      }
      if(angles){
        for(const [i,dx] of batteries[type].mounts.entries()){
          turret(c,x+dx,y,angles[i]/1000,type,i===firedGun?time-firedAt:Infinity,i===nextGun?charge:0,variant)
        }
      }
      if(flash)c.filter='none'
      if(building){
        const lamp=type==='hangar'?12:variant===5?18:0
        if(lamp&&Math.sin(time*5+x)>.37){
          const v=y+(type==='hangar'?11:-21)
          glow(c,x+lamp,v,4,'#ff43248c')
          rect(c,x+lamp,v,1,1,'#ffdd9b')
        }
      }else if(!angles&&Math.sin(time*7+x)>0){
        const lamp=type==='bridge'?8:round(w*.6)
        for(const d of [-1,1])rect(c,x+lamp*d-1,y-2,3,2,'#ff903b')
      }
      if(hp<max*.55)burn(c,x+w*.4,y+2,time,x,.56)
      if(hitAt>=0&&age<.65){
        rect(c,x-12,y-h-5,24,3,black)
        rect(c,x-11,y-h-4,22*hp/max,1,'#ffba52')
      }
      continue
    }
    const seed=x%7
    c.drawImage(model??sprite(type,true,seed),x-64,y-48)
    const span=type==='bridge'?29:w*.48
    for(const d of [-1,1]){
      const u=x+d*span,v=y+d*3
      burn(c,u,v,age,seed+d,Math.max(0,Math.min(1,(6-age)*.55))*(d===1?1:.72))
      const phase=(age-(d+1)*.055)/.59
      if(phase>=0&&phase<1)explosion(c,u,v,phase,Math.min(21,w*.72))
    }
    if(age<.68){
      explosion(c,x,y,age/.68,Math.min(29,w+6))
      for(let j=0;j<20;j++){
        const a=j*7.7+seed,progress=age/.68
        const reach=(w+14)*progress*(.46+hash(seed,j))
        const px=x+reach*Math.sin(a),py=y+reach*.7*Math.cos(a)-58*progress*(1-progress)
        rect(c,px,py,2+j%3,2,'#31242a')
        rect(c,px,py,2,1,j%2?'#ffad38':'#a79c8f')
      }
    }
  }
}
