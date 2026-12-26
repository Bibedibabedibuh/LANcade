import {lines as botLines} from './lines.mjs'
import {navigator as botNavigator,routes as botRoutes} from './routes.mjs'

// Search from the actual standing tile. Only the private predictor walks
// ahead. Each edge must be opened in $1EA2 and accepted by bank 04.
export function mapRoute(r,scratch,stops,id,target,visits){
  if(id===target)return 0
  if(id===40&&!scratch)return target===41||target===20?64:128
  const allowed=stage=>!stops||stops.includes(stage)
  const q=scratch?.ram(),queue=[{state:r,id,first:0}],seen=new Set([id])
  let best,score=Infinity
  for(let i=0;i<queue.length&&i<16;i++){
    const node=queue[i],ways=node.state[0x1ea2+node.id]
    if(allowed(node.id)&&node.id!==40){
      // When the preferred course is locked, clear an accessible course
      // first. Prefer a new exit to repeating an already cleared level.
      const cost=(ways&128?20:0)+(visits.get(node.id)||0)*2+i
      if(cost<score){score=cost;best=node.first}
    }
    if(!q)break
    for(const dir of [1,8,2,4]){
      if(!(ways&dir))continue
      const pad=128/dir
      q.set(node.state)
      scratch.predict(pad)
      if(q[0x13d9]!==4)continue
      for(let t=0;t<240&&q[256]===14&&q[0x13d9]!==3;t++)scratch.predict(0)
      if(q[256]!==14||q[0x13d9]!==3)continue
      const x=q[0x1f1f],y=q[0x1f21]
      const next=q[0xd000+(q[0x1f11]?1024:0)+(x>>4)*256+(y>>4)*512+(y&15)*16+(x&15)]
      if(!next||seen.has(next))continue
      if(next===target)return node.first||pad
      seen.add(next)
      queue.push({state:q.slice(),id:next,first:node.first||pad})
    }
  }
  if(best!=null)return best
  // A pipe or a star between two parts of the zone may need a button.
  return id===40?128:0
}

