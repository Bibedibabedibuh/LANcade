// The race runs in metres with +Y up. Scenery is cached in looping layers,
// while the ground, ramps and wheels use exactly the simulation coordinates.
import {createRider,ground, RADIUS, WHEELBASE, LENGTH, checkpoints, obstacles, jumps,
  water,tunnel,target,between,crevasses,
  bridges,deepSnow,snowballs,ballX,springs,iceFields,gust,recovery,startMark} from './physics.js'
import {drawDisaster} from './disaster.js'
import {tile,noise,path,shape,line,circle,fade} from './vector.js'
import {landscapes} from './landscapes.js'
import {paintSubsoil} from './terrain.js'
import {stadium} from './grandstand.js'
import {pennant,ramp,ford,splash,wake} from './course-art.js'
import {turnBadge} from './feedback.js'

const mint='#54ffce', ink='#101d34'
const colours=['#ff5272','#ffd543','#88c8ff','#da8cff','#ff9943','#b7f04e','#ff7cc2','#6e92ff']
const tau=2*Math.PI
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x))
export function riderColor(id,focusId){
  if(id===focusId)return mint
  let h=0
  for(const ch of String(id))h=(h*31+ch.charCodeAt(0))|0
  return colours[h&7]
}
// Build the alpine panorama once. Tall trees cross the tile edges so that
// the repeating forest has no seams, even at phone aspect ratios.
function pine(g,x,y,h,seed,distant){
  const dark=distant?'#426486':'#163b54',light=distant?'#638aa3':'#275970'
  g.save();g.translate(x,y);g.scale(h/100,h/100)
  g.fillStyle=dark;g.fillRect(-1.6,-95,3.2,95)
  for(let j=6;j>=0;j--){
    const top=-100+j*10.4,r=4+j*2.7+noise(seed+j)*2
    const a=20+j*1.6,b=a+noise(seed-j)*4
    shape(g,dark,[0,top,r*.5,top+a*.5,r,top+a,r*.28,top+a-3,0,top+a+2,-r*.42,top+b-3,-r,top+b])
    shape(g,light,[0,top,0,top+a-2,-r*.48,top+b-6,-r,top+b-1,-r*.58,top+a*.56])
    shape(g,distant?'#a2c6db':'#85b9d1',[0,top,r*.7,top+a*.65,r,top+a-3,r*.48,top+a-6,r*.57,top+a-3,-r*.08,top+a-7,-r*.7,top+b-3,-r,top+b-3])
    shape(g,distant?'#d1e6f4':'#e5f7ff',[0,top-2,r*.33,top+a*.48,r*.82,top+a-7,0,top+a-11,-r*.74,top+b-5,-r,top+b-4,-r*.5,top+a*.4])
  }
  g.restore()
}
function panorama(index,theme,scale=1){
  const el=document.createElement('canvas')
  el.width=tile*scale;el.height=950*scale
  const g=el.getContext('2d')
  g.scale(scale,scale)
  if(theme.paint){
    theme.paint(g,index)
    return el
  }
  if(index===0){
    // Faceted granite, dark east faces and branching snow gullies.
    for(let i=-1;i<=5;i++){
      const n=(i+5)%5,x=i*440+110,y=110+noise(n+9)*155
      const peak=[x-490,585,x-249,y+186,x-179,y+120,x-151,y+135,x-90,y+72,x-72,y+78,x-16,y+11,x,y,x+46,y+47,x+68,y+39,x+126,y+110,x+154,y+88,x+202,y+146,x+431,585]
      shape(g,fade(g,y,555,'#99b6d6','#598ab1','#d9f6ff'),peak)
      shape(g,'#577ea4',[x,y,x+46,y+47,x+68,y+39,x+127,y+110,x+154,y+88,x+203,y+146,x+306,526,x+73,y+186,x+30,y+170])
      shape(g,'#e1f4ff',[x,y,x+46,y+47,x+68,y+39,x+87,y+63,x+63,y+55,x+43,y+99,x+10,y+32,x+31,y+150,x-7,y+112,x-47,y+173,x-28,y+95,x-97,y+133,x-187,y+225,x-159,y+158,x-209,y+184,x-163,y+132,x-151,y+135,x-90,y+72,x-72,y+78,x-16,y+11])
      for(let j=0;j<20;j++){
        const side=j%2?1:-1
        const u=x+side*(15+noise(n*40+j)*172),v=y+Math.abs(x-u)*.78+noise(j+n)*84
        const s=(11+noise(j+12)*29)*side
        shape(g,j%3?'#bedcf0':'#6d93b6',[u,v,u+2*s,v+89,u+s,v+77,u+1.6*s,v+123,u-s*.37,v+56])
      }
      shape(g,'#fff9e7',[x,y,x-5,y+29,x-72,y+78,x-16,y+11])
    }
    g.fillStyle=fade(g,255,515,'#cbf3ff00','#d4e9f9')
    g.fillRect(0,255,tile,530)
    for(let i=0;i<32;i++){
      const x=noise(i)*tile,y=170+noise(i-13)*250
      shape(g,'#f2fcff66',[x-140,y,x,y-7,x+220,y-2,x+10,y+2])
    }
  }else{
    const far=index===1
    const density=far?93:37,base=far?540:715
    const floor=far?'#6b97b1':'#21425c'
    g.fillStyle=floor;g.fillRect(0,base-40,tile,990-base)
    for(let i=-3;i<density+4;i++){
      const k=(i+density)%density,x=(i+noise(k)*.6)*tile/density
      const h=(far?170:270)+(far?82:176)*noise(k-86)+(far?36:78)*Math.cos(k/density*tau*3)
      pine(g,x,base+noise(k+8)*28,h,k,far)
    }
    g.fillStyle=far?fade(g,310,575,'#cae7ff00','#8cb2d0'):fade(g,440,745,'#2d739300','#173552')
    g.fillRect(0,far?310:440,tile,460)
  }
  return el
}

function backdrop(g,layers,w,h,pan,lift,t,theme){
  g.fillStyle=fade(g,0,h*.59,...theme.sky)
  g.fillRect(0,0,w,h)
  const scale=h/740,x=w*.76,y=h*.23
  const sun=g.createRadialGradient(x,y,0,x,y,145*scale)
  sun.addColorStop(0,theme.glow);sun.addColorStop(1,theme.glow.slice(0,7)+'00')
  g.fillStyle=sun;g.fillRect(0,0,w,h)
  circle(g,x,y,theme.radius*scale,theme.sun)
  for(let i=0;i<layers.length;i++){
    const s=scale*(i===2?1.06:1)
    const phase=pan*[1.8,5.9,14][i]+(i===0?102:0)
    const top=clamp(lift*(i+1)*1.8,-42,90)
    for(let u=-(phase%tile)-tile;u*s<w;u+=tile){
      const x0=Math.floor(u*s),x1=Math.ceil((u+tile)*s)
      if(x1>0)g.drawImage(layers[i],x0,top*s,x1-x0,950*s)
    }
    if(i===1&&theme===landscapes.alpine){
      // A moving chairlift, behind the tall firs.
      g.save();g.scale(s,s)
      const width=w/s
      line(g,'#37506b',2,[0,292,width,292-width*.105])
      for(let u=-((pan*8-t*8)%350)-350;u<width+24;u+=350){
        if(u<-24)continue
        const v=292-u*.105
        g.save();g.translate(u,v)
        line(g,'#395168',3,[-7,1,7,-1,0,4,0,10,8,15])
        shape(g,'#9b3147',[-19,15,19,15,22,36,16,42,-17,42,-22,36],'#34465b',2)
        shape(g,'#dd4750',[-19,16,12,16,14,39,-17,39,-21,34])
        shape(g,'#283e5b',[-17,18,17,18,19,31,-19,31])
        shape(g,'#739ebb',[-17,18,7,18,-8,24,-19,30])
        for(const x of [-7,6])line(g,'#c63b47',2,[x,17,x,32])
        line(g,'#fff1d2',3,[-18,14,18,14])
        line(g,'#ffb168',1.8,[-18,34,11,34])
        g.restore()
      }
      g.restore()
    }
  }
}

