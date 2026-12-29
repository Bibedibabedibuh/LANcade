// Translevel -> sprite-list pointer -> landmarks in level pixels.
// Coordinates refer to the player's top left, including the 16px offset
// between a carried object and a doorway. Only input decisions use them.
export const routes={
  4:{0xc7b5:[[164,352,'runway'],[36,80,'launchLeft'],[1214,48,'roof'],[1728,352,'door']]},
  9:{0xc751:[[1480,112,'upPipe']],0xc7a7:[[832,304,'break'],[832,352,'beetle'],[688,224,'shell'],[688,92,'climb'],[640,80,'key'],[592,80,'lock']]},
  10:{0xc948:[[1856,320,'carry'],[2280,320,'press'],[2368,352,'hit'],[2368,288,'key'],[2432,304,'lock']]},
  19:{
    0xc9ca:[[455,288,'stairs'],[344,352,'drop'],[736,352,'press'],[1232,224,'door']],
    0xc9db:[[96,272,'carry'],[436,352,'press'],[480,304,'hit'],[480,128,'climb'],[784,144,'door']],
    0xca0c:[[112,336,'bigBoo']]
  },
  21:{0xc6d5:[[4560,80,'key'],[4624,80,'lock']]},
  43:{0xcbdc:[[2752,352,'door']],0xcc11:[[1504,320,'hit'],[1504,256,'carry'],[1890,352,'press'],[1984,352,'door']]},
  45:{0xcdc8:[[432,1344,'hit'],[432,1176,'climb'],[384,1168,'hit'],[384,940,'climb'],[288,848,'spring'],[164,896,'dropSpring'],[48,784,'leftPipe']],0xce14:[[480,352,'gate']]},
  60:{0xcb2a:[[944,272,'hit'],[944,142,'climb'],[1590,276,'bridge'],[2192,338,'bridge'],[2200,124,'climb'],[1920,80,'carry'],[1536,80,'press'],[1184,240,'key'],[1360,368,'lock']]},
  62:{0xca87:[[1664,224,'shell'],[1664,112,'climb'],[1808,112,'key'],[1856,112,'lock']]},
  15:{0xcfaf:[[4650,352,'runway'],[4820,390,'under'],[4930,266,'rise'],[5344,352,'gate']]},
  65:{0xd522:[[2688,352,'door']],0xd56c:[[1632,272,'carry'],[1904,352,'press'],[2000,352,'door']]},
  66:{0xd30c:[[4000,368,'hit'],[4000,312,'balloon'],[3776,368,'float'],[3584,384,'hit'],[3584,320,'key'],[3568,368,'lock']]},
  68:{0xd380:[[2440,179,'swim'],[2430,225,'swim'],[2456,275,'swim'],[2456,337,'swim'],[2144,368,'key'],[2096,336,'lock']]},
  71:{0xd445:[[4568,240,'pipe']],0xd4c5:[[128,352,'key'],[160,352,'lock']]},
  67:{0xd577:[[2984,256,'pipe']],0xd5c7:[[96,336,'key'],[176,336,'lock']]},
  33:{0xd74c:[[3456,352,'door']],0xd799:[[465,320,'lure'],[608,224,'door']]},
  36:{0xd7bf:[[954,352,'rightPipe']],0xd7e5:[[480,352,'rightPipe']],0xd825:[[1722,352,'rightPipe']],0xd7ea:[[1722,352,'rightPipe']],
      0xd84b:[[954,352,'rightPipe']],0xd86e:[[954,352,'rightPipe']],0xd888:[[816,336,'key'],[944,288,'lock']]},
  35:{0xd8be:[[4480,272,'runway'],[4690,176,'launch'],[5590,192,'soar'],[5856,352,'gate']]},
  57:{0xdd7b:[[1978,272,'rightPipe']],0xddb3:[[2490,256,'rightPipe']],0xddb8:[[556,96,'sand'],[384,32,'roof'],[48,304,'key'],[128,304,'lock']]},
  56:{0xde01:[[992,304,'door']],0xde0f:[[896,224,'press'],[2496,352,'door']],
      0xde3b:[[96,352,'carry'],[624,352,'trail'],[640,352,'press'],[860,64,'crawl'],[928,64,'key'],[1008,64,'lock']]},
  51:{0xdf08:[[1504,304,'hit'],[1504,128,'climb'],[1552,96,'hit'],[1552,32,'mount'],[4880,336,'tongue'],[4960,304,'lock']]},
  88:{0xe1c5:[[466,659,'spin'],[464,704,'key'],[440,704,'lock']]},
  84:{0xe221:[[2240,304,'swim'],[2450,374,'swim'],[2640,374,'swim'],[3024,352,'key'],[2960,352,'lock']]},
  86:{0xe29e:[[112,352,'carry'],[160,304,'cloud'],[240,160,'rise'],[128,80,'hit'],[128,32,'key'],[368,64,'lock']]},
  89:{0xe2af:[[3110,288,'under'],[3248,336,'bridge'],[3392,352,'shell'],[3392,320,'key'],[3456,336,'lock']]},
  90:{0xe335:[[2000,368,'hit'],[2000,96,'climb'],[2576,64,'bridge'],[2928,96,'bridge'],[3232,96,'bridge'],[3536,48,'key'],[3632,48,'lock']]},
  24:{0xdc2d:[[696,160,'pipe']],0xdc3b:[[1992,352,'pipe']],0xdc61:[[64,6220,'fall'],[256,6464,'orb']]}
}
// The same helper runs in the worker and the route tests. The optional
// scratch machine only predicts short movements. It never feeds state or
// scoring events back to the real machine.
export function navigator(skill,area,random,scratch,book,lines){
  const run=130,west=66,jump=1,spin=256,up=16,down=32
  const W=(r,i)=>r[i]|r[i+1]<<8
  const S=(r,i)=>W(r,i)<<16>>16
  const F=(r,i)=>r[i]<<24>>24
  const segment=[20,17,14][skill]
  let index=0,age=0,lock=0,buttons=0,was='',dwell=0,stall=0,prevX,prevY,mark,trail=0
  let pending,offset=0,detour=false,secret=false,takeoff=0,intervalHold=0
  const tile=(r,x,y)=>{
    if(x<0||y<0)return 37
    let i=r[0x5b]&1?((y>>8)*2+(x>>8))*256+((y>>4)&15)*16+((x>>4)&15):
      (x>>8)*432+(y>>4)*16+((x>>4)&15)
    return i<0x3600?r[0xc800+i]+256*r[0x1c800+i]:37
  }
  function actor(r,kind,x){
    let best
    for(let i=0;i<12;i++){
      if(r[0x14c8+i]<8||r[0x9e+i]!==kind)continue
      const px=r[0xe4+i]+256*r[0x14e0+i]
      if(!best||Math.abs(px-x)<Math.abs(best.x-x))
        best={x:px,y:r[0xd8+i]+256*r[0x14d4+i],slot:i}
    }
    return best
  }
  function brake(x,v,tx,press){
    if(Math.abs(x-tx)<=5&&Math.abs(v)<8)return press
    return x+v*Math.abs(v)/64>tx?64:128
  }
  function destination(zone,goal,attempt,stops,r){
    if(!stops)return
    if(!attempt)pending=null
    // The egg gives a 1-Up only if Yoshi is already on the map.
    if(goal==='lives'&&stops.includes(84)&&stops.includes(86))return r?.[0xdc1]?86:84
    if(goal==='key'&&pending){
      const stage=pending
      pending=null
      return stage
    }
    if(goal!=='exit')detour=false
    if(detour){detour=false;return 4}
    // Collect a cape on a permitted course before attempting the attic.
    if(goal==='exit'&&(stops.includes(21)||stops.includes(3))&&stops.includes(4)&&!attempt&&random()<[.1,.2,.35][skill]){
      detour=true
      return stops.includes(3)?3:21
    }
    const routes=stops.filter(n=>book[n]&&n!==24)
    const keys=routes.filter(n=>[9,10,21,60,62,66,67,68,71,36,51,56,57,84,86,88,89,90].includes(n))
    const pool=goal==='key'?keys:goal==='exit'?routes:[]
    const options={
      island:{lives:[42],coins:[38],set:[38],dragons:[38],halfway:[42],saddle:[42]},
      donut:{dragons:[21,10,47],spinCoins:[21,5],halfway:[21,5],lives:stops.includes(3)?[3]:[21]},
      vanilla:{sprint:[2],coins:[1],spinCoins:[1,60],dragons:[1,60],halfway:[1,2],lives:[1]},
      twin:{exit:[13,15],sprint:[13,12],coins:[13],spinCoins:[13,12],dragons:[13,12],halfway:[13,16],lives:[14]},
      forest:{sprint:[67,65,70],coins:[70],lives:[66],yoshi:[66,71],spinCoins:[70,67],dragons:[67,65,68],halfway:[71,66]},
      chocolate:{exit:[33,29],sprint:[28],coins:[28],lives:[28],dragons:[28,29],spinCoins:[28],halfway:[35,28]},
      valley:{exit:[55,56,57,51,24],sprint:[55,56],coins:[55],dragons:[55,58],lives:[55],halfway:[57,55,58]},
      star:{yoshi:[84],sprint:[88],coins:[88]},
      special:{sprint:[81],coins:[81],spinCoins:[81,73],dragons:[74,73,81],exit:[81,73],lives:[76]}
    }
    const priority={
      forest:{key:[67,71,68],exit:[65]},vanilla:{exit:[43],key:[60]},
      valley:{exit:[56,57,51,24],key:[56]},donut:{key:[21],exit:[4]},star:{key:[88]}
    }
    const choices=[...new Set([...(options[zone]?.[goal]||priority[zone]?.[goal]||[]),...pool])]
      .filter(id=>stops.includes(id))
    // Vary the opening route between players. Keep the same rotation
    // through retries, so a failed route cannot crowd out the others.
    if(!choices.length)return
    if(!attempt){
      const other=choices.filter(n=>n!==choices[0]&&(
        [10,15,19,21,35,36,45,51,56,57,65,66,67,68,71,84,86,88].includes(n)||
        goal==='key'&&[9,62,89,90].includes(n)))
      offset=other.length&&random()<.22?choices.indexOf(other[Math.floor(random()*other.length)]):0
    }
    const stage=choices[(offset+attempt)%choices.length]
    if(r&&goal==='key'){
      // Reach the prerequisite through a real course in this zone.
      const prep=stage===9&&r[25]!==2?(stops.includes(21)?21:3):
        (stage===89||stage===90)&&!r[0xdc1]?84:null
      if(prep&&stops.includes(prep)){pending=stage;return prep}
    }
    return stage
  }
  function choose(r,tx,ty,verb,goal,x,y,v){
    const dx=tx-x,dir=dx<0?64:128,other=dir^192
    const carry=!!r[0x1470],mount=!!r[0x187a],wet=!!r[0x75]
    const held=verb==='press'&&!carry&&Math.abs(dx)<55?0:2
    const move=dir|held
    const collect=goal==='spinCoins'&&!mount&&!wet?spin:jump
    if(lock>0){
      lock--
      if(lock===0&&takeoff){buttons=takeoff;takeoff=0;lock=intervalHold}
      return buttons
    }
    const interval=segment+Math.floor(random()*4)
    if(!scratch){
      const high=ty<y-16||stall>6||wet&&y>ty
      return move|(high&&(!(buttons&257)||r[0x72]&&!wet)?collect:0)
    }
    const q=scratch.ram(),speed=Math.abs(v)
    // Compare a handful of actions a human could hold for one reaction
    // interval. Look past the decision boundary to notice delayed falls.
    const opts=[move,move|collect,dir,move|jump,held,other|held]
    if(collect===jump)opts[3]=dir|jump
    if(!wet&&!mount&&!carry)opts.push(move|spin)
    if(wet)opts.push(move|up|jump,move|down,held|up|jump)
    if(carry)opts.splice(2,2,held|jump)
    if(r[0x74])opts.push(up,dir|up)
    const hori=!(r[0x5b]&1)
    const near=Math.abs(dx)<88
    let best=-Infinity,selected=move
    // Include a delayed take-off and a brake in mid-air. A jump is
    // judged at its landing, not just at the top of its arc.
    if(!wet&&!r[0x72])opts.push(move|512,move|1024)
    if(r[0x72])opts.push(other|held|1,held|1)
    for(const input of new Set(opts)){
      q.set(r)
      let value=0,dist=Infinity,ended=false,nearest=Infinity
      const horizon=wet?42:78
      let flying=false,landing=0
      for(let t=0;t<horizon;t++){
        const delay=input&512?6:input&1024?12:0
        const base=delay?(t<delay?move:move|collect):input
        const pad=t<interval||near||wet?base:move|(base&257)
        scratch.predict(pad)
        const px=S(q,148),py=S(q,150)
        if(q[113]===9||py-S(q,28)>252&&hori){value=-10000;break}
        if(q[0x1434]||q[0x1493]||q[256]!==20){value+=2000;ended=true;break}
        if(q[113])break
        if(q[0x72])flying=true
        else if(flying&&!landing)landing=t
        if(landing&&t>landing+9&&t>interval)break
        if(!flying&&t>=50)break
        const score=Math.abs(tx-px)+Math.abs(ty-py)*(near?.94:wet?.48:.05)
        if(t===interval-1)dist=score
        nearest=Math.min(nearest,score)
      }
      const px=S(q,148),py=S(q,150)
      if(!Number.isFinite(dist))dist=Math.abs(tx-px)
      const end=Math.abs(tx-px)+Math.abs(ty-py)*(near?.9:wet?.55:.06)
      value-=dist*.4+nearest*.18+.42*end
      if(!ended&&value>-9000){
        if(!q[0x72])value+=8
        if(!wet&&!q[0x75]&&hori){
          if(py>=390&&F(q,125)>10)value-=500
          if(py>340&&F(q,125)>46&&q[0x72])value-=80
          if(landing&&near)value+=5
        }
        if(q[0x72]&&F(q,125)>36&&py-S(q,28)>175)value-=35
        if((r[25]&&!q[25])||mount&&!q[0x187a]||!r[0x1497]&&q[0x1497])value-=130
        if(carry&&!q[0x1470])value-=190
        if(!carry&&q[0x1470]&&['key','carry','spring'].includes(verb))value+=115
        if(q[25]>r[25]||!mount&&q[0x187a])value+=50
        if(q[0x13ce]&&!r[0x13ce])value+=goal==='halfway'?180:15
        if(q[0x1420]>r[0x1420])value+=goal==='set'||goal==='dragons'?175:14
        if(q[0x14ad]&&!r[0x14ad])value+=verb==='press'?120:verb==='carry'?-150:6
        if(q[0x0dbe]>r[0x0dbe]||q[0x18e4]>r[0x18e4])value+=goal==='lives'?140:12
        if(goal==='sprint'||goal==='coins'||goal==='spinCoins'){
          const coins=(q[0xdbf]-r[0xdbf]+100)%100
          value+=coins*(goal==='spinCoins'&&input&spin?54:15)
        }
        if(stall>20&&Math.abs(px-x)<8)value-=45
        if(speed<10&&!near&&!(input&192))value-=8
      }
      value+=random()*[12,5,1.5][skill]
      if(value>best){best=value;selected=input}
    }
    takeoff=selected&1536?move|collect:0
    intervalHold=interval
    lock=selected&512?6:selected&1024?12:interval-1
    return selected&1536?move:selected
  }
  function walk(r,goal,id,room,x,y,v){
    const paths=book[id],special=secret||goal==='key'||goal==='exit'&&id!==4
    let list=paths?.[room]
    if(id===38&&room===0xc659&&goal==='coins')return run
    if(id===3&&goal==='exit')return run
    if(id===3&&goal==='lives'){
      // In the Top Secret Area the centre block gives a 1-Up when
      // returning with Yoshi. Follow it out and enter again.
      age++
      if(!r[0x187a])return age<14?jump:age<90?0:run
      return age<16?jump:age<84?0:run
    }
    if(id===4&&room===0xc3f5)return run
    if(id===4&&!special||id===21||id===65||id===88)return
    if(goal==='yoshi'&&id===42)return
    if(id===42&&goal!=='halfway'&&goal!=='saddle')return
    if(id===42&&x<945)return
    if(id===42&&goal==='saddle'&&r[0x187a]&&!scratch)return
    if(id===42&&goal==='saddle'&&!r[0x187a]){
      const ride=actor(r,0x35,x)
      if(!ride)return
      list=[[ride.x,ride.y-32,'mount']]
    }
    if(id===42&&goal==='halfway')list=[[2528,320,'tape']]
    if(id===66&&goal==='yoshi')list=[[864,336,'hit'],[864,272,'mount']]
    if(id===71&&goal==='yoshi')list=[[848,368,'hit'],[848,320,'mount']]
    if(id===84&&goal==='yoshi')list=[[64,160,'star'],[144,352,'mount']]
    if(id===4&&special&&r[25]!==2)return
    if(id===56&&room===0xde0f&&!special)list=[[896,224,'press'],[2128,352,'door']]
    if(id===19&&room===0xc9db&&!special)list=[[96,272,'carry'],[480,352,'press'],[608,304,'door']]
    if(!special&&[9,62,60,66,68,67,71,35,15,51,89,90,84,86,10].includes(id)&&list===paths?.[room])list=null
    if(area?.ids){
      // These pipes and doors aren't finish tapes. Approaching at a sprint
      // leaves the player standing on top of the pipe or past the handle.
      if(room===0xcebf&&x>3860&&y>=270)return 128
      if(room===0xc5f4&&x>2600&&y>=275)return 128
      if(room===0xca87&&goal==='regular'&&x>2070&&y>304)return 128
      if(room===0xc751&&goal==='regular'&&x>2900&&y>220)return 128
      if(room===0xd0d7&&x>1160&&x<1360&&y>245)return brake(x,v,1248,up)
      if(room===0xc904&&x>635&&y<120)return brake(x,v,704,up)
      if(room===0xcf06&&x>1880&&y>=225&&x<1965)return run|(age++%20<6?jump:0)
      if(room===0xcf06&&x>1880)return brake(x,v,1984,down)
      if(room===0xc422&&x>148&&x<304)return brake(x,v,208,up)
      if(room===0xcd68&&x>1550&&x<1720&&y>235)return brake(x,v,1616,up)
      if(room===0xdfb1&&x>1900&&y>300)return brake(x,v,1984,up)
      if(room===0xdc61)return brake(x,v,y<3300?144:y<5400?248:352,0)
      if(room===0xc593&&x<690)return run|(x<67||x>91&&x<158||x>273&&x<385||x>485&&x<600?jump:0)
      if(room===0xd6d9&&x>2740&&x<2960&&y>=290){
        if(x>2900&&v<10&&!r[0x72])dwell=38
        return dwell>0&&--dwell?west:run
      }
      if(room===0xc751&&goal==='regular'&&x>650&&x<970)return run|(age++%38<26?jump:0)
      if(room===0xd888&&x>700){
        // A red shell may be picked up before the key. Drop it, double
        // back and keep run held on both steps to the lock.
        const key=actor(r,0x80,x)
        if(key&&r[0x1470]&&r[0x14c8+key.slot]!==11)return up
        if(key&&!r[0x1470]&&x>key.x+8)return west
        if(r[0x1470])return run|(x>825&&x<928&&(r[0x72]||!(buttons&1))?jump:0)
      }
    }
    if(room===0xce14)return run|(age++%54<43?jump:0)
    if(room===0xc3f5||room===0xc40c||room===0xce0c)return run
    if(!list&&!scratch)return
    if(!list&&id===42&&goal!=='saddle')return
    age++
    if(prevX==null||Math.abs(x-prevX)>14||Math.abs(y-prevY)>18){prevX=x;prevY=y;stall=0}
    else stall++
    if(stall>=65&&stall<82&&!r[0x1470])return west
    if(stall>=82){stall=0;lock=0}
    const air=!!r[0x72],carry=!!r[0x1470],blue=r[0x14ad]||r[0x14ae]
    let waypoint=list?.[index]
    if(!waypoint&&!(r[0x5b]&1)){
      if(goal==='halfway'&&!r[0x13ce]){
        const gates={42:[2576,320],21:[2416,320],1:[2448,288],2:[2448,240],13:[2448,272],16:[2480,224],66:[2448,288],71:[2416,336],36:[240,304],28:[2800,208],55:[2144,208],58:[2432,112]}
        if(gates[id]&&x<gates[id][0]+60)waypoint=[...gates[id],'tape']
      }
      if(goal==='dragons'||goal==='set'){
        search:for(let px=(x+8)&~15;px<=x+128&&px<r[0x5d]*256;px+=16){
          for(let py=0;py<416;py+=16)if(tile(r,px,py)===45&&Math.abs(py-y)<150){
            waypoint=[px,py,'coin'];break search
          }
        }
      }
    }
    if(!waypoint)waypoint=[x+170,r[0x75]?S(r,28)+88:y,'walk']
    let [tx,ty,verb]=waypoint
    const next=()=>{index++;takeoff=dwell=lock=0;mark=null;age=0;return carry?2:0}
    const near=Math.abs(x-tx)<16,below=Math.abs(y-ty)<44
    const aim=(press=0)=>brake(x,v,tx,press)
    if(verb==='stairs')return x>tx?next():run
    if(verb==='drop')return y>=ty-5?next():west
    if(verb==='door'&&Math.abs(x-tx)<50&&Math.abs(y-ty)<20&&!air)return aim(age%8?up:0)
    if(verb==='pipe'&&Math.abs(x-tx)<55&&below&&(!air||r[0x75]))return aim(down)
    if(verb==='upPipe'&&Math.abs(x-tx)<34&&Math.abs(y-ty)<115)return aim(up|(air||!(buttons&1)?jump:0))
    if(verb==='dropSpring'&&x<=tx+19){
      if(carry)return down
      if(y<ty-100)return next()
      return west|jump
    }
    if(verb==='leftPipe'&&near&&below)return 64
    if(verb==='rightPipe'&&x>=tx-16&&below)return 128
    if(verb==='break'){
      if(r[25]===2||carry||tile(r,tx,ty+32)!==0x11e)return next()
      if(near&&y<=ty+5&&r[25])return air?spin:buttons&spin?0:spin
    }
    if(verb==='beetle'){
      if(carry||r[25]===2)return next()
      const shell=actor(r,6,x)
      if(shell){
        tx=shell.x
        if(Math.abs(x-tx)<38&&r[0x14c8+shell.slot]===8)return aim((buttons&1)&&!air?0:jump)
      }
    }
    if(verb==='shell'&&actor(r,0x79,x))return next()
    if(verb==='shell'&&r[25]===2&&Math.abs(tx-x)<30&&Math.abs(y-ty)<48)
      return aim((age%12?2:0)|(y>=ty&&age%24<14?jump:0))
    if(verb==='hit'||verb==='shell'){
      if(mark==null)mark=tile(r,tx,ty-(verb==='shell'?0:32))
      const gone=mark!==tile(r,tx,ty-(verb==='shell'?0:32))
      if(gone||actor(r,0x79,x)||actor(r,0x80,x)||actor(r,0x3e,x)&&id===43||
        (goal==='yoshi'||id===51)&&(actor(r,0x35,x)||actor(r,0x2c,x)))return next()
      if(Math.abs(x-tx)<32&&y>=ty-24){
        if(verb==='shell'&&carry&&near)return id===89?128:up
        return aim(air?jump:buttons&jump?0:jump)|(carry?2:0)
      }
    }
    if(verb==='climb'){
      if(y<=ty)return next()
      if(r[0x74]||near&&air)return up
      if(Math.abs(x-tx)<24)return aim((buttons&1?0:1)|up)
    }
    if(verb==='key'||verb==='carry'||verb==='spring'){
      if(verb==='key'&&r[0x75]&&actor(r,128,x)&&Math.abs(x-tx)<80&&Math.abs(y-ty)<48)
        return (tx>x?run:west)|(y>ty+12&&age%14===0?1:0)
      if(carry||verb==='carry'&&blue)return next()
      const a=actor(r,verb==='key'?128:verb==='spring'?0x6c:0x3e,x)
      if(a){tx=a.x;ty=a.y-16}
      if(Math.abs(x-tx)<25&&Math.abs(y-ty)<19)return aim(2)|2
    }
    if(verb==='press'){
      if(blue)return next()
      if(carry&&near){if(Math.abs(v)>4)return 2;dwell=1;return down}
      if(!carry){
        const sw=actor(r,0x3e,x)
        if(sw){tx=sw.x;ty=sw.y-32}
        if(Math.abs(x-tx)<35)return brake(x,v,tx,0)|(air||!(buttons&1)?1:0)
      }
    }
    if(verb==='lock'){
      const hole=actor(r,14,x)
      if(hole){tx=hole.x;ty=hole.y-16}
      if(Math.abs(x-tx)<68&&Math.abs(y-ty)<24)return tx>=x?run:west
    }
    if(verb==='mount'){
      if(r[0x187a])return next()
      const mount=actor(r,0x35,x)||actor(r,0x2c,x)
      if(mount){tx=mount.x;ty=mount.y-28}
      if(near&&below)return (air||!(buttons&1)?1:0)|(x<tx?128:64)
    }
    if(verb==='star'&&(r[0x1490]||carry||x>tx+50||age>170))return next()
    if(verb==='balloon'&&r[0x1891])return next()
    if(verb==='float'&&r[0x1891])return x<tx+8?next():west|(y<ty?down:up)
    if(verb==='lure'&&near){
      if(++dwell<45)return 64
      return next()
    }
    if(verb==='sand'&&near){
      if(y<170)return next()
      return aim()
    }
    if(verb==='crawl'&&y<120)return x>=tx?next():128|down
    if(verb==='trail'&&Math.abs(x-tx)<24){
      if(carry)return down
      if(++trail<8)return jump
      if(trail<62)return up
      if(trail<110)return 128
      if(trail<152)return up
      if(trail<210)return 128
      return next()
    }
    if(verb==='bigBoo'){
      const boss=actor(r,0xc5,x)
      if(!boss)return 0
      if(!carry)return (air?0:2)|down
      if(Math.abs(x-boss.x)<28)return up
      return x<boss.x?run:west
    }
    if(verb==='cloud'){
      if(r[0x18c2])return next()
      const lakitu=actor(r,0x87,x)
      if(lakitu&&carry&&Math.abs(lakitu.x-x)<25)return up
    }
    if(verb==='tongue'&&r[0x187a]&&x>tx-10){
      if(++dwell===1)return 128
      if(dwell>25)return next()
      return run
    }
    if(verb==='runway'&&near)return next()
    if(verb==='launch'||verb==='launchLeft'){
      const left=verb==='launchLeft'
      if(y<=ty)return next()
      const sprint=left?west:run
      if(!air&&r[0x13e4]<110)return sprint
      return sprint|jump
    }
    if(verb==='soar'||verb==='roof'){
      if(Math.abs(tx-x)<24)return next()
      if(r[0x1407])return r[0x1407]>=(y<110?5:6)||!r[0x1408]&&F(r,125)>=0?west:run
      if(y<128)return x<tx?run:west
    }
    if(verb==='under'&&x>tx-32)return x>tx+12?next():run|(y>=ty-8?1:0)
    if(verb==='rise'){
      if(y<ty)return next()
      return run|(r[0x187a]?spin:r[0x18c2]?up:jump)
    }
    if(verb==='spin'&&Math.abs(x-tx)<24){
      if(y>=ty)return next()
      return aim()|(!air&&!(buttons&spin)?spin:0)
    }
    if(verb==='swim'&&near&&below||verb==='bridge'&&x>tx)return next()
    if(verb==='fall'&&y>=ty)return next()
    return choose(r,tx,ty,verb,goal,x,y,v)
  }
  // Three prize blocks per row. Stop under each block, try a short
  // jump in the private prediction instance, then follow the mushroom.
  // The order and timing of successful jumps can change on a revisit.
  let row,column,ticks,until,prize,phase
  function chamber(r){
    const x=S(r,148),v=F(r,123),y=S(r,150)
    const align=tx=>Math.abs(tx-x)<3&&Math.abs(v)<4?0:x+v*Math.abs(v)/64>tx?64:128
    const lives=r[0xdbe]+r[0x18e4]
    const bottom=row&64
    const last=bottom?160:80
    const edge=last+(bottom?19:-19)
    if(phase==='out')return run
    if(phase==='cross'){
      const i=ticks++
      if(i<16)return align(edge)
      if(i<96&&lives<=prize)return align(i<30?edge:bottom?last:128)|(i<46?jump:0)
      row-=64
      ticks=column=0
      if(row<80){phase='out';return run}
      phase='line'
    }
    if(phase==='hop'){
      const i=ticks++
      if(i<until+28)return i>=until&&i<until+6?jump:0
      ticks=0
      if(++column===3){phase='cross';prize=lives;return chamber(r)}
      phase='line'
    }
    const tx=bottom?64+48*column:176-48*column
    if(ticks++<120&&(align(tx)||y!==row+32))return align(tx)
    until=0
    if(scratch){
      const q=scratch.ram()
      for(let delay=0;delay<20;delay++){
        q.set(r)
        for(let t=-delay;t<28;t++)scratch.predict(t>=0&&t<6?jump:0)
        if(tile(q,tx,row)===0x15e){until=delay;break}
      }
    }
    phase='hop';ticks=0
    return chamber(r)
  }
  // Bind at room entry. Hand control back to the reactive planner
  // on the first missed position checkpoint.
  let active='',line,part,left,pad
  function follow(r,goal){
    const id=r[0x13bf],room=W(r,206),state=id+'-'+room+'-'+goal
    if(active!==state){
      active=state;part=left=0
      row=336;column=ticks=0;phase='line'
      const match=rule=>!rule||rule==='any'||rule==='ride'&&r[0x187a]||
        rule==='big'&&r[25]&&S(r,148)<200||rule==='start'&&S(r,148)<200||rule==='back'&&S(r,148)>1900||
        rule==='foot'&&!r[0x187a]&&(id!==84||goal!=='key'||pending)||
        rule==='cape'&&r[25]===2||rule==='red'&&r[0x1f2a]
      const approach=area?.ids&&goal==='exit'?({1:'lives',5:'spinCoins',28:'spinCoins',34:'sprint',38:'set',58:'sprint',70:'coins',74:'dragons'})[id]:null
      const common=goal==='regular'&&(id===36||id===19&&room===0xc9ca||id===56&&room===0xde01)
      const routeGoal=approach||(common?'exit':goal)
      line=lines[id]?.find(([ptr,missions,,,rule])=>ptr===room&&missions.split(' ').includes(routeGoal)&&match(rule))
      if(id===3&&r[0x187a]||id===4&&r[25]!==2)line=null
      // In an advanced save the switch palaces can open the lower path.
      // Keep the shell and step off the ledge before reaching the pipes.
      if(id===89&&!r[0x187a]&&tile(r,3072,320)>=0x100&&tile(r,3184,368)>=0x100)line=null
      if(line&&!line[4]&&random()<[.43,.17,0][skill])line=null
    }
    if(goal==='lives'&&room===0xc3ee&&[14,28,55].includes(id))return chamber(r)
    // With all switches active the yellow and green bridges overlap.
    // Stay below them on blue Yoshi, then climb at the gap in the blocks.
    if(id===90&&(goal==='key'||goal==='exit')&&r[0x187a]&&S(r,148)>=2450){
      line=null
      const x=S(r,148),y=S(r,150)
      const height=x<2970?172:x<3210?88:95
      const flap=y>height&&F(r,125)>=0&&!(pad&1)
      pad=run|(flap?jump:0)
      // On a low ceiling a dismount can immediately land back on
      // Yoshi. Release and retry rather than holding spin into the wall.
      if(x>=3460)pad=run|(x<3473||r[20]%24<8?spin:0)
      return pad
    }
    if(!line)return
    // Take the ordinary fork by arriving after the fast branch closes.
    if(id===36&&goal==='regular'&&room===0xd825&&S(r,148)>1680&&r[0xf32]>=5)return 0
    if(id===84&&!line[4]&&r[0x9d]&&part)return pad
    if(!part&&line[2]===42&&r[20]>=32&&r[20]<42)return 0
    if(!part&&goal==='coins'&&[1,13,38,55].includes(id)&&(r[19]&1))return 0
    if(!part&&id===55&&line[4]==='start'&&(r[19]&1))return 0
    if(!part&&id===55&&line[4]==='big'&&!(r[19]&1))return 0
    // Wait for the green Koopa to turn before jumping the pair.
    if(!part&&(id===66||id===76)&&line[4]==='ride'&&(r[19]&1))return 0
    // The circling Boo at the attic opening can meet the player at
    // different points in its orbit. Check the ascent before committing.
    if(id===4&&part===2&&scratch&&left<=20&&left%4===0){
      const q=scratch.ram()
      q.set(r)
      for(let t=0;t<73&&q[25]===2;t++)scratch.predict(west|jump)
      if(q[25]===2&&S(q,150)<100&&S(q,148)<=14){
        part++;pad=west|jump;left=73
      }
    }
    if(!left){
      const step=line[3][part++]
      if(!step||Math.abs(S(r,148)-step[0])>7||Math.abs(S(r,150)-step[1])>9){
        line=null
        return
      }
      pad=step[2];left=step[3]
    }
    left--
    return pad
  }
  return {
    destination,follow,
    enter(id,goal,attempt,power){
      secret=goal==='key'||goal==='exit'&&(id!==4||power===2)
    },
    play(r,goal){
      const id=r[0x13bf],room=W(r,206),state=id+'-'+room+'-'+goal
      if(state!==was){
        was=state;takeoff=index=age=lock=buttons=dwell=stall=trail=0
        prevX=prevY=mark=null
      }
      const result=walk(r,goal,id,room,S(r,148),S(r,150),F(r,123))
      buttons=result??0
      return result
    },
    reset(){active=was=''}
  }
}