// Runs in the seat's verifier. The only output is a legal SNES pad word.
export function controller(skill,area,random=Math.random,scratch=null,walk=mapRoute){
  const B=1,Y=2,up=16,left=64,right=128,A=256
  const reaction=[10,6,3][skill],miss=[.22,.09,.025][skill]
  let scene=-1,frames=0,wait=0,mask=0,hold=0,release=0,previous=-1,stuck=0
  let turn=0,attempt=0,target=null,egg=0,dialog=0,pace=0,run=false
  const pause=()=>reaction*2+Math.floor(random()*reaction*3)
  // Decisions are private to this seat. The worker serializes this whole function.
  const stops=area?.levels?.map(v=>Array.isArray(v)?v[1]:v)
  const guide=botNavigator(skill,area,random,scratch,botRoutes,botLines)
  const zone=({42:'island',21:'donut',62:'vanilla',15:'twin',66:'forest',34:'chocolate',58:'valley',88:'star',78:'special'})[stops?.[0]]
  const islands=[42,66,84],coins=[42,21,62,15,66,34,58,88,78]
  const onFoot=goal=>['spinCoins','coins','sprint','dragons','set'].includes(goal)||goal==='lives'&&zone==='island'
  const choices={
    yoshi:islands,berries:[42],saddle:islands,coins,sprint:coins,spinCoins:coins,
    feather:[21],fly:[21],key:[21,88,62,66,58],exit:[4,65,88,42],
    dragons:coins,set:coins,halfway:coins,lives:[42,21,66,88],
    superstar:[42,66],star:[42,66],fire:[42,66],switch:[65,4,42]
  }
  const visits=new Map()
  let noProgress=0,furthest=0,lastRoom,retreat=0
  let leave=0,entryLives=0,entryCoins=0,approach,entering
  let idle=0,landmark,mission,stage=0,entryX,plan='',delay=0,dive=0,lastStop=-1,departure=0
  function navigate(r,read,goal){
    const x=read(0x1f1f),y=read(0x1f21),map=r[0x1f11]
    const id=r[0xd000+(map?1024:0)+(x>>4)*256+(y>>4)*512+y%16*16+x%16]
    const preferred=choices[goal]||[]
    if(stops){
      if(target==null){
        const useful=preferred.filter(n=>stops.includes(n))
        const pool=useful.length?useful:stops
        target=guide.destination(zone,goal,attempt,stops,r)??pool[attempt%pool.length]
      }
      if(entering!==id){
        const direction=walk(r,scratch,stops,id,target,visits)
        if(direction)return direction
        entering=id
      }
      // Advance the map before attempting the requested course. Star
      // World in particular needs the key, even for an ordinary mission.
      approach=id===target?null:zone==='star'?'key':
        goal==='sprint'&&[34,62,58,78].includes(id)?'sprint':
        [42,66,76,1].includes(id)?'lives':zone==='island'&&id===38?'coins':'exit'
      const routeGoal=approach||goal
      // Time the entry to the movement cycle of enemies and platforms.
      if((id!==4||r[25]===2)&&botLines[id]?.some(([,missions])=>missions.split(' ').includes(routeGoal))&&(r[20]&31)!==27){
        wait=0
        return 0
      }
      visits.set(id,(visits.get(id)||0)+1)
    }else{
      // Only follow paths actually opened by the shared save. Prefer unexplored
      // branches, remembering where we came from to avoid A-B-A loops.
      if(id===40)return right
      if(id===42&&(r[0x1ea2+42]&8)&&!preferred.includes(42))return up
      const ways=r[0x1ea2+id]
      const count=visits.get(id)||0
      const seek=!preferred.includes(id)||count>=2
      if(seek&&(ways&128||count>=2)){
        const dirs=[up,right,left,32].filter((d,i)=>ways&[8,1,2,4][i])
        const back=departure===up?32:departure===32?up:departure===left?right:left
        if(id!==lastStop)dirs.sort((a,b)=>Number(a===back)-Number(b===back))
        if(dirs.length){
          const n=visits.get(-id-1)||0
          visits.set(-id-1,n+1)
          lastStop=id
          return departure=dirs[n%dirs.length]
        }
      }
      visits.set(id,count+1)
    }
    entering=null
    guide.enter(id,approach||goal,attempt,r[25])
    if(!approach){attempt++;target=null}
    return B
  }
  function align(x,v,target,when=up){
    if(Math.abs(x-target)<=5&&Math.abs(v)<8)return when
    if(Math.abs(x-target)<=2)return v>0?left:right
    return x+v*Math.abs(v)/64>target?left:right
  }
  const east=right|Y,west=left|Y
  // $CE identifies the loaded sprite list, including rooms sharing a
  // translevel. Use entry position as well for the looping stairs.
  function route(r,room,x,y,v,dy,goal){
    const id=r[0x13bf]
    // Synchronise the first step to the four-frame movement cycle of
    // the ghost platforms, after the individual reaction delay.
    if(entryX==null&&id===65&&(r[20]&3)!==2)return 0
    if(entryX==null)entryX=x
    // A shell chain, short hops at the berry bushes, then the staircase,
    // pipes and flying platforms. Release B on landing for the next step.
    if(id===42&&room===0xc532&&x>=910&&!onFoot(goal)){
      if(goal==='berries'&&r[0x187a]&&x<1580)return east|(x>1540&&x<1549?B:0)
      if(goal==='switch'&&x>=4400&&!r[0x14ad]&&delay++<150){
        if(x<4470)return east|B
        if(x<4550)return align(x,v,4512,r[0x72]||!(mask&B)?B:0)
      }
      const leap=x>1200&&x<1260||x>1540&&x<1549||x>1750&&x<1840||
        [1920,2040,2300,2490,2660,2920,3005,3270,3420,3570,3810,3980,4240,4340,4480]
          .some(n=>x>=n&&x<n+78)
      if(stuck>20)return
      if(['superstar','star','fire'].includes(goal)&&x>2700)return
      return east|((leap||stuck>5)&&(r[0x72]||!(mask&B))?B:0)
    }
    if(id===4){
      if(room===0xc7b5){
        if(x>1140)return align(x,v,1232)
        return east|([375,700,990].some(m=>x>=m&&x<m+53)?B:0)
      }
      if(room===0xc7cb&&frames<78+reaction)return 0
      if(room===0xc7cb)return y>256?x>336?west:west|B:x<406?east|(x>=344?B:0):align(x,v,448)
      if(room===0xc7bd){
        if(entryX>300&&frames<65+reaction)return 0
        if(entryX<300)return x<395?east:align(x,v,448)
        // Back through the lower door. Reveal the vine, jump around
        // the block, climb until level with the upper platform and peel off.
        if(!stage){
          if(y<318)stage=1
          return x>326?west:align(x,v,288,B)
        }
        if(stage===1&&y<336)return dy<0?B:0
        if(stage<=2){
          stage=2
          if(x<346)return east
          stage=3
        }
        if(stage===3){
          if(y>256)return x>337?west:west|B
          stage=4
        }
        if(stage===4){
          if(y>160)return up|(x>290?left:0)
          stage=5
        }
        if(x>244)return west|B
        return x>139?left:align(x,v,96)
      }
      if(room===0xc40c)return east
    }
    if(id===88&&room===0xe1c5){
      // Stay over the breakable shaft. Re-press spin on landing, then
      // hold run to pick up the key and turn back towards the lock.
      if(y>=659)return r[0x1470]?west:Y
      if(y<145&&x<414)return east
      if(y<148&&x<461)return right
      return align(x,v,466,!r[0x72]&&frames%8<4?A:0)
    }
    if(id===21&&room===0xc6d5){
      if(!plan&&x<175&&['key','fly','exit','feather','coins','sprint'].includes(goal))plan='cape'
      if(plan!=='cape')return
      if(!stage&&r[25]!==2&&x<420){
        // Brake before the flashing Super Koopa, stomp and catch its feather.
        if(x<170)return east
        if(x<306)return right
        if(x<354)return right|B
        return (x>360?left:0)|B
      }
      if(r[25]!==2){plan='walk';return}
      if(!stage){
        if(x>32)return west|(y>=277&&x>280?B:0)
        stage=1
      }
      if(stage===1&&x<231)return east
      stage=2
      const flight=r[0x1407]
      if(!flight)return east|B
      if(x>4160&&goal==='key'){
        // A deeper last swoop puts the key on our trajectory. Never
        // release Y between grabbing it and passing the keyhole.
        if(x>=4480&&y<110||r[0x1470])return east
        if(flight>=6||dive)dive++
        return dive>5&&dy>=0?west:east
      }
      return flight>=(y<110?5:6)||!r[0x1408]&&dy>=0?west:east
    }
    if(id===65){
      if(room===0xc3f5||room===0xc40c)return east
      if(room===0xd522){
        if(entryX>1500){
          // Return above the false ceiling. Pass the first door on the
          // way to the hidden exit. Two separate jumps clear the stairs.
          if(x<350)return align(x,v,288)
          if(x<=1613&&!r[0x72])stage=1
          const jump=x<=1630&&x>1560&&(y>250||stage===1)||
            x<1420&&x>1280||x<=1197&&x>1120||x<=781&&x>685||
            x<=525&&x>485||x<=445&&x>365
          return west|(jump?B:0)
        }
        if(x>2610)return align(x,v,2688)
        // Let Eerie pass in the recess before jumping onto the step.
        if(!stage&&x>355){stage=1;delay=79}
        if(stage===1){
          if(delay-->0)return 0
          stage=2
        }
        if(stage===2&&x>=482){stage=3;delay=42}
        if(stage===3&&delay-->0)return east
        const jump=stage===2&&x<458||stage===3&&x<527||x>575&&x<710||
          x>=720&&x<795||x>1012&&x<1140||x>=1150&&x<1290||
          x>=1442&&x<1515||x>=1530&&x<1620||x>=2280&&x<2410||x>=2480&&x<2600
        return east|(jump?B:0)
      }
      if(room===0xd56c){
        // Pick up the switch from the side. Pressing it on the roof
        // solidifies the coins, cutting off access to the blue door.
        if(r[0x14ad])return x<1950?east:align(x,v,2000)
        if(r[0x1470]){
          if(x<1860)return east|(x>=1778&&x<1840?B:0)
          if(Math.abs(v)>4)return Y
          delay=30;stage=1
          return 32
        }
        if(stage)return delay-->0?B:right|B
        if(x<434)return east
        if(x>=1540)return y<275&&x<1605?0:east
        return east|([430,558,722,800,965,1198,1430,1535].some(n=>x>=n&&x<n+65)?B:0)
      }
    }
  }
  return function play(r,goal){
    const read=i=>r[i]+256*r[i+1],mode=r[256]
    const task=typeof goal==='object'?goal:null
    if(task)goal=task.goal
    if(task&&mode===20){
      const room=read(0xce),x=read(0x94)
      if(room!==lastRoom||x>furthest+16){
        lastRoom=room;furthest=x;noProgress=0
      }
      if(!r[0x1493]&&!r[0x141c]&&++noProgress>1800){
        // Use the ordinary pause/exit sequence if this approach has stalled.
        return ++retreat%20===1?(r[0x13d4]?4:8):0
      }
      if(task.id===42&&goal==='berries'&&r[0x187a]&&x>4582&&x<4670)return right|Y|B
    }else if(mode===14){noProgress=furthest=retreat=0;lastRoom=null}
    if(mode!==scene){
      guide.reset()
      entering=null
      leave=0
      entryCoins=r[0xdbf]
      entryLives=r[0x0dbe]+r[0x18e4]
      scene=mode;frames=mask=hold=turn=release=stuck=egg=dialog=pace=0
      wait=pause();previous=-1;stage=delay=dive=idle=0;landmark=null;entryX=null;plan=''
    }
    if(mission!==goal){
      mission=goal;target=approach=entering=null;attempt=0;visits.clear()
      if(mode===20){
        // Finish a committed jump or carry before changing approach.
        if(!r[0x72]&&!r[0x1470]&&entryX!=null){
          wait=Math.max(wait,reaction)
          if(plan==='cape'&&!['key','fly','exit','feather','coins','sprint'].includes(goal))plan='walk'
        }
        turn=release=0
      }
    }
    frames++
    if(mode===14){
      if(r[0x13d9]!==3)return frames%50===0?B:0
      if(wait-->0)return 0
      wait=pause()
      if(task){
        const [map,x,y]=area.nodes[task.id]
        if(r[0x1f11]!==map||r[0x1f1f]!==x||r[0x1f21]!==y)return 4096+task.id
        if(botLines[task.id]&&(r[20]&31)!==27){wait=0;return 0}
        guide.enter(task.id,goal,attempt++,r[25])
        return B
      }
      return navigate(r,read,goal)
    }
    if(mode!==20)return frames%60===0?B:0
    if(approach)goal=approach
    if(r[0x1426]||r[0x1b89]){
      dialog++
      return dialog>20+reaction*6&&dialog%24<3?B:0
    }
    // Start + Select is available only in previously completed courses.
    // Return for the next group once the reward was actually collected.
    if(leave){
      if(!r[0x13d4])leave=0
      else if(++leave<80)return leave%12===0?4:0
      else return leave%16===0?8:0
    }
    const id=r[0x13bf]
    if(!approach&&(r[0x1ea2+id]&128)&&!r[0x13d4]&&!r[0x71]&&!r[0x1493]){
      const life=goal==='lives'&&r[0x0dbe]>entryLives&&
        (id===42&&read(148)>480&&read(148)<720||[1,66,76,86].includes(id)&&r[0x187a])
      const group=goal==='coins'&&({1:9,13:14,38:14,55:10,88:5})[id]
      if(life||group&&(r[0xdbf]-entryCoins+100)%100>=group){
        leave=1
        return 8
      }
    }
    if(r[0x71]||r[0x1434]||r[0x1493]||r[0x13d4])return 0
    const x=read(0x94),y=read(0x96),air=!!r[0x72],speed=(r[0x7b]<<24>>24)/16
    if(!air&&previous===x&&mask&192)stuck++
    else stuck=0
    previous=x
    const practised=guide.follow(r,goal)
    if(practised!=null){wait=0;return mask=practised}
    if(wait-->0)return 0
    // A missed step must not leave the pad held against a wall forever.
    if(!landmark||Math.abs(landmark.x-x)+Math.abs(landmark.y-y)>24){
      landmark={x,y};idle=0
    }
    if(stuck>100||++idle>240+reaction*5){
      turn=14+reaction;stuck=hold=idle=0
      if(plan==='cape'&&!r[0x1407])plan='walk'
      if(read(0xce)===0xc7bd&&stage===4&&y>=240)stage=0
    }
    if(turn>0){turn--;return mask=left|(r[0x1470]?Y:0)}
    const action=guide.play(r,goal)??route(r,read(0xce),x,y,speed*16,r[0x7d]<<24>>24,goal)
    if(action!=null)return mask=action
    if(hold>0)hold--
    if(release>0)release--
    if(--pace<=0){pace=75+Math.floor(random()*100);run=random()<[.4,.76,.97][skill]}
    // First island: kick the stationary shell and brake before the egg.
    // Aim under the block, then jump back onto Yoshi from the side.
    if(r[0x13bf]===42&&!r[0x187a]&&x<945&&!r[0x75]){
      if(x<304&&stuck<18)return mask=right
      if(x<790||onFoot(goal))return mask=right|Y
      if(x<925){
        let mount=false
        for(let i=0;i<12;i++)if(r[0x14c8+i]===8&&r[0x9e+i]===0x35)mount=true
        if(!mount&&egg<160){
          if(speed>1.3)return mask=0
          if(x<860)return mask=right
          if(x>869)return mask=left
          if(Math.abs(speed)>.2)return mask=0
          return mask=egg++%55<9?B:0
        }
        if(mount&&egg++<540){
          if(egg<90+(2-skill)*45)return mask=0
          if(!air&&x<888)return mask=right
          if(!air&&!(mask&B))hold=38
          return mask=(x>864&&y<331?left:0)|(hold?B:0)
        }
      }
    }
    if(r[0x75])return mask=right|Y|(frames%[24,19,16][skill]<5&&y-read(0x1c)>60?B:0)
    if(frames%reaction===0||!mask||stuck>reaction*2){
      const collecting=onFoot(goal)
      const hunting=goal==='star'&&r[0x1490]
      const seekingPower=['feather','fire','lives','star','superstar','fly','yoshi','saddle','berries'].includes(goal)
      const range=22+skill*5+Math.max(0,speed)*10
      let threat=false,gap=false,wall=false,block=false,coin=false,prize
      const desired={
        key:r[0x1470]?0x0e:0x80,switch:0x3e,fire:0x75,star:0x76,
        superstar:0x76,feather:0x77,fly:0x77,lives:0x78,
        yoshi:0x35,saddle:0x35,berries:0x35,halfway:0x7b
      }[goal]
      // Limit perception to nearby active objects. Never change their state.
      for(let i=0;i<12;i++){
        if(r[0x14c8+i]<8||r[0x14c8+i]===11)continue
        const dx=r[0xe4+i]+256*r[0x14e0+i]-x,dy=r[0xd8+i]+256*r[0x14d4+i]-y
        if(dx< -42||dx>100||dy< -112||dy>44)continue
        const kind=r[0x9e+i]
        if(kind===0x35&&r[0x187a])continue
        if(kind===desired||kind===0x74&&seekingPower&&!r[25]&&!prize){
          if(!prize||kind===desired)prize={dx,dy,kind}
        }else if(dx>=-8&&dx<range&&dy>=-22&&!(kind>=0x74&&kind<=0x80)&&kind!==0x35&&kind!==0x3e)
          threat=true
      }
      // Map16 is column-major in screens of 16 by 27 horizontal tiles.
      const tile=(px,py)=>{
        if(px<0||py<0||py>=432||px>=r[0x5d]*256||px>=0x2000)return 0
        const i=(px>>8)*432+(py>>4)*16+((px>>4)&15)
        return r[0xc800+i]+256*r[0x1c800+i]
      }
      if(!(r[0x5b]&1)&&y<380){
        const ahead=x+Math.round(range)
        const solid=n=>n>=0x100&&n<0x200
        gap=solid(tile(x+8,y+33))&&![33,49,65].some(h=>solid(tile(ahead,y+h)))
        wall=solid(tile(ahead,y+22))
        for(let h=12;h<=96;h+=16){
          const n=tile(x+16+Math.round(speed*4),y-h)
          block||=n>=0x111&&n<=0x126&&(seekingPower||collecting||goal==='switch')
          const c=tile(x+Math.round(range*.7),y-h)
          coin||=collecting&&(c===0x2d||c===0x2e||c===0x2b&&goal!=='set'&&goal!=='dragons')
        }
        if(!air&&tile(x+8,y+16)===0x20&&stuck<6)return mask=up
      }
      if(stuck>20){turn=10+Math.floor(10*random());stuck=0}
      const reach=prize&&Math.abs(prize.dx)<range&&(prize.dy<0||prize.kind===0x3e||prize.kind===0x35)
      const danger=threat&&!r[0x1490]&&!r[0x1497]
      if(!air&&!release&&!hold&&!turn&&(gap||wall||block||coin||reach||danger||stuck>6)){
        if(random()>miss||stuck){
          hold=gap||wall||reach?40:14+Math.floor(random()*24)
          release=hold+6
        }
      }
      const back=prize&&prize.dx< -8&&!gap&&!turn
      mask=(turn||back?left:right)|(run||hunting||r[0x1470]||goal==='key'||goal==='fly'?Y:0)
      if(prize?.kind===0x3e&&!r[0x1470])mask&=~Y
      if(threat&&r[0x187a]&&skill&&frames%3===0)mask&=~Y
      if(goal==='fly'&&r[25]===2&&r[0x13e4]>=112&&!air)hold=90
    }
    return mask|(hold?(goal==='spinCoins'&&!r[0x187a]?A:B):0)
  }
}
