import { horse, silks, tile } from './sprites.js'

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

function horizon(w,h){
  const c=tile(w,h), sky=c.createLinearGradient(0,0,0,h)
  const x=w*.5, y=h*.7, radius=h*.29
  sky.addColorStop(0,'#5d56b8')
  sky.addColorStop(.33,'#da779f')
  sky.addColorStop(.7,'#ffb06a')
  sky.addColorStop(1,'#ffed97')
  box(c,sky,0,0,w,h)
  const rays=c.createRadialGradient(x,y,0,x,y,1.34*h)
  rays.addColorStop(0,'#ffffa8')
  rays.addColorStop(.29,'#ffb94b88')
  rays.addColorStop(1,'#ff826400')
  box(c,rays,0,0,w,h)
  for(let i=-Math.floor(radius);i<=radius;i++){
    const r=Math.sqrt(radius*radius-i*i)
    if(i>0&&i%5===0)continue
    box(c,i<radius*.42?'#ffffbd':'#ffe987',x-r,y+i,r*2,1)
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
      box(c,[lit?'#cd687d':'#e17a7a',lit?'#a45478':'#c36880',lit?'#5c477a':'#825181'][j],i,crest,1,h)
      if(j===2){
        const tree=round(4*rnd(i*11))+1
        box(c,'#48365d',i,crest-tree,1,tree+2)
      }
    }
  }
  return c.canvas
}

