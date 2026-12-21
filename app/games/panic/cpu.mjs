import {moves,activeSetup} from './board.mjs'

// Reaction time, time per cursor step, depth of the search for a setup,
// and variation in move selection. Every bot uses the regular board inputs.
const profiles=[
  {think:2350,step:280,search:0,noise:180},
  {think:1420,step:180,search:4,noise:70},
  {think:870,step:120,search:10,noise:32},
  {think:420,step:80,search:22,noise:12}
]
function height(cells){
  const first=cells.findIndex(Boolean)
  return first<0?0:12-Math.floor(first/6)
}
function value(move,timed){
  if(timed)return move.score
  return move.count*10+move.garbage*10+move.grey*12+move.metal*70
}
function choose(board,profile,random,last){
  const high=height(board.cells)
  const timed=board.mode==='time'
  const options=[]
  let best=null,score=-Infinity
  for(const move of moves(board.cells,board.blocks)){
    const drop=high-height(move.copy)
    const priority=(high>=10?42:6)*drop+random()*profile.noise
    if(!move.count){
      if(move.i!==last)options.push({move,priority})
      continue
    }
    const points=value(move,timed)+priority
    if(points>score){score=points;best=move.i}
  }
  if(best!==null)return best
  // When there is no immediate clear, try building one with a second swap.
  options.sort((a,b)=>b.priority-a.priority)
  for(const {move,priority} of options.slice(0,profile.search)){
    for(const next of moves(move.copy,move.blocks)){
      if(!next.count)continue
      const points=value(next,timed)+priority
      if(points>score){score=points;best=move.i}
    }
  }
  if(best!==null)return best
  if(high<7)return null
  return options[0]?.move.i??null
}

export function createCPU(level,seed){
  const profile=profiles[level]
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const reaction=()=>profile.think*(.8+random()*.4)
  let due=reaction(),goal=null,last=null
  let plan=null,seen=0
  return (board,elapsed)=>{
    if(board.out||board.pending!==null||board.boost)return
    if(board.motion){
      if(!level||board.motions.some(m=>m.kind!=='pop'&&m.kind!=='hover'))return
      if(seen!==board.serial){
        seen=board.serial
        plan={due:elapsed+[0,260,140,60][level]}
      }
      if(!plan||elapsed<plan.due)return
      if(plan.i===undefined)plan.i=activeSetup(board,profile.step)
      if(plan.i===null){plan=null;return}
      const dx=plan.i%6-board.x,dy=Math.floor(plan.i/6)-board.y
      if(dx||dy){
        board.input({action:dx?(dx>0?'right':'left'):(dy>0?'down':'up')})
        plan.due=elapsed+profile.step
      }else{
        board.input({action:'swap'})
        last=plan.i;plan=null;goal=null;due=elapsed+reaction()
      }
      return
    }
    plan=null
    if(elapsed<due)return
    if(!goal||goal.cells!==board.cells.join('')){
      const i=choose(board,profile,random,last)
      if(i===null){
        board.input({action:'raise'})
        due=elapsed+reaction()
        goal=null
        return
      }
      goal={i,cells:board.cells.join('')}
    }
    const dx=goal.i%6-board.x,dy=Math.floor(goal.i/6)-board.y
    if(dx||dy){
      board.input({action:dx?(dx>0?'right':'left'):(dy>0?'down':'up')})
      due=elapsed+profile.step
    }else{
      board.input({action:'swap'})
      last=goal.i;goal=null;due=elapsed+reaction()
    }
  }
}
