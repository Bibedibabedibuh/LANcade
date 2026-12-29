import {BUG,COLOR,LINK,partner,stride} from './rules.js'

export function lines(g){
 const W=stride(g),SIZE=g.length,hits=new Set()
 let count=0
 for(let i=0;i<SIZE;i++){
  const c=g[i]&COLOR
  if(!c)continue
  for(const k of [1,W]){
   const len=k===1?W-i%W:(SIZE-i+W-1)/W|0
   if(len<4||((k!==1||i%W)&&(g[i-k]&COLOR)===c))continue
   let n=1
   while(n<len&&(g[i+n*k]&COLOR)===c)n++
   if(n>=4){count++;for(let j=0;j<n;j++)hits.add(i+j*k)}
  }
 }
 return {cells:[...hits],count}
}
export function erase(g,cells,owners){
 let bugs=0
 for(const i of cells){
  if(g[i]&BUG)bugs++
  if(g[i]&LINK)g[i+partner(g[i],stride(g))]&=~LINK
  g[i]=0
  if(owners)owners[i]=0
 }
 return bugs
}
export function settle(g,oneRow=false,owners,moving){
 const W=stride(g),SIZE=g.length
 let moved=false
 // Lower objects move first. A horizontal bridge stays up if either end is supported.
 for(let i=W;i<SIZE;i++){
  const v=g[i],k=partner(v,W)
  if(!v||v&BUG||k<0)continue
  let j=i
  while(j>=W&&!g[j-W]&&(k!==1||!g[j+1-W])){
   j-=W
   if(oneRow)break
  }
  if(j===i)continue
  // Update ownership before writing a vertical pair over its lower cell.
  if(owners){
   const a=owners[i],b=owners[i+k]
   owners[i]=owners[i+k]=0
   owners[j]=a;owners[j+k]=b
  }
  if(moving){
   moving.delete(i);moving.delete(i+k)
   moving.add(j);moving.add(j+k)
  }
  const other=g[i+k]
  g[i]=0
  if(k)g[i+k]=0
  g[j]=v
  if(k)g[j+k]=other
  moved=true
 }
 return moved
}
