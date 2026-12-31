import {beam} from '../../public/jetpackjumble/director.js'
import {END,achievements,comboTiers,stageOf,trailAt,hallTicks,powerFor,sprintOpen,lockTicks,nearRadius} from '../../public/jetpackjumble/rules.js'

export function flash(p,t,text){
  p.flash=text;p.flashAt=t
}
export function energy(p,t,amount){
  p.energy+=amount
  if(p.energy<100)return
  p.energy-=100
  p.adrenaline=t+100
  p.guard=Math.max(p.guard,t+55)
  flash(p,t,'ADRENALIN!')
}
export function closeCall(p,a,t){
  const rocket=a.kind==='rocket'||a.kind==='salvo'
  p.near++
  p.nearChain++
  const bonus=p.nearChain%3===0?30:0
  const charge=(a.kind==='gate'?25:rocket?20:15)*(p.combo>=20?2:1)+bonus
  p.nearAt=t
  flash(p,t,(bonus?'TRIPLE':'KNAPP')+' +'+charge+' %')
  energy(p,t,charge)
}
export function combo(p,t,count){
  const before=p.combo
  p.combo+=count
  p.maxCombo=Math.max(p.combo,p.maxCombo)
  for(const n of comboTiers){
    if(before>=n||p.combo<n)continue
    p.bonusAt=t;p.bonus=n
    if(n===20)p.magnet=Math.max(p.magnet,t+144)
    if(n===30)energy(p,t,25)
    if(n===50){p.coins+=5;p.route=Math.max(p.route,t+72)}
  }
}
function warp(p,t,length){
  p.x+=length
  p.trail.length=0
  p.guard=Math.max(p.guard,t+46)
  p.warpAt=t
}
// No second attack during a laser sequence, a handover or a transport exit.
export function clearApproach(p,hazards,t){
  for(let i=p.passed;hazards[i]?.x<p.x+65;i++){
    const a=hazards[i]
    if(a.x>p.x-7&&(beam(a)||a.kind==='press'||a.flight==='chase'||a.flight==='target'||a.flight==='fan'))return false
  }
  return !p.ride||p.until>t+125
}
export function launch(players,p,t,hazards=[]){
  const target=players.filter(o=>o!==p&&o.x>p.x&&o.x-p.x<=65&&!o.shot&&
    clearApproach(o,hazards,t)&&o.immune<=t&&o.guard<=t&&o.ghost<=t&&o.drive<=t).sort((a,b)=>a.x-b.x)[0]
  if(!target||t>END-110){
    p.deflect=true
    flash(p,t,'RAKETENABWEHR')
    return
  }
  target.shot={at:t+98,y:target.y,source:p.slot}
  target.immune=t+98+480
  p.attacks++
  flash(p,t,'HOMING ROCKET')
}
export function projectile(p,t,impact){
  const shot=p.shot
  if(!shot)return
  // Track for 0.6 s, then lock the height for a full second to allow a dodge.
  if(t<shot.at-lockTicks)shot.y=p.y
  if(t<shot.at)return
  p.shot=null
  if(Math.abs(p.y-shot.y)>2.35){
    p.dodges++;p.escapes++
    if(Math.abs(p.y-shot.y)<nearRadius(p)+.65&&p.guard<=t)closeCall(p,{kind:'rocket'},t)
    else flash(p,t,'AUSGEWICHEN!')
    return 'dodged'
  }else{
    const outcome=impact(p,t)
    if(p.hit===t)p.lesson??={at:t,kind:'rocket'}
    return outcome
  }
}
export function special(p,a,t){
  switch(a.kind){
    case 'ring':
      if(p.lastHit===a.gate||p.lastGate!==a.gate)return
      p.route=t+83
      flash(p,t,'RISIKO-SCHUB')
      break
    case 'belt':
      if(p.y>.6)return
      p.belt=t+36
      flash(p,t,'FÖRDERBAND')
      break
    case 'tube':
      p.tubeY=a.y;p.tube=t+32;p.guard=Math.max(p.guard,t+46)
      p.route=t+80
      flash(p,t,'ROHRPOST')
      break
    case 'warp':
      warp(p,t,7)
      flash(p,t,'PORTAL +7 m')
      break
    case 'sprint':
      if(!sprintOpen(p,t))return
      p.route=t+(p.catchup>=4?210:110)
      if(p.catchup>=4)p.rescue=t+145
      flash(p,t,p.catchup>=4?'AUFHOLKAPSEL':'SPRINT!')
      break
    case 'power':{
      const power=powerFor(p,a)
      p.used=(p.used||0)+1
      if(power==='homing')p.launchAt=t
      if(power==='super'){p.superUntil=t+300;flash(p,t,'SUPER MAGNET')}
      if(power==='portal'){warp(p,t,9);flash(p,t,'PORTAL +9 m')}
      if(power==='drive'){
        p.drive=t+98;p.guard=Math.max(p.guard,p.drive)
        flash(p,t,'OVERDRIVE!')
      }
      if(power==='ghost'){
        p.ghost=t+240;p.guard=Math.max(p.guard,p.ghost)
        flash(p,t,'GHOST MODE')
      }
      break
    }
  }
}

