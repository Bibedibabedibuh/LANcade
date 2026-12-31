import {profile,questStars,recovery} from '../../public/kronenkrawall/champions.js'
import {C,council} from '../../public/kronenkrawall/rules.js'
import {center,distance,edgeDistance} from '../../public/kronenkrawall/defense.js'
import {route,terrain} from '../../public/kronenkrawall/routes.js'

// Stand beside the keep, never on a barracks or another sentry if the
// courtyard has space. An ally enters via the perimeter and takes a free post.
const posts=[[3,0],[3,-1],[-1,3],[-2,1],[3,1],[0,3],[2,2],[-2,2],[2,-2],[-3,0],[0,-3]]
 .map(([x,y])=>({x:C+x,y:C+y}))
function postFor(g,p,i){
 const free=q=>!g.champions.some(v=>v?.n&&v.i!==i&&v.to===p.i&&!v.back&&distance(q,v)<1)
 return posts.find(q=>free(q)&&!p.base.some(b=>b.hp&&b.k!==18&&edgeDistance(q,b)<.45))||
  posts.find(free)||posts[0]
}
export function readyHero(g,p){
 const u=g.champions[p.i]
 return g.r.heroes&&p.hero>=0&&council(p)&&u?.n&&u.to===p.i&&!u.back&&!(u.ice>g.t)&&!p.base[0].repair?u:null
}
export function maintain(g,p){
 if(!g.r.heroes||!council(p)||p.hero<0||p.rest>g.t)return
 const stats=profile(p)
 let u=g.champions[p.i]
 if(!u){
  if(p.base[0].repair)return
  u=g.champions[p.i]={id:++g.uid,i:p.i,to:p.i,hero:p.hero,k:stats.k,n:1,hp:stats.max,stats,
   ...postFor(g,p,p.i),start:g.t,eta:g.t,hit:0}
 }
 if(!u.n)return
 if(stats!==u.stats){
  u.hp+=stats.max-u.stats.max
  u.stats=stats
 }
 if(u.to===p.i&&!p.invaded&&!p.base[0].repair&&g.t%1===0)u.hp=Math.min(stats.max,u.hp+Math.ceil(stats.max/15))
}
export function knockout(g,u){
 const p=g.players[u.i]
 p.rest=g.t+recovery(g.speed)
 p.fallen={x:u.x,y:u.y,to:u.to,t:g.t}
 g.champions[u.i]=null
 p.boost=g.t
}
export function bringHome(g,u){
 // Detach from the returning group before the host removes it. No barracks
 // slot and no replacement soldier. Wounds persist through the journey.
 const {id,i,hero,k,hp,stats}=u
 g.champions[i]={id,i,hero,k,hp,stats,n:1,to:i,...postFor(g,g.players[i],i),start:g.t,eta:g.t,hit:0}
 u.n=0
}
export function awardStar(g,p,to,goal){
 const u=g.champions[p.i]
 if(!u?.n||u.to!==to||u.back||u.eta>g.t||p.stars.length>=questStars)return
 if(g.r.mode==='horde'&&!(goal<0))return
 const key=typeof goal==='string'||goal<0?goal:to*3+goal
 if(p.stars.includes(key))return
 p.stars.push(key)
 if(p.stars.length===questStars)p.journeyXp=60
}
// A sentry uses friendly paths through ramparts and avoids solid buildings.
// Distances use half tiles, as in the assault planner. Keep paths off the wire.
const paths=new WeakMap()
function follow(p,u,goal,reach,step,advance){
 if(u.stats?.air??u.k>=9)return advance(u,goal,step,reach)
 const key=Math.round(goal.x*2)+':'+Math.round(goal.y*2)
 let plan=paths.get(u)
 if(!plan?.path.length||plan.key!==key){
  const grid=terrain(p.base)
  grid.walls.clear()
  const path=route(grid,u,{x:goal.x,y:goal.y,k:16},Math.max(0,reach-.75))
  paths.set(u,plan={key,path})
 }
 while(step>0&&plan.path.length){
  const q=plan.path[0]
  step=advance(u,q,step)
  if(distance(u,q)<1e-5)plan.path.shift()
 }
 if(step>0)advance(u,goal,step,reach)
}
export function sentry(g,p,u,attackers,step,advance,strike,hit){
 if(u.ice>g.t||p.base[0].repair){u.winding=null;return}
 const home=center(p.base[0])
 const eligible=v=>v.n&&!v.back&&!(v.hidden>g.t)&&(v.k<9||(u.stats?.targets??[2,10].includes(u.k)))&&distance(home,v)<=12
 let target=attackers.find(v=>v.id===u.rival&&eligible(v))
 if(!target)for(const v of attackers)if(eligible(v)&&(!target||distance(u,v)<distance(u,target)))target=v
 u.rival=target?.id
 if(!target){
  u.winding=null
  const post=postFor(g,p,u.i)
  if(distance(u,post)>.05)follow(p,u,post,0,step,advance)
  return
 }
 const reach=u.stats?.range??u.summon.reach
 if(distance(u,target)>reach+.001){
  u.winding=null;follow(p,u,target,reach,step,advance)
 }else if(strike(g,u,target.id,target))hit(u,target)
}