// In track space, metres along the course are positive X, altitude is -Y.
function barrier(g,x,y,w,rotation){
  g.save();g.translate(x,y);g.rotate(rotation)
  g.fillStyle='#182234';g.fillRect(0,0,w,.29)
  g.fillStyle='#ffcb25'
  g.beginPath();g.rect(0,.035,w,.215);g.clip()
  for(let u=-.45;u<w;u+=.47)shape(g,'#ffcb25',[u,.26,u+.22,.26,u+.41,.02,u+.19,.02])
  g.restore()
}
function fracture(g,{start,end},bottom){
  const y=-ground(start),v=-ground(end),floor=Math.max(bottom+2,v+9)
  // The cut removes the snow cap. Distant ice sits below the two broken edges.
  const depth=fade(g,y,Math.max(y,v)+4,'#3188ad','#153356','#061628')
  const edge=[]
  const n=Math.ceil((end-start)*1.6)
  for(let i=0;i<=n;i++){
    const u=i/n
    edge.push(start+(end-start)*u,y+(v-y)*u+.3+noise(start+i)*.44+Math.sin(u*Math.PI)*.65)
  }
  shape(g,depth,[...edge,end,floor,start,floor])
  for(let i=0;i<n;i++){
    const x=edge[i*2],h=edge[i*2+1],b=edge[i*2+2],k=edge[i*2+3],mid=x+(b-x)*noise(i+9)
    shape(g,'#276281',[x,h,b,k,mid,h+1+noise(i)*2.5])
    shape(g,'#61c4e7',[x,h,b,k,mid,h+.35+noise(i)*.83])
    shape(g,'#adf0ff',[x,h,b,k,mid,(h+k)/2+.12])
  }
  for(const [x,side,top] of [[start,1,y],[end,-1,v]]){
    g.save();g.translate(x,top);g.scale(side,1)
    shape(g,'#12304e',[-.22,.16,0,0,.4,1.35,.17,2,1.3,4,.85,5,1.85,floor-top,-.22,floor-top])
    shape(g,'#3596bd',[-.08,.1,0,0,.38,1.35,.14,2,.81,4.2,-.12,3])
    shape(g,'#98ebff',[-.21,.1,0,0,.2,.77,.1,1.5,-.35,.61])
    shape(g,'#efffff',[-.81,0,.04,-.04,.2,.53,-.2,.26])
    for(let i=0;i<4;i++){
      const u=i*.2-.53
      shape(g,'#c4f6ff',[u,.23,u+.17,.26,u+.07,.66+noise(x+i)*.76])
    }
    line(g,ink,.075,[-.35,0,-.35,-.84])
    shape(g,'#ff553b',[-.36,-.87,.21,-.74,-.36,-.55],ink,.035)
    g.restore()
  }
}
function track(g,left,right,bottom,theme,cache){
  const [base,,,,lower,edge,capColour,top]=theme.soil
  if(left<9){
    // The starting grid recedes into the background under the ghosts.
    shape(g,capColour,[-6,.07,-3.8,-.81,5.1,-.81,9,.07])
    for(let i=0;i<8;i++){
      const x=i*.25,y=-i*.1
      shape(g,'#ffffffaa',[-4+x,y,7-x*1.35,y,6.85-x*1.35,y-.05,-3.9+x,y-.05])
      shape(g,'#557593',[x-.3,y,x+.05,y,x+.3,y-.1,x-.05,y-.1])
    }
  }
  const gaps=theme===landscapes.alpine?crevasses.filter(gap=>gap.start<right+1&&gap.end>left-1):[]
  if(gaps.length){
    g.save();g.beginPath();g.rect(left-2,-60,right-left+4,bottom+62)
    for(const {start,end} of gaps)g.rect(start,-60,end-start,bottom+62)
    g.clip('evenodd')
  }
  const ridge=[]
  for(let i=Math.floor(left*8)-2;i<right*8+3;i++){
    const u=i/8
    ridge.push(u,-ground(u))
  }
  const thickness=[]
  for(let i=0;i<ridge.length;i+=2)thickness.push(theme===landscapes.city?1:.83+noise(ridge[i]*8)*.28)
  const cap=depth=>ridge.map((v,i)=>i%2?v+depth*thickness[i>>1]:v)
  shape(g,base,[...ridge,right+1,bottom+1,left-1,bottom+1])
  g.save();g.clip()
  paintSubsoil(g,left,right,theme,cache)
  line(g,lower,.45,cap(.39))
  line(g,edge,.38,cap(.26))
  line(g,capColour,.29,cap(.15))
  line(g,top,.21,ridge)
  g.restore()
  line(g,theme.rim,.035,ridge)
  for(const r of jumps){
    if(r.end<left||r.x>right)continue
    ramp(g,r,theme)
  }
  for(const o of obstacles){
    if(o.x<left-o.width||o.x>right+o.width)continue
    const {x,width,height}=o
    g.save();g.translate(x,-ground(x));g.scale(width,height)
    if(o.type==='log'){
      shape(g,'#86442c',[-.46,-.79,.1,-.97,.45,-.75,.39,0,-.36,0],ink,.05)
      line(g,'#cd7741',.06,[-.39,-.25,.04,-.33,.24,-.25])
      circle(g,.09,-.46,.425,'#f89845','#482a28',.085)
      circle(g,.09,-.46,.265,'#f8cb6d','#a05d34',.055)
      circle(g,.09,-.46,.14,'#de733b')
      line(g,ink,.04,[.11,-.39,.24,-.28,.38,-.16])
      if(theme===landscapes.alpine)shape(g,'#f1ffff',[-.52,-.72,-.34,-.95,.07,-1,.4,-.79,.16,-.81,-.15,-.72])
    }else{
      shape(g,'#45506b',[-.5,0,-.4,-.68,-.08,-1,.32,-.78,.5,0],ink,.045)
      shape(g,'#69839c',[-.46,-.05,-.36,-.57,.05,-.9,.2,-.44,-.16,-.27])
      shape(g,theme===landscapes.alpine?'#e6f5fa':'#a7acb3',[-.44,-.54,-.22,-.92,.1,-1,.33,-.74,.23,-.5,-.05,-.68,-.21,-.51])
      line(g,'#ffc251',.09,[-.13,-.11,.03,-.33,.16,-.11])
    }
    g.restore()
  }
  if(gaps.length){
    g.restore()
    for(const gap of gaps)fracture(g,gap,bottom)
  }
}
function finishGate(g){
  const h=4.7
  g.save();g.translate(LENGTH,-ground(LENGTH))
  line(g,'#17243b',.1,[0,0,0,-h])
  for(let k=0;k<5;k++)line(g,'#e0f0f9',.058,[0,-.22-k*.48,0,-.43-k*.48])
  for(let i=0;i<8;i++)for(let j=0;j<4;j++){
    g.fillStyle=(i+j)%2?ink:'#f7ffff'
    g.fillRect(i*.3,-h+j*.3,.305,.305)
  }
  barrier(g,-.18,-h+1.25,2.77,0)
  line(g,ink,.1,[2.4,-h,2.4,-ground(LENGTH+2.4)+ground(LENGTH)])
  g.restore()
}
function direction(g,x){
  g.save();g.translate(x,-ground(x))
  line(g,ink,.105,[0,0,0,-1.17])
  line(g,'#88a4b9',.04,[-.02,0,-.02,-1.17])
  shape(g,'#ffda45',[-.62,-1.42,-.54,-1.5,.54,-1.5,.62,-1.42,.62,-.9,.54,-.82,-.54,-.82,-.62,-.9],ink,.06)
  shape(g,'#ffa024',[-.59,-.98,.59,-1.17,.59,-.91,.54,-.85,-.54,-.85,-.59,-.91])
  line(g,'#fff3a7',.037,[-.52,-1.45,.52,-1.45])
  for(const a of [-.48,-.14,.2])shape(g,ink,[a,-1.37,a+.13,-1.37,a+.31,-1.16,a+.13,-.95,a,-.95,a+.16,-1.16])
  g.restore()
}

