import {
  difficulties,attackDelay,cursorStep,stopBonus,RESCUE_STOP_CAP,riseMs,speedAt,STEP,GRACE,SWAP,
  manualRowMs,hoverMs,popTiming,popAt,revealAt,LAND_MS,chainRows,comboBars,metalBars,
  WARNING_STEP,dropGap,points,RISK_MS,RESCUE_MS,RESCUE_COOLDOWN
} from './rules.js'

const W=6, H=12, N=W*H, JUNK=6, SHOCK=7, METAL=8
export {STEP,GRACE}
const obstacle=c=>c===JUNK||c===METAL

// A cell belongs to a run if it starts or continues any matching triple.
// Use a set so the intersection of two runs scores only once.
export function matches(cells){
  const hit=new Set()
  for(let i=0;i<N;i++){
    const c=cells[i]
    if(!c||obstacle(c))continue
    for(const d of [1,W]){
      if(d===1&&i%W>W-3)continue
      if(c===cells[i+d]&&c===cells[i+2*d]){
        hit.add(i);hit.add(i+d);hit.add(i+2*d)
      }
    }
  }
  return hit
}
function exchange(a,i){[a[i],a[i+1]]=[a[i+1],a[i]]}
function movable(a,i){
  return i%W<W-1&&a[i]!==a[i+1]&&!obstacle(+a[i])&&!obstacle(+a[i+1])
}
// Blocks are rectangles anchored at their bottom left index. One supported
// column holds up the entire block, even over an otherwise empty well.
function fall(a,blocks,locked,support){
  const moved=[]
  for(let i=N-W-1;i>=0;i--){
    if(!a[i]||a[i+W]||locked?.has(i)||locked?.has(i+W)||support?.has(i+W))continue
    if(obstacle(a[i])){
      const b=blocks.find(b=>b.i===i)
      if(!b||a.slice(i+W,i+W+b.w).some((c,x)=>c||locked?.has(i+W+x)||support?.has(i+W+x)))continue
      a.fill(0,i-W*(b.h-1),i-W*(b.h-1)+b.w)
      b.i+=W
      a.fill(b.type,b.i,b.i+b.w)
      for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++)moved.push(b.i-y*W+x)
    }else{
      a[i+W]=a[i];a[i]=0;moved.push(i+W)
    }
  }
  return moved
}
function touches(b,set){
  const top=b.i-(b.h-1)*W
  for(let x=0;x<b.w;x++)if(set.has(top+x-W)||set.has(b.i+x+W))return true
  for(let j=top;j<=b.i;j+=W){
    if(j%W&&set.has(j-1)||j%W+b.w<W&&set.has(j+b.w))return true
  }
  return false
}
// Each material propagates edge contact independently. A real match
// touching both can start both groups, but one cannot bridge the other.
function unlock(blocks,hit){
  if(!blocks.length)return []
  const contact={[JUNK]:new Set(hit),[METAL]:new Set(hit)},opened=new Set()
  let changed
  do{
    changed=false
    for(const b of blocks){
      const connected=contact[b.type]
      if(opened.has(b)||!touches(b,connected))continue
      opened.add(b);changed=true
      for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++)connected.add(b.i-y*W+x)
    }
  }while(changed)
  return [...opened]
}

// Hints and bots see only the visible grid. Simulate gravity and predictable
// cascades on a copy, stopping at a conversion whose colours are still hidden.
export function* moves(cells,blocks=[]){
  for(let i=N-2;i>=0;i--){
    if(!movable(cells,i))continue
    const copy=cells.slice(),rects=blocks.map(b=>({...b}))
    exchange(copy,i)
    let count=0,chain=0,grey=0,score=0,metal=0,garbage=0
    while(true){
      while(fall(copy,rects).length){}
      const hit=matches(copy)
      if(!hit.size)break
      count+=hit.size;chain++
      score+=points(hit.size,chain)
      grey=unlock(rects,hit).reduce((sum,b)=>sum+b.w,0)
      const shocks=[...hit].filter(j=>copy[j]===SHOCK).length
      metal+=metalBars(shocks)
      for(const width of comboBars(hit.size))garbage+=width
      for(const j of hit)copy[j]=0
      if(grey)break
    }
    yield {i,copy,blocks:rects,count,chain,grey,score,metal,garbage:garbage+W*chainRows(chain)}
  }
}
export function hint(cells,blocks=[]){
  for(const move of moves(cells,blocks))if(move.count)return move.i
  return -1
}

