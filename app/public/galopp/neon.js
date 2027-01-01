import {loadRiders,paintRider,picture} from './neon-riders.js'
import {beatPosition, distanceAfter, timeToFence, recovering} from './pace.js'
import {clearsJump,jumpGrade} from './jump.js'
import {silkColor,tile} from './sprites.js'
import {getCourse} from './courses.js'

const gold='#ffdc43', cyan='#53fbff', ink='#0b0c28', pink='#ff52be'
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max))
const tau=Math.PI*2
const rand=i=>((Math.imul(i+3,1597334677)>>>0)%1319)/1319
let circuit
const scenes=new Map()
export async function loadCircuit(){
  ;[circuit]=await Promise.all([picture('circuit'),loadRiders()])
  scenes.set('classic',Promise.resolve(circuit))
}

function path(c,fill,...points){
  c.fillStyle=fill
  c.beginPath()
  c.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.closePath();c.fill()
}
function line(c,color,width,x,y,u,v){
  c.strokeStyle=color;c.lineWidth=width
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}

// Project everything on the same road plane, including the moving lights.
// The camera is 12 metres behind the rider. At 16:9 the horizon, shoulders
// and rider's feet match the perspective of the Neon Circuit concept.
export function camera(w,h,focus){
  const narrow=w<h,top=h*.249,ground=h*(narrow ? .78 : .89)
  const center=w/2,lane=narrow?w*.72:Math.min(w*.55,h*1.11)
  const size=Math.min(ground-top,w*.74)
  const z=d=>12/(12+d-focus.distance)
  const X=(n,k)=>center+n*lane*k
  const Y=k=>top+(ground-top)*k
  return {w,h,top,ground,center,lane,size,z,X,Y}
}

// A repeating 12 m strip of tarmac. The soft shoulders blend into the
// painted banks, while the near surface moves with the player's distance.
function pavement(){
  const c=tile(768,768)
  c.fillStyle='#242843'
  c.fillRect(0,0,768,768)
  let seed=8307
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
  for(let i=0;i<68000;i++){
    c.fillStyle=i%2?'#7883b41e':'#070a251e'
    c.fillRect(next()*768,next()*768,.7+next()*2,1+next()*8)
  }
  const edge=c.createLinearGradient(0,0,768,0)
  edge.addColorStop(0,'transparent')
  edge.addColorStop(.42,'white')
  edge.addColorStop(.58,'white')
  edge.addColorStop(1,'transparent')
  c.globalCompositeOperation='destination-in'
  c.fillStyle=edge
  c.fillRect(0,0,768,768)
  return c.canvas
}
let asphalt
function road(c,cam,p,now,pulse,motion){
  asphalt??=pavement()
  const {w,h,center,top,z,Y}=cam
  const boosted=p.turboUntil>now
  const span=Math.max(w,h*1.16)
  const stride=motion?p.distance%12:0
  for(let row=10;row<64;row++){
    const d=(row-16)*.75-stride%.75
    const k=z(p.distance+d),a=Math.round(Y(k)),b=Math.round(Y(z(p.distance+d+.75)))
    if(a<=b||b>=h)continue
    const width=span*.49*k
    c.globalAlpha=clamp(2-d/17,0,1)
    c.drawImage(asphalt,0,(15-(row+Math.floor(stride/.75))%16)*48,768,48,
      center-width/2,b,width,a-b)
  }
  c.globalAlpha=1
  // Inlaid lane segments and speed glints are spaced in metres. The
  // surroundings stay at infinity, without scaling the stadium painting.
  for(const sign of [-1,1]){
    for(let i=0;i<14;i++){
      const d=Math.floor(p.distance/6)*6+i*6
      if(d-p.distance< -2)continue
      const k=z(d),j=z(d+1.85)
      for(const slope of [.528,1.18,2.38]){
        const a=Y(k),b=Y(j)
        const slopePx=slope*Math.max(w/h,1.16)
        const origin=top+h*.028
        const x=center+sign*(a-origin)*slopePx
        if(x< -w*.08||x>w*1.08)continue
        const u=center+sign*(b-origin)*slopePx
        const r=w*.004*k
        c.globalAlpha=boosted ? .95 : .32+pulse*.34
        path(c,slope>2?pink:cyan,x-r,a,x+r,a,u+r*j/k,b,u-r*j/k,b)
        c.globalAlpha=1
      }
    }
  }
  for(let i=0;i<180;i++){
    const d=(rand(i)*56-(p.distance%56)+56)%56-2.8
    const k=z(p.distance+d), x=center+(rand(i+230)-.5)*w*1.96*k
    if(x<0||x>w)continue
    const y=Y(k)
    const streak=(boosted&&motion ? .075 : .013)*k
    line(c,i%5?'#b4ceff39':'#e072ff76',Math.max(.5,h*.0016*k),x,y,
      x+(x-center)*streak,y+(y-top)*streak)
  }
  if(motion&&(boosted||pulse)){
    c.globalAlpha=boosted ? .16 : pulse*.07
    const light=c.createLinearGradient(0,0,w,0)
    light.addColorStop(0,cyan);light.addColorStop(.31,'transparent')
    light.addColorStop(.69,'transparent');light.addColorStop(1,pink)
    c.fillStyle=light;c.fillRect(0,0,w,h);c.globalAlpha=1
  }
}