function cavern(g,theme){
  const {start:a,end:b,roof}=tunnel
  const [stone,dark,mid,light,,rim]=theme.soil,y=-roof
  g.save();g.translate(a,y)
  const w=b-a
  g.fillStyle=fade(g,0,13,ink,dark,mid)
  g.fillRect(0,0,w,14)
  const ridge=[0,-1,1.3,-2.62,3.8,-3.15,5.4,-4.75,8.5,-4.22,10,-4.46,13.8,-3.14,w,-1.15]
  shape(g,mid,[...ridge,w,0,0,0])
  for(let j=2;j<ridge.length;j+=2){
    const x=ridge[j-2],h=ridge[j-1],v=ridge[j],k=ridge[j+1]
    shape(g,light,[x,h,v,k,x+.23,h*.57])
    shape(g,dark,[x+.23,h*.57,v,k,v-.35,-.4,x,-.4])
  }
  line(g,rim,.14,ridge)
  for(let i=0;i<w;i+=2){
    const h=3+noise(i)*8
    shape(g,stone,[i,0,i+2,0,i+1.6,h*.68,i+.5,h])
    shape(g,ink,[i,0,i+1,0,i+.5,h])
    const u=i+1
    shape(g,fade(g,.1,6,'#ffd26255','#ffd26200'),[u-.26,0,u+.26,0,u+1.6,6,u-1.6,6])
    line(g,'#fff6b8',.13,[u-.28,0,u+.28,0])
  }
  line(g,rim,.11,[0,-1.04,w,-1.04])
  g.fillStyle=stone;g.fillRect(0,-1,w,.7)
  barrier(g,0,-.31,w,0)
  for(const x of [.65,w-.65])shape(g,'#ffb32f',[x-.42,-.9,x,-.62,x+.42,-.9,x+.42,-.66,x,-.37,x-.42,-.66])
  g.restore()
}
function landingZone(g,time){
  const {start,end,margin}=target
  for(let x=start-margin;x<end+margin;x++){
    const y=-ground(x),v=-ground(x+1),hit=between(x,target)
    shape(g,hit?'#08625b':'#733838',[x,y,x+1,v,x+1,v+.45,x,y+.45])
    line(g,hit?mint:'#ff7254',.105,[x,y,x+1,v])
    if(hit)line(g,mint,.07,[x+.32,y+.18,x+.5,y+.33,x+.68,y+.18])
    else for(let j=0;j<6;j++){
      const u=x+noise(x*6+j)
      circle(g,u,-ground(u)+noise(j)*.38,.05+noise(j-x)*.065,j%2?'#ee8149':'#b55837')
    }
  }
  for(const x of [start,end])pennant(g,x,1.72,time,true,'target')
}
function features(g,left,right,t,p,theme,motion){
  if(left<water.end&&right>water.start)ford(g,motion,theme)
  if(left<target.end+target.margin&&right>target.start-target.margin)landingZone(g,motion)
  const alpine=theme===landscapes.alpine
  const [dust,spray]=theme.spray
  for(const x of iceFields){
    if(x>right||x+16<left)continue
    for(let u=x;u<x+16;u++){
      const y=-ground(u)
      shape(g,'#64d6ff',[u,y,u+1,-ground(u+1),u+1,y+.23,u,y+.23])
      shape(g,snow,[u,y+.13,u+.68,y+.02,u+.94,y+.02,u+.3,y+.13])
    }
  }
  for(const start of deepSnow){
    if(start>right||start+7<left)continue
    for(let x=start;x<start+7;x++){
      const y=-ground(x),v=-ground(x+1)
      if(alpine)line(g,'#98c6de',.2,[x,y,x+.4,y-noise(x)*.2,x+1,v])
      else{
        shape(g,theme.soil[4],[x,y,x+.3,y-noise(x)*.15,x+.65,v-.03,x+1,v,x+1,v+.17,x,y+.17])
        for(let i=0;i<5;i++){
          const u=x+noise(x*5+i)
          circle(g,u,-ground(u)+noise(2*x+i)*.14,.02+noise(x+i)*.04,theme.soil[6])
        }
      }
    }
  }
  for(const b of bridges){
    if(b.start>right||b.end<left)continue
    for(let x=Math.max(b.start,Math.floor(left));x<Math.min(right,b.end);x++){
      const y=-ground(x),v=-ground(x+1)
      const breaking=p.snowTime>.35&&Math.abs(x-p.x)<3
      shape(g,alpine?'#629dc4':theme.soil[4],[x,y,x+1,v,x+1,v+.24,x,y+.31],ink,.025)
      shape(g,alpine?snow:theme.soil[6],[x,y,x+.95,v,x+.88,v+.15,x+.09,y+.19])
      line(g,breaking?'#ff5257':ink,.035,[x+.3,y,x+.55,y+.12,x+.4,y+.26])
      if(breaking&&p.snowTime>=1.15){
        const d=(p.snowTime-1.15)*2
        shape(g,spray,[x,y+d,x+.8,v+d,x+.4,v+d+.45])
      }
    }
  }
  for(const lip of springs){
    if(lip<left-1||lip>right+1)continue
    const y=-ground(lip)
    line(g,mint,.09,[lip-.8,y+1,lip,y+.92,lip-.8,y+.77,lip,y+.58,lip-.8,y+.5,lip,y])
    line(g,mint,.18,[lip-.85,y+.44,lip,y])
  }
  for(const origin of snowballs){
    const x=ballX(origin,t)
    if(x<left-1||x>right+1)continue
    g.save();g.translate(x,-ground(x)-.71);g.rotate(-t*6.66)
    circle(g,0,0,.7,alpine?ice:'#51576a',ink,.055)
    shape(g,alpine?snow:'#adb3b5',[-.6,0,-.4,-.46,.22,-.62,.61,-.12,.28,-.22,.19,.3,-.42,.48])
    shape(g,steel,[-.4,-.3,-.1,-.25,-.2,.06])
    g.restore()
  }
  const wind=gust(p.x,t)
  if(Math.abs(wind)>1)for(let i=0;i<14;i++){
    const x=left+((noise(i)+t*wind*.13)%1+1)%1*(right-left),y=-p.y+noise(i+4)*7-5
    line(g,'#ffffffaa',.034,[x,y,x+wind*.48,y-.04])
  }
}

