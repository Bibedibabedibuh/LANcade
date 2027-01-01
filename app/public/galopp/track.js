import { drawHorse, silkColor, tile, stridePhase } from './sprites.js'
import { clearsJump, jumpGrade } from './jump.js'
import { beatPosition, distanceAfter, timeToFence, recovering } from './pace.js'
import { noise, panorama } from './panorama.js'
import { beatCue } from './timing.js'
import { NeonTrack, loadCircuit } from './neon.js'

const ink='#201835', yellow='#ffdb4b', cream='#fff8ce'
const rnd=i=>((Math.imul(i,1597334677)>>>0)%1319)/1319
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max))
const round=Math.round, sin=Math.sin

function box(ctx,c,x,y,w,h){
  ctx.fillStyle=c
  ctx.fillRect(round(x),round(y),round(w),round(h))
}
function polygon(ctx,c,...points){
  ctx.fillStyle=c
  ctx.beginPath()
  ctx.moveTo(round(points[0]),round(points[1]))
  for(let i=2;i<points.length;i+=2)ctx.lineTo(round(points[i]),round(points[i+1]))
  ctx.closePath()
  ctx.fill()
}
function oval(ctx,c,x,y,w,h){
  ctx.fillStyle=c
  ctx.beginPath()
  ctx.ellipse(round(x),round(y),w,h,0,0,Math.PI*2)
  ctx.fill()
}
function label(ctx,text,color,x,y,size){
  ctx.font='bold '+round(size)+'px monospace'
  ctx.fillStyle=color
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillText(text,round(x),round(y))
}

// Concentric, translucent pixel silhouettes keep a dark contact core on
// clay and on the purple night track. One blit per visible horse.
function shadowTile(){
  const c=tile(76,24)
  oval(c,'#190f3929',38,12,38,12)
  oval(c,'#170e3444',38,12,32,9)
  oval(c,'#170d3070',38,12,23,6)
  return c.canvas
}
const shadow=shadowTile()
function hoofprints(c,x,y,k,p,now,boosted,kicking,night){
  const phase=stridePhase(p,now)
  for(const sign of [-1,1]){
    // Left and right hind hooves plant 2.7 animation frames apart.
    const age=(phase+1-(sign<0?6:8.7)/18)%1
    if(age>.79)continue
    for(let i=0;i<5;i++){
      const t=age*1.52-i*.05
      if(t<0||t>=1)continue
      const dx=sign*(10+t*(14+i*4))
      const dy=13*t-sin(t*Math.PI)*(5+i*2+(kicking?10:0))
      const r=(1-t)*(i%2?4:6)*k
      const color=boosted?(i%2?cream:yellow):night?(i%2?'#f3c7f2a0':'#b09bd588'):(i%2?'#ffe5aca8':'#ffc275a0')
      box(c,color,x+dx*k-r/2,y+dy*k-r,r,boosted?r*1.7:r*.75)
    }
  }
}

function stand(cheer=false){
  const c=tile(120,72)
  box(c,ink,0,21,120,51)
  box(c,'#524171',0,24,120,38)
  for(let i=0;i<6;i++){
    box(c,ink,0,27+i*5,120,2)
    for(let j=0;j<29;j++){
      const q=j+i*38
      if(cheer){
        box(c,cream,j*4,25+i*5,1,3)
        box(c,yellow,j*4+3,25+i*5,1,3)
      }
      box(c,['#f9a491','#fff2c0','#ee6b6c','#45d1cd','#ffb549','#997da2'][Math.floor(rnd(q*3)*6)],j*4+rnd(q*5),27+i*5,2,2)
    }
  }
  box(c,'#645675',0,53,120,3)
  box(c,'#ffa353',0,55,120,1)
  for(let i=0;i<3;i++){
    box(c,ink,3+i*40,16,2,39)
    box(c,'#8e4d72',4+i*40,16,1,39)
    const x=2+i*40
    box(c,i===1?'#357994':'#c53c5c',x,59,36,9)
    for(let j=0;j<3;j++){
      const u=x+6+j*9
      polygon(c,cream,u,60,u+4,60,u+8,63,u+4,66,u,66,u+4,63)
    }
    box(c,ink,17+i*40,1,1,20)
    box(c,'#ff5b50',18+i*40,1,11,7)
    box(c,cream,18+i*40,4,11,1)
  }
  box(c,ink,0,14,120,6)
  box(c,'#865478',0,16,120,3)
  box(c,'#ffb366',0,14,120,1)
  for(let j=0;j<24;j++)box(c,'#ffeca4',2+j*5,21,3,1)
  return c.canvas
}
const grandstand=stand(),cheering=stand(true)