export function prepare(g,players,t,event){
  const lead=Math.max(...players.map(p=>p.x))
  for(const p of players){
    const gap=lead-p.x
    p.catchup=g.mode!=='party'?0:gap>=80?4:gap>=50?3:gap>=25?2:gap>=10?1:0
    if(event==='turbo')p.turbo=g.events.find(e=>e.kind==='turbo').end
    if(event==='storm'&&(t-g.events.find(e=>e.kind==='storm').start)%165===0&&
       clearApproach(p,g.hazards,t)&&!p.shot&&p.guard<=t&&p.immune<=t){
      p.shot={at:t+98,y:p.y,source:-1}
      p.immune=t+160
    }
  }
}
export function draft(players,p,t){
  const clear=()=>{p.chain=0;p.source=-1}
  if(p.guard>t||p.cool>t||p.wind>t){clear();return}
  let source=-1,dist=Infinity
  for(const other of players){
    const gap=other.x-p.x
    if(other===p||gap<1||other.slot===p.last&&p.lock>t)continue
    const y=trailAt(other,p.x)
    if(y==null||Math.abs(y-p.y)>1.45)continue
    if(other.slot===p.source){source=p.source;break}
    if(gap<dist){dist=gap;source=other.slot}
  }
  if(p.chain>=18&&(source!==p.source||p.chain>=72)){
    p.windLevel=stageOf(p.chain)
    p.wind=t+[0,60,84,108][p.windLevel]
    p.cool=t+300;p.lock=t+480;p.last=p.source
    p.passTarget=p.source
    flash(p,t,'WIND '+p.windLevel+' · SCHUB!')
    clear()
    return
  }
  if(p.chain>=9&&source!==p.source&&players.some(o=>o.slot===p.source&&!o.dnf&&o.online!==false)){
    p.lesson??={at:t,kind:'wake'}
  }
  p.chain=source<0?0:source===p.source?p.chain+1:1
  p.source=source
  if(p.chain===18)p.drafts++
}
export function milestones(players,p,t){
  if(p.wind>=t&&p.passTarget!=null){
    const other=players.find(o=>o.slot===p.passTarget)
    if(other&&!other.dnf&&p.x>other.x){
      p.passes++;p.passTarget=null
      // One immutable source per boost. Keep only the latest cue and at
      // most one counter per opponent, including across reconnects.
      p.lastPass={slot:other.slot,at:t}
      const duels=p.duels??={}
      duels[other.slot]=(duels[other.slot]??0)+1
    }
  }
  if(p.ride&&p.shot&&p.rideHelpUntil>t)p.rideHelpUntil=p.shot.at+120
  if(p.y===0)p.landed=true
  if(t%hallTicks===0){
    if(!p.landed)p.airHalls++
    p.landed=false
  }
}
export function awardsFor(players){
  const awards=[]
  for(const [name,goal,key,min] of achievements){
    const earned=players.filter(p=>!p.dnf&&p[key]>=min)
    if(!earned.length)continue
    const best=earned.reduce((a,b)=>a[key]>=b[key]?a:b)
    awards.push({id:best.id,name,goal,result:earned.length+'×',points:0,honor:true,
      recipient:earned.length>3?best.name+' + '+(earned.length-1):earned.map(p=>p.name).join(' · ')})
  }
  return awards
}