// Bike-local units are centimetres, with the origin between the axles.
const wheel=RADIUS*100,half=WHEELBASE*50
// Snow light on the upper planes, blue reflected light underneath.
const vermilion='#fa603b'
const deep='#13263d',steel='#476582',ice='#a6cee2',snow='#f4fbfc'
function tyre(g,x,turn,reflection){
  g.save();g.translate(x,0)
  g.save();g.rotate(turn)
  // Open spokes let the snow and the moving tree line show through.
  for(let i=0;i<6;i++){
    line(g,steel,1.55,[-26,-3,26,3])
    g.rotate(Math.PI/6)
  }
  circle(g,0,0,wheel-7,null,deep,8)
  g.lineCap='butt';g.setLineDash([6,3])
  circle(g,0,0,wheel-2,null,deep,4)
  g.setLineDash([])
  g.restore()
  circle(g,0,0,wheel-10,null,steel,3)
  g.beginPath();g.arc(0,0,wheel-10,-2.8,-.4)
  g.strokeStyle=reflection;g.lineWidth=2.3;g.stroke()
  circle(g,0,0,11,steel,deep,2)
  shape(g,ice,[-10,-2,-6,-9,4,-10,10,-4,1,-6])
  circle(g,0,0,6,deep)
  g.restore()
}