// A visually popped panel remains reserved until its whole group releases.
const reserved=m=>m.indices
// Works with both the numeric grid and the public snapshot's cell string.
export function pairAvailable({cells,motions},i){
  return movable(cells,i)&&!motions.some(m=>m.kind==='pop'&&reserved(m).some(j=>j===i||j===i+1))
}
// Plan a reachable swap while a group is clearing. Trace only falls caused
// by that group. Never read the next row or predict unrevealed colours.
export function activeSetup(board,step){
  const pops=board.motions.filter(m=>m.kind==='pop')
  const locked=new Set(pops.flatMap(reserved))
  const gaps=pops.flatMap(m=>m.indices.slice(0,m.count))
  const available=Math.min(...pops.map(m=>m.left))+hoverMs(board.gameLevel)
  function landing(index){
    const copy=board.cells.slice(),rects=board.blocks.map(b=>({...b}))
    if(index!==null)exchange(copy,index)
    for(const i of locked)copy[i]=0
    if(index!==null&&matches(copy).size)return 0
    const supported=new Set()
    for(const i of gaps){
      if(copy[i])continue
      for(let j=i-W;j>=0&&copy[j]&&!obstacle(copy[j]);j-=W)supported.add(j)
    }
    let moved
    while((moved=fall(copy,rects)).length){
      for(const i of moved)if(supported.delete(i-W))supported.add(i)
    }
    const hit=matches(copy)
    return [...hit].some(i=>supported.has(i))?hit.size:0
  }
  if(!pops.length||pops.some(m=>m.indices.length>m.count)||landing(null))return null
  let best=null,score=0
  for(let i=N-2;i>=0;i--){
    if(!movable(board.cells,i)||locked.has(i)||locked.has(i+1))continue
    const travel=(Math.abs(board.x-i%W)+Math.abs(board.y-Math.floor(i/W)))*step
    if(travel+SWAP+STEP>available)continue
    const points=landing(i)*1000-travel
    if(points>score){best=i;score=points}
  }
  return best
}
function panelColor(n){return n===6?9:n}