function diamond(color){
  const c=tile(168,168)
  c.translate(84,84)
  c.shadowBlur=23;c.shadowColor=color
  path(c,color,0,-58,58,0,0,58,-58,0)
  c.shadowBlur=0
  path(c,ink,0,-54,54,0,0,54,-54,0)
  path(c,color,0,-46,46,0,0,46,-46,0)
  path(c,ink,1,-27,21,-27,8,-7,19,-7,-15,28,-6,4,-18,4)
  return c.canvas
}
const bolts=new Map([cyan,gold,pink].map(color=>[color,diamond(color)]))
function makeTrail(){
  const c=tile(168,168)
  const glow=c.createRadialGradient(84,84,0,84,84,82)
  glow.addColorStop(0,'#fffaaf')
  glow.addColorStop(.31,'#ffbd42ab')
  glow.addColorStop(1,'#ffaf1000')
  c.fillStyle=glow
  c.fillRect(0,0,168,168)
  return c.canvas
}
const trail=makeTrail()
function marks(c,cam,k,color,alpha=1,passed=false){
  const {center,Y,w,h}=cam, y=Y(k)
  const f=.28+.72*k,r=Math.min(w*(w<h?.044:.027),h*.048)*f
  const offset=w<h?w*(.16+.15*k):Math.min(.17*w,.32*h)*f
  c.globalAlpha=alpha
  for(const side of [-1,1]){
    const x=center+side*offset
    if(passed){
      c.drawImage(trail,x-r,y-r*1.6,2*r,3.2*r)
      continue
    }
    line(c,ink,r*.22,x,y,x+side*3*r,y)
    line(c,color,r*.14,x,y,x+side*3*r,y)
    c.drawImage(bolts.get(color),x-1.45*r,y-1.45*r,2.9*r,2.9*r)
  }
  c.globalAlpha=1
}

function buildRail(lit){
  const c=tile(720,110)
  for(const y of [42,68]){
    c.fillStyle='#160c2a94';c.fillRect(15,y+4,690,18)
    for(let n=0;n<16;n++){
      const x=16+n*43
      c.fillStyle=n%2?'#e7ebff':lit?gold:'#c91a3e'
      c.fillRect(x,y,43,16)
    }
    const sheen=c.createLinearGradient(0,y,0,y+16)
    sheen.addColorStop(0,'#ffffffaa');sheen.addColorStop(.36,'#ffffff00')
    sheen.addColorStop(1,'#0c09358a')
    c.fillStyle=sheen;c.fillRect(16,y,688,16)
  }
  for(const x of [16,704]){
    c.fillStyle=lit?gold:'#eff5ff';c.fillRect(x-13,8,26,99)
    c.fillStyle='#8c90ba';c.fillRect(x+8,8,6,99)
    for(const y of [13,45,77])path(c,'#d91c48',x-12,y+10,x+8,y,x+8,y+13,x-12,y+24)
    c.fillStyle=lit?gold:'#a9a9d2';c.fillRect(x-16,104,32,6)
  }
  return c.canvas
}
const rails=[buildRail(false),buildRail(true)]
function rail(c,x,y,width,lit,age,span=width){
  const h=Math.round(span*.21)
  if(age>=0){
    for(const sign of [-1,1]){
      const end=x+width*.47*sign
      line(c,ink,h*.21,end,y-h*.6,x+width*.07*sign,y)
      line(c,'#ef3868',h*.13,end,y-h*.6,x+width*.07*sign,y)
      for(let i=0;i<8;i++){
        const t=Math.min(1,age/550)
        c.fillStyle=i%2?'#ff466e':'white'
        c.fillRect(end-sign*width*t*(i+1)*.059,y-h*(1-t)*(.66+4*t*rand(i)),h*.06,h*.08)
      }
    }
    return
  }
  c.drawImage(rails[+lit],Math.round(x-width/2),Math.round(y)-h,Math.round(width),h)
}