// Draw tapered clothing between moving joints. Width stays constant as
// the riding position changes, with the gloves and boots fixed to the bike.
function segment(g,x,y,u,v){
  g.save();g.translate(x,y);g.rotate(Math.atan2(v-y,u-x))
  g.scale(Math.hypot(u-x,v-y)/40,1)
}
function helmet(g,paint,reflection){
  // Shell, snow-lit crown and the cutout below the peak.
  shape(g,deep,[-22,-4,-18,-14,-9,-21,6,-22,17,-17,22,-9,16,3,26,6,24,15,12,20,1,13,-12,14,-20,8])
  shape(g,paint,[-21,-4,-16,-14,-8,-19,6,-20,17,-15,20,-10,0,-6,-9,11,-18,6])
  shape(g,snow,[-21,-4,-16,-15,-9,-20,6,-21,17,-15,3,-17,-5,-11,-9,-13])
  shape(g,'#263f666e',[-19,2,-5,-6,-9,11,-18,6])
  shape(g,deep,[-21,-1,1,-8,3,3,-19,6])
  shape(g,ice,[-21,0,-4,-4,-7,-1,-20,3])
  shape(g,'#ea872e',[2,-6,20,-9,17,0,10,5,4,3])
  shape(g,'#ffd978',[2,-6,20,-9,18,-5,4,1])
  shape(g,reflection,[3,-6,19,-9,15,-6,10,-5,6,0])
  shape(g,paint,[0,3,11,7,26,4,23,14,13,18,4,12])
  shape(g,snow,[0,3,11,7,26,4,24,8,11,11])
  shape(g,deep,[13,13,21,10,20,13,14,15])
  shape(g,deep,[-5,-8,11,-15,32,-17,35,-13,15,-11,2,-6])
  shape(g,snow,[-5,-8,11,-16,32,-17,16,-14])
}
function rider(g,p,paint,trim,delta,time,fall,reflection){
  const speed=clamp(Math.abs(p.vx)/18),turn=clamp(p.spin/6,-1,1)
  const spring=p.grounded?speed*(Math.sin(time*28)+Math.cos(time*18))*1.65:-5
  const crouch=p.grounded?0:clamp(-p.vy/13,-.65,1)
  const lean=-turn*16+crouch*6
  const hx=-35+lean*.48,hy=-65+delta+spring*1.35+crouch*4
  const sx=-3+lean+speed*5,sy=hy-40+speed*6
  const ex=sx-5+lean*.13,ey=sy+27
  const kx=10+lean*.16,ky=-49+delta+spring*.7
  const grip=-78+delta
  g.save()
  if(fall){
    g.translate(125*fall,-65+66*fall-94*Math.sin(fall*Math.PI))
    g.rotate(fall*7.7)
    g.translate(0,65)
  }
  // Far sleeve, collar and wind jacket.
  shape(g,deep,[sx,sy-7,sx+13,sy-4,18,grip-10,43,grip-6,43,grip+4,13,grip+1,sx,sy+11])
  shape(g,steel,[sx+8,sy-4,sx+13,sy-4,18,grip-10,35,grip-7,16,grip-6])
  segment(g,hx,hy,sx,sy)
  shape(g,deep,[-6,-15,11,-20,31,-22,44,-14,48,1,40,13,12,15,3,19,-6,12])
  shape(g,paint,[-4,-14,13,-19,30,-21,41,-14,40,8,8,14,1,9])
  shape(g,'#142d5466',[-4,-14,12,-5,32,-9,38,10,8,14,1,9])
  shape(g,snow,[4,-16,9,-18,19,-7,17,4,15,-4])
  shape(g,'#fff3d3',[9,-18,29,-21,35,-18,22,-16,16,-12])
  shape(g,deep,[29,-21,38,-23,48,-17,43,-5,37,-11])
  shape(g,trim,[32,-21,38,-22,45,-17,38,-18])
  g.restore()
  // Riding trousers, knee pad and buckled boot.
  segment(g,hx,hy,kx,ky)
  shape(g,deep,[-11,-3,-7,-12,8,-14,36,-11,44,-7,46,3,39,12,11,14,-6,11,-11,6])
  shape(g,'#29537a',[-10,-2,-6,-11,8,-13,34,-10,23,0,3,5,-7,4])
  shape(g,trim,[-6,-11,9,-13,29,-10,14,-7])
  shape(g,ice,[5,-1,18,-6,32,-6,22,-2])
  g.restore()
  segment(g,kx,ky,-10,-11+delta)
  shape(g,deep,[-6,-10,6,-12,22,-9,38,-8,42,8,20,10,2,12,-7,6])
  shape(g,ice,[8,-10,22,-8,31,-6,33,6,13,8])
  shape(g,snow,[8,-10,22,-8,31,-6,23,-2,15,-1])
  shape(g,steel,[16,-3,20,8,16,8])
  shape(g,steel,[-8,-5,-4,-10,5,-10,10,-4,6,6,-2,7,-8,3])
  shape(g,paint,[-8,-5,-4,-10,5,-10,0,-6])
  g.restore()
  g.save();g.translate(-10,-11+delta)
  shape(g,deep,[-10,-3,-4,-10,7,-8,12,-3,23,1,23,6,16,9,-11,7])
  shape(g,steel,[-6,-4,3,-6,9,0,19,1,14,4,1,3])
  shape(g,ice,[-11,5,22,6,16,8,-11,7])
  g.restore()
  g.save();g.translate(sx+12,sy-21);g.rotate(.05+turn*.28)
  helmet(g,paint,reflection)
  g.restore()
  segment(g,sx,sy,ex,ey)
  shape(g,deep,[-12,-5,-4,-12,12,-12,44,-8,48,4,35,11,7,13,-9,9])
  shape(g,paint,[-11,-4,-3,-11,11,-11,36,-6,38,7,10,11,-8,7])
  shape(g,'#142d5466',[-3,-11,11,-11,36,-6,38,4,24,2])
  shape(g,snow,[-10,1,-6,-8,4,-11,1,-5,1,9,-8,7])
  shape(g,trim,[22,10,30,-7,35,-6,30,9])
  g.restore()
  segment(g,ex,ey,35,grip)
  shape(g,deep,[-6,-7,9,-9,31,-6,36,-9,43,-7,46,0,42,6,34,7,26,5,2,9,-6,5])
  shape(g,steel,[-6,-7,9,-9,29,-6,14,-2,1,-2])
  shape(g,snow,[-5,-7,9,-9,21,-7,3,-5])
  shape(g,paint,[32,-6,36,-9,43,-7,45,-2,39,-4,35,0])
  g.restore()
  g.restore()
}
function motorcycle(g,p,time,colour,focus,theme,compression=0){
  const reflection=theme?.sun||snow
  const paint=focus?vermilion:colour,trim=focus?colour:snow
  const turn=p.x/RADIUS
  const delta=p.grounded?Math.sin(p.x*3.2)*2+compression*9:-3
  const fall=p.crash?clamp((recovery-p.crash)/.58):0
  g.save()
  if(fall){g.translate(-20*fall,-60*Math.sin(fall*Math.PI)-36*fall);g.rotate(-fall*2.85)}
  tyre(g,-half,turn,reflection);tyre(g,half,turn,reflection)
  // Chain and swingarm pivot about the rear axle as the suspension moves.
  line(g,deep,2,[-half,-10,-15,-19+delta,-12,-4+delta,-half,10])
  shape(g,deep,[-half-3,-4,-15,-18+delta,-7,-4+delta,-half,5])
  shape(g,ice,[-half,-3,-16,-16+delta,-23,-10+delta,-half,1])
  circle(g,-half,0,5,deep)
  circle(g,-half,0,2.7,ice)
  g.save();g.translate(0,delta)
  // Cradle, cylinder, expansion chamber and high-mounted silencer.
  shape(g,deep,[-76,-48,42,-58,30,-20,22,-1,-9,2,-52,-39])
  shape(g,steel,[-48,-40,-16,-36,-14,-13,-23,-15])
  shape(g,ice,[-46,-39,-19,-36,-31,-32,-20,-16])
  shape(g,deep,[-36,-31,-22,-32,-25,-22])
  shape(g,steel,[10,-35,31,-43,26,-22,13,-13])
  line(g,'#cb7341',6,[-44,-40,-16,-14,-5,-3,19,-6,32,-17,29,-24,18,-28])
  shape(g,'#ffcc7b',[17,-28,30,-26,34,-18,29,-21])
  circle(g,8,-14,12,steel,deep,2)
  circle(g,8,-14,7,deep)
  shape(g,deep,[-98,-57,-60,-51,-43,-36,-67,-38,-94,-46])
  shape(g,steel,[-94,-55,-64,-49,-53,-40,-70,-42,-90,-47])
  shape(g,ice,[-94,-55,-64,-49,-60,-46,-92,-51])
  // Seat and side panels share the helmet's sunlit ridge and cool shadows.
  shape(g,deep,[-110,-66,-69,-63,-38,-57,0,-58,33,-66,46,-46,26,-24,8,-37,-27,-42,-51,-33,-65,-37,-77,-51])
  shape(g,paint,[-110,-66,-73,-62,-41,-52,-21,-48,-54,-35,-74,-53])
  shape(g,snow,[-110,-66,-73,-62,-51,-55,-71,-59])
  shape(g,snow,[-75,-54,-25,-46,-50,-34,-62,-39])
  shape(g,ice,[-75,-54,-50,-43,-25,-46,-50,-34])
  shape(g,trim,[-84,-55,-49,-50,-30,-44,-60,-48])
  shape(g,paint,[-7,-51,32,-64,45,-47,27,-26,13,-40])
  shape(g,'#142d5466',[13,-40,44,-49,27,-26])
  shape(g,snow,[-7,-51,32,-64,38,-58,26,-59])
  shape(g,trim,[10,-47,39,-55,23,-42,27,-47])
  // Fork guards and front fender.
  shape(g,deep,[30,-76,43,-76,half+5,-delta,half-5,3-delta])
  shape(g,'#e89b35',[33,-75,42,-74,62,-31,54,-32])
  shape(g,'#ffe095',[33,-75,37,-73,56,-36,52,-38])
  shape(g,ice,[53,-37,64,-32,half+3,-delta,half-4,-delta])
  shape(g,reflection,[53,-37,61,-33,half-4,-delta])
  circle(g,half,-delta,5,deep)
  circle(g,half,-delta,2.6,ice)
  shape(g,deep,[39,-48,71,-55,104,-50,115,-40,80,-44,50,-38])
  shape(g,paint,[39,-48,71,-55,104,-50,114,-42,78,-47,50,-41])
  shape(g,snow,[52,-50,71,-55,104,-50,78,-51])
  shape(g,'#142d5466',[39,-48,78,-47,50,-41])
  line(g,deep,4,[33,-78,46,-77,56,-83])
  shape(g,deep,[40,-75,55,-78,65,-53,51,-49])
  shape(g,snow,[42,-74,54,-77,62,-54,51,-53])
  shape(g,ice,[42,-74,54,-62,62,-54,51,-53])
  shape(g,paint,[45,-72,55,-74,57,-70,48,-68])
  g.restore();g.restore()
  rider(g,p,paint,trim,delta,time,fall,reflection)
}