export class Board{
  constructor(seed,mode,startLevel=1,gameLevel=1,handicap=0){
    this.riseFactor=1+handicap/100
    this.gameLevel=gameLevel
    this.colors=difficulties[gameLevel].colors
    this.raising=false;this.heldMs=0;this.cursorSeq=0
    this.mode=mode
    this.startLevel=mode==='training'?1:startLevel
    this.blocks=[];this.attacks=[]
    this.barOffsets=Array(W+1).fill(0)
    this.charging=[];this.preview=[];this.clock=0
    // Each player draws the same sequence of rows, independently of attacks.
    this.seed=seed;this.junkSeed=seed^0x7ab9cf35;this.layoutSeed=seed^0xb71890d3
    this.cells=Array(N).fill(0)
    this.x=2;this.y=6
    this.rise=0;this.danger=0;this.out=false;this.wait=0
    this.riskRows=0;this.riskLeft=0;this.rescue=null;this.rescueCooldown=0
    this.score=0;this.chain=0;this.best=0;this.clears=0;this.level=this.startLevel
    this.incoming=[];this.boost=false
    this.motions=[];this.pending=null;this.freeze=0
    this.lines=new Set();this.clearing=new Map();this.tags=new Map()
    this.combo=0;this.serial=0;this.bonus=0;this.shock=false
    this.stats={swaps:0,directHits:0,metalCleared:0,largest:0,chains:0,combos:0,saves:0,opened:0,shocks:0,
      sent:0,received:0,stopTime:0,first:null}
    const heights=mode==='royale'?[2,3,6,6,6,7]:[4,5,5,5,5,6]
    do{
      this.cells.fill(0)
      for(let i=W-1;i>0;i--){
        const j=this.layoutRandom(i+1)
        const height=heights[i]
        heights[i]=heights[j];heights[j]=height
      }
      this.untilShock=Infinity
      for(let i=0;i<Math.max(...heights);i++)this.lift(this.row())
      for(let x=0;x<W;x++)for(let y=0;y<H-heights[x];y++)this.cells[y*W+x]=0
      if(mode==='royale'||mode==='training')this.cells[N-W*(1+this.layoutRandom(2))+this.layoutRandom(W)]=SHOCK
    }while(hint(this.cells)<0)
    this.untilShock=2+this.layoutRandom(3)
    this.y=6
    this.rowSeq=0
    this.next=this.row()
  }
  layoutRandom(n){
    this.layoutSeed=(Math.imul(this.layoutSeed,1664525)+1013904223)>>>0
    return Math.floor(this.layoutSeed*n/4294967296)
  }
  color(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
    return panelColor(1+Math.floor(this.seed*this.colors/4294967296))
  }
  row(){
    const row=[]
    for(let x=0;x<W;x++){
      let c
      do{c=this.color()}while((x>=2&&c===row[x-1]&&c===row[x-2])||
        (c===this.cells[N-W+x]&&c===this.cells[N-2*W+x]))
      row.push(c)
    }
    // Keep special tiles apart on the initial board and use a stream that
    // does not depend on incoming attacks or the player's score.
    if((this.mode==='royale'||this.mode==='training')&&--this.untilShock===0){
      row[this.layoutRandom(W)]=SHOCK
      this.untilShock=2+this.layoutRandom(3)
    }
    return row
  }
  lift(row){
    this.cells.splice(0,W);this.cells.push(...row)
    for(const b of this.blocks)b.i-=W
    this.y=Math.max(0,this.y-1)
    this.rise=0;this.boost=false;this.wait=0;this.impact=null
  }
  get grace(){
    return GRACE
  }
  input({action,x,y,held,seq,rowSeq},onSwap){
    if(this.out)return
    switch(action){
      case 'left':case 'right':case 'up':case 'down':
        if(seq!==undefined&&(!Number.isSafeInteger(seq)||seq<=this.cursorSeq))return
        Object.assign(this,cursorStep(this,action))
        if(Number.isSafeInteger(seq))this.cursorSeq=seq
        break
      case 'raise':
        if(!this.raising){
          this.freeze=0;this.raising=held===true;this.heldMs=0;this.boost=!this.raising
        }
        break
      case 'raiseEnd':
        if(this.raising&&held!==false&&(this.heldMs<100||this.rise>0))this.boost=true
        this.raising=false
        break
      case 'swap':
      case 'select':
        if(x!==undefined||y!==undefined){
          if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=W-1||y<0||y>=H){
            if(action==='swap')onSwap?.('blocked')
            return
          }
          // Map an absolute gesture from the visible row at pointer-down.
          // Later lifts already carry buffered swaps along with the board.
          if(rowSeq!==undefined){
            if(!Number.isSafeInteger(rowSeq)||rowSeq<0||rowSeq>this.rowSeq||this.rowSeq-rowSeq>y){
              if(action==='swap')onSwap?.('replaced')
              return
            }
            y-=this.rowSeq-rowSeq
          }
          this.x=x;this.y=y
        }
        if(action==='swap'){
          // There is still just one buffered move, even during a swap.
          if(this.pending!==null)this.finishSwap('replaced')
          this.pending=this.y*W+this.x
          this.onSwap=onSwap
        }
        break
    }
  }
  get motion(){return this.motions[0]??null}
  animate(kind,indices,duration){
    const motion={kind,indices,duration,left:duration}
    this.motions.push(motion)
    return motion
  }
  attack(w,h,type=JUNK,chain=false,line){
    if(this.mode==='royale'){
      // Equal-width bars in the same combo land one column apart.
      const start=this.barOffsets[w]
      this.barOffsets[w]=(start+1)%(W-w+1)
      this.attacks.push({w,h,type,start,chain,line:line??{due:this.clock+attackDelay(w+1,chain?h+1:1),dispatched:0}})
    }
    return w*h
  }
  // Process after all boards have ticked and the target ring is up to date.
  // The growing chain is a preview only. Its final rectangle is emitted
  // by resolve() exactly once, even if the target changes during a chain.
  sendTo(target,from){
    for(const a of this.charging)a.showIn=Math.max(0,a.showIn-STEP)
    for(const a of this.attacks){
      if(a.chain)this.charging.unshift({...a,showIn:0})
      else{
        const last=this.charging.at(-1)
        this.charging.push({...a,showIn:last?last.showIn+WARNING_STEP:0})
      }
    }
    this.attacks.length=0
    target.preview=[]
    if(this.chain>=2)target.preview.push({w:W,h:chainRows(this.chain),type:JUNK,chain:true})
    const waiting=[]
    for(const pending of this.charging){
      const {line,showIn,...a}=pending
      const remaining=line.due-this.clock
      // Large combos can still be popping when the first bar is due.
      // A separate clear never postpones this group's delivery.
      if(showIn||this.lines.has(line)&&remaining>STEP){
        waiting.push(pending)
        if(!showIn)target.preview.push(a)
        continue
      }
      // Only a committed attack can fly or earn a knockout. A preview can
      // still change targets, queued attacks keep their original sender.
      a.delay=Math.max(STEP,remaining)
      a.gap=dropGap(line.dispatched++,line.depth)
      if(from!==undefined){a.from=from;a.flight=Math.min(640,a.delay)}
      const previous=target.incoming.at(-1)
      if(previous)a.delay=Math.max(a.delay,previous.delay+a.gap)
      target.incoming.push(a)
      this.stats.sent+=a.w*a.h
    }
    this.charging=waiting
  }
  drop(){
    const {w,h,type,start,from}=this.incoming[0]
    let rows=0
    while(rows<h&&!this.cells.slice(rows*W+start,rows*W+start+w).some(Boolean))rows++
    if(!rows)return false
    // At the ceiling, keep the remaining layers queued instead of deleting
    // occupied cells or silently discarding part of an attack.
    if(rows===h){
      this.incoming.shift()
      // Earlier attacks may have waited for the recipient's clear to finish.
      const next=this.incoming[0]
      if(next)next.delay=Math.max(next.gap??dropGap(1),next.delay)
    }
    else this.incoming[0].h-=rows
    const indices=[]
    for(let y=0;y<rows;y++)for(let x=0;x<w;x++){
      const i=y*W+start+x
      indices.push(i);this.cells[i]=type
    }
    const block={i:(rows-1)*W+start,w,h:rows,type}
    if(from!==undefined)block.from=from
    this.blocks.push(block)
    this.stats.received+=indices.length
    this.animate('drop',indices,rows*STEP)
    return true
  }
  resolve(landing=[]){
    // Only the squares currently animating are reserved. A swap, multiple
    // clears and gravity in different columns can all run on the same tick.
    const locked=new Set(this.motions.flatMap(reserved))
    // A caught run is evaluated before its next gravity step.
    const support=new Set()
    if(this.caught){
      const visible=this.cells.slice()
      for(const i of locked)visible[i]=0
      const runs=matches(visible)
      for(const i of this.caught)if(this.tags.has(i)&&runs.has(i)){
        for(const d of [1,W])for(const offset of [-2,-1,0]){
          const start=i+offset*d
          if(start<0||d===1&&start%W>W-3)continue
          const triple=[start,start+d,start+2*d]
          if(triple.every(j=>visible[j]===visible[i]))for(const j of triple)support.add(j+W)
        }
      }
    }
    const moved=fall(this.cells,this.blocks,locked,support)
    if(moved.length){
      for(const i of moved){
        const tag=this.tags.get(i-W)
        if(tag){
          this.tags.delete(i-W)
          this.tags.set(i,tag)
        }
        locked.add(i)
      }
      this.animate('fall',moved,STEP)
    }
    // One settling frame before a landing can start the next link. A column
    // still descending moves one row per frame, without pausing in between.
    const settled=landing.filter(i=>this.cells[i]&&!locked.has(i)&&!moved.includes(i+W))
    if(settled.length){
      for(const i of settled)locked.add(i)
      this.animate('land',settled,STEP)
      // The bounce is cosmetic. It never keeps the pair locked for longer.
      this.impact={id:this.clock,left:LAND_MS,indices:settled,heavy:settled.some(i=>obstacle(this.cells[i]))}
    }
    const stable=this.cells.slice()
    for(const i of locked)stable[i]=0
    const hit=matches(stable)
    if(this.caught?.some(i=>hit.has(i)))this.stats.directHits++
    this.caught=null
    const parents=new Set()
    let link=null
    for(const [i,tag] of this.tags){
      if(locked.has(i))continue
      if(hit.has(i)){
        parents.add(tag.line)
        if(!link||tag.line.depth>link.depth)link=tag.line
      }else{
        // A swap already underway when a panel lands may complete its run.
        // Never let further swaps extend this window.
        const swapping=this.motions.some(m=>m.kind==='swap'&&m.indices.some(j=>
          Math.floor(i/W)===Math.floor(j/W)&&Math.abs(i-j)<=2||
          i%W===j%W&&Math.abs(i-j)<=2*W))
        if(swapping&&(tag.grace-=STEP)>=0)continue
      }
      this.tags.delete(i)
    }
    let sent=0
    // Concurrent branches of the same chain share the live multiplier.
    // Two runs on one tick count as a combo, separate landings advance it.
    // A second setup can start independently and link after the first one.
    // Only a genuine follow-up landing can join an already active chain.
    if(link)for(const line of this.lines)if(line.depth>=2){
      parents.add(line)
      if(line.depth>link.depth)link=line
    }
    if(parents.size>1){
      for(const [pop,line] of this.clearing)if(parents.has(line))this.clearing.set(pop,link)
      for(const tag of this.tags.values())if(parents.has(tag.line))tag.line=link
      for(const bar of this.charging)if(parents.has(bar.line))bar.line=link
    }
    if(hit.size)sent+=this.startClear(hit,link,locked)
    // Each cascade sends one attack after all of its branches have landed.
    const active=new Set(this.clearing.values())
    for(const tag of this.tags.values())active.add(tag.line)
    this.chain=0
    for(const line of this.lines){
      if(active.has(line)){
        this.chain=Math.max(this.chain,line.depth)
        continue
      }
      if(line.depth>1&&!parents.has(line))sent+=this.attack(W,chainRows(line.depth),JUNK,true,line)
      this.lines.delete(line)
    }
    return sent
  }
  startClear(hit,link,locked){
    const chain=link?link.depth+1:1
    const line=link??{depth:1,dispatched:0}
    if(chain===2&&line.depth===1)this.stats.chains++
    line.depth=Math.max(line.depth,chain)
    this.lines.add(line)
    this.best=Math.max(this.best,chain)
    this.combo=hit.size
    this.clears+=hit.size
    const base=points(hit.size,chain)
    let risk=0
    if(this.riskRows){
      // Only the first successful group spends the bank, never each chain link.
      const height=this.cells.slice(0,4*W).findIndex(Boolean)
      const percent=height<0?10:height<2*W?30:20
      risk=10*this.riskRows+Math.round(base*percent/100)
      this.riskRows=0;this.riskLeft=0
    }
    this.score+=base+risk
    this.serial++
    const order=[...hit].sort((a,b)=>a-b)
    const shocks=order.filter(i=>this.cells[i]===SHOCK).length
    line.due=this.clock+attackDelay(hit.size,chain,shocks)
    this.stats.shocks+=shocks
    if(hit.size>=4){
      this.stats.largest=Math.max(this.stats.largest,hit.size)
      this.stats.combos++
    }
    this.shock=shocks>0
    const opened=unlock(this.blocks.filter(b=>!locked.has(b.i)),hit)
    const sweep=[]
    let upperLayers=0
    for(const b of opened){
      upperLayers+=b.h-1
      for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++)sweep.push(b.i-y*W+x)
    }
    // Descending cell indices sweep from bottom right to top left,
    // including staggered bars regardless of their arrival order.
    const indices=order.concat(sweep.sort((a,b)=>b-a))
    const high=this.danger>0||this.cells.slice(0,2*W).some(Boolean)
    const reward=stopBonus(hit.size,chain,this.gameLevel,high,this.mode)
    this.bonus=Math.max(0,reward-this.freeze)
    this.freeze+=this.bonus
    this.stats.stopTime+=this.bonus
    if(this.bonus){this.stopPeak=this.freeze;this.wait=0}
    const {flash,first,interval,duration}=popTiming(order.length,this.gameLevel,sweep.length,this.mode,upperLayers)
    const pop=this.animate('pop',indices,duration)
    Object.assign(pop,{flash,first,interval,chain,risk,cleared:0,revealed:'',count:order.length,serial:this.serial,
      shock:this.shock,bonus:this.bonus,colors:order.map(i=>this.cells[i]).join('')})
    this.clearing.set(pop,line)
    let sent=0
    for(const w of comboBars(hit.size))sent+=this.attack(w,1,JUNK,false,line)
    for(let n=metalBars(shocks);n>0;n--)sent+=this.attack(W,1,METAL,false,line)
    return sent
  }
  finishSwap(status){
    const reply=this.onSwap,i=this.pending
    this.onSwap=undefined
    this.pending=null
    reply?.(status,i)
  }
  swap(){
    const i=this.pending
    if(i===null)return
    if(this.motions.some(m=>m.kind==='swap'))return
    if(!pairAvailable(this,i))return this.finishSwap('blocked')
    const pair=[i,i+1]
    if(this.impact)this.impact.indices=this.impact.indices.filter(j=>!pair.includes(j))
    const tags=pair.map(j=>this.tags.get(j))
    for(const j of pair)this.tags.delete(j)
    if(tags[0])this.tags.set(i+1,tags[0])
    if(tags[1])this.tags.set(i,tags[1])
    for(const m of this.motions)if(m.kind==='hover'||m.kind==='fall'||m.kind==='land'){
      m.indices=m.indices.filter(j=>!pair.includes(j))
    }
    exchange(this.cells,i)
    this.stats.swaps++
    this.animate('swap',[i,i+1],SWAP)
    this.finishSwap('swapped')
  }
  release(pop){
    const {indices,count}=pop
    const line=this.clearing.get(pop)
    this.clearing.delete(pop)
    const grey=[]
    for(let n=0;n<pop.revealed.length;n++){
      const color=Number(pop.revealed[n])
      if(!color)continue
      const i=indices[count+n]
      this.cells[i]=color
      grey.push(i)
    }
    this.stats.opened+=grey.length
    for(const b of this.blocks){
      if(grey.includes(b.i)){
        b.i-=W;b.h--
        if(b.type===METAL&&!b.h)this.stats.metalCleared++
      }
    }
    this.blocks=this.blocks.filter(b=>b.h>0)
    // Trace only the stacks directly supported by this clear. Unrelated falls
    // elsewhere (including a manual swap into a hole) cannot inherit its bonus.
    const released=new Set(grey)
    const busy=new Set(this.motions.filter(m=>m!==pop&&m.kind==='pop').flatMap(reserved))
    for(const i of indices.slice(0,count)){
      if(this.cells[i])continue
      for(let j=i-W;j>=0&&this.cells[j]&&!obstacle(this.cells[j])&&!busy.has(j);j-=W)released.add(j)
    }
    for(const i of released)this.tags.set(i,{line,grace:SWAP})
    if(released.size)this.animate('hover',[...released],hoverMs(this.gameLevel))
  }
  advance(count){
    const finished=[]
    for(let j=0;j<count;j++){
      const m=this.motions[j]
      m.left-=STEP
      if(m.kind==='pop'){
        if(m.cleared<m.count){
          if(m.duration-m.left>=popAt(m,m.cleared+1))this.cells[m.indices[m.cleared++]]=0
        }else{
          const next=m.count+m.revealed.length
          if(next<m.indices.length&&m.duration-m.left===revealAt(m,m.revealed.length)){
            const i=m.indices[next]
            // Zero restores a covered upper cell without drawing a colour
            // from the RNG or giving it chain credit.
            if(this.blocks.some(b=>i>=b.i&&i<b.i+b.w)){
              this.junkSeed=(Math.imul(this.junkSeed,1664525)+1013904223)>>>0
              m.revealed+=panelColor(1+this.junkSeed%this.colors)
            }else m.revealed+='0'
          }
        }
      }
      if(m.left===0)finished.push(m)
    }
    if(!finished.length)return null
    this.motions=this.motions.filter(m=>m.left>0)
    for(const m of finished){
      if(m.kind==='pop')this.release(m)
      if(m.kind==='swap'){
        this.caught=m.indices
        // A sideways push over a gap has a short window for a second
        // push. An intercepted chain tile keeps its existing landing rules.
        const gap=m.indices.find(i=>!this.cells[i])
        if(gap!==undefined){
          const waiting=[]
          // Both the pushed panel and the newly unsupported column
          // hang in the air. Neither acquires chain credit from a swap.
          for(let i=gap-W;i>=0&&this.cells[i]&&!obstacle(this.cells[i]);i-=W){
            if(this.tags.has(i)||this.motions.some(other=>other.indices.includes(i)))break
            waiting.push(i)
          }
          const pushed=m.indices.find(j=>this.cells[j])
          if(pushed!==undefined&&!this.tags.has(pushed)&&this.cells[pushed+W]===0)waiting.push(pushed)
          if(waiting.length)this.animate('hover',waiting,hoverMs(this.gameLevel)-STEP)
        }
      }
    }
    return finished.filter(m=>m.kind==='fall').flatMap(m=>m.indices)
  }
  tick(elapsed,duelMs=0){
    if(this.out)return 0
    this.clock+=STEP
    if(this.impact&&(this.impact.left-=STEP)<=0)this.impact=null
    if(this.riskLeft>0&&(this.riskLeft-=STEP)<=0)this.riskRows=0
    if(this.rescueCooldown>0)this.rescueCooldown-=STEP
    if(this.rescue&&(this.rescue.left-=STEP)<=0)this.rescue=null
    const speed=speedAt(this.startLevel,this.mode,elapsed,duelMs,this.clears)
    this.level=Math.floor(speed)
    if(this.raising){
      this.heldMs+=STEP
      this.freeze=0
    }
    if(!this.chain){
      if(this.freeze>0)this.freeze=Math.max(0,this.freeze-STEP)
      else this.wait+=STEP
    }
    for(const attack of this.incoming){
      attack.delay-=STEP
      // Re-spacing stalled drops must not launch an already arrived bar again.
      if(attack.delay<=0)attack.flight=0
    }
    if(this.motion){
      const count=this.motions.length
      const due=this.incoming[0]?.delay<=0
      const landingBlock=due&&this.motions.some(m=>m.kind==='land'&&m.indices.some(i=>obstacle(this.cells[i])))
      this.swap()
      const landing=this.advance(count)
      if(landing){
        const sent=this.resolve(landing)
        // A settled garbage rectangle no longer occupies the entry lane.
        // Keep a defender's other motions and clears protected.
        if(due&&(landingBlock||landing.some(i=>obstacle(this.cells[i])))&&
          this.motions.every(m=>m.kind==='land'))this.drop()
        return sent
      }
      return 0
    }
    const blocked=this.cells.slice(0,W).some(Boolean)
    if(blocked){
      this.rise=0;this.boost=false
    }
    if(!blocked&&this.danger>0){
      this.stats.saves++
      const close=this.danger>=this.grace*.75
      const bonus=close&&!this.rescueCooldown&&!this.raising?Math.min(1000,Math.max(0,RESCUE_STOP_CAP-this.freeze)):0
      if(bonus){
        this.freeze+=bonus
        this.stopPeak=this.freeze
        this.stats.stopTime+=bonus
        this.wait=0
        this.rescueCooldown=RESCUE_COOLDOWN
      }
      this.rescue={id:this.stats.saves,left:RESCUE_MS,close,bonus}
    }
    this.danger=blocked&&this.mode!=='training'?this.danger+this.wait:0
    if(this.danger>=this.grace){
      this.out=true
      // A regular tile at the ceiling or an attack still in transit isn't a KO.
      this.knockedOutBy=this.blocks.findLast(b=>b.i-(b.h-1)*W<W)?.from
      return 0
    }
    const manual=this.boost||this.raising
    if(!blocked&&(manual||this.mode!=='training')){
      this.rise+=manual?this.wait/manualRowMs(this.mode):this.wait/riseMs(speed,this.mode)*this.riseFactor
    }
    this.wait=0
    if(this.rise>=1-1e-9){
      // Preserve the fraction beyond the row boundary, especially at high
      // levels where several speeds would round to the same tick count.
      const remainder=this.boost||this.rise<1+1e-9?0:this.rise-1
      if(manual&&this.mode!=='training'){
        this.riskRows=Math.min(3,this.riskRows+1)
        this.riskLeft=RISK_MS
      }
      if(this.raising)this.heldMs=Math.max(100,this.heldMs)
      this.lift(this.next)
      this.rowSeq++
      if(!this.cells.slice(0,W).some(Boolean))this.rise=remainder
      this.next=this.row()
      if(this.pending!==null){
        if(this.pending<W)this.finishSwap('replaced')
        else this.pending-=W
      }
      return this.resolve()
    }
    if(this.incoming[0]?.delay<=0&&this.drop())return 0
    this.swap()
    return 0
  }
  view(){
    const {x,y,level,score,chain,combo,best,clears,serial,danger,out,motions}=this
    const queue=this.incoming.concat(this.preview)
    const flights=this.incoming.filter(a=>a.delay>0&&a.delay<=a.flight)
    return {cells:this.cells.join(''),next:this.next.join(''),rise:+this.rise.toFixed(3),
      x,y,level,score,chain,combo,best,clears,serial,danger,out,motions,freeze:this.freeze,
      rescue:this.rescue,riskRows:this.riskRows,riskLeft:this.riskLeft,
      impact:this.impact??undefined,stopPeak:this.freeze?this.stopPeak:undefined,
      knockedOutBy:this.knockedOutBy,
      flights:flights.length&&!out?flights.map(({from,delay,flight,w,h,type})=>({from,delay,flight,w,h,type})):undefined,
      grace:this.grace,cursorSeq:this.cursorSeq,rowSeq:this.rowSeq,raising:this.raising,shock:this.shock,blocks:this.blocks,bonus:this.bonus,
      arrival:Math.max(0,this.incoming[0]?.delay??0),
      warnings:queue.slice(0,4).map(({w,h,type,chain},i)=>({w,h,type,chain,building:i>=this.incoming.length})),
      overflow:Math.max(0,queue.length-4),
      incoming:queue.reduce((sum,a)=>sum+a.w*a.h,0),
      metalIncoming:queue.some(a=>a.type===METAL)}
  }
}
