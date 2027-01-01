import {W,H,shapes,enabledPowers,FLOOR,CORE,PICKUP_MS,LOCK_MS,MAX_RESETS,FEVER_MS,FEVER_GOAL,TRAIL_MS,CLEAR_MS,BLAST_RADIUS,SETTLE_RADIUS,CHANCE_MS,COMEBACK_MS,RISE_MS} from '../../public/brickstorm/pieces.js'
import {COMBO_FX_MS,PERFECT_FX_MS,COUNTER_FX_MS,LAND_MS} from '../../public/brickstorm/pieces.js'

// Keep a unique identity above the wire byte, even when two players swap piles.
let coreSerial=0
function locateCores(grid){
  const cores=[]
  for(let i=0;i<grid.length;i++)if(grid[i]&CORE)cores.push({cell:grid[i],at:i})
  return cores
}

export function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
function shuffle(values,rng){
  for(let i=values.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1))
    ;[values[i],values[j]]=[values[j],values[i]]
  }
  return values
}
export function fits(grid,shape,x,y){
  return shape.cells.every(([i,j])=>x+i>=0&&x+i<W&&y+j>=0&&y+j<H&&!grid[(y+j)*W+x+i])
}
export function landing(grid,shape,x,y){
  while(fits(grid,shape,x,y+1))y++
  return y
}
export function settle(grid,loose=()=>true){
  for(let x=0;x<W;x++){
    let bottom=H-1
    for(let y=H-1;y>=0;y--){
      const i=y*W+x
      if(!grid[i])continue
      if(!loose(x,y))bottom=y
      if(bottom!==y){grid[bottom*W+x]=grid[i];grid[i]=0}
      bottom--
    }
  }
}
export function collapse(grid,chain,removed){
  const waves=[]
  do{
    const rows=[]
    for(let y=0;y<H;y++){
      if(grid[y*W]!==FLOOR&&grid.subarray(y*W,y*W+W).every(Boolean)){
        rows.push(y)
        // The CPU also calls collapse for hypothetical moves. Only real
        // clears need the original tile colours, in wave and row order.
        if(removed)for(let x=0;x<W;x++)removed.push(grid[y*W+x]&(CORE-1))
        grid.copyWithin(W,0,y*W)
        grid.fill(0,0,W)
      }
    }
    if(!rows.length)break
    waves.push(rows)
    if(chain)settle(grid)
  }while(chain)
  return waves
}
// Flood from the open top so overhangs accessible from the side remain playable.
export function cavities(grid,fill=false,filled){
  const first=grid.findIndex(Boolean)
  if(first<0)return 0
  const start=Math.floor(first/W)*W,open=new Uint8Array(grid.length),stack=[]
  const visit=i=>{
    if(i>=start&&i<grid.length&&!grid[i]&&!open[i]){open[i]=1;stack.push(i)}
  }
  for(let i=start;i<start+W;i++)visit(i)
  while(stack.length){
    const i=stack.pop()
    if(i%W)visit(i-1)
    if(i%W!==W-1)visit(i+1)
    visit(i-W);visit(i+W)
  }
  let count=0
  for(let i=start;i<grid.length;i++)if(!grid[i]&&!open[i]){
    count++
    if(fill){grid[i]=13;filled?.push(i)}
  }
  return count
}
export class Board{
  constructor(options,seed,holes=[]){
    this.options=options
    this.rng=random(seed)
    this.grid=new Uint32Array(W*H)
    holes.forEach((gap,i)=>{
      const start=(H-1-i)*W
      this.grid.fill(13,start,start+W)
      this.grid[start+gap]=0
    })
    this.score=this.lines=this.combo=this.hold=this.serial=this.attack=0
    this.floor=this.pieces=this.bestCombo=this.perfects=this.countered=0
    this.inputs=this.destroyed=this.clock=this.comboStart=this.comboTime=0
    this.fullSince=null
    this.fullTime=this.peak=this.recovery=0
    this.incoming=this.warning=null
    this.history=[]
    this.remember(0)
    this.anchor=this.reflect=false
    this.anim={}
    this.level=options.speed
    this.queue=[]
    this.inventory=[null,null,null]
    this.deck=[]
    this.effects={}
    this.out=false
    this.core=this.holdCore=-1
    this.pickupId=0
    this.fever=this.heat=this.holeSum=this.coldLines=0
    this.chance=null
    this.chanceUsed=false
    this.event=null
    this.pool=options.rules==='storm'?enabledPowers(options):[]
    if(this.pool.length){
      // Separate stream so enabling power-ups never changes the piece bags.
      this.coreRng=random(seed^0x73bd8a21)
      this.scheduleCore()
    }
    this.fill()
    this.spawn()
  }
  // Store only changed piles and retain the last snapshot at or before the cutoff.
  remember(ms){
    if(this.options.rules!=='storm')return
    const history=this.history,last=history.at(-1)
    if(!last||this.grid.some((v,i)=>v!==last.grid[i])){
      history.push({ms,grid:this.grid.slice(),floor:this.floor})
    }
    while(history.length>1&&history[1].ms<=ms-5000)history.shift()
  }
  rewind(){
    const past=this.history[0]
    const first=(this.floor-past.floor)*W
    // Keep sudden-death rows and translate the old stack upwards with them.
    const restored=past.grid.slice(first,(H-past.floor)*W)
    // Rewind the pile but never duplicate a collected or traded core.
    for(let i=0;i<restored.length;i++){
      if((restored[i]&CORE)&&!this.grid.includes(restored[i]))restored[i]&=CORE-1
    }
    this.grid.set(restored)
    this.anim.rewind=660
    this.flash=this.blast=this.beam=this.rise=this.virusCell=null
    this.refit()
  }
  fill(){
    if(this.queue.length<6){
      const bag=[1,2,3,4,5,6,7]
      if(this.options.extra)bag.push(8+Math.floor(this.rng()*4))
      this.queue.push(...shuffle(bag,this.rng))
    }
  }
  reward(slot=this.inventory.indexOf(null)){
    if(slot<0||!this.pool.length)return
    if(!this.deck.length)this.deck=shuffle(this.pool.slice(),Math.random)
    this.inventory[slot]=this.deck.pop()
    if(!this.inventory.includes(null))this.fullSince??=this.clock
    return this.inventory[slot]
  }
  collect(cores){
    // Animate from the last visible positions, including on cascades and blasts.
    const cells=cores.filter(c=>!this.grid.includes(c.cell)).map(c=>c.at)
    if(!cells.length)return
    const items=[],slots=[]
    for(let i=0;i<cells.length;i++){
      const slot=this.inventory.indexOf(null)
      const item=this.reward(slot)
      if(!item)break
      items.push(item)
      slots.push(slot)
    }
    this.pickup={n:++this.pickupId,cells,items,slots,time:PICKUP_MS}
    return true
  }
  scheduleCore(){
    this.untilCore=this.event==='Kernschmelze'?3+Math.floor(this.coreRng()*3):10+Math.floor(this.coreRng()*6)
    this.corePosition=this.coreRng()
  }
  coreIndex(type){
    return Math.floor(this.corePosition*shapes[type][0].cells.length)
  }
  queued(i){
    const type=this.queue[i]
    return this.event==='Formenwahnsinn'&&type<=7?8+(type-1)%4:type
  }
  spawn(type,core=-1){
    this.fill()
    this.type=type||this.queued(0)
    if(!type)this.queue.shift()
    this.core=core
    if(!type&&this.coreRng&&--this.untilCore===0){
      this.core=this.coreIndex(this.type)
      this.scheduleCore()
    }
    this.rotation=this.y=this.fall=this.lock=this.resets=0
    this.deepest=this.shape.h
    this.x=Math.floor((W-this.shape.w)/2)
    this.serial++
    if(!this.fits())this.rescue()
  }
  // Timers use simulation time, including in fast-forward. Only extend a
  // combo on another clear so waiting after the last clear cannot win it.
  track(){
    if(this.inventory.includes(null))this.fullSince=null
    else{
      this.fullSince??=this.clock
      this.fullTime=Math.max(this.fullTime,this.clock-this.fullSince)
    }
    const first=this.grid.findIndex(Boolean)
    const height=first<0?0:H-Math.floor(first/W)
    if(this.critical)this.peak=Math.max(this.peak,height)
    else if(this.peak)this.recovery=Math.max(this.recovery,this.peak-height)
  }
  get limit(){return H-this.floor}
  get critical(){return this.grid.subarray(0,Math.min(5,this.limit)*W).some(Boolean)}
  get multiplier(){return this.fever||this.event==='Goldrausch'?2:1}
  get blackout(){return !!this.effects.Stromausfall||this.event==='Stromausfall'}
  checkChance(){
    if(this.options.comeback&&!this.chanceUsed&&!this.out&&this.critical){
      this.chanceUsed=true
      this.chance={ms:CHANCE_MS,rows:2}
    }
  }
  removeBottom(n){
    n=Math.min(n,this.limit)
    this.grid.copyWithin(n*W,0,(this.limit-n)*W)
    this.grid.fill(0,0,n*W)
  }
  rescue(){
    if(this.anchor&&this.limit>=this.shape.h){
      this.anchor=false
      const end=Math.min(5,this.limit)*W
      this.destroyed+=this.grid.subarray(0,end).filter(Boolean).length
      const cores=locateCores(this.grid.subarray(0,end))
      this.grid.fill(0,0,end)
      this.collect(cores)
      this.y=0
      this.anim.rescue=900
      if(this.fits())return true
    }
    this.out=true
    return false
  }
  get shape(){return shapes[this.type][this.rotation]}
  get ghost(){return landing(this.grid,this.shape,this.x,this.y)}
  fits(dx=0,dy=0){return fits(this.grid,this.shape,this.x+dx,this.y+dy)}
  place(start=this.y){
    this.pieces++
    delete this.anim.drop
    delete this.anim.land
    if(start<this.y){
      this.trail={type:this.type,rotation:this.rotation,x:this.x,y:start,end:this.y}
      this.anim.drop=TRAIL_MS
    }
    const cells=[],lines=this.lines
    for(const [i,[x,y]] of this.shape.cells.entries()){
      const at=(this.y+y)*W+this.x+x
      cells.push(at)
      this.grid[at]=i===this.core?(++coreSerial*256)|CORE|this.type:this.type
    }
    this.held=false
    if(this.effects.Schwerkraft){
      // Gravity preserves the order in each column. Follow just the new cells.
      for(let i=0;i<cells.length;i++){
        for(let j=cells[i]+W;j<this.grid.length;j+=W)if(!this.grid[j])cells[i]+=W
      }
      settle(this.grid)
    }
    this.resolve(true,undefined,!!this.effects.Schwerkraft)
    if(this.lines===lines){
      this.landed={type:this.type,cells}
      this.anim.land=LAND_MS
    }
    this.landingGrid=Buffer.from(this.grid).toString('base64')
    this.holeSum+=cavities(this.grid)
    this.spawn()
    this.checkChance()
  }
  resolve(placed=false,coresBefore,forceChain=false){
    const before=coresBefore??(this.coreRng?locateCores(this.grid):null)
    const danger=this.critical
    const removed=[],chain=forceChain||this.options.chain
    const waves=collapse(this.grid,chain,removed)
    if(waves.length){
      if(!this.combo)this.comboStart=this.clock
      else this.comboTime=Math.max(this.comboTime,this.clock-this.comboStart)
      this.combo++
      this.bestCombo=Math.max(this.combo,this.bestCombo)
      let total=0
      waves.forEach((rows,i)=>{
        const n=rows.length
        total+=n
        this.score+=((n*n+n)*50*(i+1)+50*(this.combo-1))*this.level*this.multiplier
        if(n>1||i>0)this.attack+=n>=4?n:Math.max(1,n-1)
      })
      this.lines+=total
      this.destroyed+=total*W
      const perfect=placed&&!this.grid.subarray(0,this.limit*W).some(Boolean)
      const bonus=perfect?1500*this.level*this.multiplier:0
      if(this.combo>1)this.anim.streak=COMBO_FX_MS
      if(perfect){
        this.perfects++
        this.score+=bonus
        this.anim.perfect=PERFECT_FX_MS
      }
      if(this.incoming?.rows){
        const n=Math.min(total,this.incoming.rows)
        this.incoming.rows-=n
        this.countered+=n
        // The shot may already have expired when this snapshot is drawn.
        this.partialCounter=this.incoming.rows>0
        this.anim.counter=COUNTER_FX_MS
      }
      this.flash={rows:waves[0],waves:waves.length,time:CLEAR_MS,perfect,bonus,total,
        tiles:Buffer.from(removed).toString('base64'),chain:chain||undefined,
        cascades:waves.length>1?waves.slice(1):undefined}
      this.clearGrid=Buffer.from(this.grid).toString('base64')
      if(danger)this.coldLines+=total
      if(this.options.fever&&placed&&!this.fever&&++this.heat>=FEVER_GOAL){
        this.fever=FEVER_MS
        this.heat=0
      }
      if(this.chance&&(this.chance.rows-=total)<=0){
        this.chance=null
        const bottom=this.grid.subarray(Math.max(0,this.limit-2)*W,this.limit*W)
        this.destroyed+=bottom.filter(Boolean).length
        this.removeBottom(2)
        this.anim.comeback=COMEBACK_MS
      }
    }else if(placed){
      this.combo=this.heat=0
      delete this.anim.streak
    }
    if(before?.length&&(waves.length||coresBefore)){
      const released=this.collect(before)
      if(released&&waves.length)this.flash.magic=true
    }
  }
  // An item can move the pile while a piece is in flight.
  refit(){
    while(this.y>0&&!this.fits())this.y--
    if(!this.fits())this.rescue()
  }
  garbage(count,solid=false){
    const hole=Math.floor(Math.random()*W)
    for(let i=0;i<count;i++){
      if(this.grid.subarray(0,W).some(Boolean)&&!this.rescue())return
      const end=this.limit*W
      this.grid.copyWithin(0,W,end)
      this.grid.fill(solid?FLOOR:13,end-W,end)
      if(solid)this.floor++
      else this.grid[end-W+hole]=0
    }
    this.rise={count,time:RISE_MS,solid}
    this.refit()
  }
  infect(meteor=false){
    const x=Math.floor(Math.random()*W)
    let y=0
    while(y<H&&!this.grid[y*W+x])y++
    if(!y){this.rescue();return}
    this.grid[(y-1)*W+x]=13
    this.virusCell={x,y:y-1,time:270,meteor}
    this.resolve()
    this.refit()
  }
  transform(item,column){
    const grid=this.grid
    const before=grid.filter(Boolean).length
    const cores=locateCores(grid)
    if(item==='Bombe'){
      const x=this.x+Math.floor(this.shape.w/2)
      const y=Math.min(H-1,this.ghost+this.shape.h)
      const distance=(i,j)=>(x-i)**2+(y-j)**2
      for(let k=0;k<this.limit*W;k++)if(distance(k%W,Math.floor(k/W))<=BLAST_RADIUS**2)grid[k]=0
      settle(grid,(i,j)=>distance(i,j)<=SETTLE_RADIUS**2)
      this.blast={x,y,time:420}
    }else if(item==='Reinigung'){
      this.anim.sweep=640
      for(let i=0;i<grid.length;i+=W){
        const row=grid.slice(i,i+W).filter(Boolean)
        grid.fill(0,i,i+W)
        grid.set(row,i)
      }
    }else if(item==='Magnet'||item==='Schwerkraft'||item==='Erdbeben'){
      settle(grid)
      if(item==='Magnet')this.anim.magnet=800
    }else if(item==='Lückenbüßer'){
      this.filled=[]
      cavities(grid,true,this.filled)
      this.anim.patch=720
    }else if(item==='Laser'){
      for(let y=0;y<this.limit;y++)grid[y*W+column]=0
      this.beam={column,time:400}
    }else if(item==='Dynamit'){
      this.removeBottom(3)
      this.anim.dynamite=500
    }
    // Count only removed cells here. resolve counts full rows separately.
    this.destroyed+=Math.max(0,before-grid.filter(Boolean).length)
    this.resolve(false,cores,item==='Schwerkraft')
    this.refit()
  }
  // Track the bottom edge across rotations. Returning from a kick must
  // not grant a fresh set of moves on the same ledge.
  trackDepth(){
    const depth=this.y+this.shape.h
    if(depth>this.deepest){
      this.deepest=depth
      this.resets=this.lock=0
    }
  }
  input(action){
    if(this.out||this.effects.Frost)return
    if(action==='hold'){
      if(this.held)return
      const old=this.hold,core=this.holdCore
      this.hold=this.type
      this.holdCore=this.core
      this.held=true
      this.spawn(old,core)
    }else if(action==='drop'){
      const start=this.y,end=this.ghost
      this.score+=2*(end-this.y)*this.multiplier
      this.y=end
      this.place(start)
    }else if(action==='down'){
      if(!this.fits(0,1))return
      this.y++;this.score+=this.multiplier;this.fall=0
      this.trackDepth()
    }else{
      const grounded=!this.fits(0,1)
      if(action==='left'||action==='right'){
        const dx=(action==='left'?-1:1)*(this.effects.Spiegel?-1:1)
        if(!this.fits(dx))return
        this.x+=dx
      }else if(action==='up'||action==='ccw'){
        const old=this.rotation,{w,h}=this.shape
        this.rotation=(old+(action==='up'?1:3))%4
        const dx=Math.floor((w-1)/2)-Math.floor((this.shape.w-1)/2)
        const dy=Math.max(-this.y,Math.floor((h-1)/2)-Math.floor((this.shape.h-1)/2))
        const kick=[[0,0],[-1,0],[1,0],[-2,0],[2,0],[0,-1],[0,-2],[0,-3]]
          .find(([i,j])=>this.fits(dx+i,dy+j))
        if(!kick){this.rotation=old;return}
        this.x+=dx+kick[0];this.y+=dy+kick[1]
      }else return
      if(grounded&&this.resets<MAX_RESETS){
        this.resets++
        this.lock=0
      }
      this.trackDepth()
    }
    this.inputs++
  }
  tick(ms,elapsed){
    this.clock=elapsed
    this.fever=Math.max(0,this.fever-ms)
    if(this.chance&&(this.chance.ms-=ms)<=0)this.chance=null
    if(this.effects.Meteoritenschauer&&(this.nextRock-=ms)<=0){
      this.nextRock+=320
      this.infect(true)
    }
    if(!this.out&&this.effects.Virus&&(this.nextVirus-=ms)<=0){
      this.nextVirus+=1000
      this.infect()
    }
    for(const k of Object.keys(this.effects))if((this.effects[k]-=ms)<=0)delete this.effects[k]
    for(const k of ['flash','blast','beam','rise','virusCell','pickup'])if(this[k]&&(this[k].time-=ms)<=0)this[k]=null
    for(const k of Object.keys(this.anim))if((this.anim[k]-=ms)<=0)delete this.anim[k]
    this.level=Math.min(20,this.options.speed+Math.floor(elapsed/30000)+Math.floor(this.lines/10))
    if(this.effects.Frost||this.out)return
    const tempo=this.event==='Adrenalin'?2:this.event==='Schwerelosigkeit'?1/3:1
    const speed=Math.min(3,(this.effects.Turbo?3:1)*tempo)*(this.effects.Zeitlupe ? .5 : 1)
    let groundedMs=ms
    this.fall+=ms*speed
    const delay=Math.max(55,900*.84**(this.level-1))
    while(this.fall>=delay){
      this.fall-=delay
      if(this.fits(0,1)){
        this.y++
        this.trackDepth()
        groundedMs=this.fall/speed
      }
    }
    if(!this.fits(0,1)&&(this.lock+=groundedMs)>=LOCK_MS)this.place()
  }
  view(){
    const {type,x,y,rotation,hold,held,score,lines,combo,level,out,effects,inventory,flash,blast}=this
    const {anim,beam,virusCell,rise,incoming,anchor,reflect,floor,critical}=this
    const {core,holdCore,pickup,blackout,heat,fever,chance}=this
    const untilCore=blackout?undefined:this.untilCore
    const next=blackout?[]:Array.from({length:5},(_,i)=>this.queued(i))
    const nextCore=untilCore<=5?this.coreIndex(next[untilCore-1]):-1
    // Buffer.from(typedArray) sends just the low byte of each cell.
    const grid=Buffer.from(this.grid).toString('base64')
    // A second placement, swap or incoming garbage takes visual priority.
    const clear=flash&&grid!==this.clearGrid?{...flash,tiles:undefined}:flash
    const unchanged=grid===this.landingGrid
    return {grid,type,x,y,rotation,ghost:this.ghost,hold,held,lock:this.lock,
      anim,partialCounter:anim.counter?this.partialCounter:undefined,
      trail:anim.drop&&unchanged?this.trail:undefined,landed:anim.land&&unchanged?this.landed:undefined,
      filled:anim.patch?this.filled:undefined,
      beam,virusCell,rise,incoming,warning:this.warning,activation:this.activation,anchor,reflect,floor,critical,
      score,lines,combo,level,out,effects,inventory,flash:clear,blast,core,holdCore,untilCore,nextCore,pickup,next,blackout,fever,heat,chance}
  }
}
