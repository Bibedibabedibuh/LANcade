import {TurnTiming} from './timing.js'
import {Renderer} from './renderer.js'
import {MazePractice} from './practice.js'

const $=id=>document.getElementById(id)
const english=document.documentElement.lang==='en'
const t=(de,en)=>english?en:de
const arrows=['→','↓','←','↑']
const ms=value=>value==null?'–':Math.round(value)
const labels=english?['Input','Reply','Step','Draw','Status']:['Eingabe','Antwort','Schritt','Bild','Status']
const status=english?{pending:'Pending',drawn:'Drawn',interrupted:'Interrupted',rejected:'Rejected',missed:'Skipped'}:
  {pending:'Offen',drawn:'Gezeichnet',interrupted:'Abbruch',rejected:'Abgelehnt',missed:'Übersprungen'}
function cells(row,tag,values){
  for(const value of values){
    const cell=document.createElement(tag)
    cell.textContent=value
    row.append(cell)
  }
}
export function localTools(main){
  const timing=new TurnTiming(),log=$('timing'),practice=$('practice')
  if(english){
    $('openPractice').textContent='Practice respawn'
    $('openTiming').textContent=log.querySelector('h2').textContent='Input timing'
    $('clearTiming').textContent='Clear'
    $('practiceTitle').textContent='Tile 63'
    $('previewLabel').textContent='Preview'
    $('goalLabel').textContent='First turn'
  }
  for(const dialog of [log,practice]){
    const button=dialog.querySelector('.dismiss')
    button.setAttribute('aria-label',t('Schließen','Close'))
    button.onclick=()=>dialog.close()
  }
  cells($('timingHead'),'th',labels)
  $('liveTiming').title=$('openTiming').textContent
  $('timingInfo').textContent=t(
    'Eingaben seit Messbeginn in ms. Antwort, Spielschritt und erstes gezeichnetes Abbiegen zählen jeweils ab Eingabe. Nur die letzten 128 Eingaben bleiben bis zum Verlassen des Spielraums auf diesem Gerät. Die Runde läuft weiter.',
    'Inputs in ms since recording began. Reply, game step and first turn drawn are each timed from input. The last 128 inputs stay on this device until you leave the room. Play continues.')
  let origin,refresh,lastSample,lastGap
  function report(){
    const newest=timing.samples.at(-1)
    const gap=timing.maxGap
    if(lastGap===gap&&newest===lastSample&&!timing.pending.size)return
    lastGap=gap
    lastSample=timing.pending.size?null:newest
    const rows=timing.samples.slice().reverse()
    const drawn=rows.filter(r=>r.draw!=null)
    const times=drawn.filter(r=>!r.countdown).map(r=>r.draw).sort((a,b)=>a-b)
    const p95=times[Math.ceil(times.length*.95)-1]
    $('timingSummary').textContent=drawn.length+' / '+rows.length+t(' gezeichnet',' drawn')+
      (times.length?' · '+t('Eingabe bis Bild ohne Countdown','Input to draw excluding countdown')+' p95 · '+ms(p95)+' ms':'')+
      (gap?' · '+t('Größte Bildpause','Longest frame gap')+' '+ms(gap.ms)+' ms '+t('bei ','at ')+ms(gap.at-origin)+' ms':'')
    $('timingRows').replaceChildren(...rows.map(r=>{
      const row=document.createElement('tr')
      cells(row,'td',[arrows[r.dir]+' '+ms(r.at-origin),ms(r.reply),ms(r.step),ms(r.draw),status[r.status]+(r.countdown?' · Countdown':'')])
      return row
    }))
  }
  $('openTiming').onclick=$('liveTiming').onclick=()=>{
    report()
    log.showModal()
    refresh=setInterval(report,500)
  }
  log.onclose=()=>clearInterval(refresh)
  function recording(on){
    timing.enabled=on
    if(!on)timing.interrupt()
    else origin??=performance.now()
    $('record').textContent=on?t('Messung stoppen','Stop recording'):t('Messung starten','Start recording')
    $('openTiming').setAttribute('aria-pressed',String(on))
    $('liveTiming').hidden=!on
    report()
  }
  recording(false)
  $('record').onclick=()=>recording(!timing.enabled)
  $('clearTiming').onclick=()=>{
    origin=timing.enabled?performance.now():undefined
    timing.clear()
    report()
  }

  const canvas=$('practiceGrid'),renderer=new Renderer(canvas)
  const progress=$('previewTrack').firstElementChild
  let run,start,round=0,scored,attempts=0,hits=0
  $('practiceHint').textContent=t(
    'Lenke das türkise Kabel oben in der Mitte. Nur hier kannst du die erste Kurve schon in der Vorschau wählen. Nach dem Start hast du drei Sekunden freie Fahrt.',
    'Steer the turquoise cable at the top centre. Only here can you queue the first turn during the preview. Keep driving for three seconds after spawning.')
  function scene(){
    renderer.view=main.view
    renderer.turn=null
    run=new MazePractice(+$('previewMs').value,+$('practiceGoal').value||(attempts%2?1:3),main.view)
    renderer.set(run.frame(++round),0,main.reduced)
    renderer.draw(performance.now())
    start=null
    progress.style.transform='scaleX(1)'
    scored=false
    $('practiceStatus').textContent=t('Ziel ','Target ')+arrows[run.goal]
    $('practiceScore').textContent=t('Richtige erste Kurven','Correct first turns')+' · '+hits+' / '+attempts
  }
  $('openPractice').onclick=()=>{
    scene()
    practice.showModal()
  }
  $('previewMs').onchange=$('practiceGoal').onchange=scene
  $('tryAgain').onclick=()=>{
    scene()
    canvas.focus({preventScroll:true})
    start=performance.now()
    $('tryAgain').textContent=t('Nochmal','Retry')
  }
  function steer(dir){
    if(start==null||dir<0||run.done)return
    run.turn(dir,performance.now()-start)
    renderer.dirty=true
  }
  Array.from($('practiceKeys').children).forEach((button,i)=>{
    const dir=[2,3,1,0][i]
    button.onpointerdown=e=>{if(e.button===0)steer(dir)}
    button.onclick=e=>{if(!e.detail)steer(dir)}
  })
  function frame(now){
    if(start==null)return
    run.move(now-start)
    const preview=run.elapsed<run.preview
    if(preview||renderer.state.players[0].spawn)progress.style.transform='scaleX('+Math.max(0,1-run.elapsed/run.preview)+')'
    if(run.state.tick!==renderer.state.tick||preview!==!!renderer.state.players[0].spawn){
      renderer.set(run.frame(round),0,main.reduced)
    }
    const dir=run.player.queue[0]
    renderer.turn=dir==null?null:{dir,confirmed:true}
    const step=renderer.draw(now)
    if(run.result&&!scored){
      attempts++
      if(run.result.correct)hits++
      scored=true
      $('practiceScore').textContent=t('Richtige erste Kurven','Correct first turns')+' · '+hits+' / '+attempts+
        (run.result.ms!=null?' · '+t('Ab Vorschau · Eingabe','From preview · Input')+' '+ms(run.result.ms)+' ms':t(' · Keine Eingabe',' · No input'))
    }
    if(step===run.firstStep&&run.result?.ms!=null&&!run.firstDraw){
      run.firstDraw=performance.now()-start
      $('practiceScore').textContent+=' · '+t('Bild','Draw')+' '+ms(run.firstDraw)+' ms'
    }
    const phase=preview?t('Vorschau','Preview'):run.done?t('Ende','Done'):t('Fahrt','Drive')
    const result=run.result?(run.result.correct?' ✓ ':' ✕ ')+arrows[run.result.dir]:dir==null?'':' · '+arrows[dir]
    const line=phase+' · '+t('Ziel ','Target ')+arrows[run.goal]+result
    if($('practiceStatus').textContent!==line)$('practiceStatus').textContent=line
    if(run.done)start=null
  }
  return {timing,practice,log,frame,steer}
}
