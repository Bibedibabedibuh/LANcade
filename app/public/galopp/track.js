import { drawHorse, silkColor, tile } from './sprites.js'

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

function horizon(w,h,dusk=false){
  const c=tile(w,h), sky=c.createLinearGradient(0,0,0,h)
  const x=w*.5, y=h*.7, radius=h*.29
  sky.addColorStop(0,dusk?'#171346':'#5d56b8')
  sky.addColorStop(.33,dusk?'#433589':'#da779f')
  sky.addColorStop(.7,dusk?'#a556a1':'#ffb06a')
  sky.addColorStop(1,dusk?'#ff8b89':'#ffed97')
  box(c,sky,0,0,w,h)
  if(dusk)for(let i=0;i<w/7;i++){
    const sx=round(w*rnd(i*77+4)),sy=round(y*rnd(i*23+26))
    box(c,i%3?'#ffc9ca':'#fff8df',sx,sy,1,1)
    if(!(i%6)){
      box(c,'#ffeebbbb',sx-1,sy,3,1)
      box(c,'#ffeebbbb',sx,sy-1,1,3)
    }
  }
  const rays=c.createRadialGradient(x,y,0,x,y,(dusk?.95:1.34)*h)
  rays.addColorStop(0,dusk?'#ffd7af':'#ffffa8')
  rays.addColorStop(.29,dusk?'#ff8b7188':'#ffb94b88')
  rays.addColorStop(1,'#ff826400')
  box(c,rays,0,0,w,h)
  for(let i=-Math.floor(radius);i<=radius;i++){
    const r=Math.sqrt(radius*radius-i*i)
    if(i>0&&i%5===0)continue
    box(c,dusk?'#ffb091':i<radius*.42?'#ffffbd':'#ffe987',x-r,y+i,r*2,1)
  }
  for(let i=0;i<38;i++){
    const a=round(w*rnd(3*i+14)), b=round(h*(.08+rnd(i*7+123)*.58))
    if(Math.abs(x-a)<radius+25)continue
    const len=12+round(40*rnd(i*11))
    box(c,'#b6518866',a,b,len,3)
    box(c,'#ffb589',a+4,b+2,len+5,1)
    box(c,'#ec829b',a+len*.5,b-3,8,4)
    box(c,'#ffd09299',a-8,b+5,len*.6,1)
    box(c,'#ffd09299',a-13,b+5,3,1)
  }
  // Layered ridgelines, with the sun setting into a gap above the finish.
  for(let j=0;j<3;j++){
    for(let i=0;i<w;i++){
      const gap=Math.min(1,Math.abs(i-x)/h)
      const crest=h*(.84+.058*j-gap*(.23-.05*j))
        +sin(i*.042+j*7)*4+sin(i*.17+.31*j)*2+sin(i*.39)*1
      const lit=sin(i*.042+3.1*j)<0
      const ridge=dusk?[lit?'#a24887':'#cc5b87',lit?'#6c4084':'#844781',lit?'#332766':'#483575']:
        [lit?'#cd687d':'#e17a7a',lit?'#a45478':'#c36880',lit?'#5c477a':'#825181']
      box(c,ridge[j],i,crest,1,h)
      if(j===2){
        const tree=round(4*rnd(i*11))+1
        box(c,dusk?'#21194e':'#48365d',i,crest-tree,1,tree+2)
      }
    }
  }
  return c.canvas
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
    box(c,'#e9694e',2+i*40,59,36,9)
    box(c,cream,6+i*40,61,24,1)
    box(c,cream,6+i*40,64,16,1)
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

function tower(c,x,y,z){
  const h=65*z
  box(c,ink,x-z,y-h,3*z,h)
  box(c,'#b0757d',x+z,y-h,z,h)
  box(c,'#614365',x-11*z,y-h,22*z,13*z)
  box(c,'#ffb668',x-10*z,y-h+z,20*z,10*z)
  for(let i=0;i<4;i++)for(let j=0;j<2;j++){
    box(c,'#fffed9',x+(5*i-9)*z,y-h+z*(2+j*5),4*z,4*z)
  }
}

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
  box(c,'#082c55',x-half,y-k*.37,half*2,Math.max(1,k*.74))
  box(c,col,x-half,y-k*.26,half*2,Math.max(1,k*.52))
  box(c,'white',x-half,y-k*.1,half*2,Math.max(1,k*.2))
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
    c.drawImage(fenceTiles[mode],round(x-span*.5),round(y-56*k),round(span),round(56*k))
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

export class Track {
  constructor(canvas){
    this.canvas=canvas
    this.c=canvas.getContext('2d',{alpha:false})
    this.resize()
    new ResizeObserver(()=>this.resize()).observe(canvas)
  }
  resize(){
    const ratio=this.canvas.clientWidth/Math.max(1,this.canvas.clientHeight)
    this.h=this.canvas.height=round(clamp(220/ratio,280,414))
    this.w=this.canvas.width=Math.max(1,round(this.h*ratio))
    this.top=round(this.h*.31)
    this.c.imageSmoothingEnabled=false
    this.bg=horizon(this.w,this.top)
    this.dusk=horizon(this.w,this.top,true)
  }
  draw(state,focus,now,beat,hot){
    const {w,h,c,top}=this
    if(!focus||!w)return
    const {phase,startAt,trackLength,players}=state
    const lobby=phase==='lobby', running=phase==='race'
    const elapsed=startAt==null?-3000:now-startAt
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
    c.drawImage(this.bg,0,0)
    const night=state.course==='night'
    const dusk=night?1:clamp((distance/trackLength-.32)*1.6,0,1)
    if(dusk){
      c.globalAlpha=dusk
      c.drawImage(this.dusk,0,0)
      c.globalAlpha=1
    }
    box(c,'#3f985a',0,top,w,h-top)
    // Low-res dirt strips and individual lane dashes scroll in world space.
    for(let y=top+1;y<h;y++){
      const z=(y-top)/(ground-top), d=distance+12/z-12
      const band=Math.floor(d*.38)%2===0
      const a=X(left,z),b=X(right,z), span=lane*z
      box(c,night?band?'#203064':'#282f6b':band?'#8fbd50':'#a3c657',0,y,w,1)
      box(c,night?'#542655':band?'#a34e49':'#ad574b',a,y,b-a,1)
      box(c,night?band?'#34eedd':'#159bdb':band?'#cd7043':'#d87648',center-span*.5,y,span,1)
      box(c,night?'#573681':band?'#de814d':'#e68b52',center-span*(night?.48:.35),y,span*(night?.96:.7),1)
      box(c,'#703345',a,y,5*z,1)
      box(c,'#703345',b-5*z,y,5*z,1)
      if(z>.04&&Math.floor(d*1.35)%3){
        const step=Math.max(1,round(3*size*z))
        const lo=Math.max(0,Math.floor(focus.lane+.5-center/span))
        const hi=Math.min(players.length,Math.ceil(focus.lane+.5+center/span))
        for(let i=lo;i<=hi;i++)box(c,'#ffcf99',center+(i-.5-focus.lane)*span-step/2,y,step,1)
      }
    }
    for(let j=0;j<170;j++){
      const d=(rnd(j*97)*69-distance%69+69)%69-3
      const z=12/(12+d), x=center+(rnd(j*31+52)-.5)*lane*4*z
      const y=Y(z)
      if(x<0||x>w||y>h)continue
      const dirt=x>X(left,z)&&x<X(right,z)
      const col=dirt?(j%2?'#ffcd866e':'#772f3b69'):(j%2?'#c9ee67':'#5d9040')
      box(c,col,x,y,Math.max(1,4*z),Math.max(1,z))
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
        const a=sign>0?x:x-134*zoom
        c.drawImage(sprint?cheering:grandstand,round(a),round(Y(z)-98*zoom),round(134*zoom),round(78*zoom))
        tower(c,x,Y(z)-18*zoom,2.3*zoom)
        if(trackLength-distance<200&&zoom>.19&&running&&!globalThis.LANcadeMotion?.matches){
          const flash=Math.floor(now/150)+sign+d
          const fx=a+(9+113*rnd(flash*11))*zoom,fy=Y(z)-(43+24*rnd(flash*3))*zoom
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
          polygon(c,i%8?yellow:'#f84053',x,y-78*k,x+dx,y-69*k+sin(now/140)*k*2,x,y-62*k)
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
        for(let i=0;i<parts;i++){
          box(c,(i+j)%2?ink:cream,a+i*dx,Y(fin)+j*7*z,Math.ceil(dx),Math.ceil(7*z))
        }
      }
      for(const x of [a,b])gatePost(c,x,Y(fin),z)
      box(c,ink,a,Y(fin)-193*z,b-a,26*z)
      box(c,yellow,a,Y(fin)-190*z,b-a,20*z)
      label(c,'ZIEL',ink,center,Y(fin)-180*z,20*z)
    }
    const aimed=!focus.dnf&&focus.finishAt==null&&phase!=='finished'
    const speed=Math.max(focus.speed,focus.cruise)
    const next=state.hurdles[focus.nextHurdle]
    const eta=(next-distance)*1000/speed
    const canJump=aimed&&focus.speed>=speed&&eta>=state.jump.late&&eta<=state.jump.early&&
      (focus.jumpAt==null||now-focus.jumpAt>=state.jump.cooldown)
    if(aimed){
      if(eta>0&&eta<2800){
        // The narrow edge bands bracket the actual takeoff window. They meet
        // the rider at its leading edge and slide past at the last safe jump.
        const far=Z(next-speed*state.jump.late/1000)
        const near=Z(Math.max(distance-3,next-speed*state.jump.early/1000))
        for(const sign of [-1,1]){
          const l=sign*lane
          polygon(c,canJump?'#ffde30':'#fc4381',center+.42*l*near,Y(near),center+.49*l*near,Y(near),
            center+.49*l*far,Y(far),center+.42*l*far,Y(far))
        }
      }
      // Keep the accepted mark on the ground until it visibly crosses the
      // target. The signed time offset also carries missed marks behind us.
      for(let i=Math.min(beat+4,state.beats.length-1);i>=Math.max(0,beat-1);i--){
        if(state.beats[i]-elapsed>2350)continue
        const t=state.beats[i]-Math.max(0,elapsed)
        const ahead=t*speed/1000
        if(ahead< -5||ahead>trackLength-distance)continue
        const z=12/(12+ahead)
        stripe(c,center,Y(z),lane*z*.488,14*size*z,i===beat&&hot||i===focus.lastBeat)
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
    const order=players.slice()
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
      oval(c,height?'#40223355':'#40223388',x,y-4*k,(kicking?29:24-height*5)*k,7*k)
      if(moving&&!height){
        for(let i=0;i<10;i++){
          const s=(now/420+i/10)%1
          const q=(i%2?-1:1)*k
          const r=(2+s*(kicking?10:4))*k
          box(c,boosted?i%3?yellow:cream:i%3?'#ffc775a1':'#ffeba2ab',x+q*(11+s*24),y+9*s*k-sin(s*3)*(kicking?19:8)*k,r,boosted&&motion?r*2:r*.75)
        }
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
      if(focus!==p&&z>.36&&Math.abs(center-x)>42*size){
        const text=p.name.length>9?p.name.substring(0,8)+'…':p.name
        const width=7*text.length+10, py=body-123*k
        if(x<0||x>w)continue
        const nx=clamp(x,width/2,w-width/2)
        box(c,ink,nx-width/2,py-7,width,14)
        box(c,silkColor(p),nx-width/2,py+7,width,2)
        label(c,text,'#fff',nx,py,11)
      }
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
      const pulse=Math.max(0,1-Math.abs(elapsed-(state.beats[beat]??Infinity))/state.window)
      const last=Math.max(focus.lastHitAt??-Infinity,focus.missAt??-Infinity)
      const flash=globalThis.LANcadeMotion?.matches?0:clamp(1-(now-last)/225,0,1)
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
