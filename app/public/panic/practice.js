import {Board,STEP} from './board.js'

// Fixed bottom six rows. No match seed, upcoming rows or saved player data.
const tasks=[
  '234112531244225343213511314351552144',
  '244213224314145131533125235314341225',
  '215215311434152244134212421553545315'
]

export function canPractice(state,you){
  return state.phase==='running'&&['royale','time'].includes(state.mode)&&state.players.length>=3&&
    state.players.some(p=>p.id===you&&p.out&&!p.quit)
}

export class Practice{
  constructor(index=0){
    this.index=index%tasks.length
    this.board=new Board(42,'training')
    // Keep the first exercise's intended pair selected for tap, pad and keys.
    this.board.y=9
    this.board.cells=Array.from(tasks[this.index].padStart(72,'0'),Number)
    this.board.next.fill(0)
    this.elapsed=0
    this.carry=0
  }
  get left(){return 3+this.index-this.board.stats.swaps}
  get solved(){return this.board.best>=2}
  get done(){return (this.solved||!this.left)&&!this.board.motion&&this.board.pending===null}
  input(action,pos,onSwap){
    if(!this.left||this.solved||!['left','right','up','down','swap','select'].includes(action))return
    this.board.input({action,...pos},onSwap)
  }
  advance(ms){
    this.carry+=Math.min(100,ms)
    while(this.carry>=STEP){
      this.carry-=STEP
      this.elapsed+=STEP
      this.board.tick(this.elapsed)
    }
  }
  view(){
    return {...this.board.view(),practice:true,online:true,name:'Übung · ohne Wertung',
      score:this.left+(this.left===1?' Zug':' Züge')}
  }
}
