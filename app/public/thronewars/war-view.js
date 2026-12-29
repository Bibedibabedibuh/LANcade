import {ready,art,stronghold,playerTile,structure} from '../castle/art.js'
import {merchant,shopOpen} from './gear.js'
import {WarScene,unitDetailZoom} from './war-scene.js'
import {drawChest,chestSize} from './treasure.js'
import {buildTimer,productionTimers,paintTimers} from './production.js'
import {constructionFrame,meter} from '../castle/construction-view.js'
import {gemBar} from '../castle/indicators.js'
import {warGround} from './war-ground.js'
import {footprint,moonlight} from './war-light.js'
import {cleanAtlas} from '../castle/shadows.js'
import {deathPhase} from '../castle/gore.js'
import {healthColor,boxHitsHero,heroSize,cursors} from '../castle/selection.js'
import {drawSymbol} from '../castle/symbols.js'
import {outline,fortFire} from '../castle/feedback.js'
import {ruinTile,smoulder} from '../castle/ruins.js'
import {shakeOffset} from '../castle/camera-motion.js'
import {fighter,house} from './arsenal.js'
import {champions,clearings} from './champions.js'
import {walkingPose,meleeFrames} from '../castle/melee.js'
import {arena,marchPath,colors,distance,fortStages,fortBuildTicks,buildTicks} from './kingdoms.js'
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const [rock,snow,swamp,hall,winterHall,swampHall,tower,winterTower,swampTower]=await Promise.all([
  ...['blakrock','s_blakrk','x_blakrk'].map(name=>'/castle/art/patch/orc-'+name),
  ...['thall','towerc'].flatMap(name=>['','s_','x_'].map(prefix=>'/thronewars/arsenal/orc-'+prefix+name))
].map(async path=>{
  const image=new Image()
  image.src=path+'.png'
  await image.decode()
  return cleanAtlas(image)
}))
await ready
// Isolate the heraldic shield from the square command icon for the world layer.
const wardSprite=document.createElement('canvas')
wardSprite.width=46;wardSprite.height=38
{
  const c=wardSprite.getContext('2d')
  c.beginPath()
  for(const [x,y] of [[23,0],[39,5],[38,16],[34,25],[23,34],[13,25],[9,16],[8,5]])c.lineTo(x,y)
  c.closePath();c.clip()
  drawSymbol(c,art,60,0,0,46,38)
}
// Use the same composed tiles for the fort and its projected shadow.
const orc=[[hall,rock,tower],[winterHall,snow,winterTower],[hall,rock,tower],[swampHall,swamp,swampTower]]
  .map(([outpost,sheet,turret])=>fortStages.map((_,i)=>{
  const tile=document.createElement('canvas')
  tile.width=tile.height=128
  const ctx=tile.getContext('2d')
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(i===0?outpost:sheet,0,i===1?128:0,128,128,0,0,128,128)
  if(i===3)for(const x of [0,76])ctx.drawImage(turret,0,0,64,64,x,72,52,52)
  return tile
}))

