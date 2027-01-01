import {classStrike,schoolPulse} from './hero-effects.js'
import {contact,substance,blade} from './strike-art.js'
import {terrainFor} from './terrain.js'
import {danger} from './combat-marks.js'
import {fireDelay,fireRadius} from './rules.js'
import {attacks} from './hero-kit.js'

const ground=new Set(['quake','crack','roots','ice','cone'])
const short=new Set(['arc','crack','sun','pierce','dash','chain','thread'])
export function decorate(f,track,tracks,previous,gore){
 const victim=tracks.get(f.victim)??previous.get(f.victim)
 const metal=f.type==='contact'
 const quick=metal||short.has(f.shape)
 const duration=metal?215:f.shape==='arc'?238:f.shape==='crack'?420:
  f.shape==='chain'?294:quick?290:f.duration
 return {...f,duration,spell:!quick&&f.spell,school:f.school??(track?.hero?track.k:undefined),
  surface:substance(victim,f.action==='siege',gore),obstacle:!!victim||f.action==='siege',
  weight:track?.tower?'tower':track?.hero?'hero':track?.boss?'boss':'troop'}
}
export function density(count,level){
 return Math.max(.26,Math.min(1,28/Math.max(1,count)))*[.62,.85,1][level]
}
export function emphasis(f,hero,budget){
 if(f.weight==='boss'||f.type==='nova'||f.type==='teleport'||f.action==='revive'||f.type==='level'||f.action==='breach')return 1
 if(f.actor===hero.id||f.school===hero.k&&f.actor==null&&f.artSkill!=null)return f.artSkill===2?1:f.artSkill!=null?.9:.83
 if(f.weight==='hero'||f.artSkill!=null)return .58+.12*budget
 if(f.weight==='tower')return .35+.22*budget
 if(f.type==='contact')return .23+.19*budget
 return .42+.36*budget
}
export function surfaceAt(view,x,y){
 const {stride,codes}=terrainFor(view.map)
 return codes[Math.floor(y/32)*stride+Math.floor(x/32)]<=2?'water':'stone'
}
export function groundCombat(c,view,t,hero,now){
 const reduced=view.reduced.matches
 for(const a of t.mobs)if(a.aim&&!a.hidden){
  const {x,y,time}=a.aim
  danger(c,x,y,fireRadius,time/fireDelay,now,reduced)
 }
 const comet=t.bosses?.find(a=>a.raid===1&&a.call<=30)
 if(comet)danger(c,view.map.end.x,view.map.end.y,140,comet.call/30,now,reduced)
 for(const f of view.fx){
  const u=(now-f.start)/f.duration
  if(u<0||u>=1||!f.onGround)continue
  c.save()
  c.globalAlpha=emphasis(f,hero,view.fxBudget)*(f.spell?Math.min(u*2,2-2*u):1-u*u)
  if(f.type==='ring')schoolPulse(c,f,reduced?.58:u)
  else classStrike(c,f,reduced?.53:u,f.actor===hero.id)
  c.restore()
 }
}
export function prepareCombat(view,hero){
 const budget=view.fxBudget=density(view.fx.length+view.shots.length,view.graphics.level)
 for(const f of view.fx){
  f.onGround=ground.has(f.shape)||f.type==='ring'&&f.artSkill!=null
  f.sparse=budget<.58&&f.actor!==hero.id
 }
}
// Project both ends. The ordinary sprite transform is anchored at the target,
// and cannot be reused for a stroke crossing terrain at a different height.
export function strikeView(c,view,f,u,hero){
 const {depth}=view,reduced=view.reduced.matches
 let p=f
 if(depth&&f.to){
  const a=depth.project(f.x,f.y),b=depth.project(f.to.x,f.to.y)
  c.setTransform(a.k,0,0,a.k,a.x,a.y)
  p={...f,x:0,y:0,to:{x:(b.x-a.x)/a.k,y:(b.y-a.y)/a.k}}
 }
 if(!f.spell)c.globalAlpha*=1-u*u
 if(f.shape==='arc'){
  const {x,y,to}=p
  c.translate(x,y-8);c.rotate(Math.atan2(to.y-y,to.x-x))
  blade(c,Math.min(f.r,Math.hypot(to.x-x,to.y-y)+5),reduced?.34:u)
 }else classStrike(c,p,reduced?.54:u,f.actor===hero.id)
}
export function impactView(c,view,f,u){
 const {x,y,to,projectile,obstacle}=f
 const angle=to?Math.atan2(to.y-y,to.x-x):((x+y)%11)*.59
 const material=obstacle?f.surface:surfaceAt(view,x,y)
 const px=to?.x??x,py=(to?.y??y)-(material==='water'?0:f.height??8)
 const reduced=view.reduced.matches
 if(f.type==='contact'&&to&&f.school!==0&&f.school!==3&&!reduced){
  c.save();c.translate(px,py);c.rotate(angle)
  const d=Math.min(14,Math.hypot(to.y-y,to.x-x)*.47)
  c.translate(-d,0);blade(c,d,u,0);c.restore()
 }
 if(projectile==='heal')return
 contact(c,material,px,py,u,angle,reduced,!f.sparse)
}
export function magicTint(f){
 return f.shape==='ice'?'#8adcff':f.shape==='roots'?'#87e464':f.shape==='chain'?'#9ccfff':
  f.shape==='thread'?'#c769ff':f.shape==='arc'?'#ffe6b4':attacks[f.school]?.[3]??f.color
}