function jumpZone(c,cam,p,state,now,eta,lit){
  const {z,X,Y}=cam
  const a=z(distanceAfter(p,now,eta-state.jump.late))
  const b=z(Math.max(p.distance-3,distanceAfter(p,now,eta-state.jump.early)))
  const grade=lit&&jumpGrade(eta)
  for(const sign of [-1,1]){
    const i=sign*.39,j=sign*.43
    path(c,!lit?pink:grade==='perfect'?cyan:grade==='risk'?'#ff9864':gold,
      X(i,a),Y(a),X(j,a),Y(a),X(j,b),Y(b),X(i,b),Y(b))
  }
}

function finish(c,cam,length){
  const {w,h,z,Y,center}=cam,k=z(length), y=Y(k)
  const s=Math.max(2,Math.round(h*k*.045))
  for(let row=0;row<3;row++)for(let j=0;j<w/s;j++){
    c.fillStyle=(j+row)%2?'white':ink
    c.fillRect(j*s,y+s*row*.32,s,s*.32+1)
  }
  const beam=y-h*.9*k
  line(c,cyan,4,0,beam,w,beam)
  const font=Math.max(13,h*.067*k)
  c.fillStyle=ink;c.fillRect(center-font*2,beam-font*.72,font*4,font*1.44)
  c.font='italic 900 '+font+'px Arial';c.fillStyle=gold;c.textAlign='center'
  c.fillText(document.documentElement.lang==='en'?'FINISH':'ZIEL',center,beam+font*.33)
}

