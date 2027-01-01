import {art,ready,drawActor,pose,tag} from './figures.js'
import {clamp,scenery,pennants,rope,splash,confetti} from './stage.js'
export {ready,headPreview} from './figures.js'

const scenes=new WeakMap()
let decoded=false
ready.then(()=>{decoded=true}).catch(error=>console.error('Seilfest',error))

function layout(canvas,scene,count,cover){
  const w=canvas.clientWidth||canvas.width,h=canvas.clientHeight||canvas.height
  const portrait=h>w*1.12
  const ground=h*(cover?.715:portrait?.56:count>3?.65:.685)
  const size=Math.min(w*(cover?.158:portrait?.14:.12),h*(cover?.31:h<420?.208:.236),w*.318/count)
  const space=count===1?w*.31:Math.min(w*.143,w*.32/count)
  const layer=scenery(canvas,art,w,h,ground,size)
  Object.assign(scene,{w,h,size,ground,count,space,layer,cover})
}
function actor(scene,p,i,side,time,age,state,still,portrait){
  const dir=side?-1:1
  const {w,h,ground,size,count,space}=scene
  let person=scene.people.get(p.id)
  if(!person){
    person={hits:p.hits,at:-1,pace:0,peak:0}
    scene.people.set(p.id,person)
  }
  if(p.hits>person.hits)person.at=time
  person.hits=p.hits
  const elapsed=time-person.at
  const effort=still?0:Math.sin(Math.PI*Math.sqrt(clamp(elapsed/.21)))
  const win=!!state.winner&&p.team===state.winner
  const lose=!still&&state.winner&&!win&&!state.forfeit
  const drag=lose?clamp((age-.05-i*.2)/.36):0
  const fall=lose?clamp((age-.41-i*.2)/.64):0
  // Leave space behind the last boot and between the front hand and post.
  const span=space*(count-1)
  const center=scene.cover?.205:count>2?.183:.19
  const room=Math.max(0,.174*w-(span+size)/2)
  const bank=w*center+span/2-i*space+dir*scene.pull*Math.min(w*.034,room)
  let x=bank+(.368*w-bank)*drag**2
  x+=w*.117*fall
  const y=ground+fall**2*(h-ground+size*1.5)-size*.48*Math.sin(fall*Math.PI)
  const live=state.phase==='running'&&!state.countdown
  const pace=live?p.pace??0:0
  // Hold a peak across brief dips when a hit leaves the sliding window
  // just before the next arrives. Skip the hold for victory and the lobby.
  if(!live||pace>=person.pace||time-person.peak>.18){
    person.pace=pace
    person.peak=time
  }
  const a={p,x:side?w-x:x,y,dir,side,i,size,win,effort,fall,portrait,
    pace:person.pace,clock:time,still,crowded:count>=3}
  pose(a,time,age,still)
  return a
}

export function drawScene(canvas,state,myId,timeMs,playerPortrait,cover=false){
  if(!canvas.width||!canvas.height||!state||!decoded)return
  let scene=scenes.get(canvas)
  if(!scene||scene.round!==state.round||scene.phase==='finished'&&state.phase!=='finished'){
    scene={round:state.round,people:new Map(),time:0}
    scenes.set(canvas,scene)
  }
  const players=state.players??[]
  const left=players.filter(p=>p.team==='left').length
  const count=Math.max(1,left,players.length-left)
  if(scene.layer?.width!==canvas.width||scene.layer.height!==canvas.height||scene.count!==count||cover!==scene.cover)
    layout(canvas,scene,count,cover)
  const {w,h,layer,size}=scene
  const still=cover||!!globalThis.LANcadeMotion?.matches
  const finished=state.phase==='finished'
  const dt=Math.max(0,(timeMs-(scene.last??timeMs))/1000)
  scene.last=timeMs
  scene.phase=state.phase
  if(!state.paused)scene.time+=dt
  const time=scene.time
  if(finished)scene.end??=time-(state.report?.elapsed??0)/1000
  const age=finished?Math.max(0,time-scene.end):0
  const target=clamp(state.pull||0,-1,1)
  scene.pull=still||finished||state.paused||scene.pull==null?target:
    target+(scene.pull-target)*Math.exp(-dt*36)
  const indexes=[0,0]
  const actors=players.map(seat=>{
    const p=seat.replacement??seat
    const side=p.team==='left'?0:1
    const photo=!p.bot&&!p.figure?playerPortrait?.(p.id):null
    return actor(scene,p,indexes[side]++,side,time,age,state,still,photo)
  })
  const c=canvas.getContext('2d')
  c.drawImage(layer,0,0)
  c.save()
  c.scale(canvas.width/w,canvas.height/h)
  pennants(c,w,h,still?0:time)
  for(const a of actors)if(!a.fall)drawActor(c,a,false)
  const release=finished&&!still&&state.winner&&!state.forfeit?clamp((age-.23)/.65):0
  rope(c,scene,scene.pull,release,still?0:time)
  for(const a of actors){
    if(a.fall){
      splash(c,a.side?w*.54:w*.46,h*.91,size,age-.9-a.i*.2)
      if(a.fall===1)continue
      drawActor(c,a,false)
    }
    drawActor(c,a,true)
    if(!cover&&(!state.winner||a.win||state.forfeit))tag(c,a,scene,myId)
  }
  if(!still&&state.winner&&age<3)confetti(c,w,h,age)
  c.restore()
}
