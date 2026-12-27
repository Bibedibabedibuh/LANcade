import {followCamera} from './camera.js'
import {art,frameAt} from './objects.js'
import {FLOWER,tongueLength,vineHeight,PACK_COOLDOWN,LENGTH,courseFor,PX,PY,height,active,foeX,foeY,switched,coinTaken,fanOn,clamp} from './course.js'
import {pose,customCape} from './characters.js'
const ink='#16172e',white='#fffbed',red='#eb2852',gold='#ffd164'
export const colors=['#dd4030','#137c98','#d84377','#7457a5','#933455','#699326','#ec7527','#4c7fb5','#209571','#995641','#61337f','#e99b1c']
const tint=p=>p.profileColor||colors[p.avatar%12]
function fit(canvas){
  const d=Math.min(devicePixelRatio,2),w=canvas.clientWidth,h=canvas.clientHeight
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
  }
  const c=canvas.getContext('2d')
  c.setTransform(d,0,0,d,0,0)
  c.lineCap=c.lineJoin='round'
  return {c,w,h}
}
function line(c,x,y,u,v,col,size){
  c.strokeStyle=col;c.lineWidth=size;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function dot(c,x,y,r,col){
  c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
}
function box(c,x,y,w,h,col){
  c.fillStyle=col;c.fillRect(x,y,w,h)
}
function words(c,str,x,y,size,color=ink){
  c.font='900 '+size+'px Barlow, sans-serif';c.textAlign='center';c.textBaseline='middle'
  c.fillStyle=color;c.fillText(str,x,y)
}
import {landscape,tile,rowFor} from './scenery.js'
const sheet=new Image()
sheet.src=new URL('./racers.png',import.meta.url).href
const unit=PX,native=new Image()
native.src=new URL('./native.png',import.meta.url).href
function sprite(c,n,x,y,w=16,h=w,size=16,sh=size,flip=false){
  if(!sheet.naturalWidth)return
  if(flip){c.save();c.translate(x+w,0);c.scale(-1,1);x=0}
  c.drawImage(sheet,n%16*16,sheet.naturalHeight-64+(n>>4)*16,size,sh,x,y,w,h)
  if(flip)c.restore()
}
const objects=new Image()
objects.src=new URL('./objects.png',import.meta.url).href
function object(c,a,t,x,y,w=16,h=Math.round(w*a.h/a.w),flip=false){
  if(!objects.naturalWidth)return
  if(flip){c.save();c.translate(x+w,0);c.scale(-1,1);x=0}
  c.drawImage(objects,frameAt(a,t)*a.w,a.y,a.w,a.h,x,y,w,h)
  if(flip)c.restore()
}
function burst(c,a,age,x,y,size){
  if(age>=0&&age<a.count*a.ticks)object(c,a,age,x-(size>>1),y-(size>>1),size,size)
}
const fireSheet=new Image()
fireSheet.src=new URL('./fire.png',import.meta.url).href
const capeSheet=new Image()
capeSheet.src=new URL('./capes.png',import.meta.url).href
const flightSheet=new Image()
flightSheet.src=new URL('./flight.png',import.meta.url).href
const foeSheet=new Image()
foeSheet.src=new URL('./foes.png',import.meta.url).href
function foeFrame(c,row,pose,x,y,flip=false){
  if(!foeSheet.naturalWidth)return
  if(flip){c.save();c.translate(x,0);c.scale(-1,1);x=0}
  c.drawImage(foeSheet,pose*48,row*40,48,40,x-24,y-32,48,40)
  if(flip)c.restore()
}
const bonusArt=new Image()
bonusArt.src=new URL('./items.png',import.meta.url).href
function prize(c,n,x,y,flip=false,h=32){
  if(!bonusArt.naturalWidth)return
  if(flip){c.save();c.translate(x,0);c.scale(-1,1);x=0}
  c.drawImage(bonusArt,n%16*32,((n>>4)+1)*32-h,32,h,x-16,y-h,32,h)
  if(flip)c.restore()
}
function mountPose(c,p,t,dir,fx,stride){
  const age=t-p.tongue,reach=tongueLength(age)
  const turn=p.turnYoshi-t
  const full=p.mouth&&(!p.swallow||p.swallow-t>=38||!fx||(t&24)!==0)
  let pose=(full?52:16)+stride
  if(turn>4&&turn<=12)pose=19
  else if(age>=0&&age<8)pose=30
  else if(reach)pose=22
  if(reach){
    for(let i=0;i<5;i++)prize(c,i===4?49:48,dir*(13+Math.floor(reach*i/4)),-19,dir>0)
  }
  prize(c,pose,0,0,dir>0)
  if(reach&&p.mouth&&p.mouth!=='food')shell(c,p.mouth,t,dir*(13+reach),-15,dir>0,true)
}
function cape(c,p,t,dir,fx){
  const moving=Math.abs(p.v)>.1
  const spread=p.floor<0&&p.vy<=0
  const step=fx?Math.floor(t/4)%4:0
  const pose=spread?7+step:moving?3+step:0
  const x=spread?10:moving?12:(p.skin===12?10:6)
  const id=p.skin??p.avatar??0,y=spread?-19:moving?-9:-4
  if(customCape(id)&&capeSheet.naturalWidth){
    c.save();c.scale(dir,1)
    c.drawImage(capeSheet,pose*32,id*32,32,32,-x-16,y-32,32,32)
    c.restore()
  }else prize(c,32+pose,-dir*x,y,dir<0)
}
function drawItems(c,s,course,me,x,y,tick,visible){
  const mid=course.midway
  if(me.midway==null&&visible(mid.x)){
    prize(c,47,x(mid.x)-16,y(mid.y))
    prize(c,45,x(mid.x)-16,y(mid.y))
    prize(c,46,x(mid.x),y(mid.y))
  }
  for(const [i,r] of course.fruit.entries())if(!s.fruitTaken?.[i]&&visible(r.x))
    prize(c,43+r.pink,x(r.x),y(r.y))
  for(const r of s.props??course.pickups){
    if(!visible(r.x)||r.kind==='hidden')continue
    prize(c,r.kind==='key'?7:r.kind==='hole'?8:r.pressed!=null?31:6,x(r.x)+(r.kind==='hole'?4:0),y(r.y))
  }
  for(const a of course.bonuses)if(a.item==='vine'&&s.opened[a.id]!=null&&visible(a.x)){
    const h=Math.round(vineHeight(s,a)*PY),u=x(a.x),v=y(a.y)
    for(let i=0;i<h-16;i+=16)prize(c,14,u,v-i,false,Math.min(16,h-16-i))
    prize(c,12+((tick>>3)&1),u,v-h+16)
  }
  for(const a of s.mounts||[]){
    if(!visible(a.x))continue
    const age=s.t-a.hatch
    let n=a.mouth?52:16
    if(a.at!=null){
      n=a.hatch==null||age<8?3:age<24?4:age<32?5:
        16+[11,10,11,10,11,12,11,12][Math.min(7,(age-32)>>3)]
    }else if(a.v)n+=Math.floor(tick/3)%3
    else if(!a.mouth&&!(tick&48))n=30
    prize(c,n,x(a.x),y(a.y),a.v>0)
  }
}
function shell(c,kind,t,x,y,flip=false,classic=false){
  if(kind==='key'||kind==='switch'){prize(c,kind==='key'?7:6,x,y);return}
  if(classic&&(kind==='red'||kind==='green')){
    foeFrame(c,kind==='red'?0:1,7+((t>>2)&3),x,y,flip)
    return
  }
  if(kind==='galoomba'){
    c.save();c.translate(x,y);c.scale(1,-1)
    sprite(c,2,-8,0,16,16,16,16,flip);c.restore()
  }else object(c,kind==='buzzy'?art.blueShell:kind==='red'?art.red:art.green,t,x-8,y-16,16,16,flip)
}
function itemIcon(c,item,t,x,y,size,classic){
  if(item===FLOWER){
    c.save();c.translate(x,y);c.scale(size/16,size/16)
    prize(c,58,0,8,!(t&8));c.restore();return
  }
  if(classic&&item!==5){
    c.save();c.translate(x,y);c.scale(size/16,size/16)
    if(item==='mount')prize(c,16,-5,24,true,32)
    else if(typeof item==='string')shell(c,item,0,0,8,false,true)
    else prize(c,item===7?2:item===8?1:0,0,8)
    c.restore();return
  }
  if(typeof item==='string'){
    c.save();c.translate(x,y);c.scale(size/16,size/16)
    shell(c,item,0,0,8);c.restore();return
  }
  const u=x-(size>>1),v=y-(size>>1)
  // Hold the face of the star between turns to keep the item readable.
  const spin=Math.max(0,t%90-74)*3
  if(item===1)object(c,art.turbo,spin,u,v,size)
  if(item===2)object(c,art.green,t,u,v,size)
  if(item===3){
    dot(c,x,y,size/2,'#183886')
    c.strokeStyle='#a1f6ff';c.lineWidth=1;c.stroke()
    object(c,art.shield,spin,u+1,v+1,size-2)
  }
  if(item===4)sprite(c,7,u,v,size)
  if(item===7){
    c.save();c.translate(x,y);c.scale(size/16,size/16)
    prize(c,2,0,8);c.restore()
  }
  if(item===6)sprite(c,37,u,v,size)
  if(item===5)sprite(c,24+Math.floor(t/8)%4,u,v,size)
}
export function inventory(canvas,item,t,fx,classic=false){
  canvas.hidden=!item
  if(!item)return
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false;c.clearRect(0,0,32,32)
  itemIcon(c,item,fx?t:0,16,16,30,classic)
}
function badge(c,str,x,y,col=gold,fg=ink){
  const w=Math.ceil(str.length*5.7+6)
  box(c,x-(w>>1)-1,y-6,w+2,12,ink)
  box(c,x-(w>>1),y-5,w,10,col)
  c.font='bold 9px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle'
  c.fillStyle=fg;c.fillText(str,x,y+.5,w-2)
}
function chevron(c,x,y,dir,col){
  for(let j=-3;j<=3;j++)box(c,x-Math.abs(j)*dir,y+j,2,1,col)
}
function runner(c,p,t,x,y,size,own,fx,crowd,labels=true,classic=false,labelOffset=0){
  const {id,big,column,dir}=pose(p,t,fx)
  const jump=p.floor<0,speed=Math.abs(p.v)
  c.save()
  c.translate(x,y)
  c.scale(size/32,size/32)
  if(crowd&&!own)c.globalAlpha=.42
  if(!own)c.globalAlpha*=(globalThis.lcPersonal?.opacity??100)/100
  if(p.guard>t&&fx&&t%8<3)c.globalAlpha*=.62
  if(p.reset>t)c.globalAlpha*=.38
  if(!jump)box(c,-7,0,14,1,'#19113077')
  if(p.shield>t||p.revive>t){
    dot(c,0,-15,19,'#95fffc55')
    c.strokeStyle='#e5fffa';c.lineWidth=2;c.stroke()
  }
  if(fx&&!jump){
    if(t-p.skid<7)object(c,art.smoke,t,dir>0?1:-19,-14,18,14,dir>0)
    else if(speed>7)object(c,art.smoke,t,dir>0?-20:8,-10,12,12,dir<0)
  }
  if(fx&&p.boost>t){
    for(let i=0;i<3;i++){
      const d=(t+i*8)%24
      object(c,art.star,t+i*8,-dir*(d+8)-4,-9-i*9,8)
    }
  }
  if(fx&&t-p.doubleAt<15)for(let i=0;i<8;i++){
    const r=t-p.doubleAt
    box(c,Math.round((6+r)*Math.cos(i*.785)),Math.round(r*.75+Math.sin(i*.785)*3),3,2,white)
  }
  if(fx&&!jump&&t-p.land>=0&&t-p.land<10){
    const age=t-p.land
    for(const sign of [-1,1]){
      box(c,sign*(11+age),-3-(age>>2),age<5?4:2,2,white)
      if(age<6)box(c,sign*(9+age),-2,3,2,'#ffdea6')
    }
  }
  c.save()
  const flying=p.flight&&p.cape&&!p.riding&&flightSheet.naturalWidth
  if(p.riding){
    // Draw the seated boot over the saddle, keeping both faces clear.
    const delay=4-Math.min(3,Math.floor(speed*6/16))
    const stride=jump?p.vy>0?5:2:fx&&speed>.1?Math.floor(t/delay)%3:0
    const seat=stride===1?-11:-10
    if(p.cape){
      c.save();c.translate(-dir*4,seat);cape(c,p,t,dir,fx);c.restore()
    }
    c.save();c.translate(dir*2,0);mountPose(c,p,t,dir,fx,stride);c.restore()
    c.translate(-dir*4,seat)
  }else if(p.cape&&!flying)cape(c,p,t,dir,fx)
  if(flying){
    c.scale(-dir,1)
    c.drawImage(flightSheet,(p.flight-1)*48,id*48,48,48,-24,-40,48,48)
  }else if(p.flower&&fireSheet.naturalWidth&&(column>=21||!fx||t-p.ignite>=32||!(t&4))){
    c.scale(-dir,1)
    c.drawImage(fireSheet,column*32,id*32,32,32,-16,-32,32,32)
  }else if(native.naturalWidth&&column<21){
    c.scale(-dir,1)
    c.drawImage(native,column*32,(id*2+Number(big))*32,32,32,-16,-32,32,32)
  }
  c.restore()
  if(fx&&t-p.pound<16)for(const d of [-1,1])burst(c,art.impact,t-p.pound,d*(10+2*(t-p.pound)),-8,32)
  if(t-p.life<52)prize(c,15,21,-24-Math.floor((t-p.life)/3))
  if(fx){
    if(p.star>t)for(const d of [-1,1]){
      const phase=t*.17
      object(c,art.star,t+d*8,Math.round(d*17*Math.sin(phase))-5,Math.round(d*17*Math.cos(phase))-20,10)
    }
    burst(c,art.sparks,t-p.power,0,-18,32)
    burst(c,art.impact,t-p.smashed,0,-8,28)
    burst(c,art.impact,t-p.hit,0,-15,32)
    burst(c,art.impact,t-p.saved,0,-15,40)
    if(p.shield>t)for(const d of [1,-1]){
      const phase=t*.11
      object(c,art.shield,t,Math.round(d*18*Math.cos(phase))-5,Math.round(d*18*Math.sin(phase))-20,10)
    }
  }
  if(p.carry)shell(c,p.carry,0,dir*14,big?-3:0,dir<0,classic)
  if(labels&&own&&globalThis.lcPersonal?.mark!==false){
    c.translate(labelOffset,(big?-2:10)-(p.riding?12:0))
    if(p.online===false)badge(c,'…',0,-43)
    else{
      box(c,-10,-49,20,12,ink);box(c,-9,-48,18,10,gold)
      const rows=['111001001','100101001','100101001','100101001','111000110']
      rows.forEach((row,i)=>{for(let j=0;j<9;j++)if(row[j]==='1')box(c,j-4,i-45,1,1,ink)})
    }
    for(let i=0;i<4;i++){
      if(labelOffset)box(c,-Math.sign(labelOffset)*(10+i),-46+i,1,7-2*i,ink)
      else box(c,-3+i,-37+i,7-2*i,1,ink)
    }
    c.translate(-labelOffset,(big?2:-10)+(p.riding?12:0))
    if(p.air)for(let i=-4;i<=4;i++)box(c,i,3+Math.abs(i),1,3,gold)
  }else if(labels&&!own&&!crowd&&globalThis.lcPersonal?.names!==false)badge(c,p.rank+'. '+p.name.slice(0,9),0,-41,ink,white)
  c.restore()
}
const world=new Image()
world.src=new URL('./worlds.png',import.meta.url).href
function stamp(c,row,index,x,y,w=16,h=16){
  tile(c,world,row,index,x,y,w,h)
}
function strip(c,row,first,x,z,y){
  c.save();c.beginPath();c.rect(x,y,z-x,16);c.clip()
  for(let j=x;j<z;j+=16)stamp(c,row,first+(j===x?0:1),j,y)
  stamp(c,row,first+2,z-16,y)
  c.restore()
}
function terrain(c,a,x,z,y,h,row){
  if(y>=h)return
  const i=a.b.i
  const dock=row===4||row===8
  const bank=row===1?0:row
  if(dock){
    strip(c,4,35,x,z,y)
    for(let j=x+6;j<z-6;j+=44)for(let k=y+16;k<h;k+=16)stamp(c,4,33,j,k)
    return
  }
  // Map16 $3F is the seamless fill. $40 has a vertical outline.
  // Draw full Map16 blocks with edge columns on pits. Keep the texture anchored
  // to the course, including on the far side of the scrolling viewport.
  const ledge=a.a>0&&a.a%30!==0,drop=a.z<780&&a.z%30!==0
  c.save();c.beginPath();c.rect(x,y,z-x,h-y);c.clip()
  for(let j=x;j<z;j+=16){
    if(j<-16||j>=c.canvas.width)continue
    for(let v=y;v<h;v+=16)stamp(c,bank,v===y?0:3,j,v)
  }
  for(const [side,j] of [[ledge?1:0,x],[drop?2:0,z-16]])if(side){
    stamp(c,bank,side,j,y)
    for(let v=y+16;v<h;v+=16)stamp(c,bank,7+side,j,v)
  }
  c.restore()
  if([0,1,6,7,10,11].includes(row)&&a.kind==='floor'){
    for(let k=x+32+(i%3)*16;k+48<z;k+=112+(i%2)*32){
      if(k<-120||k>c.canvas.width)continue
      const bush=(k-x+i)%3!==0&&k+112<z
      if(bush)for(let n=0;n<7;n++)stamp(c,0,16+n,k+n*16,y-16)
      else{stamp(c,12,30,k,y-16);stamp(c,12,31,k+16,y-16)}
    }
  }
}
function ridge(c,a,x,z,y,row){
  if(!world.naturalWidth)return
  const ground=row===1||row===4?0:row
  // Sample columns from the same tiles as the adjoining terrain. Only the
  // silhouette changes with the profile, preserving the original soil pattern.
  const base=y(0)
  for(let j=x;j<z;j++){
    const v=y(height(null,a,a.a+(j-x)/unit))
    const dx=(j-x)&15
    for(let k=v;k<base+6;k+=16){
      const size=Math.min(16,base+6-k)
      c.drawImage(world,(k===v?0:48)+dx,2592+ground*16,1,size,j,k,1,size)
    }
  }
}
function hillside(c,a,x,z,y,H,row){
  if(!world.naturalWidth)return
  const bank=row===1?0:row
  // Keep the fill on a fixed pixel grid. Only the rim follows the ground.
  for(let j=x;j<z;j+=16){
    if(j<-16||j>=c.canvas.width)continue
    const w=Math.min(16,z-j)
    const edge=j===x&&a.a%30?1:j+w===z&&a.z%30?2:0
    const at=i=>y(height(null,a,a.a+(j+i-x)/unit))
    const low=Math.min(at(0),at(w))
    for(let k=low+16;k<H;k+=16)stamp(c,bank,edge?7+edge:3,j,k,w)
    for(let u=0;u<w;){
      const top=at(u)
      let end=u+1
      while(end<w&&at(end)===top)end++
      c.drawImage(world,edge*16+u,2592+bank*16,end-u,16,j+u,top,end-u,16)
      u=end
    }
  }
}
function pipe(c,x,z,top,bottom){
  const left=Math.round((x+z)/2)-16
  for(let j=top+16;j<bottom;j+=16){
    const len=Math.min(16,bottom-j)
    stamp(c,0,51,left,j,16,len);stamp(c,0,52,left+16,j,16,len)
  }
  stamp(c,0,49,left,top);stamp(c,0,50,left+16,top)
}
function canopy(c,row,x,z,top,base){
  const bank=[2,5,7].includes(row)?row:0
  c.save();c.beginPath();c.rect(x,top,z-x,base-top);c.clip()
  for(let j=x;j<z;j+=16){
    stamp(c,bank,0,j,top)
    for(let v=top+16;v<base;v+=16)stamp(c,bank,3,j,v)
  }
  stamp(c,bank,1,x,top);stamp(c,bank,2,z-16,top)
  for(let v=top+16;v<base;v+=16){stamp(c,bank,8,x,v);stamp(c,bank,9,z-16,v)}
  c.restore()
}
function perch(c,b,a,x,z,top,base,row){
  const mid=(x+z)>>1
  if(b.track==='wharf')return strip(c,4,35,x,z,top)
  if(b.track==='forge')return strip(c,0,44,x,z,top)
  if(b.track==='grove')return strip(c,4,44,x,z,top)
  if([0,1].includes(b.i)){
    // Floating ledges have a second, inverted grass rim.
    strip(c,0,12,x,z,top+14)
    stamp(c,0,1,x,top);stamp(c,0,2,z-16,top)
    for(let j=x+16;j<z-16;j+=16)stamp(c,0,0,j,top,Math.min(16,z-16-j))
  }else if([7,20,21,24,25].includes(b.i)){
    for(let j=x;j<z;j+=16)stamp(c,0,15,j,top,Math.min(16,z-j))
  }else if(b.i===13){
    strip(c,4,35,x,z,top)
  }else if([2,4,6].includes(b.i)){
    for(let v=top+12;v<base;v+=16)stamp(c,4,33,mid-8,v,16,Math.min(16,base-v))
    strip(c,4,44,x,z,top)
  }else if([3,5,9].includes(row)||[8,9,14,19].includes(b.i)){
    strip(c,row===5?5:0,44,x,z,top)
  }else if(row===4){
    strip(c,4,35,x,z,top)
  }else canopy(c,row,x,z,top,base)
}
const anim=(s,fx)=>fx?(Math.floor(Math.max(s.t,0)/8)%4):0
function water(c,x,z,top,bottom,frame){
  if(bottom<=top)return
  c.save();c.beginPath();c.rect(x,top,z-x,bottom-top);c.clip()
  box(c,x,top+12,z-x,bottom-top,'#4a4a8c')
  for(let j=x;j<z;j+=16)if(j>=-16&&j<c.canvas.width)sprite(c,28+frame,j,top)
  c.restore()
}
function platform(c,s,a,x,z,y,H,row,me,fx){
  const type=a.kind,b=a.b,w=z-x,mid=x+(w>>1)
  if(type==='coin'||type==='bonus'||type==='crate'&&switched(s))return
  const at=i=>y(height(s,a,a.a+(i-x)/unit))
  const top=at(x)
  if(type==='turn'){
    const remaining=s.turns?.[a.id]-s.t
    const frame=remaining>0?(fx?Math.floor(remaining/3)%4:2):0
    sprite(c,32+frame,x,top,w,16)
    return
  }
  if(a.profile)return hillside(c,a,x,z,y,H,row)
  if(type==='cap'){
    const foot=y(0)
    for(let j=top+12;j<foot;j+=16)stamp(c,4,33,mid-8,j,16,Math.min(16,foot-j))
    strip(c,4,44,x,z,top)
    return
  }
  if(type==='floor'||type==='trench'){
    terrain(c,a,x,z,top,H,row)
    if(type==='trench')water(c,x,z,y(-.23),top,anim(s,fx))
    return
  }
  if(type==='slope')return ridge(c,a,x,z,y,row)
  if(type==='pipe')return pipe(c,x,z,top,y(a.y>1.5?-1.45:0))
  if(type==='roof')return perch(c,b,a,x,z,top,y(0),row)
  if(type==='ghost'){
    c.save();c.globalAlpha=fx?.83+.15*Math.sin(s.t/15+a.a):1
    for(let j=x;j<z;j+=16)stamp(c,0,15,j,top,Math.min(16,z-j))
    c.restore()
    return
  }
  if(type==='spring'||type==='crate'){
    c.save();c.beginPath();c.rect(x,top,w,type==='spring'?16:y(0)-top);c.clip()
    for(let j=x;j<z;j+=16){
      if(type==='spring')sprite(c,20+anim(s,fx),j,top)
      else for(let v=top;v<y(0);v+=16)sprite(c,36,j,v)
    }
    c.restore()
    return
  }
  if(type==='bridge'){
    const state=s.switches[b.i],on=active(s,b),occupied=s.players.some(p=>p.floor===a.id)
    if(!on&&!occupied){
      for(let j=x;j<z-9;j+=12){
        box(c,j,top,9,1,white);box(c,j,top+5,9,1,white)
        if(state?.open>s.t)box(c,j,top+1,9,4,gold)
      }
      return
    }
    for(let j=0;j<5;j++)box(c,mid-22+9*j,top+12,7,3,state?.end-s.t>j*26?gold:ink)
  }
  const secret=type==='secret'
  if(secret&&me.openPath!==b.i){
    for(let j=x;j<z;j+=10)box(c,j,at(j),6,2,'#b748ef99')
    return
  }
  const elevated=type==='lift'||type==='piston'
  if(elevated){
    box(c,mid-6,top,12,y(0)-top,ink);box(c,mid-4,top,8,y(0)-top,'#8293ac')
    box(c,mid-3,top,2,y(0)-top,white)
  }
  if(type==='swing'||type==='zip')for(const j of [x+6,z-6]){
    line(c,j,at(j),j+(type==='swing'?9:0),at(j)-48,ink,2)
    dot(c,j+(type==='swing'?9:0),at(j)-48,4,ink)
    dot(c,j+(type==='swing'?9:0),at(j)-48,2,gold)
  }
  if(type==='zip'||type==='swing'||elevated||type==='bridge'){
    const wood=type==='zip'||type==='swing'||type==='bridge'
    for(let j=x;j<z-16;j+=16)stamp(c,wood?4:0,(wood?35:44)+(j===x?0:1),j,at(j),Math.min(16,z-j-16))
    stamp(c,wood?4:0,wood?37:46,z-16,at(z-16))
    return
  }
  if(type==='rail'){
    for(const dir of [-1,1])line(c,mid,at(mid),mid+dir*16,y(0),ink,4)
  }
  if(secret||type==='express')pennant(c,z-10,at(z-10),secret?art.blue:art.flag,fx?s.t:0)
  const col=secret?'#b84cfa':type==='rail'||type==='bridge'?gold:type==='drag'?'#dc4558':
    type==='spring'?'#f55481':type==='fan'?'#8beeff':a.speed>2?'#1fcead':'#ff9643'
  for(let j=x;j<z;j++){
    const v=at(j)
    box(c,j,v,1,9,ink)
    if(j>x&&j<z-1){box(c,j,v+1,1,5,col);box(c,j,v+1,1,1,white)}
    if((j-x)%14===7)box(c,j,v+4,2,2,ink)
  }
  if(type==='rail'){
    const lit=active(s,b)
    sprite(c,(lit?40:48)+(fx?Math.floor(Math.max(0,s.t)/4)%8:0),mid-8,at(mid)-3)
    if(!active(s,b))badge(c,'↓',x+36,top-10)
  }
  
  if(type==='fan'&&fanOn(s.t)){
    for(let j=0;j<6;j++)box(c,mid-15+j*6,top-6-((fx?s.t:0)+j*13)%28,2,5,white)
  }
  if(a.speed)for(let j=x+10;j<z-6;j+=28){
    const v=at(j)
    box(c,j-7,v-1,15,10,ink)
    for(let k=-3;k<=3;k+=6)chevron(c,j+k,v+3,Math.sign(a.speed),white)
  }
}
function pennant(c,x,y,flag,t){
  box(c,x-1,y-22,3,22,ink);box(c,x,y-22,1,22,white)
  object(c,flag,t,x-2,y-26)
}
function gate(c,x,y,label,t){
  for(const a of [-1,1]){
    const j=x+a*26
    box(c,j-2,y-87,5,87,ink);box(c,j-1,y-86,2,86,white)
    dot(c,j,y-88,4,ink);dot(c,j,y-88,3,gold)
  }
  for(let i=0;i<12;i++)for(let j=0;j<2;j++)box(c,x-24+i*4,y-81+j*4,4,4,(i+j)%2?white:ink)
  object(c,art.goal,t,x-17,y-100,34,27)
  badge(c,label,x,y-66)
  box(c,x-1,y-51,2,51,'#ffffff90')
}
function classicEnemies(c,s,course,x,y,visible,fx){
  const t=fx?Math.max(0,s.t):0
  for(const e of course.enemies){
    const a=s.actors?.[e.id]??e
    if(!visible(a.x))continue
    const u=x(a.x),v=y(a.y),dead=s.dead[a.id],right=a.dir>0
    if(dead!=null){
      if(fx&&s.t-dead<26)burst(c,art.poof,s.t-dead,u,v-9,24)
      continue
    }
    const pose=a.pose??0
    switch(a.kind){
      case 'mole':
        if(!a.emerged){
          if(a.wait!=null)foeFrame(c,e.type===0x4e?2:3,e.type===0x4e?3:8+((t>>4)&1),u,v,!!(t&8))
        }else foeFrame(c,2,pose,u,v,right)
        break
      case 'piranha':{
        if(!a.age||a.hidden)break
        const rim=y(e.y+16/PY)
        c.save();c.beginPath();c.rect(u-12,rim-144,24,144);c.clip()
        foeFrame(c,2,4+pose,u,v);c.restore()
        break
      }
      case 'lotus':foeFrame(c,2,8+pose,u,v);break
      case 'chuck':case 'pitcher':
        foeFrame(c,7+(pose>>4),pose%16,u,v,right)
        break
      case 'super':case 'glider':{
        const flash=e.type===0x73&&!(e.u&1)
        foeFrame(c,a.kind==='glider'?9:flash?5+((t>>1)&1):4,pose,u,v,right)
        break
      }
      default:foeFrame(c,a.blue?3:a.red?0:1,a.age?pose:a.kind==='beach'?3:a.kind==='para'?5:0,u,v,right)
    }
  }
  for(const r of s.shots??[])if(visible(r.x))
    foeFrame(c,3,r.ball?(t>>2)&3:4+(((t>>1)^r.slot)>>2&1),x(r.x),y(r.y)+8)
}

function enemy(c,e,s,x,base,fx){
  const dead=s.dead[e.id],age=s.t-dead
  const pos=foeX(e,dead??s.t,s),z=x(pos),kind=e.kind
  base-=Math.round(PY*foeY(e,pos))
  if(dead!=null){
    if(fx&&age<26&&!s.loose.some(r=>r.enemy===e.id)){
      if(age<10&&kind==='goomba')object(c,art.flat,0,z-8,base-16)
      burst(c,art.poof,age-(kind==='goomba'?8:0),z,base-9,24)
    }
    return
  }
  const movingLeft=foeX(e,s.t+1,s)<foeX(e,s.t-1,s)
  const t=fx?Math.max(0,s.t)+e.id*4:0
  if(kind==='galoomba'){
    // Both ROM poses face left. Turn only at the end of the patrol.
    sprite(c,Math.floor(t/8)%2?6:2,z-8,base-16,16,16,16,16,!movingLeft)
  }else{
    const h=kind==='koopa'?27:16
    object(c,art[kind],t,z-8,base-h,16,h,movingLeft)
  }
  if(e.danger)badge(c,'!',z,base-24,red,white)
}
function pack(c,s,a,x,y,me,fx){
  const t=fx?Math.max(0,s.t):0
  const age=s.cool[a.id]==null?Infinity:s.t-s.cool[a.id]+PACK_COOLDOWN
  if(age<PACK_COOLDOWN||me.spent?.includes(a.id)){
    if(fx&&age<24){
      itemIcon(c,a.item,t,x,y-10-Math.round(22*Math.sin(age*Math.PI/34)),16)
      burst(c,art.sparks,age,x,y-17,24)
    }
    return
  }
  // A low pickup is collected by contact. Reserve the question mark
  // silhouette for physical blocks that support the player.
  const v=y+(fx?Math.round(Math.sin(t*.09)*2):0)
  c.save()
  if(me.item)c.globalAlpha=.5
  itemIcon(c,a.item,t,x,v,16)
  c.restore()
}
const classicBG=new Image(),classicFG=new Image()
classicBG.src=new URL('./classic-bg.png',import.meta.url).href
classicFG.src=new URL('./classic-fg.png',import.meta.url).href

function classicRoom(c,s,course,W,H,x,y,scroll,rise,me,fx){
  const row=course.classic*432
  c.fillStyle='#ffe7b5';c.fillRect(0,0,W,H)
  if(!classicBG.naturalWidth||!classicFG.naturalWidth)return
  // The entire race uses one layer pair. Extend the bottom row for tall views.
  const dx=fx?Math.floor((scroll+32)/2):0
  const top=Math.max(H-432,Math.round((H-224)*.5)-(course.classic?160:60)+(fx?Math.floor(rise/2):0))
  for(let u=-dx%512;u<W;u+=512)
    c.drawImage(classicBG,0,row,512,432,u,top,512,432)
  const left=-32-scroll,ground=y(0)
  c.drawImage(classicFG,0,row,5120,432,left,ground-384,5120,432)
  for(let v=ground+48;v<H;v+=16)c.drawImage(classicFG,0,row+416,5120,16,left,v,5120,16)
  for(const a of course.surfaces){
    if(x(a.z)<0||x(a.a)>W)continue
    if(a.kind==='turn'||a.kind==='spring')platform(c,s,a,x(a.a),x(a.z),y,H,0,me,fx)
    if(a.speed)pennant(c,x(a.z)-10,y(a.y),art.blue,fx?s.t:0)
  }
  for(const [i,l] of [0,...course.gates,course.length].entries()){
    const u=x(l)
    if(u< -24||u>W+24)continue
    if(i===5){
      const tape=ground-72-Math.round(52*Math.sin((fx?s.t:0)/31))
      box(c,u,tape,16,3,ink);box(c,u,tape,16,2,white)
      badge(c,'ZIEL',u+8,ground-151)
    }else{
      const floor=course.surfaces.find(a=>a.a<=l&&a.z>l&&['floor','cliff'].includes(a.kind))
      const v=y(floor?.y??0)
      pennant(c,i?u:u-18,v,i?art.yellow:art.flag,fx?s.t:0)
      badge(c,i?i+' / 4':'START',u,v-(i?48:68))
    }
  }
}

const ready=Promise.all([sheet,world,objects,native,classicBG,classicFG,foeSheet,flightSheet,fireSheet,bonusArt].map(img=>img.decode())).catch(()=>{})
export async function preview(canvas,course,skin){
  await ready
  const [x,y]=course.preview
  const me={x,y,skin,v:6,vy:1,floor:-1,rank:1,name:''}
  const s={track:course.id,t:96,players:[me],turns:{},switches:{},cool:{},dead:{},opened:{},loose:[],drops:[],rolls:[]}
  draw(canvas,s,me,false,false,false)
}
export function draw(canvas,s,me,own,fx,camera={}){
  const course=courseFor(s),{blocks,bonuses,chips,packs,enemies,length:LENGTH,gates:GATES}=course
  const area=canvas.id==='world'?canvas.parentElement:canvas
  const thumbnail=canvas.id==='trackPreview'
  const w=thumbnail?384:area.clientWidth,h=thumbnail?208:area.clientHeight
  if(!w||!h||!me)return
  const d=thumbnail?1:window.devicePixelRatio||1
  // A shorter landscape viewport still needs a readable integer pixel scale.
  const minHeight=224
  const zoom=Math.max(1,Math.floor(Math.min(w*d/350,h*d/minHeight)))
  const W=Math.ceil(w*d/zoom),H=Math.ceil(h*d/zoom)
  if(area!==canvas){
    canvas.style.width=W*zoom/d+'px'
    canvas.style.height=H*zoom/d+'px'
  }
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  const {scroll,baseline,rise}=thumbnail?
    {scroll:Math.round(me.x*unit)-Math.round(W*.31),baseline:Math.round(H*.79+Math.max(0,me.y-1.6)*.85*PY),rise:0}:
    followCamera(camera,s,me,W,H)
  const x=v=>Math.round(v*unit)-scroll,y=v=>baseline-Math.round(v*PY)
  const frame=anim(s,fx)
  const visible=v=>x(v)>-40&&x(v)<W+40
  const tick=fx?Math.max(0,s.t):0
  if(course.classic!=null)classicRoom(c,s,course,W,H,x,y,scroll,rise,me,fx)
  else{
    const centre=thumbnail?me.x:Math.max(0,(scroll+W/2)/unit)
    landscape(c,W,H,scroll,s.t,fx,world,centre,rise,course)
    for(const b of blocks)if(x(b.x)<W+30&&x(b.x+30)>-30){
      if([4,8].includes(rowFor(b.i,course)))water(c,x(b.x),x(b.x+30),y(-.92),H,frame)
      if(course.id==='forge')for(const gap of b.gaps){
        const top=y(-1.35)
        if(top>=H)continue
        const left=x(gap.a),right=x(gap.z)
        c.save();c.beginPath();c.rect(left,top,right-left,H-top);c.clip()
        for(let j=left;j<right;j+=16){
          sprite(c,56+frame,j,top)
          for(let v=top+16;v<H;v+=16)sprite(c,60,j,v)
        }
        c.restore()
      }
      for(const a of b.parts)if(x(a.a)<W+30&&x(a.z)>-30)platform(c,s,a,x(a.a),x(a.z),y,H,rowFor(b.i,course),me,fx)
      if(b.secret&&me.openPath!==b.i){
        const start=x(b.x+b.secret.launch)
        box(c,start-6,y(0),13,3,'#893eff');badge(c,'↑',start,y(.72),'#8029d2',white)
        for(const [a,h,step] of b.secret.trail){
          const u=x(b.x+a),v=y(h)
          if(step){badge(c,'2×',u,v,'#8029d2',white);continue}
          for(let i=-5;i<=5;i++){
            let r=5-Math.abs(i)
            box(c,u-r,v+i,2*r+1,1,ink)
            if(r>0)box(c,u-r+1,v+i,2*r-1,1,white)
            if(r>1)box(c,u-r+2,v+i,2*r-3,1,'#ad28ed')
          }
        }
      }
      for(const wall of b.walls||[]){
        const z=x(wall.x)+wall.side*11-5,v=y(wall.high+.5),n=y(wall.low)-v
        box(c,z,v,11,n,ink);box(c,z+1,v+1,9,n-2,'#ee275a')
        for(let j=v+7;j<v+n-4;j+=11)chevron(c,z+4-wall.side,j,-wall.side,white)
      }
      if(b.reflect){
        const j=x(b.reflect)
        box(c,j-3,y(1.4),6,28,ink)
        for(let k=0;k<4;k++)box(c,j-2,y(1.4)+7*k,4,3,gold)
        badge(c,'↔',j,y(1.6))
      }
    }
    for(const [i,l] of [0,...GATES,LENGTH].entries())if(visible(l))gate(c,x(l),y(0),['START','1 / 4','2 / 4','3 / 4','4 / 4','ZIEL'][i],tick)
    if(visible(LENGTH+3))object(c,art.turbo,tick,x(LENGTH+3)-16,y(2),32)
  }
  const swap=switched(s)
  for(const a of chips)if(visible(a.x)&&(!a.brown||swap)){
    if(coinTaken(me,a.id)){
      if(fx&&me.chipId===a.id)burst(c,art.sparks,s.t-me.chip,x(a.x),y(a.y),24)
    }else if(a.dragon){
      const bank=12+frame,u=x(a.x)-8,v=y(a.y)
      stamp(c,bank,62,u,v-16);stamp(c,bank,63,u,v)
    }else sprite(c,swap&&!a.brown?36:24+frame,x(a.x)-8,y(a.y)-8)
  }
  if(course.classic!=null)drawItems(c,s,course,me,x,y,tick,visible)
  for(const r of s.drops)if(visible(r.x)){
    if(r.reserve&&(tick&12)===0&&tick)continue
    const u=x(r.x),v=y(r.y)
    if(r.item===FLOWER)prize(c,58,u,v-1,!(tick&8))
    else if(r.item==='coin'||r.item==='fireCoin')prize(c,[9,10,11,10][(tick>>2)&3],u,v-1)
    else if(course.classic!=null)prize(c,r.item===7?2:r.item===8?1:0,u,v-1,r.v>0)
    else if(r.item===1)object(c,art.star,tick,u-8,v-16)
    else sprite(c,37,u-8,v-16)
  }
  for(const a of bonuses)if(visible(a.x)){
    if(s.spentCoins?.[a.id])continue
    const age=s.t-(s.hits?.[a.id]??s.opened[a.id])
    const bump=fx&&age<12?Math.round(Math.sin(Math.PI*age/12)*4):0
    sprite(c,s.opened[a.id]!=null?(swap&&s.props?24+frame:36):a.turn?32:16+frame,x(a.x)-8,y(a.y)-bump)
  }
  for(const r of s.loose)if(visible(r.x)){
    const wiggle=fx&&r.wake&&r.wake-s.t<50?Math.round(Math.sin(tick)) : 0
    shell(c,r.kind,0,x(r.x)+wiggle,y(r.y),false,course.classic!=null)
  }
  for(const a of packs)if(visible(a.x))pack(c,s,a,x(a.x),y(a.y),me,fx)
  if(course.classic!=null)classicEnemies(c,s,course,x,y,visible,fx)
  else for(const e of enemies)if(visible(e.x))enemy(c,e,s,x,y(0),fx)
  for(const r of s.fireballs||[])if(visible(r.x)){
    const frame=(tick>>2)&3
    if(r.burst!=null){
      if(fx)burst(c,art.impact,s.t-r.burst,x(r.x),y(r.y)-4,16)
    }else prize(c,59+frame,x(r.x),y(r.y),!!((frame>=2)^(r.dir<0)))
  }
  for(const r of s.fire||[])if(visible(r.x))prize(c,50+((tick>>3)&1),x(r.x),y(r.y)+8,r.v>0)
  for(const r of s.rolls)if(visible(r.x)){
    const z=x(r.x),v=y(r.y)
    shell(c,r.kind,fx?s.t-r.at:0,z,v,r.v<0,course.classic!=null)
    if(fx){
      burst(c,art.impact,s.t-r.smash,z,v-8,28)
      burst(c,art.impact,s.t-r.reflected,z,v-8,24)
      if(s.t>=r.at)object(c,art.smoke,tick,z-(r.v>0?14:-6),v-8,8)
    }
  }
  const group=s.players.filter(p=>!p.out&&visible(p.x))
  // Stack coincident runners behind one visible representative instead of blending twelve silhouettes.
  const clusters=[]
  for(const p of [me,...group.filter(q=>q!==me).sort((a,b)=>a.rank-b.rank)]){
    const same=clusters.find(({lead})=>Math.abs(lead.x-p.x)<.72&&Math.abs(lead.y-p.y)<1.1)
    if(same)same.count++
    else clusters.push({lead:p,count:1})
  }
  for(const {lead:p,count} of clusters.reverse()){
    const crowd=p!==me&&clusters.some(({lead:q})=>q!==p&&Math.abs(q.x-p.x)<1.55&&Math.abs(q.y-p.y)<1.65)
    const u=x(p.x),v=y(p.y)
    // Leave the emergence arc and the block itself unobstructed.
    let offset=0
    if(p===me&&own&&course.classic!=null){
      const label=v-(p.big?45:33)-(p.riding?12:0)
      const covers=(r,h)=>Math.abs(x(r.x)-u)<20&&Math.abs(y(r.y)+h-label)<16
      if(s.drops.some(r=>covers(r,-8))||s.mounts?.some(r=>covers(r,-12))||bonuses.some(r=>covers(r,8)))
        offset=-26*(p.facing||1)
    }
    runner(c,p,Math.max(0,s.t),u,v,32,p===me&&own,fx,crowd,!thumbnail,course.classic!=null,offset)
    if(count>1&&!crowd)badge(c,'+'+(count-1),u-20,v-27,ink,white)
  }
  return y(me.y)/H
}
export function map(canvas,s,me){
  const {length:LENGTH,gates:GATES}=courseFor(s)
  const {c,w,h}=fit(canvas)
  c.clearRect(0,0,w,h)
  const radius=Math.min(14,h*.265,w/(2.4*s.players.length+1)),pad=radius+6
  const list=s.players.slice().sort((a,b)=>b.rank-a.rank)
  // Keep the true metre scale below the magnified pack. Allocate a label
  // width for each runner so a tight finish never hides a second player.
  const point=x=>pad+(w-pad*2)*x/LENGTH
  const start=Math.max(0,Math.min(list[0].x-5,LENGTH-30))
  const span=Math.max(30,list.at(-1).x-start+5),gap=radius*2.15
  line(c,pad,h*.82,w-pad,h*.82,'#a1a794',2)
  line(c,pad,h*.82,point(me.x),h*.82,'#82edd7',3)
  for(const x of GATES)line(c,point(x),h*.76,point(x),h*.89,white,2)
  dot(c,point(me.x),h*.82,3.8,white)
  line(c,pad,h*.4,w-pad,h*.4,'#a1a794',2)
  list.forEach((p,i)=>{
    const x=pad+gap*i+clamp((p.x-start)/span,0,1)*Math.max(0,w-2*pad-(list.length-1)*gap)
    const y=h*(p.y>1.3?.32:.44)
    if(p===me){dot(c,x,y,radius+3,white);dot(c,x,y,radius,'#8effe9')}
    else{dot(c,x,y,radius,white);dot(c,x,y,radius*.92,p.dnf?'#999':tint(p))}
    if(p!==me){c.lineWidth=2.6;c.strokeStyle='#242117';c.font='900 '+radius*1.14+'px Barlow, sans-serif';c.textAlign='center';c.textBaseline='middle';c.strokeText(p.rank,x,y)}
    words(c,p.rank,x,y,radius*1.14,p===me?ink:white)
  })
}

export function photo(canvas,finish,length=LENGTH){
  const c=canvas.getContext('2d')
  canvas.width=680;canvas.height=155;c.imageSmoothingEnabled=false
  c.lineCap=c.lineJoin='round'
  box(c,0,0,680,155,ink)
  for(let i=0;i<2;i++){
    const p=finish[i],y=73+75*i
    words(c,p.name.slice(0,15),108,y-37,20,white)
    words(c,(p.finish-finish[0].finish).toFixed(2).replace('.',',')+' ms',588,y-37,19,gold)
    line(c,224,y,480,y,white,2)
    runner(c,{...p,finish:null,v:8,vy:0,floor:0,wall:0,reset:0,input:null,step:1,facing:1},5,Math.round(435-(length-p.photoX)*130),y,64,false,false,false,false)
  }
  line(c,435,0,435,155,red,3)
}
