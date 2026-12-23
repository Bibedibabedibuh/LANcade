import {W,H,shapes} from '../../public/brickstorm/pieces.js'
import {fits,landing,collapse,cavities} from './board.mjs'

export function height(grid){
  const first=grid.findIndex(Boolean)
  return first<0?0:H-Math.floor(first/W)
}
// Evaluate only placements reachable from the current height. Movement itself
// uses the same rotation, collision, freeze and drop rules as keyboard input.
function plan(board,level){
  let best=-Infinity,move
  for(const [rotation,shape] of shapes[board.type].entries()){
    for(let x=0;x<=W-shape.w;x++){
      const grid=board.grid.slice()
      if(!fits(grid,shape,x,board.y))continue
      const y=landing(grid,shape,x,board.y)
      for(const [i,j] of shape.cells)grid[(y+j)*W+x+i]=board.type
      const rows=collapse(grid,board.options.chain).flat().length
      let holes=0,rough=0,sum=0,last
      for(let i=0;i<W;i++){
        let h=0
        for(let j=0;j<H;j++){
          if(grid[j*W+i])h||=H-j
          else if(h)holes++
        }
        if(i)rough+=Math.abs(h-last)
        last=h;sum+=h
      }
      const score=rows*6+rows**2-sum*.5-holes*6-rough*.7-height(grid)*1.2+Math.random()*[26,8,.5][level]
      if(score>best){best=score;move={rotation,x}}
    }
  }
  return move
}
export function botStep(p,dt,use){
  const {board:b,level}=p
  if(b.effects.Frost)return
  p.think-=dt
  if(p.think>0)return
  p.think=[360,210,120][level]
  if(p.serial!==b.serial){
    p.serial=b.serial
    p.moves=0
    const high=height(b.grid)
    const slot=b.inventory.findIndex(item=>{
      if(!item||b.serial<3&&item!=='Schild')return false
      if(item==='Schild')return !b.effects.Schild
      if(item==='Bumerang')return !b.reflect
      if(item==='Rettungsanker')return !b.anchor
      if(item==='Jackpot')return true
      if(item==='Zeitlupe')return !b.effects.Zeitlupe
      if(item==='Schwerkraft')return !b.effects.Schwerkraft
      if(item==='Lückenbüßer')return cavities(b.grid)>0||!b.inventory.includes(null)
      if(item==='Zeitmaschine')return high>height(b.history[0].grid)+2
      if(['Magnet','Bombe','Reinigung','Laser','Dynamit'].includes(item))return high>=4||!b.inventory.includes(null)
      if(!p.target||p.target.board.effects.Schutz)return false
      if(item==='Tausch')return high>height(p.target.board.grid)+2
      return true
    })
    if(slot>=0&&Math.random()<[.42,.78,1][level])use(slot,Math.max(0,b.grid.findIndex(Boolean)%W))
    if(b.out)return
    p.plan=plan(b,b.effects.Nebel?0:level)
  }
  const m=p.plan
  if(!m||++p.moves>10)return b.input('drop')
  if(m.rotation!==b.rotation)return b.input(m.rotation===3?'ccw':'up')
  if(m.x!==b.x)return b.input((m.x<b.x)!==!!b.effects.Spiegel?'left':'right')
  b.input('drop')
}
