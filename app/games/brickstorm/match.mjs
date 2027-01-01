import {Board} from './board.mjs'
import {botStep} from './cpu.mjs'
import {Chaos} from './chaos.mjs'
import {chaosOptions} from '../../public/brickstorm/chaos-options.js'
import {powers,selfPowers,W,MAX_HANDICAP,COUNTER_MS,FLIGHT_MS,RESULT_MS,arenas,FINAL_MS,RISE_INTERVAL} from '../../public/brickstorm/pieces.js'
import {awardRound,standings} from '../../public/brickstorm/standings.js'

export const defaults={rules:'storm',arena:0,goal:'last',speed:2,minutes:3,wins:1,strength:1,
  same:true,extra:false,chain:false,auto:false,sudden:false,chaos:false,fever:true,comeback:true,finale:true,
  disabledPowers:[],...Object.fromEntries(chaosOptions.map(({key})=>[key,true]))}
const durations={Turbo:6000,Frost:1600,Spiegel:7000,Nebel:6000,Virus:5000,Meteoritenschauer:1280,Stromausfall:8000}
const disrupts=item=>item==='Frost'||item==='Spiegel'
export function configure(options,key,value){
  if(typeof key==='string'&&key.startsWith('power:')){
    const name=key.slice(6)
    if(typeof value!=='boolean'||!Object.hasOwn(powers,name))return
    const disabled=new Set(options.disabledPowers)
    if(value)disabled.delete(name)
    else disabled.add(name)
    options.disabledPowers=[...disabled]
    return
  }
  const choices={arena:arenas.map((_,i)=>i),rules:['classic','battle','storm'],goal:['last','score','team'],
    speed:[1,2,3,4,5,6,7,8,9,10],minutes:[1,2,3,5,10,15],wins:[1,2,3,4,5],strength:[1,2,3]}
  if(typeof key!=='string'||!Object.hasOwn(defaults,key))return
  if(typeof defaults[key]==='boolean'?typeof value==='boolean':choices[key]?.includes(value))options[key]=value
}
const live=p=>!p.quit&&!p.board.out
export class Match{
  constructor(roster,options){
    this.options={...options}
    this.players=roster.map(({id,name,team,level,handicap=0})=>({id,name,team,level,handicap,wins:0,total:0,offline:0}))
    this.round=0
    this.next()
  }
  next(){
    const seed=()=>Math.floor(Math.random()*4294967296),shared=seed()
    this.round++
    this.elapsed=-3000
    this.phase='running'
    this.awards=[]
    this.places=[]
    this.shots=[]
    this.shotId=0
    this.sudden=false
    this.nextRise=0
    this.chaos=Chaos.create(this.options)
    this.finalAt=null
    this.finalists=this.options.finale&&this.players.length===2?this.players.map(p=>p.id):null
    // Share the bottom-up pattern without consuming anyone's piece sequence.
    const holes=[]
    const count=Math.max(...this.players.map(p=>p.nextHandicap??p.handicap))
    for(let i=0;i<count;i++){
      const gap=i?(holes[i-1]+1+Math.floor(Math.random()*(W-1)))%W:Math.floor(Math.random()*W)
      holes.push(gap)
    }
    for(const p of this.players){
      p.handicap=p.nextHandicap??p.handicap
      const board=new Board(this.options,this.options.same?shared:seed(),holes.slice(0,p.handicap))
      board.out=!!p.quit
      Object.assign(p,{board,target:null,manual:false,think:500,serial:0,eliminated:null,message:'',notice:0,
        attacks:0,sent:0,taken:0,blocks:0,lastAttacker:null,danger:0,criticalTime:0,targets:new Map(),rival:0,
        hitTimes:[],controlLock:0,streak:0,bestStreak:0,nerves:0,ranks:[],climb:0})
    }
    this.targets()
  }
  rivals(p){
    return this.players.filter(q=>q!==p&&live(q)&&(this.options.goal!=='team'||p.team!==q.team))
  }
  targets(){
    for(const p of this.players){
      if(!live(p)||this.options.rules==='classic'){p.target=null;continue}
      const list=this.rivals(p)
      if(!list.includes(p.target)){p.manual=false;p.target=null}
      if(p.manual)continue
      const available=list.filter(q=>!q.board.effects.Schutz)
      if(p.target&&(!available.length||available.includes(p.target)))continue
      const pool=available.length?available:list
      const i=this.players.indexOf(p)
      p.target=pool.find(q=>this.players.indexOf(q)>i)||pool[0]||null
    }
  }
  notice(p,message,ms=1800){p.message=message;p.notice=ms}
  credit(p,q){
    if(p.lastAttacker===q.id){p.board.anim.revenge=700;p.lastAttacker=null}
    q.lastAttacker=p.id
    p.attacks++
    p.bestStreak=Math.max(p.bestStreak,++p.streak)
    q.taken++
    q.hitTimes=q.hitTimes.filter(t=>this.elapsed-t<15000)
    q.hitTimes.push(this.elapsed)
    q.board.effects.Schutz=COUNTER_MS+2000*Math.min(2,q.hitTimes.length-1)
    const count=(p.targets.get(q.id)||0)+1
    p.targets.set(q.id,count)
    p.rival=Math.max(p.rival,count)
  }
  hit(p,item,rows=0,q=p.target,reflected=false){
    if(!q||!live(q)||q.board.effects.Schutz||q.board.incoming||q.board.warning)return false
    const b=q.board
    if(disrupts(item)&&(this.elapsed<q.controlLock||b.effects.Frost||b.effects.Spiegel))return false
    if(durations[item]){
      if(b.effects[item]||item==='Stromausfall'&&b.blackout)return false
      const active=Object.keys(durations).filter(k=>b.effects[k]).length
      const event=this.chaos
      const reserve=event&&['Stromausfall','Adrenalin','Formenwahnsinn'].includes(event.name)
        &&event.start<=this.elapsed+FLIGHT_MS+durations[item]
      if(active>=(reserve?1:2))return false
    }
    // Keep the same identity from warning to resolution, including instant blocks.
    const attack={n:++this.shotId,from:p.id,to:q.id,item,at:this.elapsed,reflected,ms:rows?COUNTER_MS:FLIGHT_MS}
    if(rows)attack.rows=reflected?rows:Math.min(10,rows*this.options.strength)
    this.shots.push(attack)
    b.effects.Schutz=attack.ms
    if(this.defend(p,q,attack))return true
    if(rows)b.incoming=attack
    else b.warning=attack
    this.notice(p,(rows?attack.rows+(attack.rows===1?' Reihe':' Reihen'):item)+' → '+q.name,RESULT_MS)
    return true
  }
  resolve(attack,result){
    attack.result=result
    attack.ended=this.elapsed
  }
  defend(p,q,attack){
    const {item,rows=0,reflected}=attack
    const b=q.board
    if(b.reflect&&!reflected){
      this.resolve(attack,'reflect')
      p.streak=0
      b.effects.Schutz=COUNTER_MS
      b.reflect=false
      b.anim.returning=600
      q.blocks++
      if(!this.hit(q,item,rows,p,true)){
        attack.returnBlocked=true
        this.notice(p,'Rückwurf geblockt')
      }
      this.notice(q,'Bumerang!')
      return true
    }
    if(b.effects.Schild){
      this.resolve(attack,'block')
      p.streak=0
      b.effects.Schutz=COUNTER_MS
      delete b.effects.Schild
      b.anim.absorb=560
      q.blocks++
      this.notice(q,'Schild blockt '+item)
      this.notice(p,q.name+' blockt!')
      return true
    }
    return false
  }
  impact(p,q,item){
    const a=p.board,b=q.board
    if(item==='Tausch'){
      if(!live(p))return false
      ;[a.grid,b.grid]=[b.grid,a.grid]
      a.anim.swap=b.anim.swap=760
      a.refit();b.refit()
      a.effects.Schutz=COUNTER_MS
    }else if(item==='Brocken'){
      b.queue[0]=12
      b.anim.boulder=1050
    }else if(item==='Mutation'){
      b.anim.mutate=1250
      const offset=Math.floor(Math.random()*4)
      for(let i=0;i<3;i++)b.queue[i]=8+(i+offset)%4
    }else{
      if(item==='Meteoritenschauer')b.nextRock=40
      b.effects[item]=durations[item]
      if(disrupts(item))q.controlLock=this.elapsed+12000
      if(item==='Virus')b.nextVirus=1000
    }
    this.credit(p,q)
    this.notice(q,item+' von '+p.name)
    return true
  }
  receive(p,dt){
    const b=p.board,attack=b.incoming||b.warning
    if(!attack)return
    const source=this.players.find(q=>q.id===attack.from)
    if(attack.rows===0){
      this.resolve(attack,'counter')
      source.streak=0
      p.blocks++
      this.notice(p,'Gekontert!')
    }else{
      if(!this.defend(source,p,attack)){
        attack.ms-=dt
        if(attack.ms>0)return
        b.effects.Schutz=COUNTER_MS
        if(b.warning)this.resolve(attack,this.impact(source,p,attack.item)?'hit':'cancel')
        else{
          b.garbage(attack.rows)
          this.credit(source,p)
          this.resolve(attack,'hit')
        }
      }
    }
    b.incoming=b.warning=null
  }
  use(p,slot,column){
    const b=p.board,item=b.inventory[slot]
    if(!item||b.effects.Frost||!b.pool.includes(item))return
    if(item==='Laser'&&(!Number.isInteger(column)||column<0||column>=W))return
    if(selfPowers.includes(item)){
      if(item==='Bumerang'&&b.reflect||item==='Rettungsanker'&&b.anchor)return
      b.inventory[slot]=null
      if(item==='Schild')b.effects.Schild=12000
      else if(item==='Zeitlupe')b.effects.Zeitlupe=10000
      else if(item==='Schwerkraft'){b.effects.Schwerkraft=10000;b.transform(item)}
      else if(item==='Bumerang')b.reflect=true
      else if(item==='Rettungsanker')b.anchor=true
      else if(item==='Zeitmaschine')b.rewind()
      else if(item==='Jackpot'){
        b.anim.jackpot=1100
        for(const [i,value] of b.inventory.entries())if(!value)b.reward(i)
      }else b.transform(item,column)
      this.notice(p,item+' aktiviert')
    }else{
      // Evaluate all opponents, even after the first successful launch.
      const sent=item==='Meteoritenschauer'
        ?this.rivals(p).filter(q=>this.hit(p,item,0,q)).length
        :this.hit(p,item,item==='Müll'?2:0)
      if(!sent){this.notice(p,'Ziel geschützt');return}
      if(item==='Meteoritenschauer')this.notice(p,'Meteoritenschauer · '+sent+' Ziele')
      // One meteor shower is one action, irrespective of how many rivals it hits.
      p.sent++
      b.inventory[slot]=null
    }
    b.inputs++
    if(b.inventory.includes(null))b.fullSince=null
    // Three slot commands may land in one network frame.
    const recent=[...(b.activation?.recent||[]).slice(-2),item]
    b.activation={item,n:(b.activation?.n||0)+1,recent}
    this.targets()
  }
  input(p,action,id,column){
    if(this.phase!=='running'||this.elapsed<0||!p||!live(p)||typeof action!=='string')return
    if(action==='target'&&this.options.rules!=='classic'){
      const list=this.rivals(p)
      const next=id?list.find(q=>q.id===id):list[p.manual?list.indexOf(p.target)+1:0]
      if(id&&!next)return
      if(next||p.manual)p.board.inputs++
      p.manual=!!next&&(next!==p.target||!p.manual)
      p.target=p.manual?next:null
      this.targets()
    }else if(/^slot[123]$/.test(action))this.use(p,Number(action.at(-1))-1,column)
    else p.board.input(action)
  }
  trackRanks(){
    const rows=standings(this.players.map(p=>({id:p.id,team:p.team,quit:p.quit,score:p.board.score,
      out:p.board.out,eliminated:p.eliminated})),this.options.goal)
    for(const r of rows){
      if(!r.rank)continue
      const p=this.players.find(p=>p.id===r.id),history=p.ranks
      if(history.at(-1)?.rank!==r.rank)history.push({at:this.elapsed,rank:r.rank})
      while(history.length>1&&history[1].at<=this.elapsed-30000)history.shift()
      p.climb=history.reduce((best,row)=>Math.max(best,row.rank-r.rank),0)
    }
  }
  step(dt){
    if(this.phase==='finished')return
    if(this.phase==='break'){
      if((this.pause-=dt)<=0)this.next()
      return
    }
    this.elapsed+=dt
    if(this.elapsed<0)return
    // Repeat confirmed results across snapshots so a skipped update loses no cue.
    this.shots=this.shots.filter(s=>{
      if(!s.result)return this.elapsed-s.at<=COUNTER_MS+dt
      // Include instant shields in the final count of a multi-target shower.
      const end=s.item==='Meteoritenschauer'&&!s.reflected?s.at+FLIGHT_MS:s.ended
      return this.elapsed-end<RESULT_MS
    })
    const {goal,minutes,sudden}=this.options
    const timeout=this.elapsed>=minutes*60000
    const finalTimeout=this.finalAt!==null&&this.elapsed>=this.finalAt
    if((timeout&&sudden||finalTimeout)&&goal!=='score'&&!this.sudden){
      this.sudden=true
      this.nextRise=this.elapsed+RISE_INTERVAL
    }
    const rising=this.sudden&&this.elapsed>=this.nextRise
    if(rising)this.nextRise+=RISE_INTERVAL
    this.chaos?.update(this.elapsed,this.players)
    this.targets()
    for(const p of this.players){
      if((p.notice-=dt)<=0)p.message=''
      if(!live(p))continue
      const b=p.board
      b.clock=this.elapsed
      if(p.level!==undefined)botStep(p,dt,(i,x)=>this.use(p,i,x))
      if(!live(p))continue
      b.tick(dt,this.elapsed)
      if(!live(p))continue
      // The interval predates shots launched by a bot or reflected earlier
      // in this same step. Give all seats the full response window.
      const attack=b.incoming||b.warning
      if(attack?.at===this.elapsed)b.effects.Schutz=attack.ms
      else this.receive(p,dt)
    }
    // Raise every floor together, after any bot has swapped its grid.
    for(const p of this.players)if(live(p)){
      const b=p.board
      if(rising)b.garbage(1,true)
      b.checkChance()
      b.remember(this.elapsed)
      b.track()
      p.criticalTime=b.critical?p.criticalTime+dt:0
      p.danger=Math.max(p.danger,p.criticalTime)
      if(b.critical)p.nerves+=dt
    }
    for(const p of this.players){
      if(p.board.attack&&live(p)&&this.options.rules!=='classic'&&this.hit(p,'Störreihen',p.board.attack))p.sent++
      p.board.attack=0
    }
    this.targets()
    for(const p of this.players)if(!live(p))p.eliminated??=this.elapsed
    this.chaos?.resolve(this.elapsed,this.players)
    this.trackRanks()
    const alive=this.players.filter(live)
    if(this.options.finale&&alive.length===2&&!this.finalists&&(goal!=='team'||alive[0].team!==alive[1].team)){
      this.finalists=alive.map(p=>p.id)
      if(this.players.length>2&&goal!=='score'&&!this.sudden)this.finalAt=this.elapsed+FINAL_MS
    }
    const done=goal==='score'?!alive.length:goal==='team'?new Set(alive.map(p=>p.team)).size<2:alive.length<=1
    if(done||timeout&&!this.sudden)this.finishRound()
  }
  stats(p){
    const {id,team,quit,wins,total,eliminated,attacks,taken,blocks,rival,danger}=p
    const {score,lines,out,pieces,bestCombo,perfects,countered,inputs,fullTime,destroyed,recovery,comboTime}=p.board
    const duration=Math.max(1000,eliminated??this.elapsed)
    const sent=this.options.rules==='classic'?null:p.sent
    return {id,team,quit,wins,total,eliminated,score,lines,out,attacks,taken,blocks,rival,danger,pieces,
      rate:pieces*60000/duration,bestCombo,perfects,countered,fullTime,destroyed,inputs,
      inputRate:inputs*60000/duration,recovery,sent,comboTime,
      coldLines:p.board.coldLines,holes:pieces>=5?p.board.holeSum/pieces:null,climb:p.climb,
      nerves:p.nerves,opponents:p.targets.size,bestStreak:p.bestStreak,
      duelLines:p.board.event==='Blitzduell'?(p.board.duelFinish??p.board.lines-p.board.duelStart):undefined}
  }
  roundResult(){
    const goal=this.options.goal
    const rows=this.players.map(p=>this.stats(p))
    const awards=awardRound(rows,goal,this.elapsed)
    return {awards,order:standings(rows,goal,awards)}
  }
  scoreLeader(){
    if(this.options.goal!=='score'||this.phase!=='running'||this.elapsed<0)return
    const remaining=this.players.filter(live)
    if(remaining.length!==1||remaining[0].level!==undefined)return
    const [p]=remaining
    // Let the duel settle before opening the prompt. A later overtake also counts.
    for(const other of this.players){
      if(other===p)continue
      if(this.elapsed-other.eliminated<900||!other.quit&&other.board.score>=p.board.score)return
    }
    return p.id
  }
  finishRound(){
    const {goal,wins,auto}=this.options
    this.trackRanks()
    const {awards,order}=this.roundResult()
    this.awards=awards
    const contested=order.some(r=>r.rank>1)
    for(const p of this.players){
      const r=order.find(r=>r.id===p.id)
      p.total+=r.points
      p.totalBonus=(p.totalBonus||0)+r.bonus
      if(r.rank===1)p.wins++
      p.nextHandicap=p.handicap
      if(auto&&contested&&r.rank){
        p.nextHandicap=Math.max(0,Math.min(MAX_HANDICAP,p.handicap+(r.rank===1?1:-1)))
      }
    }
    const final=new Set(order.filter(r=>r.rank).map(r=>r.key)).size<2||this.players.some(p=>!p.quit&&p.wins>=wins)
    const result=final&&this.round>1?standings(this.players.map(p=>this.stats(p)),goal,[],0,true):order
    this.places=[]
    for(const r of result)if(r.rank)(this.places[r.rank-1]??=[]).push(r.id)
    this.phase=final?'finished':'break'
    this.pause=5000
  }
  view(){
    return {phase:this.phase,round:this.round,elapsed:this.elapsed,pause:this.pause,places:this.places,
      sudden:this.sudden,riseIn:this.nextRise-this.elapsed,shots:this.shots,awards:this.awards,
      chaos:this.chaos?.view(this.elapsed),nextEvent:this.chaos?this.chaos.start-Math.max(0,this.elapsed):null,finalists:this.finalists,
      finalIn:this.finalAt===null||this.sudden?null:Math.max(0,this.finalAt-this.elapsed),
      players:this.players.map(p=>({
        ...this.stats(p),name:p.name,cpu:p.level,handicap:p.handicap,nextHandicap:p.nextHandicap,totalBonus:p.totalBonus||0,
        target:p.target?.id,manual:p.manual,message:p.message,...p.board.view()
      }))}
  }
}