function stand(){
  const c=tile(120,72)
  box(c,ink,0,21,120,51)
  box(c,'#524171',0,24,120,38)
  for(let i=0;i<6;i++){
    box(c,ink,0,27+i*5,120,2)
    for(let j=0;j<29;j++){
      const q=j+i*38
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
const grandstand=stand()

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
  const col=light?yellow:'#53f8ee'
  c.save()
  c.globalAlpha=.23
  box(c,col,x-half,y-k*.75,half*2,k*1.5)
  c.globalAlpha=.45
  box(c,col,x-half,y-k*.48,half*2,k*.96)
  c.globalAlpha=1
  box(c,col,x-half,y-k*.3,half*2,k*.6)
  box(c,'white',x-half,y-k*.1,half*2,Math.max(1,k*.2))
  for(const sign of [-1,1]){
    const u=x+sign*half*.72
    for(let i=2;i>=0;i--){
      const w=k*(1+i*.16)
      polygon(c,[col,ink,'white'][i],u-w,y,u,y-w,u+w,y,u,y+w)
    }
    if(k>4)bolt(c,u,y,k*.86)
  }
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
  }
  draw(state,focus,now,beat,hot){
    const {w,h,c,top}=this
    if(!focus||!w)return
    const {phase,startAt,trackLength,players}=state
    const lobby=phase==='lobby', running=phase==='race'
    const elapsed=startAt==null?-3000:now-startAt
    const lane=Math.min(h*.60,w*.68)
    const center=round(w*.5), ground=round(h*(w<h?.766:.796))
    const size=Math.min(lane/174,h/276)
    const distance=focus.distance
    const laneX=i=>center+(i-focus.lane)*lane
    // Separate perspective for both sides permits a working first or last stall.
    const left=laneX(-.67),right=laneX(players.length-.33)
    const X=(x,z)=>center+(x-center)*z, Y=z=>top+(ground-top)*z
    const Z=d=>12/(12+d-distance)
    const start=Z(4)
    c.drawImage(this.bg,0,0)
    box(c,'#3f985a',0,top,w,h-top)
    // Low-res dirt strips and individual lane dashes scroll in world space.
    for(let y=top+1;y<h;y++){
      const z=(y-top)/(ground-top), d=distance+12/z-12
      const band=Math.floor(d*.38)%2===0
      const a=X(left,z),b=X(right,z), span=lane*z
      box(c,band?'#8fbd50':'#a3c657',0,y,w,1)
      box(c,band?'#a34e49':'#ad574b',a,y,b-a,1)
      box(c,band?'#cd7043':'#d87648',center-span*.5,y,span,1)
      box(c,band?'#de814d':'#e68b52',center-span*.35,y,span*.7,1)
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
    // Distant terraces and banks of floodlights.
    for(const sign of [-1,1]){
      const limit=sign>0?right:left
      const edge=Math.abs(limit-center)
      for(let d=Math.floor((distance+160)/47)*47;d+26>=distance-3;d-=47){
        const z=Z(d+26)
        const x=center+sign*(edge+76*size)*z
        const zoom=z*size
        const a=sign>0?x:x-134*zoom
        c.drawImage(grandstand,round(a),round(Y(z)-98*zoom),round(134*zoom),round(78*zoom))
        tower(c,x,Y(z)-18*zoom,2.3*zoom)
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
    if(!focus.dnf&&focus.finishAt==null&&phase!=='finished'){
      const speed=10+.55*focus.level
      for(let i=Math.min(beat+4,state.beats.length-1);i>=beat;i--){
        const t=state.beats[i]-Math.max(0,elapsed)
        if(t < -state.window||i<=focus.lastBeat||t>3600||t*speed/1000>trackLength-distance)continue
        const z=12/(12+Math.max(0,t)*speed/1000)
        stripe(c,center,Y(z),lane*z*.488,14*size*z,i===beat&&hot)
      }
      if(!lobby){
        const pulse=hot?yellow:'#fff8df'
        for(const sign of [-1,1]){
          const dx=lane*.5*sign
          const x=center+dx*1.06,tip=center+dx*.92
          const k=14*size
          polygon(c,ink,x+3*sign,ground-k-4,tip-3*sign,ground,x+3*sign,ground+k+4)
          polygon(c,pulse,x+sign,ground-k,tip,ground,x+sign,ground+k)
          box(c,ink,x,ground-3,7*size*sign,6)
          box(c,pulse,x,ground-1,6*size*sign,2)
        }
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
    const order=players.slice().sort((a,b)=>b.distance-a.distance)
    for(const p of order){
      if(p.dnf||p.distance-distance< -5)continue
      const z=Z(p.distance)
      const k=z*size,x=X(laneX(p.lane),z),y=Y(z)
      if(x+50*k<0||x-50*k>w||y>h+110*k)continue
      const moving=running&&p.finishAt==null
      const kicking=p.kickAt!=null&&now-p.kickAt<600
      const stun=p.stunAt!=null&&now-p.stunAt<800
      oval(c,'#40223388',x,y-4*k,30*k,8*k)
      if(moving){
        for(let i=0;i<10;i++){
          const s=(now/420+i/10)%1
          const q=(i%2?-1:1)*k
          const r=(2+s*(kicking?10:4))*k
          box(c,i%3?'#ffc775a1':'#ffeba2ab',x+q*(11+s*24),y+9*s*k-sin(s*3)*(kicking?19:8)*k,r,r*.75)
        }
      }
      c.save()
      c.translate(round(x),round(y))
      if(stun)c.rotate(sin(now*.036)*.12)
      if(!p.online)c.globalAlpha=.6
      c.drawImage(horse(p,now,moving),round(-56*k),round(-114*k),round(112*k),round(122*k))
      c.restore()
      if(stun||kicking){
        for(let i=0;i<4;i++){
          const a=now/115+i*Math.PI*.5
          const xx=x+Math.sin(a)*23*k, yy=y-(113+Math.cos(a)*4)*k
          const col=stun?yellow:'#ff5d43'
          box(c,col,xx-k,yy-3*k,2*k,7*k)
          box(c,col,xx-3*k,yy-k,7*k,2*k)
          box(c,'white',xx-k,yy-k,2*k,2*k)
        }
      }
      if(focus!==p&&z>.36&&Math.abs(center-x)>42*size){
        const text=p.name.length>9?p.name.substring(0,8)+'…':p.name
        const width=7*text.length+10, py=y-123*k
        if(x<0||x>w)continue
        const nx=clamp(x,width/2,w-width/2)
        box(c,ink,nx-width/2,py-7,width,14)
        box(c,silks[p.avatar][0],nx-width/2,py+7,width,2)
        label(c,text,'#fff',nx,py,11)
      }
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
