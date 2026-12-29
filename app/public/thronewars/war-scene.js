import {art,biome,effect} from '../castle/art.js'
import {cameraMotion} from '../castle/camera-motion.js'
import {readPitch,savePitch,wheelPitch,tiltCamera} from '../castle/perspective.js'
import {lightsFor,lightSpill,dusk,lamps,groundLight} from '../castle/lighting.js'
import {DetailLevel} from './war-detail.js'
import {illuminate} from '../castle/daylight.js'
import {lightGround,atmosphere} from '../castle/environment.js'
import {waterSurface} from '../castle/water.js'
import {GroundBuffer} from '../castle/tiles.js'
import {castShadow} from '../castle/shadows.js'
import {waveTicks as climateTicks} from '../castle/rules.js'
import {troops,colors,buildTicks} from './kingdoms.js'
import {merchant,shopRadius} from './gear.js'
import {houseSheet} from './arsenal.js'
import {chestSprite,chestSize,chestFoot,chestLight} from './treasure.js'
import {flyingShots,drawShot,explosion,explosive} from '../castle/air.js'
import {impactFlash,lights} from '../castle/motion.js'
import {halo,burst,explosionLight} from '../castle/indicators.js'
import {splatter,debris,deathPhase} from '../castle/gore.js'

const flightMs=760,settleMs=480,numberMs=2210,damageWindowMs=500
export const unitDetailZoom=.42

// Fade fill and outline as one image so the dark stroke doesn't muddy the
// colour. Common damage values reuse the same tile in large battles.
const numberTiles=new Map()
function numberTile(amount,gold,size){
  const key=size+'/'+amount+(gold?'g':'')
  if(numberTiles.has(key))return numberTiles.get(key)
  const tile=document.createElement('canvas')
  tile.width=64;tile.height=32
  const c=tile.getContext('2d')
  c.textAlign='center';c.textBaseline='middle'
  c.lineJoin='round';c.lineWidth=4
  c.font='bold '+size+'px Grenze,Georgia,serif'
  c.strokeStyle=gold?'#321800':'#160d0a'
  if(gold){
    const fill=c.createLinearGradient(0,7,0,25)
    fill.addColorStop(0,'#fff5b0');fill.addColorStop(.55,'#ffdb4d');fill.addColorStop(1,'#ffab18')
    c.fillStyle=fill
  }else c.fillStyle=amount<0?'#ff6461':'#75ff93'
  const text=(amount<0?'−':'+')+Math.abs(amount)
  c.strokeText(text,32,16);c.fillText(text,32,16)
  if(numberTiles.size>=256)numberTiles.delete(numberTiles.keys().next().value)
  numberTiles.set(key,tile)
  return tile
}

// The two game modes have different production intervals. Advance the shared
// weather on the Carnage clock, independently of Castle Wars reinforcements.
export function skyTime(tick){
  return {tick,wave:1+Math.floor(tick/climateTicks)}
}

// Use the very same footprint for the living structure, its explosion and ruin,
// even if the camera was elsewhere when the fortress fell.
function sitesFor(f,state,fort){
  const angle=Math.atan2(f.gate.y-f.y,f.gate.x-f.x)
  const tick=fort.fallen??state.tick,plots=[]
  const progress=b=>b.progress??(b.ready==null?0:1-(b.ready-tick)/buildTicks)
  for(const id of f.owners){
    const p=state.players[id]
    const structures=p.plots??p.buildings
    structures?.forEach((b,plot)=>{if(b)plots.push({b,race:p.race,player:id,plot})})
  }
  const sites=plots.map(({b,race,player,plot},i)=>{
    const row=Math.floor(i/12),r=142+row*62
    const a=angle+Math.PI+((i%12)-(Math.min(12,plots.length-row*12)-1)/2)*.375
    const k=troops[b.kind].building[race]
    const spriteWidth=58
    return {x:f.x+Math.cos(a)*r,y:f.y+Math.sin(a)*r+spriteWidth*.3,b,race,k,player,plot,
      level:b.level,time:b.building??(b.ready>tick),progress:progress(b),spriteWidth,sheet:houseSheet(k),owner:f.team,ruined:!fort.hp}
  })
  const {shop,market}=fort
  if(shop||market){
    const {x,y}=merchant(f)
    sites.push({x,y:y+24,k:19,level:1,spriteWidth:80,owner:f.team,fort:f,shop,time:market?.building??(shop.ready>tick),progress:progress(shop??market),ruined:!fort.hp})
  }
  return sites
}

