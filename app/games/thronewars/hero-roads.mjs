import {groundCodes,tileMap,SIZE} from '../../public/castle/terrain.js'
import {clearings} from '../../public/thronewars/champions.js'
import {distance} from '../../public/thronewars/kingdoms.js'

// Sample the same 32-pixel terrain corners and castle clearings as the client.
// A blocked click resolves to the closest reachable point, even across a river.
export function navigation(map,land){
  const grid=tileMap(map,land),codes=groundCodes(grid,clearings(map))
  const width=grid.cols+1,count=codes.length
  const point=k=>({x:(k%width)*SIZE,y:Math.floor(k/width)*SIZE})
  const index=p=>Math.round(p.y/SIZE)*width+Math.round(p.x/SIZE)
  const open=codes.map((code,k)=>{
    if(code<3||code>6||k%width===0||k%width===width-1||k<width||k>=count-width)return 0
    return +!map.castles.some(f=>distance(f,point(k))<102)
  })
  const directions=[1,-1,width,-width,width+1,width-1,1-width,-width-1]
  function clear(a,b){
    // Visit every crossed cell. Sampling at fixed distances can skip a corner
    // that a hero later steps on, endlessly recalculating the same shortcut.
    let k=index(a)
    const goal=index(b),dx=b.x-a.x,dy=b.y-a.y
    const sx=Math.sign(dx),sy=Math.sign(dy)
    const start=point(k)
    let tx=dx?(start.x+sx*SIZE/2-a.x)/dx:Infinity
    let ty=dy?(start.y+sy*SIZE/2-a.y)/dy:Infinity
    if(!open[k]||!open[goal])return false
    while(k!==goal){
      const stepX=k%width!==goal%width
      const stepY=Math.floor(k/width)!==Math.floor(goal/width)
      if(stepX&&stepY&&Math.abs(tx-ty)<1e-9&&(!open[k+sx]||!open[k+sy*width]))return false
      if(stepX&&(!stepY||tx<ty)){
        k+=sx;tx+=SIZE/Math.abs(dx)
      }else{
        k+=sy*width;ty+=SIZE/Math.abs(dy)
      }
      if(!open[k])return false
    }
    return true
  }
  const queue=new Int32Array(count),parent=new Int32Array(count)
  function path(start,goal){
    if(clear(start,goal))return [goal]
    let root=index(start)
    if(!open[root]){
      let best=Infinity
      for(let k=0;k<count;k++)if(open[k]){
        const d=distance(start,point(k))
        if(d<best){best=d;root=k}
      }
    }
    parent.fill(-1)
    queue[0]=parent[root]=root
    let best=root,d=Infinity,end=1
    for(let j=0;j<end;j++){
      const k=queue[j],pos=point(k)
      if(k===index(goal)){best=k;break}
      const delta=(pos.x-goal.x)**2+(pos.y-goal.y)**2
      if(delta<d){best=k;d=delta}
      for(const dir of directions){
        const next=k+dir
        if(!open[next]||parent[next]!==-1)continue
        if(Math.abs(dir)>1&&Math.abs(dir)!==width){
          const dy=Math.sign(dir)*width
          if(!open[k+dy]||!open[next-dy])continue
        }
        queue[end++]=next
        parent[next]=k
      }
    }
    const route=[]
    for(let k=best;k!==root;k=parent[k])route.push(point(k))
    route.push(point(root))
    route.reverse()
    if(best===index(goal))route[route.length-1]=goal
    const path=[]
    let anchor=start
    for(let i=1;i<route.length;i++){
      if(clear(anchor,route[i]))continue
      anchor=route[i-1]
      path.push(anchor)
    }
    path.push(route.at(-1))
    return path
  }
  function clearing(p){
    const center=index(p)
    return codes[center]>=5&&codes[center]<=6&&directions.every(dir=>open[center+dir])
  }
  return {path,open:p=>!!open[index(p)],clearing}
}