// Render the lattice, lamps and bounded light falloff once, not for each
// distant mast each frame. The bottom of the texture is the ground anchor.
function floodlight(night){
  const c=tile(64,92)
  box(c,ink,28,21,9,71)
  box(c,'#635273',29,25,6,66)
  box(c,'#cf8789',29,25,1,65)
  for(let i=0;i<8;i++){
    const y=26+i*8
    for(let j=0;j<5;j++)box(c,'#ad8295',i%2?34-j:30+j,y+j,1,2)
  }
  box(c,ink,25,89,15,3)
  box(c,ink,19,21,27,17)
  box(c,'#75638c',20,22,25,14)
  box(c,ink,21,23,23,12)
  if(night){
    const glow=c.createRadialGradient(32,29,2,32,29,30)
    glow.addColorStop(0,'#fff6b8eb')
    glow.addColorStop(.38,'#ffb55677')
    glow.addColorStop(1,'#ff637300')
    box(c,glow,0,0,64,61)
  }
  for(let i=0;i<4;i++)for(let j=0;j<2;j++){
    box(c,night?'#ffc078':'#ffb578',23+5*i,24+6*j,4,5)
    box(c,night?'#fffef3':'#fff3c9',23+5*i,24+6*j,4,4)
  }
  return c.canvas
}
const lamps=[floodlight(false),floodlight(true)]

function gatePost(c,x,y,z){
  const height=z*194, width=17*z
  box(c,ink,x-width/2,y-height,width,height)
  box(c,'#234060',x-6*z,y-height,12*z,height)
  box(c,'#358585',x-4*z,y-height,7*z,height)
  box(c,'#7bc6ac',x-3*z,y-height,2*z,height)
  for(let i=0;i<5;i++){
    box(c,ink,x-9*z,y-(i*41+12)*z,18*z,7*z)
    box(c,'#55969b',x-7*z,y-(i*41+11)*z,14*z,2*z)
    box(c,'#ffc862',x-5*z,y-(i*41+9)*z,2*z,2*z)
  }
}

function gate(c,x,y,z,lane,open,number){
  const span=lane*z*.5, height=62*z, hook=y-height
  for(const sign of [-1,1]){
    c.save()
    c.translate(x+sign*span,hook)
    c.scale(-sign*(1-open),1)
    box(c,ink,0,0,span,height)
    box(c,'#247283',3*z,3*z,span-6*z,height-6*z)
    box(c,'#54c0a3',3*z,2*z,span-7*z,z*3)
    for(let j=1;j<=6;j++){
      box(c,'#173955',j*span/7,8*z,4*z,height-18*z)
      box(c,'#97dfb6',j*span/7,8*z,z,height-18*z)
    }
    box(c,ink,0,height*.68,span,10*z)
    for(let a=1;a<6;a++){
      const u=a*span/6
      polygon(c,yellow,u,height*.7,u+6*z,height*.7,u,height*.8,u-6*z,height*.8)
    }
    c.restore()
  }
  for(const sign of [-1,1])gatePost(c,x+sign*span,y,z)
  box(c,ink,x-span,y-194*z,span*2,18*z)
  box(c,'#147175',x-span,y-192*z,span*2,12*z)
  box(c,'#7ecaa9',x-span,y-192*z,span*2,2*z)
  box(c,ink,x-16*z,y-194*z,32*z,23*z)
  box(c,yellow,x-14*z,y-192*z,28*z,19*z)
  label(c,String(number),ink,x,y-182*z,18*z)
}

function bolt(c,x,y,k){
  c.save()
  c.translate(round(x),round(y))
  c.scale(k/12,k/12)
  polygon(c,ink,-1,-10,7,-10,2,-2,7,-2,-5,11,-2,3,-7,3)
  c.restore()
}

