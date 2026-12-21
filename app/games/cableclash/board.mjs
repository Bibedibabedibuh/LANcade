export const defaults={duration:120,speed:1,drop:true}
export const cap=24
// Equal scoring windows, including the final seconds of the 90-second preset.
export const scoreInterval=duration=>duration===90?18000:20000
export const distance=(s,a,b)=>Math.abs(a%s.w-b%s.w)+Math.abs(Math.floor(a/s.w)-Math.floor(b/s.w))
export function move({w,h},cell,d){
  if(cell<0)return -1
  if(d===0)return cell%w===w-1?-1:cell+1
  if(d===2)return cell%w===0?-1:cell-1
  const to=cell+(d===1?w:-w)
  return to<0||to>=w*h?-1:to
}
export function enqueue(p,d){
  if(!p.body.length||p.queue.length>=2||!Number.isInteger(d)||d<0||d>3)return false
  if((d%2)===(p.queue.at(-1)??p.dir)%2)return false
  p.queue.push(d)
  return true
}
export function canDrop(s,p){
  return s.options.drop&&p.body.length>=7&&!p.warn&&p.cool<=s.time
}
export function initial(roster,options,rng){
  const n=roster.length
  if(n<2||n>12)throw RangeError('2 bis 12 Plätze')
  const [w,h]=[[18,11],[24,14],[28,16],[32,18],[34,19],[36,20]][Math.ceil(n/2)-1]
  const scorePeriod=scoreInterval(options.duration)
  const s={w,h,options,rng,food:new Map(),scraps:new Map(),players:[],quota:n===2?5:Math.min(22,n*2),
    time:0,tick:0,scorePeriod,nextScore:scorePeriod,events:[],finished:false}
  // Two offset lanes per pair. Everyone gets a chip three straight steps away.
  const length=n===2?6:5,flip=rng()<.5,offset=Math.floor(rng()*n)
  for(const [slot,player] of roster.entries()){
    const k=(slot+offset)%n
    const left=!!(k%2)===flip,dir=left?0:2
    const y=n===2?(k?h-3:2):1+Math.round(k*(h-3)/(n-1))
    const x=n===2?5:length+Math.floor((w-20)/5)
    const head=y*w+(left?x:w-1-x)
    const body=Array.from({length},(_,i)=>head+(left?-i:i))
    s.food.set(head+(left?3:-3),12000)
    s.players.push({...player,slot,dir,body,queue:[],warn:false,cool:0,back:0,spawn:null,
      lengthPoints:0,points:0,fed:false,eaten:0,cuts:0,crashes:0,drops:0,gaps:0,
      record:length,life:0,bornTick:0,longest:0,dnf:false,ack:0})
  }
  refill(s)
  return s
}
export function occupied(s){
  const cells=new Set([...s.food.keys(),...s.scraps.keys()])
  for(const p of s.players)for(const c of p.body)cells.add(c)
  return cells
}
export function refill(s){
  if(s.food.size>=s.quota)return
  const cells=occupied(s),regions=Array(8).fill(0)
  for(const p of s.players)if(p.spawn)for(const cell of p.spawn.area)cells.add(cell)
  const region=c=>Math.floor(c%s.w*4/s.w)+(c>=s.w*s.h/2?4:0)
  for(const c of s.food.keys())regions[region(c)]++
  const middle=s.nextScore-s.time<=5000
  while(s.food.size<s.quota){
    let best=-1,score=-Infinity
    for(let i=0;i<60;i++){
      const c=Math.floor(s.rng()*s.w*s.h)
      if(cells.has(c))continue
      const x=c%s.w,y=Math.floor(c/s.w)
      const value=s.rng()-regions[region(c)]+(middle&&x>s.w*.25&&x<s.w*.75&&y>s.h*.2&&y<s.h*.8?2:0)
      if(value>score){best=c;score=value}
    }
    if(best<0)break
    s.food.set(best,s.time+12000)
    cells.add(best)
    regions[region(best)]++
  }
}

// A landing strip has four body cells, four free steps and two lateral exits.
// Reserve only against other spawns. Live snakes never hit invisible barriers.
function strip(s,c,d,blocked){
  const body=[c],lane=[c]
  for(let i=1;i<4;i++)body.push(move(s,body.at(-1),d^2))
  for(let i=1;i<=4;i++)lane.push(move(s,lane.at(-1),d))
  const area=[...body,...lane.slice(1),move(s,c,(d+1)%4),move(s,c,(d+3)%4)]
  if(area.some(a=>a<0||blocked.has(a)))return
  return {body,dir:d,area,ahead:lane[3]}
}
// Never materialize the new body directly in front of a moving opponent.
function clearance(s,landing,heads){
  return heads.every(head=>distance(s,head,landing.body[0])>=5&&distance(s,head,landing.ahead)>=4&&
    landing.body.every(c=>distance(s,c,head)>2))
}
export function respawns(s){
  const waiting=s.players.filter(p=>!p.dnf&&!p.body.length&&p.back-s.time<=700)
  if(!waiting.length)return
  const blocked=occupied(s)
  const heads=s.players.filter(p=>p.body.length).map(p=>p.body[0])
  // Rotate priority when several players are looking for the same free region.
  const first=s.tick%waiting.length
  for(let j=0;j<waiting.length;j++){
    const p=waiting[(j+first)%waiting.length]
    const landing=p.spawn&&strip(s,p.spawn.body[0],p.spawn.dir,blocked)
    if(landing&&clearance(s,landing,heads)){
      if(s.time>=p.back){
        Object.assign(p,{body:landing.body,dir:landing.dir,life:s.time,bornTick:s.tick,spawn:null,back:0})
        heads.push(p.body[0])
        s.events.push({kind:'return',slot:p.slot,cell:p.body[0]})
      }
      for(const c of landing.area)blocked.add(c)
      continue
    }
    let best,score=-1
    const start=Math.floor(s.rng()*s.w*s.h),rotation=Math.floor(s.rng()*4)
    const stride=s.rng()<.5?1:-1
    for(let i=0;i<s.w*s.h;i++){
      const c=(s.w*s.h+stride*i+start)%(s.w*s.h)
      if(blocked.has(c))continue
      const margin=Math.min(12,...heads.map(h=>distance(s,c,h)))
      if(margin<5||margin<=score)continue
      for(let k=0;k<4;k++){
        const d=(rotation+[0,2,1,3][k])%4
        const candidate=strip(s,c,d,blocked)
        if(candidate&&clearance(s,candidate,heads)){best=candidate;score=margin;break}
      }
      if(score>=12)break
    }
    p.spawn=best??null
    if(best){
      p.back=Math.max(p.back,s.time+400)
      for(const c of best.area)blocked.add(c)
    }
  }
}
