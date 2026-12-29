import {createRound,input,advance,rank} from './rules/simulation.js'
import {mazeStart} from './maze-start.js'

// Each attempt gets its own bodies, pickups, clock and random stream.
export class MazePractice {
  constructor(preview,goal,style={}){
    let seed=71403
    const roster=mazeStart.players.map((_,id)=>({id,botLevel:id?id%3:null,name:id?'Bot '+id:'P1'}))
    const s=this.state=createRound(roster,{arena:'maze',duration:60,tunnels:false},
      ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
    seed=mazeStart.seed
    s.time=mazeStart.time
    s.tick=mazeStart.tick
    s.nextMove=mazeStart.nextMove
    s.food=new Map(structuredClone(mazeStart.food))
    s.schedule=[]
    s.players.forEach((p,i)=>Object.assign(p,{dir:0},structuredClone(mazeStart.players[i])))
    this.player=s.players[0]
    this.player.cableStyle=style.cableStyle
    this.player.plugStyle=style.plugStyle
    s.places=rank(s.players,s.options.mode)
    this.goal=goal
    this.preview=preview
    this.seq=0
    this.elapsed=0
    this.firstStep=this.player.steps+1
  }
  turn(dir,elapsed){
    this.move(elapsed)
    const p=this.player
    if(this.done||this.elapsed<this.preview&&p.queue.length)return
    if(input(this.state,p,{dir,steps:p.steps,seq:++this.seq})&&this.reaction==null&&!this.result){
      this.reaction=this.elapsed
    }
  }
  move(elapsed){
    if(this.done)return
    this.elapsed=Math.max(this.elapsed,elapsed)
    const s=this.state,p=this.player,t=Math.min(3000,this.elapsed-this.preview)
    if(t<0)return
    // Sample exactly the first move even after a slow animation frame.
    if(!this.result&&mazeStart.time+t>=p.due){
      advance(s,p.due)
      this.result={dir:p.dir,correct:p.dir===this.goal,ms:this.reaction}
    }
    if(mazeStart.time+t>s.time)advance(s,mazeStart.time+t)
    this.done=t>=3000||!p.body.length
  }
  frame(round){
    const s=this.state
    const players=s.players.map(p=>({...p,body:p.body.slice()}))
    if(this.elapsed<this.preview){
      const p=players[0]
      p.spawn={body:p.body,dir:p.dir}
      p.body=[]
    }
    const values={},powerCells={}
    for(const [cell,item] of s.food){
      values[cell]=item.value
      if(item.power)powerCells[cell]=item.power
    }
    return {...s,players,round,food:[...s.food.keys()],values,powerCells}
  }
}