function stripe(c,x,y,half,k,light){
  const col=light?'#ffffa0':'#53f8ee'
  c.save()
  c.globalAlpha=.23
  box(c,col,x-half,y-k*.75,half*2,k*1.5)
  c.globalAlpha=.45
  box(c,col,x-half,y-k*.48,half*2,k*.96)
  c.globalAlpha=1
  // Snap the centre to the same ground pixel as a fence at this metre.
  const band=(color,height)=>{
    const thickness=Math.max(1,round(height))
    box(c,color,x-half,round(y)-Math.floor(thickness/2),half*2,thickness)
  }
  band('#082c55',k*.74)
  band(col,k*.52)
  band('white',k*.2)
  for(const sign of [-1,1]){
    const u=x+sign*half*.74
    for(let i=2;i>=0;i--){
      const w=k*(1+i*.16)
      polygon(c,[col,ink,'white'][i],u-w,y,u,y-w,u+w,y,u,y+w)
    }
    if(k>4)bolt(c,u,y,k*.86)
  }
  c.restore()
}

// A pair of fixed timing brackets frame the moving lightning marks. They
// contract towards each other on the beat, independent of the speed level.
function beatTarget(c,center,ground,lane,size,pulse,hot,flash,color){
  const col=flash?color:hot?yellow:'#e9ffff'
  for(const sign of [-1,1]){
    const dx=lane*.5*sign, tip=center+dx*(.94-pulse*.06)
    const x=tip+sign*14*size, h=(12+3*pulse+flash*6)*size
    if(flash){
      c.save()
      c.globalAlpha=flash
      for(const dir of [-1,1]){
        const y=ground+dir*(h+(1-flash)*18*size)
        const w=4*size*flash
        box(c,col,x-w,y-w*2,w*2,w*4)
        box(c,cream,x-w*2,y-w*.5,w*4,w)
      }
      c.restore()
    }
    box(c,ink,x,ground-4*size,8*size*sign,8*size)
    box(c,col,x,ground-1.5*size,7*size*sign,3*size)
    polygon(c,ink,x+3*sign,ground-h-5,tip-4*sign,ground,x+3*sign,ground+h+5)
    polygon(c,col,x+sign,ground-h,tip,ground,x+sign,ground+h)
    if(pulse>0){
      c.save()
      c.globalAlpha=pulse
      box(c,'#fff',x+11*size*sign,ground-2*size,8*size*sign,4*size)
      c.restore()
    }
  }
}

// Each lane has its own rail, so a crash only knocks down one section.
// Pre-paint the three versions once even when twelve riders are in view.
function buildFence(focus,lit){
  const c=tile(174,56)
  const paint=lit?yellow:focus?'#ff3e73':'#c52358'
  const trim=lit?'#ff8b23':'#9e1d49'
  for(const x of [7,167]){
    box(c,ink,x-6,9,13,46)
    box(c,cream,x-4,9,9,43)
    box(c,paint,x-4,15,9,8)
    box(c,paint,x-4,40,9,7)
    box(c,'#72305066',x+2,10,3,40)
    box(c,'#ffffffaa',x-4,16,1,29)
    box(c,ink,x-7,50,15,6)
    box(c,trim,x-5,50,11,4)
    box(c,ink,x-7,8,15,8)
    box(c,paint,x-5,9,11,5)
    box(c,cream,x-4,9,9,2)
  }
  box(c,ink,6,43,162,7)
  box(c,trim,8,45,158,3)
  box(c,ink,5,30,164,12)
  box(c,cream,7,32,160,8)
  for(let i=0;i<8;i++){
    const x=11+20*i
    polygon(c,paint,x+5,32,x+15,32,x+10,40,x,40)
    box(c,trim,x,39,11,1)
  }
  box(c,'#ffffffba',7,32,160,1)
  box(c,'#61204d66',7,38,160,2)
  for(const x of [7,165]){
    box(c,ink,x-2,34,5,5)
    box(c,'#e7ab87',x-1,35,3,3)
    box(c,cream,x-1,35,2,1)
  }
  if(focus)for(const x of [20,154]){
    // Two forward arrows are deliberately unlike the round rhythm targets.
    box(c,ink,x-10,1,21,30)
    box(c,lit?yellow:'#ff477b',x-8,3,17,26)
    for(const y of [6,16]){
      polygon(c,lit?ink:cream,x-6,y+6,x,y,x+6,y+6,x+6,y+11,x,y+5,x-6,y+11)
    }
  }
  return c.canvas
}
const fenceTiles=[buildFence(false,false),buildFence(true,false),buildFence(true,true)]
function hurdle(c,x,y,span,k,mode,crash){
  box(c,'#3d1c4188',x-span*.48,y-2*k,.96*span,5*k)
  if(crash>=0&&crash<1350){
    // A fallen crossbar and flying splinters read even during the recoil.
    for(const sign of [-1,1]){
      const end=x+sign*span*.46
      const dx=sign*span*.10
      polygon(c,ink,end,y-31*k,end+dx*.2,y-22*k,x+dx,y+4*k,x+dx,y-4*k)
      polygon(c,'#ff4962',end,y-28*k,end,y-23*k,x+dx,y+2*k,x+dx,y-2*k)
      for(let j=1;j<=6;j++){
        const t=Math.min(1,crash/460)
        const py=y-(1-t)*(10+4*j+110*t)*k
        box(c,j%2?cream:yellow,x+sign*span*(j*.041+t*.22),py,6*k,3*k)
      }
    }
  }else{
    const height=round(56*k)
    c.drawImage(fenceTiles[mode],round(x-span*.5),round(y)-height,round(span),height)
  }
}

