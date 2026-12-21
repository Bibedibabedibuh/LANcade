import {Board} from './board.mjs'
import {botStep} from './cpu.mjs'
import {selfPowers,W,MAX_HANDICAP,COUNTER_MS,FLIGHT_MS,arenas} from '../../public/brickstorm/pieces.js'
import {awardRound,standings} from '../../public/brickstorm/standings.js'

export const defaults={rules:'storm',arena:0,goal:'last',speed:2,minutes:3,wins:1,strength:1,same:true,extra:false,chain:false,auto:false,sudden:false}
const durations={Turbo:6000,Frost:1600,Spiegel:7000,Nebel:6000,Virus:5000,Meteoritenschauer:1280}
export function configure(options,key,value){
  const choices={arena:arenas.map((_,i)=>i),rules:['classic','battle','storm'],goal:['last','score','team'],
    speed:[1,2,3,4,5,6,7,8,9,10],minutes:[1,2,3,5,10,15],wins:[1,2,3,4,5],strength:[1,2,3],
    same:[true,false],extra:[true,false],chain:[true,false],auto:[true,false],sudden:[true,false]}
  if(typeof key==='string'&&Object.hasOwn(choices,key)&&choices[key].includes(value))options[key]=value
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
        attacks:0,sent:0,taken:0,blocks:0,lastAttacker:null,danger:0,criticalTime:0,targets:new Map(),rival:0})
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
  notice(p,message){p.message=message;p.notice=1800}
  credit(p,q){
    if(p.lastAttacker===q.id){p.board.anim.revenge=700;p.lastAttacker=null}
    q.lastAttacker=p.id
    p.attacks++
    q.taken++
    const count=(p.targets.get(q.id)||0)+1
    p.targets.set(q.id,count)
    p.rival=Math.max(p.rival,count)
  }
  hit(p,item,rows=0,q=p.target,reflected=false){
    if(!q||!live(q)||q.board.effects.Schutz||q.board.incoming||q.board.warning)return false
    const b=q.board
    this.shots.push({n:++this.shotId,from:p.id,to:q.id,item,at:this.elapsed})
    const attack={item,from:p.id,reflected,ms:rows?COUNTER_MS:FLIGHT_MS}
    if(rows)attack.rows=reflected?rows:Math.min(10,rows*this.options.strength)
    b.effects.Schutz=attack.ms
    if(this.defend(p,q,attack))return true
    if(rows)b.incoming=attack
    else b.warning=attack
    this.notice(p,item+' → '+q.name)
    return true
  }
  defend(p,q,{item,rows=0,reflected}){
    const b=q.board
    if(b.reflect&&!reflected){
      b.effects.Schutz=COUNTER_MS
      b.reflect=false
      q.blocks++
      if(!this.hit(q,item,rows,p,true))this.notice(p,'Rückwurf geblockt')
      this.notice(q,'Bumerang!')
      return true
    }
    if(b.effects.Schild){
      b.effects.Schutz=COUNTER_MS
      delete b.effects.Schild
      q.blocks++
      b.anim.block=550
      this.notice(q,'Schild blockt '+item)
      this.notice(p,q.name+' blockt!')
      return true
    }
    return false
  }
  impact(p,q,item){
    const a=p.board,b=q.board
    if(item==='Tausch'){
      if(!live(p))return
      ;[a.grid,b.grid]=[b.grid,a.grid]
      a.refit();b.refit()
      a.anim.swap=b.anim.swap=600
      a.effects.Schutz=COUNTER_MS
    }else if(item==='Brocken')b.queue[0]=12
    else if(item==='Mutation'){
      const offset=Math.floor(Math.random()*4)
      for(let i=0;i<3;i++)b.queue[i]=8+(i+offset)%4
    }else{
      if(item==='Meteoritenschauer')b.nextRock=40
      b.effects[item]=durations[item]
      if(item==='Virus')b.nextVirus=1000
    }
    this.credit(p,q)
    this.notice(q,item+' von '+p.name)
  }
  receive(p,dt){
    const b=p.board,attack=b.incoming||b.warning
    if(!attack)return
    const source=this.players.find(q=>q.id===attack.from)
    if(attack.rows===0){
      p.blocks++
      this.notice(p,'Gekontert!')
    }else{
      if(!this.defend(source,p,attack)){
        attack.ms-=dt
        if(attack.ms>0)return
        b.effects.Schutz=COUNTER_MS
        if(b.warning)this.impact(source,p,attack.item)
        else{
          b.garbage(attack.rows)
          this.credit(source,p)
        }
      }
    }
    b.incoming=b.warning=null
  }
  use(p,slot,column){
    const b=p.board,item=b.inventory[slot]
    if(!item||b.effects.Frost)return
    if(item==='Laser'&&(!Number.isInteger(column)||column<0||column>=W))return
    if(selfPowers.includes(item)){
      if(item==='Bumerang'&&b.reflect||item==='Rettungsanker'&&b.anchor)return
      b.inventory[slot]=null
      if(item==='Schild')b.effects.Schild=12000
      else if(item==='Bumerang')b.reflect=true
      else if(item==='Rettungsanker')b.anchor=true
      else if(item==='Zeitmaschine')b.rewind()
      else if(item==='Jackpot'){
        while(b.inventory.includes(null))b.reward()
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
    b.activation={item,n:(b.activation?.n||0)+1}
    this.targets()
  }
  input(p,action,id,column){
    if(this.phase!=='running'||this.elapsed<0||!p||!live(p)||typeof action!=='string')return
    if(action==='target'&&this.options.rules!=='classic'){
      const list=this.rivals(p)
      const next=id?list.find(q=>q.id===id):list[list.indexOf(p.target)+1]
      if(id&&!next)return
      if(next||p.manual)p.board.inputs++
      p.manual=!!next&&(next!==p.target||!p.manual)
      p.target=p.manual?next:null
      this.targets()
    }else if(/^slot[123]$/.test(action))this.use(p,Number(action.at(-1))-1,column)
    else p.board.input(action)
  }
  step(dt){
    if(this.phase==='finished')return
    if(this.phase==='break'){
      if((this.pause-=dt)<=0)this.next()
      return
    }
    this.elapsed+=dt
    if(this.elapsed<0)return
    this.shots=this.shots.filter(s=>this.elapsed-s.at<700)
    const {goal,minutes,sudden}=this.options
    const timeout=this.elapsed>=minutes*60000
    if(timeout&&sudden&&goal!=='score'&&!this.sudden){
      this.sudden=true
      this.nextRise=this.elapsed+3000
    }
    const rising=this.sudden&&this.elapsed>=this.nextRise
    if(rising)this.nextRise+=3000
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
      this.receive(p,dt)
    }
    // Raise every floor together, after any bot has swapped its grid.
    for(const p of this.players)if(live(p)){
      const b=p.board
      if(rising)b.garbage(1,true)
      b.remember(this.elapsed)
      b.track()
      p.criticalTime=b.critical?p.criticalTime+dt:0
      p.danger=Math.max(p.danger,p.criticalTime)
    }
    for(const p of this.players){
      if(p.board.attack&&live(p)&&this.options.rules!=='classic'&&this.hit(p,'Störreihen',p.board.attack))p.sent++
      p.board.attack=0
    }
    this.targets()
    for(const p of this.players)if(!live(p))p.eliminated??=this.elapsed
    const alive=this.players.filter(live)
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
      inputRate:inputs*60000/duration,recovery,sent,comboTime}
  }
  finishRound(){
    const {goal,wins,auto}=this.options
    const rows=this.players.map(p=>this.stats(p))
    this.awards=awardRound(rows,goal,this.elapsed)
    const order=standings(rows,goal,this.awards)
    const contested=order.some(r=>r.rank>1)
    for(const p of this.players){
      const r=order.find(r=>r.id===p.id)
      p.total+=r.points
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
      players:this.players.map(p=>({
        ...this.stats(p),name:p.name,cpu:p.level,handicap:p.handicap,nextHandicap:p.nextHandicap,
        target:p.target?.id,manual:p.manual,message:p.message,...p.board.view()
      }))}
  }
}