// Convert the compact Castle Wars snapshots into the world-space data used
// by the Castle Carnage camera, light sources, reflective water and weather.
export class WarScene{
  constructor(view){
    this.canvas=view.canvas
    this.detail=new DetailLevel()
    this.groundBuffer=new GroundBuffer(2600000)
    this.map=view.map
    this.theme=biome(view.map.land)
    this.config={land:view.map.land,wait:0,gore:view.room.options.gore??0}
    this.reduced=globalThis.LANcadeMotion
    this.pitch=readPitch()
    this.keys={has:key=>view.keys.has(key.slice(5).toLowerCase())}
    this.vx=this.vy=0
    this.shots=[];this.fx=[];this.missiles=[];this.fallen=[];this.numbers=[]
    this.prev=new Map()
    this.motion={unit:(c,atlas,a)=>view.sprite(c,a.u,a.t,0,0)}
  }
  dispose(){this.groundBuffer.release();this.renderer?.release()}
  receive(state,previous,ms,speed){
    if(!state||!previous||state.tick<previous.tick){this.fx=[];this.fallen=[];this.numbers=[];this.shake=null}
    const ticks=Math.min(speed,Math.max(1,state?.tick-previous?.tick||1))
    this.missiles=(state?.shots??[]).map(([x,y,projectile,tx,ty,age,steps,height,endHeight])=>({
      x,y,projectile,to:{x:tx,y:ty},height,endHeight,
      age:(age-ticks)/ticks,steps:steps/ticks,windup:0
    }))
    if(!state||!previous||previous.tick>=state.tick)return
    const old=new Map(previous.units.map(u=>[u[0],u]))
    const heals=new Set()
    const damage=new Map()
    for(const b of this.numbers){
      if(b.lastHit!=null&&ms-b.lastHit<=damageWindowMs)damage.set(b.unitId,b)
    }
    for(const cue of state.cues??[]){
      const [type,id,x,y,amount]=cue
      if(type==='fortDamage'){
        this.numbers.push({fortId:id,amount:-cue[2],start:ms,duration:numberMs})
        continue
      }
      if(type==='bounty')this.numbers.push({x,y,amount,start:ms,gold:true,duration:1800})
      if(type==='health'){
        if(amount>0)heals.add(id)
        const recent=amount<0&&damage.get(id)
        if(recent){
          recent.amount+=amount
          recent.x=x;recent.y=y
          recent.lastHit=ms
          // Extend the row without restarting its fade-in or upward drift.
          recent.duration=ms-recent.start+numberMs
          continue
        }
        const b={unitId:id,x,y,amount,start:ms,hero:old.get(id)?.[10]===5,duration:numberMs}
        if(amount<0){b.lastHit=ms;damage.set(id,b)}
        this.numbers.push(b)
      }
      if(type==='impact')this.fx.push({x,y,projectile:id,start:ms,duration:id==='shell'?620:240})
      if(type==='fallen'&&old.has(id)){
        const u=old.get(id)
        if(u[10]===4)this.fx.push({x:u[3],y:u[4],action:'blast',start:ms,duration:600})
        else{
          const hero=u[10]===5
          this.fallen.push({u,start:ms,x:u[3],y:u[4],r:(hero?68:49)/46,type:'blood',
            gore:hero?0:this.config.gore,tint:colors[state.players[u[1]].team],fallen:{hero,row:u[2],angle:u[5]/100}})
          if(this.fallen.length>145)this.fallen.shift()
        }
      }
    }
    for(const u of state.units){
      const last=old.get(u[0])
      if(!last)continue
      const heal=heals.has(u[0]),level=u[11]>last[11]
      const mark=u[14]!==last[14]&&u[14]
      if(heal||level||['❄','◆','↑','↓','✹','⚡'].includes(mark)){
        const projectile=heal||level?'heal':mark==='❄'?'ice':mark==='⚡'?'lightning':mark==='↓'?'death':'magic'
        this.fx.push({x:u[3],y:u[4],projectile,start:ms,duration:380})
      }
    }
    for(const fort of state.forts)if(!fort.hp&&previous.forts.some(a=>a.id===fort.id&&a.hp)){
      const f=this.map.castles.find(b=>b.id===fort.id)
      const {x,y}=f
      this.fx.push({x,y,action:'breach',r:80,start:ms,duration:590})
      for(const [i,site] of sitesFor(f,state,fort).entries()){
        this.fx.push({x:site.x,y:site.y,action:'blast',projectile:'fire',r:site.spriteWidth*.48,
          start:ms+70+(i%12)*24,duration:590})
      }
      const size=3.8*(1-Math.hypot(x-this.x,y-this.y)/750)
      if(size>.35&&(!this.shake||this.shake.start!==ms||this.shake.size<size))this.shake={start:ms,size}
    }
  }
  tilt(e){
    if(this.noDepth)return
    this.targetPitch=savePitch(wheelPitch(this,e))
  }
  camera(view){
    this.scale=view.z;this.x=view.x;this.y=view.y
    if(!view.overview&&view.state&&tiltCamera(this)){
      view.x=this.x;view.y=this.y;view.z=this.scale
    }else{
      this.depth=null
      this.w=view.w/view.z;this.h=view.h/view.z
      this.left=this.x-this.w/2;this.top=this.y-this.h/2
    }
  }
  move(view,dt,pan){
    this.x=view.x;this.y=view.y;this.scale=view.z
    cameraMotion(this,dt,pan)
    view.x=this.x;view.y=this.y
  }
  project(x,y){
    return this.depth?.project(x,y)??{x:(x-this.left)*this.scale,y:(y-this.top)*this.scale,k:this.scale}
  }
  ground(view,ctx,items,ms,t,orc,actors){
    const c=this.depth?this.renderer.begin(this.canvas):ctx
    const {left,top,w,h,scale}=this
    const {map,state,room}=view
    c.setTransform(scale,0,0,scale,-left*scale,-top*scale)
    c.imageSmoothingEnabled=false
    if(scale<unitDetailZoom)c.drawImage(view.terrain,0,0,map.W,map.H)
    else this.groundBuffer.draw(view.layer,c,left,top,w,h,view.clearings)
    if(!state)return c
    this.state=skyTime(state.tick)
    this.time=this.reduced.matches?0:ms
    this.buildStep=this.reduced.matches||state.order?0:t*(room.speed??1)
    this.night=dusk(state.tick)
    this.shots=view.overview?[]:flyingShots(this,this,t)
    this.fx=this.fx.filter(f=>ms-f.start<(f.r?900:f.duration))
    this.fallen=this.fallen.filter(f=>ms-f.start<15000)
    const keeps=[],buildings=[]
    const visible=(p,r)=>p.x+r>=left&&p.x-r<=left+w&&p.y+r>=top&&p.y-r<=top+h
    for(const [i,entry] of items.entries()){
      const {f,hp,max,level,width}=entry
      if(!visible(f,460))continue
      if(scale>=.47)entry.sites=sitesFor(f,state,state.forts[i])
      if(!hp)continue
      entry.keep={x:f.x,y:f.y,hp,max,level,orc:!!f.race,spriteWidth:width,spriteTop:width/2}
      keeps.push(entry.keep)
      if(entry.sites)buildings.push(...entry.sites)
    }
    const group={keeps,buildings,heroes:[],mobs:[],pets:[]}
    this.lights=lightsFor(this,group,ms)
    if(this.detail.level>1&&!view.overview&&scale>=unitDetailZoom){
      for(const {f,hp,width,sites} of items){
        if(hp||!visible(f,460))continue
        // The ruins already carry animated fires. Anchor their spill to
        // the same ground as the masonry, before projection and weather.
        const flicker=this.reduced.matches?1:1+.08*Math.sin(ms*.008+f.id)
        const power=(.12+.32*this.night)*flicker
        this.lights.push({x:f.x,y:f.y,r:width*.88,color:'#ff6d17',power})
        for(const site of sites??[])this.lights.push({x:site.x,y:site.y-12,r:54,color:'#ff7219',power:power*.72})
      }
    }
    const chest=state.chest
    const treasure=chest&&state.tick>=chest.at&&state.tick<chest.expires
    if(treasure&&visible(chest,160))this.lights.push(chestLight(chest,this.time,this.night))
    if(this.detail.level===3&&!view.overview&&[0,3,5].includes(map.land)){
      this.reflect??=waterSurface(map,{crop:true})
      for(const {u,px,py} of actors)group.heroes.push({id:u[0],x:px,y:py,u,t})
      this.reflect(c,this,group,ms,t,new Map(colors.entries()))
    }
    if(scale>=unitDetailZoom)for(const s of this.fallen){
      if(!visible(s,140))continue
      const age=Math.max(0,ms-s.start)
      c.save()
      c.globalAlpha=Math.min(1,(15000-age)/5000)
      // Heroes use their individual spell/skin mapping in WarView until settled.
      const custom=s.fallen.hero&&deathPhase(s.fallen.row,age)?.opacity
      splatter(c,custom?{...s,fallen:null}:s,age)
      if(this.reduced.matches||age>=flightMs)debris(c,s,1,this)
      c.restore()
    }
    if(this.detail.level>1)lightGround(c,this,ms)
    else{
      illuminate(c,this.state.tick)
      groundLight(c,this)
    }
    // At landing, blend the unlit pixels into the same tile underneath.
    // Both passes share the terrain projection, even on slopes and in torchlight.
    if(!this.reduced.matches&&scale>=unitDetailZoom&&this.night>0){
      c.save()
      for(const s of this.fallen){
        const t=(ms-s.start-flightMs)/settleMs
        if(t<0||t>=1||!visible(s,140))continue
        c.globalAlpha=1-t*t*(3-2*t)
        debris(c,s,1,this)
      }
      c.restore()
    }
    if(treasure&&scale>=.5&&visible(chest,chestSize)){
      castShadow(c,chestSprite,0,0,chestSize,chest.x,chest.y-chestFoot,chestSize)
    }
    if(scale>=.47){
      for(const keep of keeps){
        const top=keep.y-keep.spriteTop
        if(keep.orc)castShadow(c,orc[this.theme][keep.level-1],0,0,128,keep.x,top,keep.spriteWidth)
        else castShadow(c,art.forts,(keep.level-1)*160,this.theme*160,160,keep.x,top,keep.spriteWidth)
      }
      for(const b of buildings){
        const width=b.spriteWidth
        if(b.sheet)castShadow(c,b.sheet,0,b.time?96:0,96,b.x,b.y-width*.8,width)
        else castShadow(c,art.structures,b.k*128,(this.theme*2+Number(!!b.time))*128,128,b.x,b.y-width*.8,width)
        if(b.fort&&!b.time&&view.heroMode){
          const fort=b.fort
          c.save();c.lineWidth=1.5/scale;c.strokeStyle='#ffcf7366'
          c.setLineDash([6,9]);c.beginPath();c.arc(fort.x,fort.y,shopRadius,0,Math.PI*2);c.stroke()
          c.restore()
        }
      }
    }
    return c
  }
  lamp(c,b,level=null){lamps(c,b,level,this.time,this.night,this.theme)}
  drawNumbers(c,ms,items=[]){
    if(!this.numbers.length)return
    this.numbers=this.numbers.filter(b=>ms-b.start<b.duration)
    const actors=new Map(),forts=new Map(),stacks=new Map(),gold=[]
    for(const a of items){
      if(a.u)actors.set(a.u[0],a)
      else if(a.f)forts.set(a.f.id,a)
    }
    // Anchor each stack on the moving actor and at the final hit after death.
    for(const b of this.numbers){
      if(b.gold){gold.push(b);continue}
      // Keep the events alive when zoomed out so returning to the fight
      // restores any still visible rows. Castle damage stays on the map.
      if(this.scale<unitDetailZoom&&b.fortId==null)continue
      const key=b.fortId!=null?'fort'+b.fortId:b.unitId
      if(!stacks.has(key))stacks.set(key,[])
      stacks.get(key).push(b)
    }
    const reduced=this.reduced.matches,placed=[]
    const draw=(tile,x,y,alpha)=>{
      if(x< -32||x>c.canvas.width+32||y< -16||y>c.canvas.height+16)return
      c.globalAlpha=alpha
      c.drawImage(tile,Math.round(x)-32,Math.round(y)-16)
      placed.push({x,y})
    }
    const column=(rows,x,base,small=false)=>{
      if(x< -32||x>c.canvas.width+32||base< -16||base>c.canvas.height+130)return
      const step=small?19:23
      // Keep columns aligned to their unit. Reserve a higher row once
      // when two distinct units are struck in the same patch of ground.
      const last=rows.at(-1)
      if(last.unitId!=null){
        if(last.lift==null){
          last.lift=0
          if(base>step+8&&
            placed.some(p=>Math.abs(p.x-x)<31&&Math.abs(p.y-base+last.lift)<18))last.lift=step
        }
        base-=last.lift
      }
      let level=0
      for(let i=rows.length-1;i>=0;i--){
        const b=rows[i],age=Math.max(0,ms-b.start)
        const next=rows[i+1]
        if(next){
          // A single incoming row lifts the previous one over 125 ms.
          // Rows already in the same packet start at separate heights.
          level+=reduced||next.start===b.start?1:Math.min(1,Math.max(0,ms-next.start)/125)
        }
        const drift=reduced?0:5*Math.min(1,age/1700)
        const y=base-level*step-drift
        if(y< -16)break
        const fade=Math.min(1,age/120,(b.duration-age)/600)
        // Keep even long volleys legible. Reserve the row during its fade-in
        // so a simultaneous gold reward starts above the whole sequence.
        const alpha=fade*Math.max(.26,1-.28*level)
        const size=Math.round((small?18:22)-Math.min(1,level)*4)
        draw(numberTile(b.amount,false,size),x,y,alpha)
      }
    }
    c.save()
    for(const rows of stacks.values()){
      const b=rows.at(-1)
      if(b.fortId!=null){
        const entry=forts.get(b.fortId)
        if(!entry)continue
        const p=this.project(entry.f.x,entry.f.y)
        column(rows,p.x,p.y-Math.max(49,entry.width*.43*p.k+24)-15)
        for(const site of entry.sites??[]){
          const q=this.project(site.x,site.y)
          column(rows,q.x,q.y-site.spriteWidth*.8*q.k-(site.time?24:12),true)
        }
      }else{
        const a=actors.get(b.unitId)
        const p=this.project(a?.px??b.x,a?.py??b.y)
        const marker=a?.u[14]||a?.u[19]
        const height=b.hero?Math.max(18,50*p.k)+28:Math.max(25,46*p.k+(marker?30:15))
        column(rows,p.x,p.y-height)
      }
    }
    // Gold keeps its own trajectory above the killing blow.
    for(const b of gold){
      const t=Math.max(0,(ms-b.start)/b.duration)
      const p=this.project(b.x,b.y)
      const lift=reduced?0:56*t*(1.55-.55*t)
      const base=p.y-Math.max(24,38*p.k)
      if(b.offset==null){
        b.offset=0
        // A taller health bar can leave the killing blow just above the
        // starting row. Reserve the entire upward path, not only its start.
        for(const a of placed){
          const gap=base-a.y
          if(Math.abs(a.x-p.x)<40&&gap> -23&&gap<79)b.offset=Math.max(b.offset,gap+23)
        }
        while(b.offset<138&&placed.some(a=>Math.abs(a.x-p.x)<40&&Math.abs(a.y-base+b.offset)<23))b.offset+=23
      }
      const fade=Math.max(0,(t-.2)/.8)
      draw(numberTile(b.amount,true,23),p.x,base-lift-b.offset,1-fade*fade*(3-2*fade))
    }
    c.restore()
  }
  overlay(c,ms){
    if(!this.reduced.matches&&this.scale>=unitDetailZoom)for(const s of this.fallen){
      const age=ms-s.start
      if(age>=0&&age<flightMs&&s.x>this.left-150&&s.x<this.left+this.w+150&&s.y>this.top-150&&s.y<this.top+this.h+200)
        debris(c,s,age/flightMs,this)
    }
    for(const shot of this.shots)drawShot(c,shot)
    for(const f of this.fx){
      const age=ms-f.start
      if(age<0||this.scale<unitDetailZoom||f.x<this.left-120||f.x>this.left+this.w+120||
         f.y<this.top-120||f.y>this.top+this.h+120)continue
      if(explosive(f)){
        explosion(c,this,f,age)
        if(f.r&&age<f.duration&&!this.reduced.matches){
          const p=this.project(f.x,f.y),phase=age/f.duration,diameter=72+f.r*.58
          c.save();c.setTransform(p.k,0,0,p.k,p.x,p.y)
          explosionLight(c,0,-12,diameter,phase,false)
          c.globalAlpha=1-phase
          burst(c,0,0,f.r,phase,'#ff4535')
          effect(c,8,Math.floor(phase*16),0,-24,diameter)
          c.restore()
        }
        continue
      }
      const p=this.project(f.x,f.y),phase=age/f.duration
      c.save();c.setTransform(p.k,0,0,p.k,p.x,p.y)
      if(!impactFlash(c,f.projectile,0,-15,phase,this.reduced.matches)){
        halo(c,0,-15,23,lights[f.projectile]??'#ffcf74',.8*(1-phase))
        if(!this.reduced.matches&&lights[f.projectile])effect(c,f.projectile==='heal'?7:10,Math.floor(phase*6),0,-16,48)
      }
      c.restore()
    }
    lightSpill(c,this)
    if(this.detail.level>1)atmosphere(c,this,ms)
  }
}
