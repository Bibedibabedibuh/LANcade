import {availableEvents,eventDuration,WARNING_MS,DUEL_RESULT_MS} from '../../public/brickstorm/chaos-options.js'
import {enabledPowers} from '../../public/brickstorm/pieces.js'

// All seats share the same simulation clock, including in fast-forward.
export class Chaos{
  static create(options){
    if(!options.chaos)return null
    const pool=availableEvents(enabledPowers(options).length?options.rules:'battle').filter(({key})=>options[key]!==false)
    return pool.length?new Chaos(options.rules,pool):null
  }
  constructor(rules,pool=availableEvents(rules)){
    this.pool=pool.map(({name})=>name)
    this.bag=[]
    this.schedule(30000)
  }
  schedule(at){
    if(!this.bag.length)this.bag=this.pool.slice()
    const choices=this.bag.length===1?this.bag:this.bag.filter(name=>name!==this.name)
    this.name=choices[Math.floor(Math.random()*choices.length)]
    this.bag.splice(this.bag.indexOf(this.name),1)
    this.start=at
    this.end=0
    this.result=null
  }
  update(now,players){
    if(now<this.start)return
    if(!this.end){
      this.end=now+eventDuration(this.name)
      for(const {board:b} of players){
        if(b.out)continue
        b.event=this.name
        if(this.name==='Kernschmelze')b.untilCore=Math.min(b.untilCore,3)
        if(this.name==='Erdbeben')b.transform(this.name)
        if(this.name==='Blitzduell'){
          b.duelStart=b.lines
          b.duelFinish=undefined
        }
      }
    }else if(now>=this.end){
      // Inputs since the previous tick still belong to the closing duel.
      // Resolve them before clearing duel state, before this tick's gravity.
      this.resolve(now,players)
      if(now<this.end)return
      for(const {board:b} of players)b.event=null
      this.schedule(this.start+30000+Math.floor(Math.random()*30001))
    }
  }
  resolve(now,players){
    if(this.name!=='Blitzduell'||!this.end||this.result)return
    // Every board is evaluated together. Simultaneous winners all get the prize.
    const winners=players.filter(p=>!p.quit&&p.board.event==='Blitzduell'&&p.board.lines-p.board.duelStart>=4)
    if(!winners.length)return
    // Keep the four progress lights at the finish line during the result.
    for(const {board:b} of players)if(b.event==='Blitzduell')b.duelFinish=b.lines-b.duelStart
    for(const p of winners)p.board.score+=1000
    this.result=winners.map(p=>p.name).join(' & ')
    this.end=now+DUEL_RESULT_MS
  }
  view(now){
    if(now<this.start-WARNING_MS)return null
    return {name:this.name,warning:!this.end,ms:(this.end||this.start)-now,result:this.result}
  }
}
