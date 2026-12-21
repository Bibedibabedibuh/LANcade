import {Battlefield} from './motion.js'
import {Fog,drawFrontier} from './fog.js'
import {roles,scoutRadius} from './heroes.js'
import {paintFigure} from './models.js'
import {landscape,project,keep,preload,paintLand,courtyard,flag,estateSprite,W,H} from './art.js'
import {layout,mapRadius,colors,random} from './world.js'
await preload()
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
export class MapView{
  constructor(canvas,mini,tags,select,selectCart){
    this.canvas=canvas;this.mini=mini;this.tags=tags;this.overview=true;this.keys=new Set()
    this.points=[]
    this.field=new Battlefield(project)
    this.x=W/2;this.y=H/2
    const rand=random(31)
    this.waves=Array.from({length:460},()=>[rand(),rand(),rand()*10])
    new ResizeObserver(()=>this.resize()).observe(canvas)
    this.resize()
    const locked=()=>document.pointerLockElement===canvas
    const cursor=document.getElementById('mapCursor'),capture=document.getElementById('capture')
    const hint=document.getElementById('captureHint')
    let mx=0,my=0,drag
    const release=()=>{if(locked())document.exitPointerLock()}
    const place=()=>{if(cursor)cursor.style.transform='translate('+mx+'px,'+my+'px)'}
    if(capture){
      capture.onclick=async()=>{
        if(locked()){release();return}
        try{await canvas.requestPointerLock()}catch{this.captureError?.()}
      }
      document.addEventListener('pointerlockchange',()=>{
        drag=null;stopEdge()
        capture.ariaPressed=String(locked())
        cursor.hidden=hint.hidden=!locked()
        if(locked()){mx=this.w/2;my=this.h/2;place()}
      })
      document.addEventListener('visibilitychange',()=>{if(document.hidden)release()})
      window.addEventListener('keydown',e=>{if(e.key==='Escape')release()},true)
    }
    this.captureMode=playing=>{
      if(!playing)release()
      if(capture)capture.hidden=!playing||!!parent.LANcadeWindow||!canvas.requestPointerLock||!matchMedia('(pointer:fine)').matches
    }
    canvas.onwheel=e=>{
      e.preventDefault()
      this.scale(e.deltaY<0?1.18:1/1.18,locked()?mx:e.offsetX,locked()?my:e.offsetY)
    }
    canvas.parentNode.oncontextmenu=e=>{
      e.preventDefault()
      if(locked()){this.destination(mx,my);return}
      const rect=canvas.getBoundingClientRect()
      const tag=e.target.closest('.tag')
      const i=this.tags.indexOf(tag)
      if(i>=0)this.onOrder(...this.points[i])
      else if(e.target===canvas)this.destination(e.clientX-rect.left,e.clientY-rect.top)
    }
    this.edgeX=this.edgeY=0
    const stopEdge=()=>{this.edgeX=this.edgeY=0}
    canvas.onpointerleave=stopEdge
    window.addEventListener('blur',()=>{release();drag=null;stopEdge();this.keys.clear()})
    canvas.onpointerdown=e=>{
      if(e.button!==0)return
      stopEdge()
      if(!locked())canvas.setPointerCapture(e.pointerId)
      drag={x:locked()?mx:e.clientX,y:locked()?my:e.clientY,a:this.x,b:this.y}
    }
    canvas.onpointermove=e=>{
      if(locked()){
        mx=clamp(mx+e.movementX,0,this.w-1);my=clamp(my+e.movementY,0,this.h-1);place()
      }
      if(!drag){
        stopEdge()
        if(e.pointerType==='mouse'&&this.state&&!this.overview&&this.w>600&&!e.buttons){
          const edge=(x,n)=>clamp((x-n+22)/22,0,1)-clamp((22-x)/22,0,1)
          this.edgeX=edge(locked()?mx:e.offsetX,this.w)
          this.edgeY=edge(locked()?my:e.offsetY,this.h)
        }
        return
      }
      this.x=drag.a-((locked()?mx:e.clientX)-drag.x)/this.z
      this.y=drag.b-((locked()?my:e.clientY)-drag.y)/this.z
      this.limit()
    }
    canvas.onpointerup=event=>{
      const e=locked()?{offsetX:mx,offsetY:my}:event
      if(drag&&Math.hypot((locked()?mx:e.clientX)-drag.x,(locked()?my:e.clientY)-drag.y)<6){
        drag=null
        if(this.aiming){this.destination(e.offsetX,e.offsetY);return}
        if(!this.state?.scout)for(const [a,b] of this.state?.frontier||[]){
          const [x,y]=this.screen(a,b)
          if(Math.hypot(e.offsetX-x,e.offsetY-y)<=Math.max(14,10*this.z)){
            this.onScout(a,b);return
          }
        }
        for(const h of this.state?.heroes||[]){
          if(h.side!==this.side||h.role===8)continue
          const [x,y]=this.actorScreen(h.id,h.x,h.y)
          if(Math.hypot(e.offsetX-x,e.offsetY-y+13*clamp(this.z,.5,2))<Math.max(13,15*this.z)){
            this.onHero(h);return
          }
        }
        let hit=-1,nearest=Infinity
        this.points.forEach(([a,b],i)=>{
          if(a==null)return
          const [x,y]=this.screen(a,b),post=i>=this.bases.length
          const castle=!post&&this.z>=1.25&&this.state?.forts[i].hp!==0
          const d=Math.hypot(e.offsetX-x+(castle?47:0)*this.z,e.offsetY-y+(post?10:castle?41:18)*this.z)
          if(d<nearest&&d<Math.max(19,(post?24:castle?56:32)*this.z)){hit=i;nearest=d}
        })
        let wagon
        for(const c of this.state?.carts||[]){
          const [x,y]=this.actorScreen('cart'+c[0],c[3],c[4])
          const d=Math.hypot(e.offsetX-x,e.offsetY-y+10*this.z)
          if(d<Math.max(14,15*this.z)&&d<nearest){nearest=d;wagon=c}
        }
        if(wagon)selectCart(wagon)
        else if(hit!==-1)select(hit)
        else if(this.overview&&this.state)this.jump(e.offsetX/this.w,e.offsetY/this.h)
      }
      drag=null
    }
    canvas.onpointercancel=()=>drag=null
    this.mousePan=()=>{
      if(drag||this.overview||!this.state||this.state.order||this.w<=600)return null
      const mouse=parent.PARTY?.mouse
      if(mouse)return mouse.velocity(this.edgeX,this.edgeY,locked())
      return {x:this.edgeX*660,y:this.edgeY*660}
    }
    const navigate=e=>{
      const rect=mini.getBoundingClientRect()
      this.moveTo((e.clientX-rect.left)/rect.width*W,(e.clientY-rect.top)/rect.height*H)
    }
    mini.onpointerdown=e=>{
      if(e.button!==0)return
      stopEdge()
      mini.setPointerCapture(e.pointerId)
      navigate(e)
    }
    mini.onpointermove=e=>{if(mini.hasPointerCapture(e.pointerId))navigate(e)}
  }
  destination(px,py){
    const dx=((px-this.w/2)/this.z+this.x-W/2)/8
    const dy=((py-this.h/2)/this.z+this.y-30)/4
    this.onOrder(Math.round((dy+dx)/2),Math.round((dy-dx)/2))
  }
  load(seed,count,setup,round){
    const secret=seed==null
    const key=[seed,count,secret&&setup,secret&&round].join('/')
    if(key===this.mapKey)return
    this.mapKey=key
    this.update(null)
    this.fog=null
    if(secret){
      this.size=2*mapRadius(count)+17
      this.bases=Array.from({length:count},()=>[])
      this.sites=Array.from({length:4*Math.ceil(count/4)},()=>({hidden:true}))
      this.fog=new Fog(this.size,true)
      this.land=landscape(null,null,{n:this.size,starts:[],changed:[],tiles:this.fog.tiles})
    }else{
      const map=layout(seed,count)
      this.size=map.n;this.bases=map.starts;this.sites=map.sites
      this.land=landscape(seed,count)
    }
    this.land.outposts=this.sites.filter(p=>!p.hidden).map(p=>project(p.x,p.y))
    this.points=this.bases.concat(this.sites.map(p=>[p.x,p.y]))
    this.resize();this.fit()
  }
  uncover(state){
    if(!state.fog)return false
    this.fog??=new Fog(this.size,false)
    const starts=[]
    let changed=false
    if(this.fog.explore){
      state.forts.forEach((f,i)=>{
        if(f.hidden||this.bases[i].length)return
        this.points[i]=this.bases[i]=[f.x,f.y]
        starts.push(this.bases[i]);changed=true
      })
      state.posts.forEach((p,i)=>{
        if(p.hidden||!this.sites[i].hidden)return
        this.points[p.id]=[p.x,p.y]
        this.sites[i]={x:p.x,y:p.y,k:p.k}
        const [x,y]=project(p.x,p.y)
        this.land.outposts.push([x,y])
        for(const [key,chunk] of this.land.chunks){
          if(x>=chunk.x-108&&x<=chunk.x+364&&y>=chunk.y-96&&y<=chunk.y+288)this.land.chunks.delete(key)
        }
        changed=true
      })
    }
    this.fog.update(state.fog,this.land,starts)
    return changed
  }
  resize(){
    const c=this.canvas
    this.w=c.width=c.clientWidth;this.h=c.height=c.clientHeight
    this.base=Math.max(.01,Math.min(this.w/W,this.h/H))
    this.detail=Math.max(1.35,Math.min(this.w/365,this.h/249))
    this.limit()
  }
  limit(){
    const playing=!!this.state&&!this.state.order
    const min=playing?Math.max(this.w/W*2,this.h/H*1.65,Math.sqrt(this.w*this.h/520000),1.35):this.base
    this.z=this.overview?this.base:clamp(this.z||this.detail,min,Math.max(5,this.detail*2))
    if(this.overview){
      this.x=W/2;this.y=H/2
    }else{
      this.moveTo(this.x,this.y)
    }
    this.mini.hidden=this.overview
  }
  moveTo(x,y){
    // Project far corners of the rectangular minimap onto the diamond.
    const dx=x-W/2,dy=y-H/2,k=Math.max(1,Math.abs(dx)/(W/2)+Math.abs(dy)/(H/2))
    const bx=Math.max(0,(W-this.w/this.z)/2),by=Math.max(0,(H-this.h/this.z)/2)
    this.x=W/2+clamp(dx/k,-bx,bx)
    this.y=H/2+clamp(dy/k,-by,by)
  }
  scale(f,x=this.w/2,y=this.h/2){
    if(this.overview&&f<1)return
    const old=this.z
    this.overview=false
    this.z=old*f
    this.limit()
    this.moveTo(this.x+(x-this.w/2)*(1/old-1/this.z),this.y+(y-this.h/2)*(1/old-1/this.z))
  }
  fit(){
    this.overview=true;this.edgeX=this.edgeY=0
    this.limit()
  }
  toggleOverview(){
    if(!this.overview){
      this.saved=[this.x,this.y,this.z]
      this.fit()
    }else if(this.saved){
      this.overview=false
      const [x,y,z]=this.saved
      this.x=x;this.y=y;this.z=z
      this.limit()
    }else if(this.state)this.focus(this.side)
  }
  jump(fx,fy){
    this.overview=false;this.z=this.detail
    this.moveTo(this.x+(fx-.5)*this.w/this.base,this.y+(fy-.5)*this.h/this.base)
    this.limit()
  }
  focus(i){if(this.points[i]?.[0]!=null)this.center(...this.points[i])}
  center(x,y){
    const [a,b]=project(x,y)
    this.overview=false;this.z=this.detail
    this.x=a;this.y=b
    this.limit()
  }
  screen(a,b){
    const [x,y]=project(a,b)
    return [(x-this.x)*this.z+this.w/2,(y-this.y)*this.z+this.h/2]
  }
  actorScreen(id,a,b){
    const p=this.field.ranks.actors.get(id)
    return p?.x==null?this.screen(a,b):[(p.x-this.x)*this.z+this.w/2,(p.y-this.y)*this.z+this.h/2]
  }
  update(state){
    if(state?.order||(!state&&!this.fog?.explore))this.fog=null
    const changed=state&&this.uncover(state)
    const entering=state&&!this.state
    if(entering||!state||state.order)this.captureMode(!!state&&!state.order)
    this.state=state;this.time=performance.now()
    if(entering||!state)this.field=new Battlefield(project)
    if(state)this.field.update(state,this.land,this.time)
    if(entering){
      this.saved=null
      this.focus(this.side)
    }
    return changed
  }
  drawHeroes(g,ms,layer){
    const state=this.state
    if(!state)return
    const z=this.z
    function circle(x,y,r,color,fill=false){
      g.beginPath();g.ellipse(x,y,r,r/2,0,0,2*Math.PI)
      if(fill){g.fillStyle=color;g.fill()}
      else{g.strokeStyle=color;g.lineWidth=Math.max(1.3,1/z);g.stroke()}
    }
    for(const h of state.heroes){
      const pose=this.field.ranks.actors.get(h.id)
      if(pose?.x==null)continue
      const {x,y}=pose
      const selected=h.id===this.selected,team=colors[h.side]
      const s=.9
      if(h.side===this.side&&h.role===4){
        const radius=scoutRadius(h)
        circle(x,y,radius*11.31,'#eef59988')
        for(const [id,side,,u,v] of state.units)if(side!==h.side&&Math.hypot(u-h.x,v-h.y)<=radius){
          const mark=this.field.ranks.actors.get(id)
          if(mark?.x!=null)circle(mark.x,mark.y,8,'#ffec70')
        }
      }
      if(selected){
        if(h.role===0||h.role===2||h.role===1)circle(x,y,45,'#ffe9a272')
        if(h.goal){
          const [a,b]=project(h.goal.x,h.goal.y)
          circle(a,b,10+Math.sin(ms/120)*3,'#fff2ad')
          circle(a,b,4,'#fff2ad',true)
        }
        circle(x,y,15*s,'#fff3b1')
      }
      layer(h.flying?Infinity:y,()=>{
      circle(x,y,11*s,'#101623b9',true)
      circle(x,y,10*s,team)
      const height=h.flying?10+Math.sin(ms/100)*2:0
      paintFigure(g,pose,x,y-height)
      const bar=y-(33+height)*s
      g.fillStyle='#131422';g.fillRect(x-11*s,bar,22*s,4*s)
      g.fillStyle=h.hit?'white':team;g.fillRect(x-10*s,bar+s,20*s*h.hp/h.max,2*s)
      if(selected){
        g.textAlign='center';g.font='bold '+Math.max(8,12/z)+'px Segoe UI'
        g.lineWidth=3/z;g.strokeStyle='#121923';g.fillStyle='#ffecac'
        const title=roles[h.role].name+' · '+h.level
        g.strokeText(title,x,bar-4/z);g.fillText(title,x,bar-4/z)
      }
      })
    }
    layer(Infinity,()=>{
    for(const e of state.effects){
      const [x,y]=project(e.x,e.y),age=clamp(1-(e.until-state.t)/.8,0,1)
      const tint=roles[e.kind]?.color||'#ffe589'
      const radius=e.kind===7?28:e.kind===1?45:13
      circle(x,y,radius,tint+'55',true)
      circle(x,y,radius*(.5+.5*age),tint)
      for(let j=0;j<7;j++){
        g.fillStyle=j%2?tint:'#fff7dd'
        const a=x+Math.sin(j*4)*radius*.85,b=y+Math.cos(j*4)*radius*.42-age*17
        g.fillRect(a,b,2,4)
        if(e.kind===2)g.fillRect(a-1,b+1,4,2)
      }
    }
    })
  }
  draw(ms,route,target,supplyRoute){
    if(!this.land)return
    const dt=clamp(ms-(this.last??ms),0,50)/1000/this.z
    const pan=this.mousePan()
    this.last=ms
    this.x+=dt*(660*(this.keys.has('right')-this.keys.has('left'))+(pan?.x||0))
    this.y+=dt*(660*(this.keys.has('down')-this.keys.has('up'))+(pan?.y||0))
    this.limit()
    const {w,h,state,z}=this,g=this.canvas.getContext('2d')
    const alpha=clamp((ms-this.time)/100,0,1)
    g.imageSmoothingEnabled=true
    g.clearRect(0,0,w,h)
    g.fillStyle='#7ed6d428'
    for(const [x,y,t] of this.waves)g.fillRect(x*w+Math.sin(ms/1500+t)*5,y*h,3+t,1)
    g.save()
    g.translate(w/2-this.x*z,h/2-this.y*z);g.scale(z,z)
    const close=z>=1.25,inside=(x,y)=>Math.abs(x-this.x)<w/(2*z)+154&&Math.abs(y-this.y)<h/(2*z)+140
    const scene=[]
    const layer=(depth,paint)=>scene.push({depth,paint})
    paintLand(g,this,layer)
    if(close)for(const [i,[a,b]] of this.bases.entries()){
      if(a==null||state?.forts[i].hp===0)continue
      const [x,y]=project(a,b)
      if(inside(x,y))courtyard(g,x,y,i,state?.forts[i],ms,state?.forts[i].fog?(_,paint)=>paint():layer)
    }
    this.fog?.draw(g)
    const bases=this.bases
    this.canvas.parentNode.classList.toggle('compact',z<.55&&bases.length>4)
    if(supplyRoute){
      g.beginPath()
      for(const [a,b] of supplyRoute)g.lineTo(...project(a,b))
      g.strokeStyle='#9fffe3';g.lineWidth=2;g.setLineDash([2,4]);g.lineDashOffset=-ms/130
      g.stroke();g.setLineDash([])
    }
    if(route&&state){
      g.strokeStyle='#674a2488';g.lineWidth=2.1;g.beginPath()
      const [hx,hy]=project(...bases[this.side])
      for(const [a,b] of route){
        const [x,y]=project(a,b)
        if(close&&Math.hypot(x-hx+40,y-hy+38)<97)continue
        g.lineTo(x,y)
      }
      g.stroke();g.strokeStyle='#ffdf82';g.setLineDash([3,5]);g.lineDashOffset=-ms/90
      g.lineWidth=1.6;g.stroke();g.setLineDash([])
    }
    const selected=state?.heroes.find(h=>h.id===this.selected)
    for(const [index,p] of this.sites.entries()){
      if(p.hidden){this.tags[bases.length+index].hidden=true;continue}
      const [x,y]=project(p.x,p.y),i=bases.length+index
      const info=state?.posts[index],owner=info?.owner??-1
      g.fillStyle=owner<0?'#14251b88':colors[owner]
      g.beginPath();g.ellipse(x,y,23,11,0,0,7);g.fill()
      if(target===i||info?.contested){
        g.strokeStyle=info?.contested?'#ff7850':'#fffbc9';g.lineWidth=2;g.stroke()
      }
      const size=close?50:34
      if(inside(x,y))layer(y+5,()=>{
        if(info?.fog)g.globalAlpha=.56
        g.drawImage(estateSprite(p.k),x-size*.5,y-size*.72,size,size)
        if(owner>=0)flag(g,x-size*.39,y+1,owner,ms)
        g.globalAlpha=1
      })
      const [px,py]=this.screen(p.x,p.y),tag=this.tags[i]
      tag.hidden=px<0||py<0||px>w||py>h
      const offset=selected&&Math.hypot(p.x-selected.x,p.y-selected.y)<3?Math.max(42,38*z):0
      tag.style.left=(px+offset)+'px';tag.style.top=Math.max(36,py-(close?32:17)*z)+'px'
    }
    for(const [i,[a,b]] of bases.entries()){
      if(a==null){this.tags[i].hidden=true;continue}
      const [x,y]=project(a,b),dead=state?.forts[i].hp===0
      if(target===i&&!close){
        g.strokeStyle='#fff2a1';g.lineWidth=1.5
        g.beginPath();g.ellipse(x,y,34+Math.sin(ms/200),16,0,0,7);g.stroke()
      }
      if((!close||dead)&&inside(x,y))layer(y+4,()=>{
        if(state?.forts[i].fog)g.globalAlpha=.56
        g.drawImage(keep(i,state?.forts[i].level??0,dead),x-37,y-55,74,74)
        g.globalAlpha=1
      })
      const [px,py]=this.screen(a,b),tag=this.tags[i]
      const tx=clamp(px-(close&&!dead?47*z:0),tag.offsetWidth/2+3,w-tag.offsetWidth/2-3)
      tag.style.left=tx+'px';const below=a+b>=this.size-1
      const ty=close&&!dead?py-41*z:below?py+14*z+tag.offsetHeight:py-(dead?15:53)*z
      tag.style.top=clamp(ty,tag.offsetHeight+2,h-2)+'px'
      tag.hidden=px<0||py<0||px>w||py>h
    }
    const actors=state?this.field.draw(g,ms,alpha,inside,layer,close):[]
    this.drawHeroes(g,ms,layer)
    scene.sort((a,b)=>a.depth-b.depth)
    for(const item of scene)item.paint(actors)
    drawFrontier(g,state?.frontier,state?.scout,z)
    if(state)this.field.effects(g,ms,alpha)
    g.restore()
    if(!this.mini.hidden){
      const ctx=this.mini.getContext('2d')
      const mx=172/W,my=96/H
      ctx.setTransform(3*mx,0,0,3*my,0,0);ctx.clearRect(0,0,W,H)
      ctx.drawImage(this.land,0,0)
      this.fog?.draw(ctx)
      ctx.setTransform(3,0,0,3,0,0)
      const mark=(a,b,r,fill,border)=>{
        const [x,y]=project(a,b),px=Math.round(x*mx),py=Math.round(y*my)
        ctx.fillStyle=fill
        if(!border){ctx.fillRect(px-r,py-r,r*2,r*2);return}
        ctx.beginPath();ctx.arc(px,py,r,0,2*Math.PI)
        ctx.fill();ctx.strokeStyle=border;ctx.lineWidth=1;ctx.stroke()
      }
      bases.forEach(([a,b],i)=>{
        if(a==null)return
        mark(a,b,3,state?.forts[i].hp===0?'#333':colors[i],i===this.side?'white':'#152032')
      })
      for(const p of state?.posts||[]){
        if(p.hidden)continue
        mark(p.x,p.y,2,colors[p.owner]||'#fff5c3','#152032')
      }
      for(const [,side,,x,y] of state?.units||[]){
        mark(x,y,1,colors[side])
      }
      for(const h of state?.heroes||[]){
        mark(h.x,h.y,2,colors[h.side],h.id===this.selected?'#ffeb6d':'white')
      }
      const rect=[(this.x-w/2/z)*mx,(this.y-h/2/z)*my,w/z*mx,h/z*my]
      ctx.lineWidth=3;ctx.strokeStyle='#102239bb';ctx.strokeRect(...rect)
      ctx.lineWidth=1.5;ctx.strokeStyle='#fff4c2';ctx.strokeRect(...rect)
    }
  }
}