export function replayFence(canvas,p,t){
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  box(c,'#733759',0,0,156,82)
  box(c,'#d87744',0,30,156,52)
  const age=t*760
  hurdle(c,78,59,.8*174,.8,1,age)
  c.save()
  c.translate(78,78)
  drawHorse(c,{...p,kickAt:0,attackAt:null,jumpAt:null,lastHitAt:null,missAt:null},age,true,.65,40)
  c.restore()
}

const dayRoad=['#77a651','#90b457','#a34e49','#ad574b','#cd7043','#d87648','#de814d','#e68b52','#703345','#f4bd8c']
const nightRoad=['#222e59','#282f65','#492656','#4e285b','#34eedd','#159bdb','#573681','#5d3984','#211e45','#c69bba']
// Keep the same ground flecks in world space while the camera advances.
const flecks=Array.from({length:170},(_,i)=>[noise(i)*69,(noise(i+251)-.5)*4])

// Only opaque, one-pixel-high spans. Colour order preserves the original
// layers (grass, track, lane, centre, edges, dashes) on every scanline.
class RoadBatch {
  constructor(lines){
    // At most two edges and thirteen lane boundaries per row.
    this.spans=dayRoad.map((_,i)=>new Int32Array(3*lines*(i===9?13:i===8?2:1)))
    this.count=new Uint32Array(dayRoad.length)
  }
  add(index,x,y,width){
    const row=this.spans[index], n=this.count[index]
    row[n]=x
    row[n+1]=y
    row[n+2]=width
    this.count[index]=n+3
  }
  paint(c,palette){
    for(let i=0;i<palette.length;i++){
      const row=this.spans[i],n=this.count[i]
      if(!n)continue
      c.fillStyle=palette[i]
      for(let j=0;j<n;j+=3)c.fillRect(row[j],row[j+1],row[j+2],1)
      this.count[i]=0
    }
  }
}

