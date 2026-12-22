import {attacks,towers,spells} from './samples.js'
import {projectiles} from './projectiles.js'

// Only the server knows when a projectile lands.
export function attackCue(f,actor){
 if(f.type==='impact')return {sound:projectiles[f.projectile].impact,delay:0}
 if(f.skill!=null&&actor&&!f.projectile)return {sound:spells[actor.k][f.skill],delay:f.contact?0:100}
 if(f.type!=='shot'&&f.type!=='contact')return
 if(f.projectile){
  let sound
  if(actor?.tower)sound=towers[actor.k]
  else if(f.projectile==='rocket')sound='catapult'
  else if(f.skill!=null&&actor)sound=spells[actor.k][f.skill]
  else if(actor?.hero)sound=attacks[actor.k]
  else sound={axe:'axe',siegeBolt:'catapult',flamingBolt:'catapult',arrow:'bowfire',fire:'fireball',heal:'spell',lightning:'thunder'}[f.projectile]
  return {sound,delay:f.windup*100}
 }
 let sound
 if(actor?.hero)sound=attacks[actor.k]
 else if([0,6,7,9,11,27].includes(actor?.row))sound='sword'
 else if(actor?.row===10)sound='axe'
 else if(actor?.row===20)sound='peonatak'
 else sound='fist'
 return {sound,delay:0,duration:125}
}

// Normalize Tidewater's global and local warning intervals to 100 ms ticks.
// Positions are sampled on the hit, so moving away does not reset a quiet unit.
export class AttackWarnings{
 next=0
 quiet=new Map()
 update(previous,current,hero,end,tick){
  if(!previous||tick<this.next)return
  const old=previous.heroes.find(a=>a.id===hero.id)
  const castle=current.hp>0&&current.hp<previous.hp
  const hit=hero.hp>0&&!hero.dead&&hero.hp<old?.hp
  const building=castle&&!(this.quiet.get(null)>tick)
  if(!building&&(!hit||this.quiet.get(hero.id)>tick))return
  const point=building?end:hero
  this.next=tick+24
  if(Math.abs(point.x-hero.x)<=352&&Math.abs(point.y-hero.y)<=352)this.quiet.set(hero.id,tick+160)
  if(Math.abs(point.x-end.x)<=352&&Math.abs(point.y-end.y)<=352)this.quiet.set(null,tick+160)
  return building?'hhelp2':'hhelp1'
 }
}
