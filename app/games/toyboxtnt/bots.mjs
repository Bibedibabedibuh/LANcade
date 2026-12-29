import {next,cell,blocked,closing,speed,FUSE,FIRE,finale,route} from '../../public/toyboxtnt/rules.js'
import {rays} from './blast.mjs'
import {bombSpec} from './items.mjs'
import {DX,DY,allied} from '../../public/toyboxtnt/rules.js'
const visible=(p,v)=>v.alive&&v!==p&&!allied(p,v)&&v.curse!=='ghost'

// Project known fuses through the switch network, never read hidden items or inputs.
export function forecast(s,level){
  const danger=new Map(),paint=(k,start,end)=>{
    if(!danger.has(k))danger.set(k,[])
    danger.get(k).push([start,end])
  }
  for(const [k,f] of s.fire)paint(k,s.t,f.until)
  const list=[...s.bombs,...s.throws].map(b=>({at:b.remote?Math.max(s.t,b.placed+FUSE):b.at,k:b.k,ghost:b.ghost,cells:rays(s,b,level>0).cells}))
  if(level>0){
    for(let i=0;i<list.length;i++){
      let changed=false
      for(const a of list)for(const b of list){
        if(!b.ghost&&b.at>a.at&&a.cells.some(c=>c.k===b.k)){b.at=a.at;changed=true}
      }
      if(!changed)break
    }
  }
  for(const b of list)for(const c of b.cells)paint(c.k,b.at,b.at+FIRE)
  return danger
}
const dist=(s,a,b)=>Math.abs(a%s.w-b%s.w)+Math.abs(Math.floor(a/s.w)-Math.floor(b/s.w))
function plan(s,p,danger,escape){
  const start=cell(s,p),step=Math.ceil(1/speed(p)),enemies=s.players.filter(v=>visible(p,v)).map(v=>cell(s,v))
  const safe=(k,t,until)=>closing(s,k)>until&&!danger.get(k)?.some(([a,b])=>a<=until&&b>t)
  const queue=[{k:start,d:-1,n:0}],seen=new Set([start])
  let best=-Infinity,choice=-1
  for(const {k,d,n} of queue){
    const t=s.t+n*step
    if(safe(k,t,Math.max(t+30,s.t+FUSE+FIRE))){
      if(escape)return d
      let score=-n*.66
      if(s.items[k])score+=s.items[k]==='skull'?-10:10
      const center=Math.floor(s.w*s.h/2)
      if(s.t>finale(s)-180)score-=dist(s,k,center)*3
      if(enemies.length){
        const nearest=Math.min(...enemies.map(v=>dist(s,v,k)))
        score-=nearest?nearest*1.3:4
      }
      if([0,1,2,3].some(i=>'+E'.includes(s.grid[next(s,k,i)])))score+=1.3
      if(k===start)score-=1
      if(p.level===2&&s.gates[k])score-=1
      score+=s.random()*(p.level===0?2.5:.45)
      if(score>best){best=score;choice=d}
    }
    if(n>=8)continue
    for(let i=0;i<4;i++){
      const to=next(s,k,i)
      if(seen.has(to)||blocked(s,to,p)||!safe(to,t+step*.4,t+step*1.6))continue
      seen.add(to);queue.push({k:to,n:n+1,d:n?d:i})
    }
  }
  return choice
}

export function think(s,p){
  const brain=p.brain,k=cell(s,p)
  const armed=p.remote&&s.bombs.find(b=>b.owner===p.slot&&b.remote)
  if(armed&&s.t>=armed.placed+FUSE)p.use=true
  // Follow the chosen lane to its centre, then issue another cardinal command.
  if(brain.target!=null){
    const x=brain.target%s.w,y=Math.floor(brain.target/s.w)
    const remaining=(x-p.x)*DX[p.dir]+(y-p.y)*DY[p.dir]
    if(!blocked(s,brain.target,p)&&remaining>speed(p)*.5&&s.t<brain.timeout)return
    brain.target=null;p.dir=-1
  }
  if(s.t<brain.next)return
  brain.next=s.t+Math.floor([21,12,8][p.level]+s.random()*[12,7,5][p.level])
  let dir
  if(p.curse!=='jam'&&!blocked(s,k)&&s.bombs.filter(b=>b.owner===p.slot).length<p.cap){
    const candidate=bombSpec(s,p,k)
    const test={...s,bombs:[...s.bombs,candidate]}
    const zone=rays(test,candidate).cells
    const attack=s.players.some(v=>visible(p,v)&&zone.some(c=>cell(s,v)===c.k))
    if(attack||zone.some(c=>'+E'.includes(s.grid[c.k]))||s.random()<.045){
      const escape=plan(test,p,forecast(test,p.level),true)
      if(escape>=0){p.action=true;dir=escape}
    }
  }
  // Check for a safe escape from the predicted end of a kick.
  if(dir==null&&p.level===2&&p.kick&&!p.locked){
    for(let i=0;i<4;i++){
      const b=s.bombs.find(v=>v.k===next(s,k,i))
      if(!b||b.slide!=null||b.at-s.t<32)continue
      const target=route(s,b.k,i,p.roll?4:Math.max(s.w,s.h),p.roll).at(-1)
      if(target==null)continue
      const shifted={...b,k:target},test={...s,bombs:s.bombs.map(v=>v===b?shifted:v)}
      if(!rays(test,shifted).cells.some(c=>s.players.some(v=>visible(p,v)&&cell(s,v)===c.k)))continue
      if(plan(test,p,forecast(test,2),true)<0)continue
      p.dir=i;brain.next=s.t+12;return
    }
  }
  dir??=plan(s,p,forecast(s,p.level),false)
  p.dir=dir
  if(dir>=0){
    brain.target=next(s,k,dir)
    brain.timeout=s.t+Math.ceil(1.5/speed(p))
  }
}