const emptyPoses=new Map()
// Bounds of the standing, walking, attack and cast poses in all eight
// directions. Keep the foot at the same world point, including reflections.
const footSoldier={width:88,height:82,x:44,y:60}
const siegeEngine={width:60,height:60,x:30,y:45}
const champion={width:116,height:110,x:58,y:79}
function troopHealth(c,p,hp,max){
  const width=clamp(Math.round(26*p.k),21,34)
  const x=Math.round(p.x)-Math.floor(width/2),y=Math.round(p.y-46*p.k)
  const fill=clamp(Math.round(width*hp/max),1,width)
  c.save();c.resetTransform()
  c.fillStyle='#140d0b';c.fillRect(x-1,y-1,width+2,6)
  c.fillStyle='#50312b';c.fillRect(x,y,width,4)
  c.fillStyle=healthColor(hp,max);c.fillRect(x,y,fill,4)
  c.fillStyle='#fff9';c.fillRect(x,y,fill,1)
  c.restore()
}
export class WarView{
  constructor(canvas,mini,order){
    this.canvas=canvas;this.mini=mini;this.order=order
    this.keys=new Set()
    this.frames=new Map()
    this.overview=true
    this.terrain=document.createElement('canvas')
    new ResizeObserver(()=>this.resize()).observe(canvas)
    const locked=()=>document.pointerLockElement===canvas
    const cursor=document.getElementById('mapCursor'),capture=document.getElementById('capture')
    const hint=document.getElementById('captureHint')
    let mx=0,my=0,drag
    const release=()=>{if(locked())document.exitPointerLock()}
    const place=()=>{if(cursor)cursor.style.transform='translate('+mx+'px,'+my+'px)'}
    const resetDrag=()=>{drag=null;this.box=null}
    this.showCursor=action=>{
      if(canvas.dataset.cursor===action)return
      canvas.dataset.cursor=action
      const style=cursors[action].replace('"art/','"/castle/art/')
      canvas.style.cursor=style
      if(!cursor)return
      // Use Carnage's image and hotspot even when the OS cursor is locked.
      const match=style.match(/^(url\([^)]+\)) (\d+) (\d+)/)
      cursor.style.backgroundImage=match?match[1]:'none'
      cursor.style.marginLeft=match?-match[2]+'px':'-10px'
      cursor.style.marginTop=match?-match[3]+'px':'-10px'
      cursor.textContent=match?'':'⊘'
    }
    this.showCursor('select')
    if(capture){
      capture.onclick=async()=>{
        if(locked()){release();return}
        try{await canvas.requestPointerLock()}catch{this.captureError?.()}
      }
      document.addEventListener('pointerlockchange',()=>{
        resetDrag();stopEdge()
        capture.ariaPressed=String(locked())
        cursor.hidden=hint.hidden=!locked()
        if(locked()){mx=this.w/2;my=this.h/2;place()}
      })
      document.addEventListener('visibilitychange',()=>{if(document.hidden)release()})
      window.addEventListener('keydown',e=>{if(e.key==='Escape'){resetDrag();release();stopPan()}},true)
    }
    this.captureMode=playing=>{
      if(!playing)release()
      if(capture)capture.hidden=!playing||!!parent.LANcadeWindow||!canvas.requestPointerLock||!matchMedia('(pointer:fine)').matches
    }
    canvas.onwheel=e=>{
      e.preventDefault()
      if(e.shiftKey&&this.scene&&this.state){
        if(this.overview)this.home()
        this.scene.tilt(e)
        this.onTilt?.(this.scene.noDepth?null:this.scene.targetPitch)
        return
      }
      this.scale(e.deltaY<0?1.18:1/1.18,locked()?mx:e.offsetX,locked()?my:e.offsetY)
    }
    canvas.parentNode.oncontextmenu=e=>{
      e.preventDefault()
      if(locked()){this.destination(mx,my);return}
      const rect=canvas.getBoundingClientRect()
      if(e.target===canvas)this.destination(e.clientX-rect.left,e.clientY-rect.top)
    }
    this.edgeX=this.edgeY=0
    const stopEdge=()=>{this.edgeX=this.edgeY=0}
    const stopPan=()=>{
      stopEdge()
      if(this.scene)this.scene.vx=this.scene.vy=0
    }
    canvas.onpointerleave=()=>{stopEdge();if(!locked())this.pointer=null}
    window.addEventListener('blur',()=>{release();resetDrag();stopPan();this.keys.clear()})
    canvas.onpointerdown=e=>{
      if(e.button===2){resetDrag();return}
      if(e.button!==0&&e.button!==1)return
      if(e.button===1)e.preventDefault()
      stopPan()
      if(!locked())canvas.setPointerCapture(e.pointerId)
      const x=locked()?mx:e.offsetX,y=locked()?my:e.offsetY
      drag={x,y,point:this.world(x,y),button:e.button,select:e.button===0&&e.pointerType!=='touch'&&
        !this.room?.watch&&!!this.ownHero()}
    }
    canvas.onpointermove=e=>{
      if(locked()){
        mx=clamp(mx+e.movementX,0,this.w-1);my=clamp(my+e.movementY,0,this.h-1);place()
      }
      this.pointer={x:locked()?mx:e.offsetX,y:locked()?my:e.offsetY}
      if(!drag){
        stopEdge()
        if(e.pointerType==='mouse'&&this.state&&!this.overview&&this.w>600&&!e.buttons){
          const edge=(x,n)=>clamp((x-n+22)/22,0,1)-clamp((22-x)/22,0,1)
          this.edgeX=edge(locked()?mx:e.offsetX,this.w)
          this.edgeY=edge(locked()?my:e.offsetY,this.h)
        }
        return
      }
      const {x,y}=this.pointer
      if(drag.select){
        if(this.box||Math.hypot(x-drag.x,y-drag.y)>=5)this.box={origin:{x:drag.x,y:drag.y},end:{x,y}}
        return
      }
      if(this.overview)return
      const p=this.world(x,y)
      this.x+=drag.point.x-p.x
      this.y+=drag.point.y-p.y
      this.limit()
    }
    canvas.onpointerup=event=>{
      const e=locked()?{offsetX:mx,offsetY:my}:event
      if(drag&&this.box){
        if(this.heroInside(this.box))this.selectHero()
        else if(this.heroMode)this.clearHero?.()
      }else if(drag?.button===0&&Math.hypot(e.offsetX-drag.x,e.offsetY-drag.y)<6){
        const p=this.world(e.offsetX,e.offsetY)
        const f=this.hit(p),hero=this.ownHero()
        const shop=this.shopHit(p)
        if(hero&&!this.room.watch&&this.heroInside({origin:{x:e.offsetX,y:e.offsetY},end:{x:e.offsetX,y:e.offsetY}}))this.selectHero()
        else if(shop)this.visitShop(shop.id)
        else if(f&&this.state)order(f.id)
        else if(this.overview&&this.state)this.focus(this.world(e.offsetX,e.offsetY))
      }
      resetDrag()
    }
    canvas.onpointercancel=canvas.onlostpointercapture=resetDrag
    this.mousePan=()=>{
      if(drag||this.overview||!this.state||this.state.order||this.w<=600)return false
      const mouse=parent.PARTY?.mouse
      if(mouse)return mouse.velocity(this.edgeX,this.edgeY,locked())
      return {x:this.edgeX*660,y:this.edgeY*660}
    }

