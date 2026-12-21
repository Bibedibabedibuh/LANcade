import {cell,cost} from './world.js'

// One reverse search per destination. Every moving soldier consults the same
// terrain costs, but keeps its own position, target, attack clock and health.
export function flow(tiles,x,y){
  const N=Math.sqrt(tiles.length)
  const distance=new Float64Array(tiles.length).fill(Infinity)
  // Large worlds exceed 65,535 cells. Use signed 32-bit indices and an
  // indexed min-heap so a shorter route can update its frontier entry in place.
  const next=new Int32Array(tiles.length).fill(-1)
  const heap=new Int32Array(tiles.length),position=new Int32Array(tiles.length).fill(-1)
  let size=0
  function put(i,k){heap[i]=k;position[k]=i}
  function promote(k){
    let i=position[k]
    if(i===-1)i=size++
    while(i>0){
      const parent=(i-1)>>1
      if(distance[heap[parent]]<=distance[k])break
      put(i,heap[parent]);i=parent
    }
    put(i,k)
  }
  function pop(){
    const root=heap[0],last=heap[--size]
    position[root]=-1
    let i=0
    while(i*2+1<size){
      let j=i*2+1
      if(j+1<size&&distance[heap[j+1]]<distance[heap[j]])j++
      if(distance[heap[j]]>=distance[last])break
      put(i,heap[j]);i=j
    }
    if(size)put(i,last)
    return root
  }
  const goal=cell(x,y,N)
  distance[goal]=0
  promote(goal)
  while(size){
    const from=pop(),a=from%N,b=Math.floor(from/N)
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(a+dx<0||a+dx>=N||b+dy<0||b+dy>=N)continue
      const to=from+dy*N+dx
      if(tiles[to]===3||tiles[from+dx]===3||tiles[from+dy*N]===3)continue
      const d=distance[from]+(dx&&dy?Math.SQRT2:1)*(cost[tiles[from]]+cost[tiles[to]])/2
      if(distance[to]<=d)continue
      distance[to]=d;next[to]=from
      promote(to)
    }
  }
  return next
}

export function route(next,x,y){
  const N=Math.sqrt(next.length)
  let i=cell(x,y,N)
  const points=[]
  while(i!==-1){
    points.push([i%N,Math.floor(i/N)])
    i=next[i]
  }
  return points
}
