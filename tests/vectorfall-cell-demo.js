// Controlled straight-lane pickup for side-by-side renderer comparisons.
// Both replays use the same course, gate tick and confirmed energy delta.
import {pilot,course,travel} from './rules.js'
export function replay(canvas){
  const renderer=scene(canvas)
  let config,previous,gate,track,r,me
  function configure(speed,sector,value){
    const tick=speed===180?480:speed===400?6160:20590
    r={tempo:100,sector,mode:'solo',protect:0,events:false}
    const run=travel(tick,r),base=course(31415,r)
    if(run.v!==speed)throw Error('Replay speed '+run.v)
    gate={i:Math.floor(tick/BLOCK),j:0,n:3,closed:[-1],target:0,pick:0,k:0,cell:value,tick,...run}
    track=i=>({...base(i),n:3,sector,fork:false,event:-1,gates:i===gate.i?[gate]:[]})
    me=pilot({ship:3,profileColor:'#ea2c21'},6,r)
    previous=null
  }
  function draw(dt){
    me.total=me.energy=dt>=0?gate.cell:0
    renderer.render({t:gate.tick+dt,r,me,track,prefs:{quality:2,retro:false}})
    previous=dt
  }
  return (dt,speed,sector,value)=>{
    const key=speed*100+sector*20+value
    if(config!==key){configure(speed,sector,value);config=key}
    if(dt>=0&&dt<30&&(previous==null||dt<previous||dt-previous>11||previous<0)){
      draw(-1);draw(0)
      for(let i=10;i<dt;i+=10)draw(i)
    }
    draw(dt)
  }
}
