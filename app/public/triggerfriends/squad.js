import {shortLabel} from '../bot-label.js'
import {sector,tracerLine} from './feedback.js'
import {bloodEffects} from './blood.js'
import {hudHistory} from './hud-events.js'
import {hud,sights} from './mission-hud.js'
import {box,dot,glow,label,soldier,terrain,fallbackTerrain,crate,gate,weapon,tau} from './field.js'
import {casualties} from './operators.js'
import {muzzle} from './armament.js'
import {fieldReady} from './field.js'
import {operation,cone,reach,viewWidth,spatialMap,shotPattern,equipment,blastRadius} from './operations.js'
import {solids,nearbySolids,trace,clamp,throwTarget} from './rules.js'
import {colors} from './modes.js'
import {prepareSmoke,smoke} from './smoke.js'

function mapFor(mode,index,n){return {...operation(mode,index,n),rescue:mode===4}}
export function tacticalPreview(canvas,mode,index,n){
  const m=mapFor(mode,index,n)
  terrain(canvas,m)
  const c=canvas.getContext('2d')
  m.crates.forEach(([x,y],i)=>crate(c,x,y,i>=m.windows,m.name,i))
  for(const [x,y,w] of m.doors)gate(c,x,y,w,0)
  for(const [x,i] of [[3,+!m.rescue],[m.W-3,+m.rescue]])dot(c,x,m.H/2,1.3,colors[i],'white')
}
const panel='#111510d9',gold='#ffce72'
function bombPanel(c,bomb){
  c.save();c.translate(bomb.x,bomb.y);c.rotate(-.18)
  box(c,-.54,-.36,1.08,.76,'#171917')
  for(let i=-1;i<=1;i++)box(c,-.51,i*.23-.102,1.02,.213,'#bc9357')
  for(const x of [-.41,.32])box(c,x,-.36,.09,.72,'#393c30')
  box(c,-.29,-.31,.53,.62,'#272e33')
  for(let j=0;j<3;j++)for(let i=0;i<3;i++)box(c,i*.134-.21,j*.096-.04,.104,.07,i+j===4?gold:'#d9cda6')
  dot(c,.37,-.068,.073,bomb.armed?'#dd3621':gold)
  box(c,-.23,-.226,.415,.143,'#081918')
  const {seconds}=bomb
  label(c,bomb.armed?String(seconds).padStart(2,'0'):'--',-.025,-.155,.145,bomb.armed&&seconds<=10?'#ff785a':'#a3ff9c')
  if(bomb.pulse)glow(c,.37,-.068,.38,'#ff401dcd')
  c.restore()
}
function weather(c,map,t,viewX,viewW){
  const rain=map.name==='Lost Temple',snow=map.name==='Headquarters'
  if(!rain&&!snow)return
  if(rain&&t%617<4)box(c,0,0,960,480,'#b5dfff65')
  c.beginPath()
  for(let i=0;i<180;i++){
    const x=(i*293+t*(rain?2:.15))%960,y=(i*143+t*(rain?11:.55))%480
    const worldX=viewX+x/960*viewW
    if(!snow||worldX<map.W/8||worldX>map.W*.92){c.moveTo(x,y);c.lineTo(x+(rain?2:0),y+(rain?10:1))}
  }
  c.strokeStyle=rain?'#cff2ff59':'#ffffffaa';c.lineWidth=rain?.8:1.75;c.stroke()
}
export function tacticalRenderer(canvas){
  const c=canvas.getContext('2d'),floor=fallbackTerrain(),field=canvas.parentElement
  const deaths=casualties(),blood=bloodEffects()
  let scenery,history={}
  function release(){
    blood.reset()
    floor.clear()
    scenery?.dispose()
    scenery=null
    m=current=prev=null
    canvas.dataset.renderer='2d'
    delete canvas.dataset.gpu
  }
  function loadScene(map){
    if(!spatialMap(map))return
    Promise.all([import('./spatial.js'),fieldReady]).then(([module])=>{
      if(m!==map)return
      scenery=module.spatialScene(map)
      if(scenery){
        floor.clear()
        canvas.dataset.renderer='webgl2'
        canvas.dataset.gpu=scenery.info
      }
    }).catch(err=>console.warn('Trigger Squad 3D',err))
  }
  let m,blocks,stamp='',last=0,radio='',beep=0,opened=[],decals=[],prev,current,received
  function resize(){
    const w=Math.max(2,Math.min(field.clientWidth,field.clientHeight*2))
    canvas.style.width=w+'px';canvas.style.height=w/2+'px'
    const px=Math.round(w*Math.min(devicePixelRatio,2)/2)*2
    if(canvas.width!==px){canvas.width=px;canvas.height=px/2}
  }
  function accept(s,id,prefs,sound){
    if(s.seed!==current?.seed){
      release()
      m=mapFor(s.mode,s.arena,s.players.length)
      loadScene(m);stamp='';last=0;resize()
      if(globalThis.requestIdleCallback)requestIdleCallback(prepareSmoke,{timeout:1500})
      else prepareSmoke()
    }
    if(s.round!==current?.round||s.seed!==current?.seed){decals=[];blood.reset();beep=0;opened=m.doors.map((_,i)=>s.open>>i&1);current=null}
    if(stamp!==[s.open,s.broken].join()){
      blocks=solids(m,s.broken,s.open);stamp=[s.open,s.broken].join()
    }
    history=hudHistory(current,s,history)
    deaths.accept(current,s)
    prev=current;current=s;received=performance.now()
    const player=s.players.find(p=>p.id===id),before=prev?.players.find(p=>p.id===id)
    if(player?.alive&&before?.alive){
      if(prefs.missionHelp&&player.interruption&&player.interruption.t!==before.interruption?.t)sound('interrupted',0,prefs)
      if(player.cash<before.cash&&s.round===prev.round)sound(player.kit&&!before.kit?'equip':'confirm',0,prefs)
      if(s.stage==='live'&&prev.stage==='live'){
        if(player.weapon!==before.weapon)sound(player.weapon===20?'knife':'swap',0,prefs)
        if(player.zoom&&!before.zoom)sound('zoom',0,prefs)
        if(player.utility.length<before.utility.length)sound('warning',0,prefs)
      }
    }
    const call=s.seed+'-'+s.radio.t
    if(call!==radio){
      radio=call
      if(s.t-s.radio.t<145)sound('radio',s.radio.text,prefs)
    }
    if(s.planted&&s.stage==='live'&&s.t>=beep){sound('beep',0,prefs);beep=s.t+clamp(Math.round((s.until-s.t)/24),7,60)}
    for(const e of s.events)if(e.id>last){
      if(e.type==='shot')decals.push(e)
      else blood.add(e,blocks,prefs.gore)
    }
    if(decals.length>160)decals.splice(0,decals.length-160)
    if(prev&&s.stage==='live'){
      if(m.name==='Lost Temple'&&Math.floor(prev.t/617)<Math.floor(s.t/617))sound('thunder',0,prefs)
      if(m.name==='Freight'&&Math.floor(prev.t/1650)<Math.floor(s.t/1650))sound('train',0,prefs)
    }
    for(const [key,k,type,pan,band,wall] of s.cues)if(key>last){
      const kind=type==='shot'?'rifle':type==='load'?'reload':type
      sound(kind,k,prefs,pan,band,wall,[4,5,12].includes(m.floor))
      if(type==='throw'&&player&&k===player.team&&band)sound('warning',0,prefs)
    }
    last=Math.max(last,...s.cues.map(v=>v[0]),...s.events.map(e=>e.id))
  }
  function draw(s,id,now,prefs,angle,locked,cursor,big){
    if(!m)return
    const f=clamp((now-received)/16.67,0,1)
    const actors=s.players.map((p,i)=>{
      const old=prev?.players[i]
      return old?.x!=null&&p.x!=null?{...p,x:old.x+(p.x-old.x)*f,y:old.y+(p.y-old.y)*f}:p
    })
    const me=actors.find(p=>p.id===s.watching)
    if(!me)return
    if(me.id===id)me.a=angle
    const w=viewWidth(m)*(me.zoom?.71:1)/(prefs.cameraScale??1),z=canvas.width/w,t=s.t+f
    c.setTransform(z,0,0,z,canvas.width/2-me.x*z,canvas.height/2-me.y*z)
    const x=me.x-w/2,y=me.y-w/4
    box(c,x,y,w,w/2,'#0b151e')
    for(let i=0;i<opened.length;i++){
      const delta=(s.open>>i&1)-opened[i]
      opened[i]+=Math.abs(delta)<.005?delta:delta*.29
    }
    const people=actors.filter(p=>p.alive&&p.x!=null)
    for(const [i,p] of s.civilians.entries()){
      const target=actors.find(a=>a.id===p.leader)
      const a=target?.x!=null?Math.atan2(target.y-p.y,target.x-p.x):Math.PI
      const model=p.model??i
      people.push({...p,model,id:'civil'+model,a,civilian:true,moving:!!p.leader})
    }
    const shot=s.events.find(e=>e.type==='shot'&&e.k!==20&&t-e.t<4)
    const stains=blood.active(prefs.gore)?ctx=>blood.draw(ctx,t,prefs.gore,x,y,w,w/2,{players:actors,broken:s.broken},blocks):null
    const bomb=(s.planted||s.loose)&&{...(s.planted||s.loose),armed:!!s.planted,
      seconds:Math.max(0,Math.ceil((s.until-t)/60)),pulse:!!s.planted&&t%(s.until-t<600?12:30)<7}
    const spatial=scenery?.paint(c,me,w,opened,s.broken,shot,people.concat(deaths.list),t,s.drops,s.grenades,bomb,prefs.tilt??.411,stains,blood.airborne)
    canvas.dataset.actors=spatial?'3d':'2d'
    if(!spatial){
      canvas.dataset.renderer='2d'
      c.drawImage(floor.get(m,44),0,0,m.W,m.H)
      m.crates.forEach(([u,v],i)=>{if(!(s.broken>>i&1))crate(c,u,v,i>=m.windows,m.name,i)})
      m.doors.forEach(([u,v,a],i)=>gate(c,u,v,a,opened[i]))
    }
    if(!spatial)stains?.(c)
    if(bomb&&!spatial)bombPanel(c,bomb)
    for(const e of decals){
      if(e.end)dot(c,e.end.x,e.end.y,.055,'#140c05bb')
      const age=t-e.t
      if(age<96){
        c.globalAlpha=.78*Math.min(1,(96-age)/70)
        box(c,e.x+Math.sin(e.id)*.5,e.y+.37,.089,.039,'#e1b658')
        c.globalAlpha=1
      }
    }
    c.beginPath();c.rect(x,y,w,w/2)
    const limit=reach(me),nearby=nearbySolids(blocks,me.x,me.y,limit)
    for(let i=0;i<=300;i++){
      const a=me.a-cone+i/300*tau,dx=Math.cos(a),dy=Math.sin(a)
      const d=trace(nearby,me.x,me.y,dx,dy,i/300*tau<2*cone?limit:2.2)
      c[i?'lineTo':'moveTo'](me.x+dx*d,me.y+dy*d)
    }
    c.closePath();c.fillStyle=spatial?'#07102a37':'#020b17a5';c.fill('evenodd')
    glow(c,me.x,me.y,4,'#ffe2ac24')
    if(!big&&me.id===id&&me.alive&&s.stage==='live'&&equipment[me.weapon]){
      const aim=shotPattern(me,equipment[me.weapon])
      const mark=cursor||fallback(angle)
      const length=w*Math.hypot(mark.x-.5,(mark.y-.5)/2)
      if(prefs.throwing&&me.utility.length){
        const q=throwTarget(blocks,me,angle,cursor?length:7.5)
        sector(c,blocks,me,angle,0,q.d,z)
        sector(c,blocks,q,0,Math.PI,blastRadius[me.utility[0]],z,true,me.utility[0])
        dot(c,q.x,q.y,.13,gold,'#1c130a')
      }else sector(c,blocks,me,aim.angle,aim.spread,Math.min(aim.range,reach(me),Math.max(3.2,length)),z)
    }
    for(const g of s.grenades)if(blastRadius[g.k])sector(c,blocks,g,0,Math.PI,blastRadius[g.k],z,true,g.k)
    if(!spatial)for(const g of s.grenades)dot(c,g.x,g.y,.16,'#28291e',gold)
    if(!spatial)for(const q of s.drops){c.save();c.translate(q.x,q.y);weapon(c,q.gun.k);c.restore()}
    for(const q of s.civilians){
      if(!spatial)soldier(c,{...q,a:Math.PI,moving:q.leader},t,8+(q.model??0))
      const ink=q.leader?'#9aeac4':gold
      const x=q.x,y=q.y-1
      box(c,x-8/z,y-8/z,16/z,16/z,panel)
      label(c,q.leader?'✓':'H',x,y,12/z,ink)
    }
    const captions=[]
    for(const p of actors)if(p.alive&&p.x!=null){
      const mine=p.id===me.id
      if(mine||p.team===me.team){
        if(spatial){
          c.save()
          if(mine&&scenery.behind)c.globalAlpha*=.3
          c.beginPath();c.arc(p.x,p.y,.675,p.a+.32,p.a+tau-.32)
          c.lineWidth=Math.max(.098,4/z);c.strokeStyle='#04121bd6';c.stroke()
          c.strokeStyle=mine?'#ffffffde':colors[p.role];c.lineWidth=Math.max(.054,2/z);c.stroke()
          c.restore()
        }else dot(c,p.x,p.y,.62,null,mine?'white':colors[p.role],.052)
      }
      if(!spatial)soldier(c,p,t)
      if(!mine&&p.team===me.team){
        const name=shortLabel(p.name,p.level!=null,12),half=(name.length*4+8)/z
        for(const offset of [-1,1,-1.7,1.7]){
          const y=p.y+offset
          if(captions.some(q=>Math.abs(p.x-q.x)<half+q.half&&Math.abs(q.y-y)<16/z))continue
          captions.push({x:p.x,y,half,name,role:p.role})
          break
        }
      }
    }
    if(!spatial)blood.spray2d(c,t)
    for(const q of captions){
      box(c,q.x-q.half,q.y-8/z,q.half*2,16/z,'#0c111bef')
      label(c,q.name,q.x,q.y,12/z,colors[q.role])
    }
    for(const e of s.events){
      const age=t-e.t
      if(e.type==='shot'&&e.k!==20&&age<9){
        const offset=muzzle(e.k),pellets=e.pellets||[]
        tracerLine(c,e,e.end,age,z,offset,!!pellets.length)
        for(const tip of pellets)tracerLine(c,e,tip,age,z,offset,true)
      }
      if(e.type==='burst'&&e.k!==9&&blastRadius[e.k])sector(c,blocks,e,0,Math.PI,blastRadius[e.k],z,true,e.k)
      if(e.type==='burst')glow(c,e.x,e.y,age*.26,'#ffb83dca')
    }
    for(const q of s.zones)if(q.k===21){
      c.save();c.beginPath()
      for(let j=0;j<64;j++){
        const a=tau*j/64,u=Math.cos(a),v=Math.sin(a)
        const d=trace(blocks,q.x,q.y,u,v,q.radius)
        c.lineTo(q.x+u*d,q.y+v*d)
      }
      c.closePath();c.clip()
      for(let i=0;i<24;i++){
        const a=i*2.4+t*.007
        glow(c,q.x+Math.cos(a)*i*.1,q.y+Math.sin(a)*i*.1,1.6,'#ff611acc')
      }
      c.restore()
      sector(c,blocks,q,0,Math.PI,q.radius,z,true)
      box(c,q.x-19/z,q.y-10/z,38/z,20/z,panel)
      label(c,Math.max(0,(q.until-t)/60).toFixed(1)+' s',q.x,q.y,12/z,gold)
    }
    const reduced=globalThis.LANcadeMotion?.matches
    // Cover the complete world, including tracers, team rings and fire.
    for(const q of s.zones)if(q.k===9)smoke(c,q,t,reduced)
    c.setTransform(canvas.width/960,0,0,canvas.width/960,0,0)
    if(!reduced)weather(c,m,t,x,w)
    if(me.flash>t){
      const veil=reduced?'rgba(40,48,66,':'rgba(255,255,255,'
      box(c,0,0,960,480,veil+Math.min(.85,(me.flash-t)/28)+')')
      box(c,410,178,140,21,panel)
      label(c,'GEBLENDET · '+((me.flash-t)/60).toFixed(1)+' s',480,189,12,gold)
    }
    hud(c,s,me,id,m,big,history,prefs)
    if(!big&&me.id===id&&me.alive&&(s.stage==='live'||me.confirmed!=null)){
      const q=cursor||fallback(angle)
      sights(c,me,s,history,q.x*960,q.y*480,locked)
    }
  }
  function fallback(a){return {x:.5+Math.cos(a)*.14,y:.5+Math.sin(a)*.28}}
  return {resize,accept,release,width:()=>viewWidth(m),prepare:(s,id,now)=>now,draw,fallback}
}