export class PixelTrack {
  constructor(canvas){
    this.canvas=canvas
    this.c=canvas.getContext('2d',{alpha:false})
    this.resize()
    new ResizeObserver(()=>this.resize()).observe(canvas)
  }
  resize(){
    const ratio=this.canvas.clientWidth/Math.max(1,this.canvas.clientHeight)
    // Prefer whole screen pixels per track pixel on common display sizes.
    // Bound the road buffer even on 4K monitors and high-DPI phones.
    const target=clamp(220/ratio,280,414)
    const pixels=this.canvas.clientHeight*(globalThis.devicePixelRatio||1)
    const scale=Math.max(1,Math.floor(pixels/target))
    const height=round(clamp(pixels/scale,target,Math.max(360,target)))
    const width=Math.max(1,round(height*ratio))
    if(width===this.w&&height===this.h&&!!this.road===(ratio>=1))return
    this.h=this.canvas.height=height
    this.w=this.canvas.width=width
    this.top=round(this.h*.31)
    // Keep portrait's direct path: frame pacing varied in the narrow HUD test.
    this.road=ratio>=1?new RoadBatch(this.h-this.top):null
    this.c.imageSmoothingEnabled=false
    this.bg=this.dusk=this.city=null
  }
  draw(state,focus,now,beat,hot,cue){
    const {w,h,c,top}=this
    if(!focus||!w)return
    const {phase,startAt,trackLength,players}=state
    const lobby=phase==='lobby', running=phase==='race'
    const elapsed=cue?.elapsed??(startAt==null?-3000:now-startAt)
    const motion=!globalThis.LANcadeMotion?.matches
    const sprint=clamp(1-(trackLength-focus.distance)/150,0,1)
    const zoomIn=motion?1+.085*sprint:1
    const lane=Math.min(h*.60,w*.68)*zoomIn
    const center=round(w*.5), ground=round(h*(w<h?.766:.796))
    const size=Math.min(lane/174,h/276*zoomIn)
    const distance=focus.distance
    const laneX=i=>center+(i-focus.lane)*lane
    // Separate perspective for both sides permits a working first or last stall.
    const left=laneX(-.67),right=laneX(players.length-.33)
    const X=(x,z)=>center+(x-center)*z, Y=z=>top+(ground-top)*z
    const Z=d=>12/(12+d-distance)
    const start=Z(4)
    const night=state.course==='rails'
    const dusk=night?1:clamp((distance/trackLength-.32)*1.6,0,1)
    if(night){
      c.drawImage(this.city??=panorama(w,top,true,true),0,0)
    }else{
      if(dusk<1)c.drawImage(this.bg??=panorama(w,top,false,false),0,0)
      this.dusk??=panorama(w,top,true,false)
      if(dusk){
        c.globalAlpha=dusk
        c.drawImage(this.dusk,0,0)
        c.globalAlpha=1
      }
    }
    box(c,night?nightRoad[0]:'#799b51',0,top,w,1)
    // Low-res dirt strips and individual lane dashes scroll in world space.
    const road=this.road,palette=night?nightRoad:dayRoad
    const strip=(index,x,y,width)=>{
      const left=round(x),pixels=round(width)
      if(road){
        if(pixels>0&&left<w&&left+pixels>0)road.add(index,left,y,pixels)
      }else{
        c.fillStyle=palette[index]
        c.fillRect(left,y,pixels,1)
      }
    }
    for(let y=top+1;y<h;y++){
      const z=(y-top)/(ground-top), d=distance+12/z-12
      const band=Math.floor(d*.38)%2===0?0:1
      const a=X(left,z),b=X(right,z), span=lane*z
      if(!road||round(a)>0||round(a)+round(b-a)<w)strip(band,0,y,w)
      strip(2+band,a,y,b-a)
      strip(4+band,center-span*.5,y,span)
      strip(6+band,center-span*(night?.48:.35),y,span*(night?.96:.7))
      strip(8,a,y,5*z)
      strip(8,b-5*z,y,5*z)
      if(z>.04&&Math.floor(d*1.35)%3){
        const step=Math.max(1,round(3*size*z))
        const lo=Math.max(0,Math.floor(focus.lane+.5-center/span))
        const hi=Math.min(players.length,Math.ceil(focus.lane+.5+center/span))
        for(let i=lo;i<=hi;i++)strip(9,center+(i-.5-focus.lane)*span-step/2,y,step)
      }
    }
    road?.paint(c,palette)
    const offset=69-distance%69
    for(let j=0;j<flecks.length;j++){
      const d=(flecks[j][0]+offset)%69-3
      const z=12/(12+d), x=center+flecks[j][1]*lane*z
      const y=Y(z)
      if(x<0||x>w||y>h)continue
      const dirt=x>X(left,z)&&x<X(right,z)
      const col=dirt?(j%2?'#ffcd866e':'#772f3b69'):
        night?(j%2?'#495687':'#1a224b'):(j%2?'#c9de74':'#5b8047')
      box(c,col,x,y,Math.max(1,(2+j%4)*z),Math.max(1,z))
      if(z>.52){
        if(dirt)box(c,col,x+3*z,y+2*z,2*z,z)
        else box(c,col,x+z,y-2*z,z,2*z)
      }
    }
    if(dusk){
      c.globalAlpha=.22*dusk
      box(c,'#311453',0,top,w,h-top)
      c.globalAlpha=1
    }
    // Distant terraces and banks of floodlights.
    for(const sign of [-1,1]){
      const limit=sign>0?right:left
      const edge=Math.abs(limit-center)
      for(let d=Math.floor((distance+160)/47)*47;d+26>=distance-3;d-=47){
        const z=Z(d+26)
        const x=center+sign*(edge+76*size)*z
        const zoom=z*size
        if(x+74*zoom<0||x-74*zoom>w)continue
        const a=sign>0?x:x-134*zoom,base=round(Y(z))
        const height=round(84*zoom), mast=round(92*2.3*zoom)
        box(c,'#29194066',a-5*zoom,base-zoom,144*zoom,5*zoom)
        c.drawImage(sprint?cheering:grandstand,round(a),base-height,round(134*zoom),height)
        c.drawImage(lamps[night?1:0],round(x-73.6*zoom),base-mast,round(147.2*zoom),mast)
        if(trackLength-distance<200&&zoom>.19&&running&&!globalThis.LANcadeMotion?.matches){
          const flash=Math.floor(now/150)+sign+d
          const fx=a+(9+113*rnd(flash*11))*zoom,fy=base-(24+26*rnd(flash*3))*zoom
          const length=(2+6*(1-now%150/150))*zoom
          box(c,cream,fx-length,fy-zoom,length*2,2*zoom)
          box(c,'white',fx-zoom,fy-length,2*zoom,length*2)
        }
      }
    }
    // White double rails, stride posts and flags.
    for(const edge of [left,right]){
      for(let i=Math.ceil(distance/5)+26;i>=Math.floor(distance/5);i--){
        const d=5*i
        if(d-distance < -3.2)continue
        const z=Z(d),x=X(edge,z), y=Y(z), k=z*size
        if(x<-20||x>w+20)continue
        box(c,'#60324a',x-3*k,y-35*k,7*k,36*k)
        box(c,cream,x-2*k,y-35*k,4*k,30*k)
        box(c,'#f34d42',x-2*k,y-34*k,5*k,8*k)
        if(i%4===0){
          box(c,ink,x,y-78*k,Math.max(1,2*k),44*k)
          const dx=Math.sign(edge-center)*22*k
          polygon(c,i%8?yellow:'#f84053',x,y-78*k,x+dx,y-69*k+(motion?sin(now/140)*k*2:0),x,y-62*k)
        }
      }
      for(const lift of [14,29]){
        const low=Y(1.7)-lift*1.7*size
        polygon(c,'#77404e',center,top,X(edge,1.7),low,X(edge,1.7),low+10*size)
        polygon(c,cream,center,top,X(edge,1.7),low,X(edge,1.7),low+6*size)
      }
    }
    const fin=Z(trackLength)
    if(trackLength-distance<150){
      const a=X(left,fin),b=X(right,fin),z=fin*size
      for(let j=0;j<3;j++){
        const parts=Math.max(12,players.length*12)
        const dx=(b-a)/parts
        const first=Math.max(0,Math.floor(-a/dx))
        const last=Math.min(parts,Math.ceil((w-a)/dx))
        for(let i=first;i<last;i++){
          box(c,(i+j)%2?ink:cream,a+i*dx,Y(fin)+j*7*z,Math.ceil(dx),Math.ceil(7*z))
        }
      }
      for(const x of [a,b])gatePost(c,x,Y(fin),z)
      const beam=Y(fin)-180*z
      box(c,ink,a,beam-14*z,b-a,28*z)
      box(c,'#c1474c',a,beam-11*z,b-a,22*z)
      box(c,yellow,a,beam-11*z,b-a,17*z)
      box(c,cream,a,beam-11*z,b-a,3*z)
      const scale=Math.max(.4,z)
      box(c,ink,center-40*scale,beam-16*scale,80*scale,32*scale)
      box(c,yellow,center-37*scale,beam-13*scale,74*scale,26*scale)
      const english=document.documentElement.lang==='en'
      label(c,english?'FINISH':'ZIEL',ink,center,beam+scale,(english?19:22)*scale)
    }
    const aimed=!focus.dnf&&focus.finishAt==null&&phase!=='finished'
    const next=state.hurdles[focus.nextHurdle]
    const eta=timeToFence(focus,now,next)
    const canJump=aimed&&!recovering(focus,now)&&clearsJump(eta)&&
      (focus.jumpAt==null||now-focus.jumpAt>=state.jump.cooldown)
    if(aimed){
      if(eta>0&&eta<2800){
        // The narrow edge bands bracket the actual takeoff window. They meet
        // the rider at its leading edge and slide past at the last safe jump.
        const far=Z(distanceAfter(focus,now,eta-state.jump.late))
        const near=Z(Math.max(distance-3,distanceAfter(focus,now,eta-state.jump.early)))
        const grade=canJump&&jumpGrade(eta)
        const color=!canJump?'#fc4381':grade==='perfect'?'#6affdd':grade==='risk'?'#ff9864':'#ffe157'
        for(const sign of [-1,1]){
          const l=sign*lane
          polygon(c,color,center+.42*l*near,Y(near),center+.49*l*near,Y(near),
            center+.49*l*far,Y(far),center+.42*l*far,Y(far))
        }
      }
      // Only the brackets flash in place. The stripes use the same metre
      // coordinates and perspective as the fences, even after contact.
      for(let i=Math.min(beat+4,state.beats.length-1);i>=Math.max(0,beat-1);i--){
        const t=state.beats[i]-elapsed
        if(t>2350||t< -state.window)continue
        const mark=beatPosition(focus,startAt,elapsed,state.beats[i])
        if(mark-distance< -5||mark>trackLength)continue
        const z=Z(mark)
        stripe(c,center,Y(z),lane*z*.488,14*size*z,i===beat&&hot||i===focus.lastBeat&&t<=0)
      }
    }
    if(distance<6.4){
      const open=clamp(elapsed/240,0,1)
      for(const p of players){
        const x=X(laneX(p.lane),start)
        if(x+lane*start<0||x-lane*start>w)continue
        gate(c,x,Y(start),size*start,lane/size,open,p.lane+1)
      }
    }
    const order=players.slice(),tags=[]
    // A rail occludes anyone who has crossed it, behind the horse otherwise.
    for(const [index,d] of state.hurdles.entries()){
      if(d-distance>=-5&&d-distance<=76)order.push({distance:d,fence:index})
    }
    order.sort((a,b)=>b.distance-a.distance)
    for(const p of order){
      if(p.dnf||p.distance-distance< -5)continue
      const z=Z(p.distance)
      if(p.fence!=null){
        for(const racer of players){
          const x=X(laneX(racer.lane),z)
          if(x+lane*z*.5<0||x-lane*z*.5>w)continue
          const lit=canJump&&focus.nextHurdle===p.fence
          const mode=racer===focus?(lit?2:1):0
          const crash=racer.nextHurdle===p.fence+1&&racer.crashAt!=null?now-racer.crashAt:-1
          hurdle(c,x,Y(z),lane*z,z*size,mode,crash)
        }
        continue
      }
      const k=z*size,x=X(laneX(p.lane),z),y=Y(z)
      if(x+50*k<0||x-50*k>w||y>h+110*k)continue
      const moving=running&&p.finishAt==null
      const boosted=moving&&p.turboUntil>now
      const kicking=p.kickAt!=null&&now-p.kickAt<600
      const stun=p.stunAt!=null&&now-p.stunAt<800
      const progress=p.jumpAt==null?Infinity:(now-p.jumpAt)/state.jump.duration
      const height=progress>0&&progress<1?4*progress*(1-progress):0
      const body=y-50*k*height
      const landing=progress>=1&&progress<1.38?(progress-1)/.38:0
      const width=(kicking?86:76-height*21)*k
      c.globalAlpha=1-height*.48
      c.drawImage(shadow,round(x-width/2),round(y-15*k),round(width),round(24*k))
      c.globalAlpha=1
      if(moving&&!height&&motion&&k>.23){
        if(!landing)hoofprints(c,x,y,k,p,now,boosted,kicking,night)
        if(landing)for(let i=0;i<18;i++){
          const dx=(i%2?1:-1)*(10+landing*(12+i*2))
          const dy=sin(landing*Math.PI)*(5+i%6*3)
          const s=(1-landing)*8*k
          box(c,i%3?'#ffd298ca':'#fff0c8ca',x+dx*k,y-dy*k,s,s*.8)
        }
      }
      c.save()
      c.translate(round(x),round(body))
      if(stun)c.rotate(sin(now*.036)*.12)
      if(!p.online)c.globalAlpha=.6
      drawHorse(c,p,now,moving,k,state.perfect)
      c.restore()
      if(stun||kicking){
        for(let i=0;i<4;i++){
          const a=now/115+i*Math.PI*.5
          const xx=x+Math.sin(a)*23*k, yy=body-(113+Math.cos(a)*4)*k
          const col=stun?yellow:'#ff5d43'
          box(c,col,xx-k,yy-3*k,2*k,7*k)
          box(c,col,xx-3*k,yy-k,7*k,2*k)
          box(c,'white',xx-k,yy-k,2*k,2*k)
        }
      }
      if(focus!==p&&z>.36&&x>=0&&x<w){
        const text=p.name.length>9?p.name.substring(0,8)+'…':p.name
        const half=round(3.5*text.length+5)
        const nx=round(clamp(x,half+2,w-half-2))
        if(Math.abs(center-nx)>half+32*size)
          tags.push({p,text,half,x:nx,y:round(body-110*k-13)})
      }
    }
    // Reserve room for the closest competitors first. An overlapping pair
    // gets a second line; keep the centre clear for the rider and cues.
    for(let i=tags.length-1;i>=0;i--){
      const tag=tags[i]
      const {x,half,text,p}=tag
      let j=tags.length-1
      while(j>i){
        const other=tags[j--]
        if(Math.abs(x-other.x)<half+other.half+2&&Math.abs(tag.y-other.y)<18){
          tag.y=other.y-18
          j=tags.length-1 // Check the new row against all occupied tags.
        }
      }
      if(tag.y<h*.22)continue
      box(c,ink,x-half,tag.y-7,half*2,14)
      box(c,silkColor(p),x-half,tag.y+7,half*2,2)
      label(c,text,'#fff',x,tag.y,11)
    }
    if(aimed&&!lobby){
      if(motion&&running&&(sprint||focus.turboUntil>now)){
        for(let i=0;i<24;i++){
          const t=(now/490+rnd(i*17))%1
          const dx=(i%2?-1:1)*(.36+.2*t)*w
          const dy=(rnd(i*13)-.5)*h*(.34+t)
          const x=center+dx,y=h*.5+dy
          polygon(c,focus.turboUntil>now?'#ffde5999':'#fffccc70',x,y,x+dx*.17,y+dy*.17,x,y+1.6)
        }
      }
      const {pulse}=cue??beatCue(elapsed,state.beats[beat],state.interval)
      const last=Math.max(focus.lastHitAt??-Infinity,focus.missAt??-Infinity)
      const early=last===focus.lastHitAt&&elapsed<state.beats[focus.lastBeat]
      const flash=!motion||early?0:clamp(1-(now-last)/225,0,1)
      const color=last===focus.missAt?'#ff365e':last===focus.bonusAt||Math.abs(focus.offset)<=state.perfect?yellow:'#28ffcd'
      beatTarget(c,center,ground,lane,size,pulse,hot,flash,color)
    }
    if(focus.finishAt!=null&&now-focus.finishAt<2300){
      for(let i=0;i<88;i++){
        const u=(now-focus.finishAt)*.00056
        const y=(u*1.6-rnd(i*7))*h
        box(c,[yellow,'#2bf8e1','#ff5377',cream][i%4],rnd(i*13)*w+sin(i+10*u)*13,y,3,5*sin(i+8*u))
      }
    }
  }
}

// A damaged or incomplete offline asset pack must not block a room.
export const Track=await loadCircuit().then(()=>NeonTrack,error=>{
  console.warn('Galopp Blitz: Neon Circuit',error)
  return PixelTrack
})