    const locate=e=>{
      const r=mini.getBoundingClientRect()
      return {x:(e.clientX-r.left)*this.map.W/r.width,y:(e.clientY-r.top)*this.map.H/r.height}
    }
    mini.oncontextmenu=e=>{
      e.preventDefault()
      const p=locate(e)
      if(this.chestOrder(p,this.map.W/20))return
      const f=this.map.castles.find(f=>distance(f,p)<this.map.W/23)
      if(this.heroMode)this.heroOrder(p,f)
      else if(f)order(f.id)
    }
    mini.onpointerdown=e=>{
      if(e.button)return
      mini.setPointerCapture(e.pointerId)
      this.focus(locate(e))
    }
    mini.onpointermove=e=>{if(mini.hasPointerCapture(e.pointerId))this.focus(locate(e))}
  }
  load(room){
    this.room=room
    if(this.scene)this.scene.config.gore=room.options.gore??0
    const key=JSON.stringify([room.seed,room.slots,room.options.land,room.options.grouped])
    if(key===this.key)return
    this.key=key
    this.scene?.dispose()
    this.map=arena(room.seed,room.slots,room.options.grouped)
    const {W,H,castles}=this.map
    this.mini.width=Math.round(this.mini.height*W/H)
    this.clearings=clearings(this.map)
    Object.assign(this.map,{land:room.options.land,clearings:this.clearings,bridges:[]})
    this.scene=new WarScene(this)
    this.byId=new Map(castles.map(f=>[f.id,f]))
    this.layer=warGround(this.map)
    this.terrain.width=1280
    this.terrain.height=Math.round(1280*H/W)
    const c=this.terrain.getContext('2d')
    c.scale(this.terrain.width/W,this.terrain.height/H)
    this.layer.draw(c,0,0,W,H,this.clearings)
    this.frames.clear()
    this.resize()
  }
  update(state){
    this.received=performance.now()
    // Animate only transitions in live play, never an initial snapshot.
    if(!this.state||!state||state.order)this.wardStarts=new Map()
    else for(const f of state.forts){
      if(f.shield>state.tick&&f.shield>(this.state.forts.find(old=>old.id===f.id)?.shield??0))
        this.wardStarts.set(f.id,this.received)
    }
    this.scene.receive(state,this.state,this.received,this.room.speed??1)
    this.previous=this.current
    this.state=state
    const self=state?.players[this.room.side]
    this.timers=self&&!this.room.watch&&!state.order?self.plots.map((b,i)=>b&&productionTimers(b,state.tick,self.full?.[i],state.end)):[]
    const mapSize=globalThis.lcPersonal?.map||0
    this.mini.style.scale=String([1,.8,1.1][mapSize])
    this.mini.style.maxWidth=mapSize===2?'90%':''
    this.mini.hidden=!state||this.overview
    this.current=new Map(state?.units.map(u=>[u[0],u]))
  }
  resize(){
    if(!this.map)return
    this.w=this.canvas.width=Math.max(1,this.canvas.clientWidth)
    this.h=this.canvas.height=Math.max(1,this.canvas.clientHeight)
    this.base=Math.min(this.w/this.map.W,this.h/this.map.H)
    if(this.overview)this.fit()
    else this.limit()
  }
  fit(){
    this.overview=true
    this.z=this.base
    this.x=this.map.W/2;this.y=this.map.H/2
    this.scene.vx=this.scene.vy=0
    this.scene.camera(this)
    this.mini.hidden=true
  }
  home(){this.focus(this.byId.get(this.room.slots[this.room.side].castle))}
  focus(p){
    if(this.overview)this.z=Math.max(1,this.base*1.35)
    this.overview=false
    this.mini.hidden=!this.state
    this.x=p.x;this.y=p.y
    this.scene.vx=this.scene.vy=0
    this.limit()
  }
  limit(){
    const w=Math.min(this.w/this.z,this.map.W)/2,h=Math.min(this.h/this.z,this.map.H)/2
    this.x=clamp(this.x,w,this.map.W-w);this.y=clamp(this.y,h,this.map.H-h)
    this.scene.camera(this)
  }
  world(x,y){return this.scene.depth?.unproject(x,y)??{x:this.x+(x-this.w/2)/this.z,y:this.y+(y-this.h/2)/this.z}}
  scale(f,x=this.w/2,y=this.h/2){
    if(!this.map)return
    const p=this.world(x,y),previous=this.z
    this.z=clamp(this.z*f,this.base,Math.max(this.base,2.4))
    if(this.z===this.base){this.fit();return}
    this.overview=false;this.mini.hidden=!this.state
    this.limit()
    if(f<1&&this.z>=previous-.0001){this.fit();return}
    const q=this.world(x,y)
    this.focus({x:this.x+p.x-q.x,y:this.y+p.y-q.y})
  }
  hit(p){return this.map.castles.find(f=>distance(f,p)<Math.max(112,29/this.z))}
  ownHero(){
    if(this.room?.watch)return
    return this.state?.units.find(u=>u[1]===this.room.side&&u[10]===5)
  }
  heroInside({origin,end}){
    const h=this.ownHero()
    if(!h||this.room.watch)return false
    const pos=this.heroPos??this.scene.project(h[3],h[4])
    // Scale the drag box to the native Carnage hero hit ellipse.
    const k=heroSize/Math.max(18,64*pos.k)
    const local=p=>({x:(p.x-pos.x)*k,y:(p.y-pos.y)*k})
    return boxHitsHero({id:h[0],x:0,y:0},emptyPoses,{origin:local(origin),end:local(end)})
  }
  selection(c){
    const box=this.box,point=this.pointer
    const fort=point&&this.state&&!this.state.order&&!box&&!this.room.watch&&!this.heroMode&&!this.magicMode&&
      this.hit(this.world(point.x,point.y))
    const hover=fort&&this.state.forts.some(f=>f.id===fort.id&&f.hp)?fort.id:undefined
    if(hover!==this.hoverFort){
      this.hoverFort=hover
      this.previewFlag?.(hover)
    }
    const marked=box&&this.heroInside(box)
    if(box){
      const {origin:a,end:b}=box
      c.save()
      c.fillStyle='#73ff7225';c.fillRect(a.x,a.y,b.x-a.x,b.y-a.y)
      c.strokeStyle='#10220fc9';c.lineWidth=3;c.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y)
      c.strokeStyle='#9bff6c';c.lineWidth=1;c.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y)
      c.restore()
    }
    if(this.heroPos&&(marked||this.heroMode)&&!this.room.watch){
      const {x,y,k}=this.heroPos,r=Math.max(9,30*k)
      outline(c,x,y-r*.66,r*2,r*2,'#75ff60',1)
    }
    if(!point||!this.state||box||this.room.watch)return this.showCursor('select')
    const p=this.world(point.x,point.y),f=this.hit(p)
    if(this.heroInside({origin:point,end:point}))return this.showCursor('select')
    if(p.x<0||p.y<0||p.x>this.map.W||p.y>this.map.H)return this.showCursor('blocked')
    if(this.state.chest&&distance(p,this.state.chest)<Math.max(48,28/this.z))return this.showCursor('inspect')
    if(this.shopHit(p))return this.showCursor('service')
    if(this.magicMode&&f)return this.showCursor('cast')
    if(this.heroMode&&this.ownHero()){
      if(this.enemyAt(p)||f&&f.team!==this.room.slots[this.room.side].team)return this.showCursor('attack')
      return this.showCursor('move')
    }
    this.showCursor(f||this.state.units.some(u=>this.near(p,u))?'inspect':'select')
  }
  enemyAt(p){
    const team=this.room.slots[this.room.side].team
    return this.state.units.find(u=>this.room.slots[u[1]].team!==team&&this.near(p,u))
  }
  near(p,u){
    const pos=this.scene.project(u[3],u[4]),mouse=this.scene.project(p.x,p.y)
    const size=Math.max(22,(u[10]===5?64:48)*pos.k)
    return ((mouse.x-pos.x)/(.48*size))**2+((mouse.y-pos.y+.31*size)/(.56*size))**2<=1
  }
  shopHit(p){
    if(this.z<.47||this.room.watch||!this.state?.players[this.room.side].hero)return
    const team=this.room.slots[this.room.side].team
    return this.map.castles.find((f,i)=>f.team===team&&shopOpen(this.state.forts[i],this.state.tick)&&distance(p,merchant(f))<45)
  }
  chestOrder(p,radius){
    const chest=this.state?.chest
    if(!chest||this.room.watch||!this.ownHero()||distance(p,chest)>radius)return false
    this.heroOrder({x:chest.x,y:chest.y})
    return true
  }
  destination(x,y){
    if(!this.state)return
    const p=this.world(x,y),f=this.hit(p)
    if(this.chestOrder(p,Math.max(48,28/this.z)))return
    if(this.heroMode){
      if(this.heroInside({origin:{x,y},end:{x,y}}))return
      this.heroOrder(p,this.shopHit(p)??f,this.enemyAt(p))
    }else if(f)this.order(f.id)
  }
  toggleOverview(){if(this.overview)this.home();else this.fit()}
  // Carnage uses a 188 px keep centred 40 px above its anchor.
  fire(c,x,y,width,hp,max){
    c.save()
    c.translate(x,y)
    c.scale(width/188,width/188)
    const end={x:0,y:40}
    if(hp)fortFire(c,end,hp,max,this.scene.time)
    else smoulder(c,end,this.scene.time)
    c.restore()
  }
  paintFort(c,{f,hp,max,shield,keep,level,width,expansion}){
    this.scene.depth?.anchor(c,f.x,f.y)
    const tint=colors[f.team],theme=this.scene.theme
    const w=Math.max(width,50/this.z)
    const sprite=f.race?playerTile(orc[theme][level-1],0,0,128,128,tint):null
    if(!hp||sprite)c.drawImage(hp?sprite:ruinTile(theme,level,tint,sprite),f.x-w/2,f.y-w/2,w,w)
    else stronghold(c,theme,level-1,f.x,f.y,w,tint)
    if(hp&&expansion&&this.z>=.47){
      const progress=clamp(1-(expansion.ready-this.state.tick-this.scene.buildStep)/fortBuildTicks,0,1)
      const size=fortStages[level].width
      constructionFrame(c,f.x,f.y+size*.3,size,progress,this.scene.time,()=>{
        if(f.race)c.drawImage(playerTile(orc[theme][level],0,0,128,128,tint),f.x-size/2,f.y-size/2,size,size)
        else stronghold(c,theme,level,f.x,f.y,size,tint)
      })
    }
    if(keep&&this.z>=.47)this.scene.lamp(c,keep,level)
    if(this.z>=unitDetailZoom&&(!hp||hp<max*.75))this.fire(c,f.x,f.y,w,hp,max)
    if(shield>this.state?.tick&&hp&&this.z>=unitDetailZoom)this.ward(c,f,w)
  }
  ward(c,f,w){
    const time=this.scene.time/480
    const age=this.last-this.wardStarts.get(f.id)
    const flash=age<600&&this.wardBursts<2
    if(flash)this.wardBursts++
    const reduced=this.scene.reduced.matches
    c.save()
    c.imageSmoothingEnabled=false
    for(const side of [-1,0,1]){
      const x=Math.round(f.x+side*w*.39),y=Math.round(f.y+w*(side ? .12 : .35)+Math.sin(time+side)*2)
      const size=side?28:40
      const light=c.createRadialGradient(x,y,0,x,y,size*.8)
      light.addColorStop(0,'#ffec8acc');light.addColorStop(1,'#ff9b1600')
      c.fillStyle=light;c.fillRect(x-size,y-size,size*2,size*2)
      c.drawImage(wardSprite,x-size/2,y-Math.round(size*.41),size,Math.round(size*.82))
      if(!side&&flash){
        c.save()
        c.globalAlpha=reduced?1:clamp((600-age)/480,0,1)
        c.strokeStyle='#ffed9c';c.lineWidth=2
        c.beginPath();c.arc(x,y,23,0,Math.PI*2);c.stroke()
        if(!reduced)for(const dir of [-1,1])for(const dy of [-1,1]){
          const r=16+age*.024
          c.fillStyle='#fff5b4'
          c.fillRect(x+dir*r-3,y+dy*r,7,1)
          c.fillRect(x+dir*r,y+dy*r-3,1,7)
        }
        c.restore()
      }
      if(!reduced)for(let j=0;j<5;j++){
        const phase=(time*.38+j*.37+Math.abs(side)*.12)%1
        const a=x+Math.round(Math.sin(j*4+side)*size*.6),b=y-Math.round(phase*size*1.35)
        c.fillStyle=phase<.6?'#fff5b4':'#e49c29'
        c.fillRect(a,b,2,2)
        if(phase>.35&&phase<.53){c.fillRect(a-2,b,6,1);c.fillRect(a,b-2,1,6)}
      }
    }
    c.restore()
  }
  paintSite(c,site){
    const {x,y,k,owner,spriteWidth,b,race,time}=site
    this.scene.depth?.anchor(c,x,y)
    const theme=this.scene.theme,tint=colors[owner]
    if(site.ruined){
      const sprite=site.sheet?playerTile(site.sheet,0,time?96:0,96,96,tint):
        playerTile(art.structures,k*128,(2*theme+Number(!!time))*128,128,128,tint)
      c.drawImage(ruinTile(theme,1,tint,sprite),x-spriteWidth/2,y-spriteWidth*.8,spriteWidth,spriteWidth)
      this.fire(c,x,y-spriteWidth*.3,spriteWidth,0)
      return
    }
    const draw=scaffold=>{
      if(site.fort)structure(c,art.structures,theme,k,x,y,spriteWidth,scaffold,false,tint)
      else house(c,b.kind,race,theme,x,y-spriteWidth*.3,spriteWidth,tint,scaffold,b.level===2)
    }
    draw(time)
    if(time){
      const progress=clamp(site.progress+this.scene.buildStep/buildTicks,0,1)
      constructionFrame(c,x,y,spriteWidth,progress,this.scene.time,()=>draw(false))
      meter(c,x,y-spriteWidth*.8-9,54,progress,'#ffc450')
    }else if(this.heroMode&&site.shop){
      c.save()
      c.fillStyle='#061320';c.fillRect(x-35,y,70,19)
      c.fillStyle='#ffdf89';c.textAlign='center';c.font='bold 14px Segoe UI'
      c.fillText('Händler',x,y+14)
      c.restore()
    }
    this.scene.lamp(c,site)
  }
  location(u,t){
    const old=this.previous?.get(u[0])??u
    return {px:old[3]+(u[3]-old[3])*t,py:old[4]+(u[4]-old[4])*t}
  }
  aura(c,{u,px,py},t){
    const spec=champions[u[15]],ours=u[1]===this.room.side&&!this.room.watch
    const pulse=u[16]>this.state.tick
    if(!pulse&&!(ours&&this.heroMode))return
    c.save()
    const skill=ours&&this.feedback?.skill
    const miss=!pulse&&skill?.range&&this.last-skill.since<450
    c.strokeStyle=miss?'#ffad72':spec.color;c.lineWidth=(miss?3:pulse?2:1)/this.z
    if(!pulse&&!miss)c.setLineDash([6,8])
    c.globalAlpha=miss?1:pulse?.7:.45
    c.beginPath();c.arc(px,py,(u[17]??spec.radius)*(pulse?1-(u[16]-this.state.tick-t)/9:1),0,7);c.stroke()
    if(pulse){c.globalAlpha=.16;c.fillStyle=spec.color;c.fill()}
    c.restore()
  }
  sprite(c,u,t,px,py){
    const [id,owner,row,,,facing,walk,attack]=u
    const old=this.previous?.get(id)||u,lerp=(a,b)=>a+(b-a)*t
    const turn=(facing-old[5])/100
    const angle=this.scene.reduced.matches?facing/100:old[5]/100+Math.atan2(Math.sin(turn),Math.cos(turn))*t
    const color=colors[this.room.slots[owner].team]
    c.fillStyle=color
    const frames=meleeFrames(row)
    const cast=champions[u[15]]?.cast
    const spellPose=cast?.[cast.length-(u[16]-this.state.tick)]
    const pose=attack?frames[frames.length-1-attack]:old[7]?frames.at(-1):
      walk!==old[6]?walkingPose(row,lerp(old[6],walk)/9):spellPose??0
    const key=[color,row,pose,Math.round(angle*4/Math.PI),u[15]].join()
    const box=u[10]===5?champion:u[10]===4?siegeEngine:footSoldier
    let img=this.frames.get(key)
    if(!img){
      img=document.createElement('canvas')
      img.width=box.width;img.height=box.height
      const ctx=img.getContext('2d')
      ctx.imageSmoothingEnabled=false
      fighter(ctx,row,pose,angle,box.x,box.y,u[10]===5?68:49,color,u[15])
      // Bound the sprite and dependent moonlight caches across long battles.
      if(this.frames.size>=640)this.frames.delete(this.frames.keys().next().value)
      this.frames.set(key,img)
    }
    const x=Math.round(px-box.x),y=Math.round(py-box.y)
    const light=this.scene.detail.level>1?this.scene.night:0
    // Crossfade only at dawn and dusk. At either endpoint one blit suffices.
    if(light>=.99)c.drawImage(moonlight(img),x,y)
    else{
      c.drawImage(img,x,y)
      if(light>.01){
        c.save();c.globalAlpha*=light;c.drawImage(moonlight(img),x,y);c.restore()
      }
    }
  }
  unit(c,{u,px,py},t,labels){
    const owner=u[1],color=colors[this.room.slots[owner].team]
    this.scene.depth?.anchor(c,px,py)
    c.fillStyle=color
    if(owner===this.room.side&&!this.room.watch&&u[10]!==5){
      const preview=this.magicMode?this.courierTarget!=null&&u[13]&&u[9]!==this.courierTarget:
        this.hoverFort!=null&&this.hoverFort!==this.room.slots[owner].castle&&
        this.hoverFort!==this.state.players[owner].target&&this.state.reserves?.includes(u[0])
      if(preview||globalThis.lcPersonal?.units){
        c.save();c.strokeStyle=preview?'#ffde72':'#fff';c.lineWidth=(preview?2.5:1.5)/this.z
        const r=preview?Math.max(15,6/this.z):12
        c.beginPath();c.ellipse(px,py,r,r*.6,0,0,7);c.stroke();c.restore()
      }
    }
    if(u[10]===5){
      const ours=owner===this.room.side&&!this.room.watch
      c.save()
      const r=Math.max(21,6/this.z)
      c.strokeStyle=ours?'#ffd569':'#f1f3ff';c.lineWidth=2/this.z
      c.beginPath();c.ellipse(px,py,r,r*.62,0,0,7);c.stroke()
      c.restore()
    }
    if(this.z<unitDetailZoom){
      c.beginPath();c.arc(px,py,2.6/this.z,0,7)
      c.lineWidth=2/this.z;c.strokeStyle='#100c1dc9';c.stroke();c.fill();return
    }
    this.sprite(c,u,t,px,py)
    const loot=u[10]===5&&/^\+(?:\d+ Gold| Trank)$/.test(u[14])?u[14]:null
    if(u[10]===5){
      const mine=owner===this.room.side&&!this.room.watch
      const name=(mine?'★ ':'')+champions[u[15]].name+' · '+u[11]
      labels.push({px,py,mine,name,color,fraction:u[8]/u[12],rise:u[18]-this.state.tick,loot})
    }else if(u[8]<u[12]){
      troopHealth(c,this.scene.project(px,py),u[8],u[12])
    }
    if(u[10]!==5&&u[11]===2){
      c.fillStyle='#301d0d';c.fillRect(px-4,py+4,8,5)
      c.fillStyle='#ffe28a';c.fillRect(px-3,py+5,2,3);c.fillRect(px+1,py+5,2,3)
    }
    if((u[14]||u[19])&&!loot){
      const marker=u[14]||(u[19]==='rush'?'»':'−')
      c.fillStyle=marker==='−'?'#ff9792':marker==='»'?'#93ffda':marker.startsWith('+')?'#85ffb4':marker==='➜'?'#9aefff':'#ffe290'
      const p=this.scene.project(px,py)
      c.save();c.resetTransform()
      c.font='bold 13px Segoe UI';c.textAlign='center';c.strokeStyle='#101723';c.lineWidth=3
      const x=Math.round(p.x),y=Math.round(p.y-46*p.k)-5
      c.strokeText(marker,x,y);c.fillText(marker,x,y)
      c.restore()
    }
  }
  draw(ms){
    if(!this.map||!this.w)return
    const {map,state,room,w,h,scene}=this
    scene.detail.sample(globalThis.lcPersonal?.warDetail??0,ms-this.last,
      !!state&&!state.order&&!this.overview&&!document.hidden)
    const dt=Math.min(.06,(ms-(this.last||ms))/1000)
    this.last=ms
    this.wardBursts=0
    if(!this.overview){
      scene.move(this,dt,this.mousePan())
      const offset=shakeOffset(scene,ms),{x,y}=this
      if(offset){this.x+=offset.x;this.y+=offset.y}
      this.limit()
      if(offset){this.x=x;this.y=y}
    }
    const {z}=this,{left:x,top:y,depth}=scene
    const screen=this.canvas.getContext('2d')
    screen.resetTransform();screen.fillStyle='#061320';screen.fillRect(0,0,w,h)
    screen.save();screen.imageSmoothingEnabled=false
    const items=map.castles.map((f,i)=>{
      const fort=state?.forts[i],level=fort?.level??1,width=fortStages[level-1].width
      return {f,level,width,y:f.y+width*.39,hp:fort?.hp??f.max,max:fort?.max??f.max,
        shield:fort?.shield,expansion:fort?.expansion}
    })
    const t=clamp((ms-this.received)/100,0,1),labels=[]
    const actors=(state?.units??[]).map(u=>({u,...this.location(u,t)}))
    let c=scene.ground(this,screen,items,ms,t,orc,actors)
    for(const a of actors)if(a.u[10]===5)this.aura(c,a,t)
    const self=room.watch?null:state?.players[room.side]
    if(self&&!this.heroMode){
      c.save()
      c.setLineDash([6/z,9/z])
      if(!scene.reduced.matches&&!this.overview)c.lineDashOffset=-(ms%1500)*.01/z
      c.beginPath()
      for(const v of marchPath(map,self))c.lineTo(v.x,v.y)
      c.strokeStyle='#321e14bd';c.lineWidth=4/z;c.stroke()
      c.strokeStyle='#ffe397';c.lineWidth=2/z;c.stroke()
      c.restore()
    }
    if(depth){scene.renderer.finish(screen);c=screen}
    // Reserve room for tall sprites and effects at the camera edges. Keep
    // the complete actor list for targeting, the minimap and combat text.
    const visible=(px,py,r)=>px>=x-r&&py>=y-r&&px<=x+scene.w+r&&py<=y+scene.h+r
    // Keep every footprint below every sprite, even in a melee.
    if(z>=unitDetailZoom)for(const {u,px,py} of actors){
      if(!visible(px,py,60))continue
      depth?.anchor(c,px,py)
      footprint(c,u,px,py,colors[room.slots[u[1]].team])
    }
    if(z>=unitDetailZoom)for(const {u,start} of scene.fallen){
      if(u[10]!==5||!visible(u[3],u[4],160))continue
      const phase=deathPhase(u[2],Math.max(0,ms-start))
      if(!phase?.opacity)continue
      depth?.anchor(c,u[3],u[4])
      c.save();c.globalAlpha=phase.opacity
      fighter(c,u[2],phase.pose,u[5]/100,u[3],u[4],u[10]===5?68:49,colors[room.slots[u[1]].team],u[15])
      c.restore()
    }
    for(const site of items.flatMap(a=>a.sites??[]))items.push({site,y:site.y})
    const chest=state?.chest
    if(chest)items.push({chest,y:chest.y})
    for(const a of actors)items.push({...a,y:a.py})
    for(const a of items.sort((a,b)=>a.y-b.y)){
      if(a.f){
        if(this.overview||visible(a.f.x,a.f.y,380))this.paintFort(c,a)
      }
      else if(a.chest){
        depth?.anchor(c,chest.x,chest.y)
        drawChest(c,chest.x,chest.y,Math.max(chestSize,26/z),state.tick<chest.at,scene.reduced.matches?0:ms,z<.5)
      }
      else if(a.site)this.paintSite(c,a.site)
      else if(visible(a.px,a.py,160))this.unit(c,a,t,labels)
    }
    if(state)scene.overlay(c,ms)
    c.restore()
    const commanding=self?.hero?.id&&this.heroMode&&!room.watch&&!state.order
    const goal=commanding&&(this.feedback?this.feedback.destination(self.hero,state.tick):self.hero.goal)
    if(commanding&&this.feedback){
      const {unit,fort}=this.feedback.target(self.hero,state.tick)
      const foe=unit!=null&&actors.find(a=>a.u[0]===unit)
      const keep=fort!=null&&this.byId.get(fort)
      if(foe){
        const {x,y,k}=scene.project(foe.px,foe.py),r=Math.max(10,(foe.u[10]===5?32:23)*k)
        outline(c,x,y-r*.66,r*2,r*2,'#ff6947',1)
      }else if(keep){
        const {x,y,k}=scene.project(keep.x,keep.y)
        const level=state.forts.find(f=>f.id===fort)?.level??1
        const size=Math.max(40,fortStages[level-1].width*k)
        outline(c,x,y,size,size,keep.team===self.team?'#ffda78':'#ff6947',1)
      }
    }
    if(goal)this.drawDestination(c,scene.project(goal.x,goal.y),ms)
    c.font='650 16px Grenze,Georgia,serif';c.textAlign='center'
    for(const {f,hp,max,shield,level,width:size,expansion} of items)if(f){
      const point=scene.project(f.x,f.y),b=point.y
      if(point.x<0||point.x>w||b<0||b>h)continue
      const top=Math.round(Math.max(2,b-Math.max(49,size*.43*point.k+24))),target=f.id===self?.target
      const name=this.overview?'B'+(f.id+1):fortStages[level-1].name+' '+(f.id+1)
      const guarded=hp&&shield>state?.tick
      const home=self?.castle===f.id,en=document.documentElement.lang==='en'
      const role=home?(en?' · You':' · Du'):target?(en?' · Target':' · Ziel'):''
      const status=guarded?' · '+(this.overview?'':en?'Shield ':'Schutz ')+Math.ceil((shield-state.tick)/10)+' s':''
      const label=(guarded?'B'+(f.id+1):name)+' · T'+(f.team+1)+role+status
      const caption=hp?label:'Gefallen'
      const width=Math.ceil(c.measureText(caption).width/2)*2+(guarded?38:18)
      const a=Math.round(clamp(point.x,width/2+3,w-width/2-3))
      c.fillStyle='#09070b9e';c.fillRect(a-width/2-2,top-1,width+4,26)
      c.fillStyle='#140e0af2';c.fillRect(a-width/2,top,width,22)
      c.strokeStyle=target?'#ffcd56':colors[f.team];c.lineWidth=target?3:1
      c.strokeRect(a-width/2+.5,top+.5,width-1,21)
      c.fillStyle='#ffdf9621';c.fillRect(a-width/2+2,top+2,width-4,2)
      if(guarded)c.drawImage(wardSprite,a-width/2+4,top+1,21,17)
      c.fillStyle=guarded?'#ffe593':colors[f.team];c.fillText(caption,a+(guarded?10:0),top+15)
      if(hp){
        // Carnage anchors the meter 87 px below the centre of its 188 px keep.
        // Keep the same footprint for all four stages, including tilted views.
        const k=Math.max(.56,point.k)
        const foot=Math.round(b+Math.max(size*point.k,50)*87/188)
        c.save()
        c.setTransform(k,0,0,k,Math.round(point.x),foot)
        meter(c,0,0,125,hp/max,healthColor(hp,max))
        if(!this.overview)gemBar(c,0,11,level,f.owners.length===1?colors[f.team]:'#ffcd57',fortStages.length)
        c.restore()
      }
      const build=hp&&buildTimer(expansion,state?.tick,fortBuildTicks)
      if(build&&!this.overview){
        meter(c,a,top+31,124,build.progress,'#ffc450')
        paintTimers(c,{x:a,y:top+48,k:point.k},{build})
      }
    }
    // Keep the clocks round and readable in both flat and tilted views.
    if(!this.overview)for(const {site} of items){
      if(!site||site.ruined)continue
      const timers=site.shop&&site.time?{build:buildTimer(site.shop,state.tick)}:
        site.player===room.side?this.timers[site.plot]:null
      if(timers)paintTimers(c,scene.project(site.x,site.y),timers)
    }
    // Keep the sprite in depth order, but draw hero identifiers above towers.
    for(const label of labels.sort((a,b)=>a.mine-b.mine)){
      const pos=scene.project(label.px,label.py),a=Math.round(pos.x),b=Math.max(18,Math.round(pos.y-50*pos.k))
      if(a<0||a>w||pos.y<0||b>h)continue
      c.fillStyle='#140e0a';c.fillRect(a-23,b,46,6)
      c.fillStyle=healthColor(label.fraction,1);c.fillRect(a-22,b+1,44*label.fraction,4)
      c.fillStyle=label.mine?'#ffdf89':'#fff'
      c.strokeStyle='#061320';c.lineWidth=3
      c.strokeText(label.name,a,b-3);c.fillText(label.name,a,b-3)
      if(label.loot){
        const y=b-(label.rise>0?60:24)
        c.fillStyle='#ffdd72';c.strokeText(label.loot,a,y);c.fillText(label.loot,a,y)
      }
      if(label.rise>0){
        const top=b-21-(16-label.rise+t)*1.5
        c.fillStyle='#ffdc78'
        c.strokeText('↑ Stufe +1',a,top);c.fillText('↑ Stufe +1',a,top)
      }
    }
    scene.drawNumbers(c,ms,items)
    const selected=actors.find(a=>a.u[10]===5&&a.u[1]===room.side)
    this.heroPos=selected&&scene.project(selected.px,selected.py)
    this.selection(c)
    if(this.mini.hidden)return
    const m=this.mini.getContext('2d'),sx=this.mini.width/map.W,sy=this.mini.height/map.H
    m.drawImage(this.terrain,0,0,this.mini.width,this.mini.height)
    for(const u of state.units){
      m.fillStyle=colors[room.slots[u[1]].team];m.fillRect(u[3]*sx-2,u[4]*sy-2,5,5)
    }
    map.castles.forEach((f,i)=>{
      m.fillStyle=state.forts[i].hp?colors[f.team]:'#333'
      m.strokeStyle='#10151e';m.lineWidth=3
      m.fillRect(f.x*sx-9,f.y*sy-9,18,18);m.strokeRect(f.x*sx-9,f.y*sy-9,18,18)
      if(state.forts[i].hp&&state.forts[i].shield>state.tick)
        m.drawImage(wardSprite,f.x*sx-15,f.y*sy-31,30,25)
    })
    const hero=this.ownHero()
    if(hero){
      m.fillStyle='#ffdf89';m.strokeStyle='#201809';m.lineWidth=3
      m.beginPath();m.arc(hero[3]*sx,hero[4]*sy,8,0,7);m.stroke();m.fill()
    }
    m.strokeStyle='white';m.lineWidth=2
    if(depth)depth.outline(m,sx,sy)
    else m.strokeRect(x*sx,y*sy,w/z*sx,h/z*sy)
    if(self&&!state.order){
      for(const id of new Set([self.castle,self.target])){
        const f=this.byId.get(id)
        if(!f||!state.forts.find(b=>b.id===id)?.hp)continue
        const home=id===self.castle
        m.save()
        m.translate(Math.round(f.x*sx),Math.round(f.y*sy))
        // A white keep and a gold diamond remain distinct in grayscale.
        m.beginPath()
        if(home){
          m.moveTo(-14,-3);m.lineTo(0,-16);m.lineTo(14,-3)
          m.lineTo(14,12);m.lineTo(-14,12)
        }else{
          m.moveTo(0,-18);m.lineTo(18,0);m.lineTo(0,18);m.lineTo(-18,0)
        }
        m.closePath()
        m.lineJoin='round'
        m.strokeStyle='#160f08';m.lineWidth=12;m.stroke()
        m.strokeStyle=home?'#fff9e2':'#ffce44';m.lineWidth=6;m.stroke()
        m.restore()
      }
    }
    if(chest)drawChest(m,chest.x*sx,chest.y*sy+11,34,state.tick<chest.at,0,true)
    if(goal)this.drawDestination(m,{x:goal.x*sx,y:goal.y*sy},ms,true)
  }
  drawDestination(c,{x,y},ms,mini=false){
    // Screen-space strokes keep the marker legible above sprites and in 3D.
    const route=this.feedback?.route,pending=route?.pending
    const age=ms-route?.since
    const accent=!pending&&age<(this.scene.reduced.matches?400:300)
    const r=mini?12:pending?13:10
    c.save()
    c.translate(Math.round(x),Math.round(y))
    c.beginPath()
    if(pending){
      for(let i=0;i<4;i++){
        c.moveTo(r*Math.cos(.3+i*Math.PI/2),r*Math.sin(.3+i*Math.PI/2))
        c.arc(0,0,r,.3+i*Math.PI/2,(i+1)*Math.PI/2-.3)
      }
    }else{
      c.arc(0,0,r,0,Math.PI*2)
      c.moveTo(3,0);c.arc(0,0,3,0,Math.PI*2)
    }
    c.lineWidth=mini?8:accent?5:4;c.strokeStyle='#23170ddd';c.stroke()
    c.lineWidth=mini?4:accent?3:2;c.strokeStyle=pending?'#fff5ce':accent?'#fff2a1':'#ffce57';c.stroke()
    c.restore()
  }
}
