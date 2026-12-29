import { radiusX, radiusY, targetAt } from '../../public/aimgott/geometry.js'
import { BUFFS, ITEMS, NORMAL_RATES, effect, pools, teamScores } from '../../public/aimgott/perks.js'
import { randomUUID } from 'node:crypto'

const pick=(list,random)=>list[Math.floor(random()*list.length)]
function behind(s,p){
  if(!s.teams)return s.players.some(q=>!q.dnf&&q.score>p.score)
  const [ct,t]=teamScores(s.players)
  return p.side==='ct'?ct.score<t.score:t.score<ct.score
}

export function applyItem(s,p,kind,random){
  const {buffs,attacks}=pools(s.mode,s.custom)
  const unlucky=kind==='mystery'&&attacks.length>0&&random()<(behind(s,p)?.25:.5)
  if(unlucky)kind=pick(attacks,random)
  else if(buffs.length&&(kind==='mystery'||kind==='bonus'))kind=pick(buffs,random)
  const item=ITEMS[kind]
  // Bonus and Mystery remain playable even with all buffs switched off.
  const points=item.points??(kind==='bonus'?1:kind==='mystery'?pick([1,2],random):0)
  if(points){
    p.kills+=points
    p.score+=points
    return {points,kind}
  }
  const status={kind,start:s.now,until:s.endAt}
  let sabotaged=false
  if(BUFFS.includes(kind)){
    // Keep each distinct power until finish() clears the current leg.
    if(p.buff){
      p.otherBuffs=[p.buff,...(p.otherBuffs??[])].filter(b=>b.kind!==kind&&b.until>s.now)
    }
    p.buff=status
  }else{
    // Keep the first sabotage and its source for this leg.
    status.sourceId=p.id
    for(const q of s.players){
      const enemy=q!==p&&(!s.teams||p.side!==q.side)
      if(q.dnf||!q.online||q.debuff?.until>s.now)continue
      if(unlucky?q!==p:!enemy)continue
      q.debuff=status
      if(enemy)sabotaged=true
    }
  }
  return {points:0,kind,self:unlucky,sabotaged}
}

export class Extras {
  constructor(s,random){
    this.random=random
    this.pools=pools(s.mode,s.custom)
    const pool=[...this.pools.specials]
    this.order=[]
    while(pool.length)this.order.push(pool.splice(Math.floor(random()*pool.length),1)[0])
    this.begin(s,s.startAt)
  }
  begin(s,at){
    if(s.unlock)s.specials.push(s.unlock)
    this.first=s.unlock
    s.unlock=null
    this.next=at+1200
    this.attempts=[]
  }
  finish(s){
    s.extra=null
    s.unlock=this.order[s.leg-1]??null
    this.attempts=[]
    for(const p of s.players){
      p.buff=p.debuff=null
      delete p.otherBuffs
    }
  }
  spawn(s,bots,levels,pending){
    const random=this.random
    const {buffs,attacks}=this.pools
    const hostile=attacks.length&&new Set(s.players.filter(p=>!p.dnf&&p.online).map(p=>s.teams?p.side:p.id)).size>1
    const powers=hostile||buffs.length
    if(!powers&&!s.specials.length){
      this.next=s.now+1000
      return false
    }
    // Scale each category's normal share independently. The sum controls
    // cadence, so changing one rate also works when it is the only category.
    const rates=s.custom?.rates??NORMAL_RATES
    const specialShare=s.specials.length ? (powers ? .42 : 1) : 0
    const attackShare=hostile ? (buffs.length ? .45 : 1) : 0
    const attackRate=attackShare*rates.attacks
    const powerRate=attackRate+(1-attackShare)*rates.buffs
    const specialRate=specialShare*rates.specials
    const total=(1-specialShare)*powerRate+specialRate
    const power=hostile&&(!buffs.length||random()*powerRate<attackRate)?attacks:buffs
    const choices=specialRate&&(!powers||random()*total<specialRate)?s.specials:power
    const kind=this.first??pick(choices,random)
    this.first=null
    const fast=s.mode==='escalation'
    const interval=(5000+random()*5000)/(fast?2:total)
    this.next=s.now+interval
    const jackpot=kind==='jackpot'
    // Keep an extra in the opposite half from the whole regular target path.
    const left=((s.target??pending)?.x??random())>.5
    const t=s.extra={id:randomUUID(),kind,x:left?.29:.71,y:.32+random()*.11,
      depth:[0,11,19,30][s.stage],shownAt:s.now,until:s.now+Math.min(fast?2400:4400,interval-100),
      motion:jackpot?{kind:'horizontal',period:1550,dx:.087,dy:0}:undefined}
    this.attempts=[]
    for(const player of bots){
      const skill=levels[player.botLevel]
      if(random()>=(kind==='skull'?[.22,.08,0][player.botLevel]:behind(s,player)?.86:.63))continue
      const delay=skill.reaction+skill.variation*random()+180
      this.attempts.push({player,skill,at:s.now+delay})
    }
    this.attempts.sort((a,b)=>a.at-b.at)
    return true
  }
  tick(range,levels){
    const s=range.state
    if(s.nextStageAt||s.phase!=='running')return false
    const expired=s.extra&&s.now>=s.extra.until
    if(expired){
      range.rememberTarget(s.extra,s.extra.until)
      s.extra=null
    }
    if(s.now>=this.next&&s.endAt-s.now>400){
      return this.spawn(s,range.bots,levels,range.pending)||!!expired
    }
    if(!s.extra)return !!expired
    for(const attempt of this.attempts){
      const {player,skill,at}=attempt
      if(at>s.now||attempt.done)continue
      if(s.now<player.cooldownUntil)continue
      attempt.done=true
      const t=targetAt(s.extra,s.now-skill.lag)
      const error=this.random()*skill.spread*botSpread(player,s.now)
      const angle=this.random()*Math.PI*2
      const result=range.shoot(player.id,{roundId:s.roundId,targetId:t.id,
        x:t.x+Math.cos(angle)*error*radiusX(t.depth),y:t.y+Math.sin(angle)*error*radiusY(t.depth)})
      if(result==='hit')return true
    }
    return false
  }
}

export function botSpread(player,now){
  if(effect(player,'flash',now))return 1.4+3.6*Math.exp(-(now-player.debuff.start)/2000)
  if(effect(player,'smoke',now)||effect(player,'sway',now))return 2.4
  return 1
}