function ribbon(g,points,colour){
  if(points.length<3)return
  const p=[]
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i],v=i/points.length
    p.push(x,y-v*.095)
  }
  for(let i=points.length-1;i>=0;i--){
    const [x,y]=points[i]
    p.push(x,y+i/points.length*.09)
  }
  shape(g,colour,p)
  const [x,y]=points.at(-1)
  g.save();g.translate(0,-.045);g.scale(1,.4)
  circle(g,x,y/.4,.21,'#fff6bb')
  g.restore()
}
function impact(g,r,age){
  if(age<0||age>=.14)return
  const roof=r.crashCause==='ceiling'
  const x=roof?clamp(r.x,tunnel.start,tunnel.end):r.x
  const y=roof?-tunnel.roof:-r.y
  g.save()
  g.globalAlpha*=1-age/.14
  for(let i=0;i<4;i++){
    const a=(i+.5)*Math.PI/4,u=Math.cos(a),v=Math.sin(a)*(roof?1:-1)
    const d=.12+age*5
    line(g,i%2?'#ff8b1e':'#ffed99',.075,[x+d*u,y+d*v,x+(d+.29)*u,y+(d+.29)*v])
  }
  g.restore()
}
function finishBurst(g,r,age){
  if(age<0||age>=.66)return
  for(let i=0;i<10;i++){
    const u=r.x+(noise(i)-.44)*age*8,v=-r.y-age*(noise(i+9)*9-age*9.5)
    line(g,i%3?mint:'#fff',.055,[u,v,u+noise(i)*.15,v-.08])
  }
}
function drawTurns(g,badge,x,y){
  const accent=badge.landed?mint:'#ffdc80'
  const fg=badge.landed?ink:accent
  g.save()
  g.translate(x,y)
  circle(g,0,0,17,badge.landed?mint:ink,ink,2)
  g.save()
  if(badge.back)g.scale(-1,1)
  g.beginPath()
  g.arc(0,0,12,-.72,Math.PI*1.5)
  g.strokeStyle=fg;g.lineWidth=2;g.stroke()
  shape(g,fg,[-1,-16,6,-12,-1,-8])
  g.restore()
  g.font='800 16px "Barlow Condensed",sans-serif'
  g.textAlign='center';g.textBaseline='middle'
  g.fillStyle=fg;g.fillText(badge.count,0,1)
  g.restore()
}
function spray(g,p,t,theme){
  const u=p.x-Math.cos(p.angle)*WHEELBASE*.5
  if(between(p.x,water))return splash(g,p,t,theme)
  const y=-ground(u)
  for(let i=0;i<32;i++){
    const age=(noise(i)+t*(1.9+noise(i+2)))%1
    const a=age*(noise(i-13)+.6)
    const x=u-a*p.vx*.12,v=y-a*(1.4+noise(i)*.95)+2.4*a*a
    if(v>-ground(x))continue
    line(g,theme.spray[i%2],.05+noise(i-7)*.07,[x,v,x-.18*age,v+.033])
  }
}
// The projected shadow follows the trail even when the bike rotates in the air.
function bikeShadow(g,r){
  const floor=-ground(r.x)
  const clearance=Math.max(0,r.y+floor-RADIUS)
  const strength=1/(1+clearance*.36)
  const slope=Math.atan((ground(r.x-.42)-ground(r.x+.42))/.84)
  g.save()
  g.globalAlpha*=strength
  g.beginPath()
  g.ellipse(r.x,floor+.015,.66+.35*strength,.16-.06*strength,slope,0,tau)
  g.fillStyle='#10162a62';g.fill()
  if(r.grounded&&!r.crash){
    const dx=WHEELBASE*.5*Math.cos(r.angle),dy=WHEELBASE*.5*Math.sin(r.angle)
    for(const side of [-1,1]){
      const x=r.x+side*dx,y=-ground(x)
      if(r.y+side*dy+y-RADIUS>=.1)continue
      g.beginPath();g.ellipse(x,y,.205,.048,slope,0,tau)
      g.fillStyle='#0c1026ac';g.fill()
    }
  }
  g.restore()
}
function riderMarker(g,x,y,colour){
  shape(g,colour,[x-9,y-3,x+9,y-3,x,y+8],ink,2)
}
function nameTag(g,name,x,y,colour,focus,rank,count=0,small=false,flash=0){
  g.save();g.translate(x,y)
  if(small)g.scale(.81,.81)
  const white='#f6fdff',extra=count?30:0
  g.font='800 '+(focus?21:18)+'px "Barlow Condensed",sans-serif'
  g.textAlign='center';g.textBaseline='middle'
  let label=name.toUpperCase()
  const badge=rank?31:0
  const width=name?Math.min(140,Math.max(47,g.measureText(label).width+14)+badge+extra):35
  const w=width/2
  shape(g,ink,[-10,12,10,12,0,24])
  shape(g,colour,[-6,14,6,14,0,20])
  g.transform(1,0,-.2,1,0,0)
  shape(g,focus?white:ink,[-w,-15,w,-15,w,15,-w,15],ink,1.7)
  if(rank){
    const right=name?badge-w:w
    g.fillStyle=colour;g.fillRect(-w,-15,right+w,30)
    shape(g,'#07142730',[-w,14,right,4,right,14])
    g.fillStyle=ink;g.fillText(rank,(right-w)/2,-1,26)
  }
  g.fillStyle=focus?ink:white
  if(name){
    const available=width-badge-extra-8
    const measured=g.measureText(label).width
    if(measured>available*1.25){
      const letters=Array.from(label)
      label=letters.slice(0,Math.max(2,Math.floor(letters.length*available/measured)-1)).join('')+'…'
    }
    g.fillText(label,(badge-extra)/2,-1,available)
  }
  if(count)g.fillText('+'+count,w-16,-1,25)
  g.fillStyle=colour;g.fillRect(-w,12,width,3)
  if(flash>0){
    g.beginPath();g.rect(-w,-15,width,30);g.clip()
    g.fillStyle='#ffffff88';g.fillRect(w-flash*(width+14),-15,14,30)
  }
  g.restore()
}

// A single cached strip shows all possible landscapes without revealing the draw.
function randomPreview(width,height){
  const strip=document.createElement('canvas')
  strip.width=width;strip.height=height
  const ctx=strip.getContext('2d')
  const themes=Object.values(landscapes),w=width/themes.length
  themes.forEach((theme,i)=>{
    const layers=[0,1,2].map(n=>panorama(n,theme,.4))
    ctx.save()
    ctx.translate(i*w,-24)
    ctx.beginPath();ctx.rect(0,24,w,height);ctx.clip()
    backdrop(ctx,layers,w,300,0,0,0,theme)
    if(i){ctx.fillStyle=ink;ctx.fillRect(0,24,4,height)}
    ctx.restore()
  })
  return strip
}

