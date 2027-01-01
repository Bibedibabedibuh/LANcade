import {Track} from './track.js'
import {jump,jumpGrade,jumpPosition,jumpStops,clearsJump,jumpEnergy} from './jump.js'

// A local copy of the last fence. A fixed pace makes successive attempts
// comparable and keeps the predicted marker and actual crossing identical.
const runUp=2200,speed=20
export function jumpTraining(en){
  const $=id=>document.getElementById(id)
  const dialog=$('jumpDialog'),button=$('trainAction'),scale=$('trainScale')
  const result=$('trainResult'),tip=$('trainTip')
  const t=(de,english)=>en?english:de
  const label={safe:t('Sicher','Safe'),perfect:t('Perfekt','Perfect'),risk:t('Risiko','Risk')}
  const energy=grade=>'+'+jumpEnergy(grade)+t(' Energie',' energy')
  const reward=grade=>energy(grade)+(grade==='risk'?t(' · +6 % Tempo für 1,2 s',' · +6% speed for 1.2 s'):'')
  const targets=['safe','perfect','risk']
  const pin=scale.firstElementChild
  jumpStops.forEach((value,i)=>scale.style.setProperty('--stop'+i,value))
  for(const [i,grade] of targets.entries())$('trainLegend').children[i].textContent=label[grade]
  $('trainJump').textContent=$('trainTitle').textContent=t('Sprungtraining','Jump practice')
  $('trainClose').textContent=t('Zurück','Back')
  let track,frame,horse,fence,arrival,launch,attempts,cleared,goal,binding,phase
  const set=(el,value)=>{if(el.textContent!==value)el.textContent=value}
  function action(value,grade=''){
    set(button,binding+' · '+value)
    if(button.dataset.grade!==grade)button.dataset.grade=grade
  }
  function score(){
    set($('trainScore'),'✓ '+cleared+' / '+attempts)
    $('trainScore').ariaLabel=cleared+t(' von ',' of ')+attempts+t(' geschafft',' cleared')
  }
  function prompt(){
    const grade=targets[goal]
    set(tip,t('Ziel: ','Aim for ')+label[grade]+' · '+reward(grade))
  }
  function redrawStill(){
    if(!dialog.open||phase==='run')return
    track.resize()
    track.draw(frame,horse,phase==='ready'?0:arrival+550,0,false)
  }
  function open(state,own,key){
    binding=key
    phase='ready'
    attempts=cleared=goal=0
    fence=state.hurdles.at(-1)
    horse={...own,lane:0,speed,cruise:speed,distance:fence-runUp*speed/1000,nextHurdle:0}
    frame={...state,phase:'race',hurdles:[fence],players:[horse],beats:[],startAt:0}
    dialog.showModal()
    if(!track){
      track=new Track($('trainCanvas'))
      // Resizing clears the backing canvas even during a frozen result.
      new ResizeObserver(redrawStill).observe($('trainCanvas'))
    }
    if(track.selectCourse&&track.course!==state.course)
      track.selectCourse(state.course).then(redrawStill)
    track.resize()
    pin.hidden=true
    button.disabled=false
    score()
    prompt()
    set(result,t('Reite an und drücke erneut, sobald die Marke in der Zielzone ist.',
      'Start riding and press again when the marker reaches the target zone.'))
    action(t('Anreiten','Ride'))
    track.draw(frame,horse,0,0,false)
  }
  function move(now){
    // Keep an unambiguous marker at the sampled press even while landing.
    const left=arrival-now
    if(launch===null){
      pin.hidden=left>jump.early
      scale.style.setProperty('--pin',jumpPosition(Math.min(jump.early,Math.max(jump.late,left))))
    }
    if(left>0&&launch===null){
      const grade=clearsJump(left)&&jumpGrade(left)
      action(grade?label[grade]+'!':left>jump.early?t('Warten','Wait'):t('Zu spät','Too late'),grade||'')
    }
    horse.distance=fence-left*speed/1000
    if(left<=0){
      horse.nextHurdle=1
      if(!clearsJump(launch)){
        horse.crashAt=horse.kickAt=arrival
        horse.jumpAt=null
        horse.distance=fence-Math.min(200,-left)*.008+Math.max(0,-left-200)*.01
      }
    }
    track.draw(frame,horse,now,0,false)
  }
  function finish(){
    attempts++
    let message
    if(clearsJump(launch)){
      const grade=jumpGrade(launch)
      cleared++
      if(grade===targets[goal])goal=(goal+1)%targets.length
      message=label[grade]+' · '+Math.round(launch)+' ms · '+reward(grade)
    }else if(launch===null)message=t('Kein Sprung. Drücke bei der farbigen Marke.','No jump. Press when the marker appears.')
    else if(launch>jump.early)message=t('Zu früh · ','Too early · ')+Math.ceil(launch-jump.early)+t(' ms später drücken',' ms later')
    else message=t('Zu spät · ','Too late · ')+Math.ceil(jump.late-launch)+t(' ms früher drücken',' ms earlier')
    set(result,message)
    score()
    phase='done'
    button.disabled=false
    action(t('Noch mal','Retry'))
  }
  function draw(now,key){
    if(!dialog.open)return
    if(binding!==key){
      binding=key
      if(phase==='ready'||phase==='done')action(phase==='ready'?t('Anreiten','Ride'):t('Noch mal','Retry'))
    }
    if(phase!=='run')return
    move(Math.min(now,arrival+550))
    if(now>=arrival+550)finish()
  }
  function press(){
    if(!dialog.open||button.disabled)return
    const now=performance.now()
    if(phase!=='run'){
      frame.startAt=now
      arrival=now+runUp
      launch=null
      Object.assign(horse,{jumpAt:null,kickAt:null,crashAt:null,nextHurdle:0})
      phase='run'
      prompt()
      set(result,t('Bei der Marke springen','Jump on the marker'))
      move(now)
    }else if(now<arrival&&launch===null){
      move(now)
      launch=arrival-now
      horse.jumpAt=now
      button.disabled=true
      action(t('In der Luft','Airborne'))
    }
  }
  button.onpointerdown=e=>{
    if(e.button!==0)return
    e.preventDefault()
    press()
  }
  button.onclick=e=>{if(e.detail===0)press()}
  $('trainClose').onclick=()=>dialog.close()
  return {dialog,open,press,draw}
}