export class NeonTrack{
  constructor(canvas){
    this.canvas=canvas
    this.c=canvas.getContext('2d',{alpha:false})
    this.background=circuit
    this.course='classic'
    this.resize()
    new ResizeObserver(()=>this.resize()).observe(canvas)
  }
  resize(){
    const {clientWidth:w,clientHeight:h}=this.canvas
    if(!w||!h)return
    const scale=Math.min(devicePixelRatio||1,Math.sqrt(2304000/(w*h)),4096/Math.max(w,h))
    const width=Math.round(w*scale),height=Math.round(h*scale)
    if(width===this.w&&height===this.h)return
    this.w=this.canvas.width=width
    this.h=this.canvas.height=height
    this.c.imageSmoothingEnabled=true
    this.paintSky()
  }
  // Load a specialist course on selection, sharing the decoded image
  // between the race and practice. Ignore superseded requests.
  selectCourse(id){
    if(!scenes.has(id)){
      const {scene}=getCourse(id)
      scenes.set(id,picture(scene).catch(error=>{
        console.warn('Galopp Blitz: '+scene,error)
        return circuit
      }))
    }
    this.course=id
    return scenes.get(id).then(image=>{
      if(this.course!==id||image===this.background)return
      this.background=image
      if(this.w)this.paintSky()
    })
  }
  paintSky(){
    const {w:width,h:height}=this
    const sky=tile(width,height)
    // Keep the horizon at one quarter of the viewport, including portrait.
    const span=Math.max(width,height*1.16)
    sky.drawImage(this.background,(width-span)/2,0,span,height)
    this.sky=sky.canvas
  }
  replay(canvas,target,age,attacker=null){
    if(canvas.width!==468){canvas.width=468;canvas.height=246}
    const c=canvas.getContext('2d')
    const motion=!globalThis.LANcadeMotion?.matches
    const now=motion?age:240
    c.drawImage(this.sky,0,0,468,246)
    if(attacker){
      const side=attacker.attackSide==='left'?-1:1
      const recoil=now-155
      const impulse=Math.max(0,1-Math.abs(recoil)/130)
      const a={...attacker,attackAt:0,kickAt:null,stunAt:null}
      const b={...target,stunAt:recoil>=0?155:null,kickAt:null,attackAt:null}
      paintRider(c,a,a,now,motion,234-side*(78-impulse*28),227,206,0,motion)
      paintRider(c,b,a,now,motion,234+side*(73+impulse*16),224,196,0,motion)
    }else{
      const p={...target,kickAt:155,attackAt:null,stunAt:null}
      rail(c,234,Math.min(239,160+now*.36),371,false,now-155)
      paintRider(c,p,p,now,motion,234,220,192,0,motion)
    }
  }
  draw(state,focus,now,beat,hot,cue){
    if(state.course!==this.course)this.selectCourse(state.course)
    const {w,h,c}=this
    if(!focus||!w)return
    const {phase,trackLength,startAt,players,hurdles,beats}=state
    const running=phase==='race',motion=!globalThis.LANcadeMotion?.matches
    const elapsed=cue?.elapsed??(startAt==null?-3000:now-startAt)
    const cam=camera(w,h,focus)
    const {z,X,Y,lane,size,center}=cam
    const distance=focus.distance
    const aimed=focus.finishAt==null&&!focus.dnf&&phase!=='finished'&&phase!=='lobby'
    const next=hurdles[focus.nextHurdle],eta=timeToFence(focus,now,next)
    const lit=aimed&&!recovering(focus,now)&&clearsJump(eta)&&
      (focus.jumpAt==null||now-focus.jumpAt>=state.jump.cooldown)
    c.drawImage(this.sky,0,0)
    road(c,cam,focus,now,cue?.pulse??0,motion)
    if(trackLength-distance<125)finish(c,cam,trackLength)
    if(aimed&&eta>0&&eta<1800)jumpZone(c,cam,focus,state,now,eta,lit)
    // At contact a bolt becomes a streak of light. Its centre keeps
    // travelling with the rail, while the yellow target stays at the hoof.
    if(aimed)for(let i=Math.min(beat+2,beats.length-1);i>=beat;i--){
      const t=beats[i]-elapsed
      if(t< -state.window||t>1800)continue
      const at=beatPosition(focus,startAt,elapsed,beats[i])
      if(at>trackLength||at-distance< -5)continue
      const k=z(at)
      const alpha=t<=0?1+t/state.window:clamp((950-t)/360,.12,1)
      marks(c,cam,k,cyan,alpha,t<=0)
    }

    const order=players.slice()
    for(const [index,d] of hurdles.entries()){
      if(d-distance>=-5&&d-distance<=76)order.push({distance:d,fence:index})
    }
    order.sort((a,b)=>b.distance-a.distance)
    const tags=[]
    for(const p of order){
      if(p.dnf||p.distance-distance< -5)continue
      const k=z(p.distance),y=Y(k)
      if(p.fence!=null){
        // The distant barrier reads as a single obstacle. Only split off
        // the adjacent sections once individual jumps become relevant.
        const far=clamp((p.distance-distance-26)/9,0,1)
        if(far){
          c.globalAlpha=far
          rail(c,center,y,3*lane*k,false,-1,lane*k)
          c.globalAlpha=1
          if(far===1)continue
        }
        // Continue the rail across both shoulders even in a solo race.
        c.globalAlpha=1-far
        for(let n=focus.lane-1;n<=focus.lane+1;n++){
          const rider=players[n],x=X(n-focus.lane,k),span=lane*k
          if(x+span*.5<0||x-span*.5>w)continue
          const crash=rider?.nextHurdle===p.fence+1&&rider.crashAt!=null?now-rider.crashAt:-1
          rail(c,x,y,span,lit&&rider===focus&&focus.nextHurdle===p.fence,crash)
        }
        c.globalAlpha=1
        continue
      }
      // Keep side-by-side opponents inside the peripheral view.
      const x=X(p.lane-focus.lane,Math.min(k,w*.366/lane)),height=size*k
      if(x+height*.31<0||x-height*.31>w)continue
      const jump=p.jumpAt==null?0:(now-p.jumpAt)/state.jump.duration
      paintRider(c,p,focus,now,running&&p.finishAt==null,x,y,height,jump,motion)
      if(p!==focus&&k>.54&&x>w*.04&&x<w*.96&&Math.abs(center-x)>w*.15){
        tags.push({x,y:y-height-6,p})
      }
    }
    if(aimed&&beats.length&&beat<beats.length){
      const miss=now-(focus.missAt??-Infinity)<200
      const active=hot||now-(focus.lastHitAt??-Infinity)<135
      marks(c,cam,1,miss?pink:gold,active?1:.86)
    }
    if(w>650)for(const tag of tags){
      const {x,y,p}=tag
      if(y<h*.21||y>h*.75)continue
      const font=clamp(w*.011,11,19)
      c.font='bold '+font+'px Arial'
      const name=p.name.length>11?p.name.slice(0,10)+'…':p.name
      const half=c.measureText(name).width/2+font*.6
      const nx=clamp(x,half+3,w-half-3)
      c.fillStyle='#0a0c29dd';c.fillRect(nx-half,y-font*1.5,half*2,font*1.5)
      c.fillStyle=silkColor(p);c.fillRect(nx-half,y,half*2,2)
      c.textAlign='center';c.fillStyle='white';c.fillText(name,nx,y-font*.4)
    }
    if(motion&&focus.finishAt!=null&&now-focus.finishAt<2300){
      const t=(now-focus.finishAt)/1800
      for(let i=0;i<108;i++){
        c.fillStyle=[cyan,gold,pink,'white'][i%4]
        c.fillRect(rand(i)*w+Math.sin(i+t*tau)*22,(t-rand(i)) * h*1.7,5,9*Math.cos(i+t*13))
      }
    }
  }
}