export function createScene(canvas){
  const g=canvas.getContext('2d',{alpha:false})
  const terrain={paths:new Map()}
  let layers,theme,strip,randomDesign
  function setDesign(id,preview){
    randomDesign=id==='random'
    if(randomDesign){
      strip??=randomPreview(preview.width,preview.height)
      const ctx=preview.getContext('2d')
      ctx.resetTransform()
      ctx.drawImage(strip,0,0)
      return
    }
    const next=landscapes[id]||landscapes.alpine
    if(next!==theme){
      theme=next
      layers=[0,1,2].map(i=>panorama(i,theme))
    }
    if(preview){
      const ctx=preview.getContext('2d')
      // Crop the sky and foreground to frame the landmarks on a wide card.
      ctx.setTransform(1,0,0,1,0,-36)
      backdrop(ctx,layers,preview.width,340,0,0,0,theme)
    }
  }
  // A fixed section of the real track. Never advance the race camera or its traces.
  function previewRace(view,accent,ownName){
    const ctx=view.getContext('2d'),pref=globalThis.lcPersonal||{}
    const w=600,h=168,x=16,base=137,z=46*100/(pref.camera||100)
    ctx.setTransform(view.width/w,0,0,view.height/h,0,0)
    ctx.lineJoin=ctx.lineCap='round'
    if(randomDesign)ctx.drawImage(strip,0,0,w,h)
    else backdrop(ctx,layers,w,h,x,0,0,theme)
    ctx.save()
    ctx.translate(w/2-x*z,base);ctx.scale(z,z)
    track(ctx,x-w/2/z,x+w/2/z,(h-base)/z,randomDesign?landscapes.alpine:theme,terrain)
    ctx.restore()
    for(const own of [false,true]){
      const r=createRider({id:own?'self':'bot'})
      r.x=x+(own?-2.45:2.45)
      const colour=own?accent||mint:riderColor(r.id,'self')
      const px=w/2+(r.x-x)*z,py=base-r.y*z
      ctx.save()
      ctx.translate(w/2-x*z,base);ctx.scale(z,z)
      if(!own)ctx.globalAlpha=.46*(pref.opacity??100)/100
      bikeShadow(ctx,r)
      ctx.translate(r.x,-r.y)
      ctx.scale(.01,.01)
      motorcycle(ctx,r,0,colour,own&&pref.mark!==false,randomDesign?null:theme)
      ctx.restore()
      const top=Math.max(17,py-1.66*z-28)
      if(pref.names!==false)nameTag(ctx,own?ownName:'Bot',px,top,colour,own,own?2:1)
      else if(own&&pref.mark)riderMarker(ctx,px,top,colour)
    }
  }
  const traces=new Map()
  let previous=0,z=0,vertical=0,current=null,compactUntil=0
  function reset(){
    traces.clear();previous=z=vertical=compactUntil=0;current=null
  }
  function draw(riders,focusId,timeMs,raceTime,cut,photo=false,sudden=false,local=true,threat=null){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const dpr=Math.min(window.devicePixelRatio||1,2,Math.max(1,1920/w))
    const pw=Math.round(w*dpr),ph=Math.round(h*dpr)
    if(canvas.width!==pw||canvas.height!==ph){
      canvas.width=pw;canvas.height=ph;z=0
    }
    const p=riders.find(a=>a.id===focusId)||riders[0]
    const t=timeMs/1000
    g.setTransform(pw/w,0,0,ph/h,0,0)
    g.lineJoin=g.lineCap='round'
    if(!theme)setDesign('alpine')
    if(!p){backdrop(g,layers,w,h,0,0,t,theme);return}
    const dt=clamp(t-previous,0,.2)
    const restart=!previous||!z||current!==p.id||p.feedback==='respawn'&&traces.get(p.id)?.event!==p.event
    previous=t;current=p.id
    const clock=raceTime??p.elapsed
    const air=Math.max(0,p.y-ground(p.x)-RADIUS)
    const reduced=globalThis.LANcadeMotion?.matches
    const age=clock-p.landedAt
    const landing=!reduced&&!photo&&p.grounded&&!p.crash&&p.finish==null&&p.landing&&age>=0&&age<.18
    const compression=landing?Math.min(age/.06,(.18-age)/.12):0
    const punch=p.landing==='perfect'?compression:0
    const speed=clamp(Math.abs(p.vx)/22)
    const pref=globalThis.lcPersonal||{}
    const scale=photo?Math.min(w/9,h/6):Math.min(w/((w<h?7.4:14)+speed*(w<h?2:6)+air*.5),h/(7.3+speed*1.35+air*1.2))*100/(pref.camera||100)
    const tilt=clamp((ground(p.x+5)-p.y+RADIUS)*.034,h<430?-.19:-.31,h<430?.04:.15)
    // Keep the horizon stable over bumps and pull out on bigger jumps.
    const blend=restart?1:1-Math.exp(-dt*8)
    z+=(scale-z)*blend;vertical+=(tilt-vertical)*blend
    const danger=threat?clamp(1-threat.distance/26):0
    const shake=threat&&!reduced?clamp(1-threat.distance/10)*Math.min(3,h*.006):0
    const px=w*((photo?.48:w<h?.32:.284)+danger*.12)+punch*9+shake*Math.sin(t*53)
    const py=h*(.62+vertical)+punch*5+shake*Math.sin(t*74),offset=py+p.y*z
    const left=p.x-px/z,right=p.x+(w-px)/z,bottom=(h-offset)/z
    backdrop(g,layers,w,h,p.x,p.y,t,theme)
    g.save();g.translate(px-p.x*z,offset);g.scale(z,z)
    const motion=reduced?0:t
    stadium(g,left,right,motion)
    if(sudden&&left<startMark+1.7&&right>startMark-.12)pennant(g,startMark,2.18,motion,true,'start')
    for(const x of checkpoints)if(x>left-2&&x<right+2){
      pennant(g,x-1.6,3.1,motion,p.checkpoint>=x)
      if(x===cut)line(g,'#ff456d',.09,[x,-ground(x),x,-ground(x)-4.5])
    }
    if(right>LENGTH-1)finishGate(g)
    for(const r of jumps){
      if(r.x-5<right&&r.x-5>left-1)direction(g,r.x-5)
    }
    if(left<tunnel.end&&right>tunnel.start)cavern(g,theme)
    track(g,left,right,bottom,theme,terrain)
    if(photo)line(g,'#ffe97b',.028,[LENGTH,-ground(LENGTH)+.15,LENGTH,-ground(LENGTH)-4])
    features(g,left,right,clock,p,theme,motion)
    if(threat&&threat.age==null){
      g.save();g.setTransform(pw/w,0,0,ph/h,0,0)
      drawDisaster(g,threat,w,h,px,z,offset,p.x,motion,reduced)
      g.restore()
    }
    // Keep virtual offsets and labels away from the actual clearance and flags.
    const reserved=[]
    function reserve(a,b,top,base){
      reserved.push({left:px+(a-p.x)*z,right:px+(b-p.x)*z,top:offset-top*z,bottom:offset-base*z})
    }
    if(right>=tunnel.start&&left<=tunnel.end)reserve(tunnel.start,tunnel.end,tunnel.roof+1,tunnel.roof-.15)
    for(const x of [target.start,target.end]){
      if(right>=x&&left<=x+1)reserve(x-.1,x+1,ground(x)+1.8,ground(x))
    }
    const blocked=(x,y)=>reserved.find(o=>x+75>=o.left&&x-75<=o.right&&y+24>=o.top&&y-16<=o.bottom)
    if(reserved.some(o=>o.left<=px+Math.max(4*z,150)&&o.right>=px-2*z))compactUntil=t+.12
    const compact=t<compactUntil
    const visible=[],pack=[]
    for(const r of riders){
      if(r===p||r.x<left-2||r.x>right+2)continue
      const gap=Math.hypot(p.x-r.x,p.y-r.y)
      if(gap<.88&&Math.abs(r.angle-p.angle)<.22&&!p.crash&&!r.crash){
        pack.push(r)
        if(!compact&&pack.length<=3)visible.unshift({r,offset:pack.length*clamp(1-gap/.88)})
      }else if(!visible.some(o=>Math.abs(o.r.x-r.x)<.09&&Math.abs(o.r.y-r.y)<.09&&Math.abs(o.r.angle-r.angle)<.2)){
        visible.push({r})
      }
    }
    const labels=[],large=riders.length>=6,small=w<750||h<460
    visible.push({r:p})
    for(const {r,offset:stagger=0} of visible){
      const focus=r===p,colour=riderColor(r.id,p.id)
      let trace=traces.get(r.id)
      if(!trace||r.x<trace.x-1||t-trace.t>.4)traces.set(r.id,trace={points:[],event:r.event,born:-2})
      trace.x=r.x;trace.t=t
      if(trace.rank&&trace.rank!==r.rank)trace.shift=t
      trace.rank=r.rank
      if(trace.event!==r.event){trace.event=r.event;trace.born=t}
      const angle=r.angle
      g.save()
      if(!focus)g.globalAlpha=(stagger?.55:clamp(Math.abs(p.x-r.x)*.18,.15,.46))*(pref.opacity??100)/100
      if(stagger)g.translate(.6*stagger*clamp((LENGTH-p.x)/12),-.24*stagger)
      bikeShadow(g,r)
      if(!reduced&&Math.abs(r.vx)>6&&!r.crash){
        const x=r.x-Math.cos(angle)*.92-Math.sin(angle)*.48
        const y=-r.y+Math.sin(angle)*.92-Math.cos(angle)*.48
        if(trace.points.at(-1)?.[2]!==t)trace.points.push([x,y,t])
        while(trace.points.length&&trace.points[0][2]<t-(r.grounded?.19:.42))trace.points.shift()
        g.save()
        g.globalAlpha*=.74
        if(focus){
          g.save();g.translate(0,.12)
          ribbon(g,trace.points,r.boost?'#ffb328':r.grounded?theme.spray[1]:vermilion)
          g.restore()
        }
        ribbon(g,trace.points,colour)
        g.restore()
        if(focus&&r.grounded)spray(g,r,t,theme)
      }else trace.points.length=0
      if(focus&&r.crash&&!reduced)impact(g,r,t-trace.born)
      if(focus&&r.feedback==='finish'&&!reduced)finishBurst(g,r,t-trace.born)
      g.translate(r.x,-r.y)
      const settle=r.crash?clamp((recovery-r.crash)/.4):0
      if(r.crash&&r.crashCause==='crevasse'){
        g.translate(0,6*settle*settle)
        g.globalAlpha*=1-settle
      }
      g.rotate(-Math.atan2(Math.sin(angle),Math.cos(angle))*(1-settle));g.scale(.01,.01)
      if(r.boost){
        const ignition=reduced?0:clamp((r.boost-1.19)/.16)
        const tail=-143-ignition*(r.airBoost?82:42)-(reduced?0:12*Math.sin(44*t))
        shape(g,'#ff912a',[-90,-58,tail,-49,-106,-48,-125,-40,-90,-45])
        shape(g,'#fff6a4',[-90,-54,tail*.82,-50,-90,-47])
        if(focus&&ignition)for(let i=0;i<6;i++){
          circle(g,tail-40*noise(i),-50+(noise(i+9)-.5)*22,ignition*3,'#ffdb79')
        }
      }
      if(focus&&landing&&(punch||p.feedback==='trick'))for(const x of [-half,half])for(let i=0;i<5;i++){
        const a=age/.18
        circle(g,x+Math.sign(x)*noise(i)*80*a,34-110*noise(i+8)*a+60*a*a,(1-a)*5,theme.spray[i%2])
      }
      motorcycle(g,r,t,colour,focus&&pref.mark!==false,theme,focus?compression:0)
      g.restore()
      const x=px+(r.x-p.x)*z,y=offset-(r.y+1.66)*z-29
      if(!r.crash&&r.name&&(focus||Math.abs(x-px)>(large?100:112)||Math.abs(y-py+1.66*z+29)>52)&&(!focus||riders.length>1)){
        const badge=large&&!focus&&r.rank
        if(focus||!labels.some(o=>Math.abs(o.x-x)<(badge?48:148)&&Math.abs(o.y-y)<42))
          labels.push({name:badge?'':r.name,rank:r.rank,x,y,colour,focus,flash:reduced?0:1-(t-(trace.shift??-1))/.25})
      }
    }
    if(p.grounded&&!p.crash&&between(p.x,water))wake(g,p,motion,theme)
    g.restore()
    if(pack.length&&!compact&&!large){
      const lead=pack[Math.min(pack.length,3)-1]
      const name=pack.length===1?lead.name:'+'+pack.length
      labels.push({name,x:px+Math.max(84,z*.6*Math.min(3,pack.length)),y:py-2.22*z-21,
        colour:riderColor(lead.id,p.id),focus:false})
    }
    // The own name already points at the bike. Keep the pack count clear of it.
    const own=pref.names!==false&&labels.find(label=>label.focus)
    if(own){
      own.x=clamp(own.x,75,w-75)
      if(compact||large)own.count=pack.length
      const overlap=blocked(own.x,own.y)
      if(overlap)own.y=overlap.top-26
      own.y=clamp(own.y,82,h-44)
      if(blocked(own.x,own.y))own.y=py+1.35*z+20
      for(const label of labels){
        const clearance=large?102:label.name.length+own.name.length>12?148:112
        if(label.focus||Math.abs(label.x-own.x)>=clearance||Math.abs(label.y-own.y)>=43)continue
        label.y=own.y>=126?own.y-44:own.y+44
      }
    }else if(pref.mark&&!photo&&!blocked(px,py-1.66*z-21)){
      riderMarker(g,px,py-1.66*z-21,mint)
    }
    if(pref.names!==false)for(const label of labels){
      const edge=label.name?small?61:75:22
      if(label.y<82||label.y>h-44||label.x<edge||label.x>w-edge)continue
      if(!label.focus&&large&&label.x<205&&label.y<181)continue
      if(!blocked(label.x,label.y))nameTag(g,label.name,label.x,label.y,label.colour,label.focus,label.rank,label.count,small,label.flash)
    }
    const turns=local&&!photo&&turnBadge(p,clock)
    if(turns){
      const x=Math.max(21,px-1.75*z-23),y=clamp(py-.4*z,82,h-90)
      drawTurns(g,turns,x,blocked(x,y)?py+1.1*z:y)
    }
    if(threat?.age!=null){
      drawDisaster(g,threat,w,h,px,z,offset,p.x,motion,reduced)
      return
    }
    if(reduced)return
    const rain=theme===landscapes.city
    for(let i=0;i<54;i++){
      const layer=.3+noise(i+89)*.7
      const x=((noise(i)*w-p.x*layer*24-t*11)%w+w)%w
      if(between(p.x+(x-px)/z,tunnel))continue
      const y=(noise(i-4)*h+t*(rain?485:27)*layer+p.y*8+h)%h
      line(g,theme.particle,rain?1:1.1+layer,[x,y,x+speed*8*layer,y-(rain?14:1)])
    }
  }
  return {draw,reset,setDesign,previewRace}
}
