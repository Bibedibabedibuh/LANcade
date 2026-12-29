import {courseTitle} from './interludes.js'
import {scoreCounter,reorder,scoreRows} from './badges.js'
import {remaster,profile,reduced} from './remaster.js'
import {zones} from './zones.js'
import {spriteLayer} from './sprites.js'
import {localPlay} from './local.js'
import {tag,framePose} from './machine.js'
import {streamCodec} from './stream.js'
import {tileIndex} from './pixels.js'
import {goals,place,progress} from './goals.js'
import {mapWindow,motion,groups,drawPins,footY,sign,lineWidth,pixelLine,recoveryMark,labelCoversActor} from './echoes.js'
import {flags} from './flags.js'
import {scene} from './scene.js'

const widescreenEnabled=false
const buttons=['jump','use','select','start','up','down','left','right','spin','run','l','r']
const bit=k=>1<<buttons.indexOf(k)
const el=id=>document.getElementById(id)
const text=(node,value)=>{if(node.textContent!==value)node.textContent=value}

export function adventure(send,keys,music){
  const pane=document.createElement('section')
  pane.id='adventure';pane.hidden=true
  pane.innerHTML=`
    <header>
      <button id="points" aria-label="Punktestand" aria-expanded="false"><b>0</b></button>
      <div id="objective"><div><small></small> <strong></strong><b></b></div><progress></progress></div>
      <button id="wide" aria-label="Widescreen" aria-pressed="false" hidden>16:9</button>
      <button id="worldSound" aria-label="Spielton">♫</button>
    </header>
    <div id="screen">
    <div class="wing" id="leftWing">
      <h2 class="cap">Schnellreise</h2>
      <aside class="rail" id="travelRail"><p></p></aside>
      <aside class="rail" id="board"><h2>Rangliste</h2><section></section></aside>
    </div>
    <div id="picture">
      <canvas id="snes" width="256" height="224" aria-label="Super Mario World"></canvas>
      <canvas id="echoes" width="768" height="672" aria-hidden="true"></canvas>
      <div id="boot" role="status">Weltkarte wird geladen …</div>
      <div id="earned" role="status" hidden></div>
    </div>
    <div class="wing" id="rightWing">
    <h2 class="cap">Spielstand</h2>
    <aside class="rail" id="brief">
      <small></small><h2></h2><p></p><strong></strong><div></div>
      <h3>Zuletzt gewonnen</h3><section></section>
    </aside></div></div>
    <aside id="scores" hidden><div><strong>Punktestand</strong><button aria-label="Schließen">×</button></div><p></p><section></section>
    <details id="jpTiming"><summary>Verbindungsdiagnose</summary>
    <label><input type="checkbox"> Eingabezeiten messen</label>
    <output></output><small>Median der letzten 256 Schritte bis zur Serverbestätigung. Das Bild wird lokal berechnet.</small>
    <button type="button">Messdaten speichern</button></details><small></small></aside>`
  el('stage').append(pane)
  const boot=el('boot')
  const setLight=scene(pane)
  const score=scoreCounter(el('points'))
  const screen=el('snes').getContext('2d',{alpha:false}),img=screen.createImageData(256,224)
  const rgb=new Uint32Array(img.data.buffer),ctx=el('echoes').getContext('2d')
  ctx.imageSmoothingEnabled=false
  const large=screen.createImageData(400,224),largeRGB=new Uint32Array(large.data.buffer)
  const aspect=matchMedia('(min-aspect-ratio: 3/2)')
  let preference
  const wide=()=>widescreenEnabled&&(preference==null?aspect.matches:preference==='1')
  function wideStatus(){
    const active=wide(),expanded=el('snes').width===400,button=el('wide')
    button.setAttribute('aria-pressed',String(active))
    text(button,!active?'16:9 Aus':expanded?'16:9 An':'16:9 Bereit')
    button.title=!active?'Breitbild einschalten':expanded?'Breitbild ausschalten':'Breitbild startet automatisch in unterstützten Leveln. Zum Ausschalten klicken.'
  }
  const format=on=>{
    if(el('snes').width===(on?400:256))return
    el('snes').width=on?400:256
    el('echoes').width=el('snes').width*3
    ctx.imageSmoothingEnabled=false
    el('picture').classList.toggle('wide',on)
    wideStatus()
  }
  if(widescreenEnabled){
    try{preference=localStorage.getItem('jumpprix.wide')}catch{}
    wideStatus()
    aspect.addEventListener('change',wideStatus)
    el('wide').onclick=()=>{
      preference=wide()?'0':'1'
      wideStatus()
      try{localStorage.setItem('jumpprix.wide',preference)}catch{}
    }
  }
  const down=new Map(),raw=typeof DecompressionStream!=='function'
  let state,id,watching,selected,lastMask=0,ctxAudio,nextAudio=0,sound=music,gamepad=0
  let current=0,shown=0,working=false,pending,notice,lastGoal,prevPad=false
  const self=()=>state?.players.find(p=>p.id===(watching?selected:id))
  function wake(){
    if(!sound||!window.AudioContext)return
    if(!ctxAudio)ctxAudio=new AudioContext({latencyHint:'interactive'})
    if(ctxAudio.state!=='running')ctxAudio.resume().catch(()=>{})
  }
  function audio(data,h){
    if(h[5])play(new Int16Array(data,16,h[5]/2),h[4])
  }
  function play(pcm,rate=32040){
    if(globalThis.LANcadeAudio?.effects===false||globalThis.LANcadeAudio?.music===false||!sound||!pcm.length||ctxAudio?.state!=='running'||document.hidden)return
    const n=pcm.length/2
    const now=ctxAudio.currentTime
    if(nextAudio>now+.048)return
    const buf=ctxAudio.createBuffer(2,n,rate)
    for(let i=0;i<2;i++){
      const channel=buf.getChannelData(i)
      for(let j=0;j<n;j++)channel[j]=pcm[2*j+i]/32768
    }
    const source=ctxAudio.createBufferSource()
    source.buffer=buf;source.connect(ctxAudio.destination)
    if(nextAudio<now+.002)nextAudio=now+.016
    source.start(nextAudio);nextAudio+=buf.duration
  }
  function toggleSound(){
    el('worldSound').setAttribute('aria-pressed',String(sound))
    el('worldSound').title=sound?'Ton aus':'Ton an'
    if(!sound){ctxAudio?.suspend().catch(()=>{});nextAudio=0}
  }
  toggleSound()
  function setSound(enabled){
    sound=enabled;toggleSound()
    if(sound&&state)wake()
  }
  el('worldSound').onclick=()=>el('audio').click()
  let lastBrief
  function rails(){
    const {goal,number,total,history}=state.match
    const box=el('board').querySelector('section')
    const sorted=state.players.slice().sort((a,b)=>b.points-a.points||b.progress-a.progress)
    const byId=new Map([...box.children].map(row=>[row.dataset.seat,row]))
    const rows=[]
    let rank=1
    for(const [i,p] of sorted.entries()){
      if(i&&p.points!==sorted[i-1].points)rank=i+1
      let row=byId.get(String(p.id))
      if(!row){
        row=document.createElement('button')
        row.dataset.seat=p.id
        row.innerHTML='<small></small><span class="head"></span><strong></strong><b></b><em></em><progress></progress><span class="location"></span>'
      }
      rows.push(row)
      const [rankLabel,icon,name,points,amount,meter,location]=row.children
      text(rankLabel,String(rank));text(name,p.name);text(points,p.points+' ★')
      location.hidden=!p.online||p.scene!=='level'||self()?.scene!=='map'
      text(location,location.hidden?'':place(p))
      icon.style.backgroundPositionY=(-p.skin*32)+'px'
      row.classList.toggle('mine',p.id===self()?.id)
      row.disabled=!watching||!p.online
      row.onclick=()=>send({type:'view',id:p.id})
      text(amount,p.online?progress(goal,p.progress):'Offline')
      meter.max=goals[goal].target;meter.value=p.progress
    }
    if(rows.length!==box.children.length||rows.some((row,i)=>row!==box.children[i]))
      reorder(box,rows,pane.classList.contains('animated'))
    const signature=[state.round,number,state.zone,state.exits].join('/')
    if(lastBrief===signature)return
    lastBrief=signature
    const [label,title,tip,area,count,head,list]=el('brief').children
    text(label,'Ziel '+number+' / '+total);text(title,goals[goal].title);text(tip,goals[goal].tip)
    text(area,zones[state.zone].name);text(count,state.exits+(state.exits===1?' Ausgang':' Ausgänge'))
    head.hidden=!history.length
    list.replaceChildren(...history.slice(-4).reverse().map(entry=>{
      const item=document.createElement('p'),winner=document.createElement('b')
      winner.textContent='★ '+entry.winners.map(id=>state.players.find(p=>p.id===id)?.name).join(' & ')
      item.append(winner,goals[entry.goal].title)
      return item
    }))
  }
  function scores(){
    if(el('scores').hidden||!state)return
    el('scores').querySelector('p').textContent=goals[state.match.goal].tip
    const rows=[...state.players].sort((a,b)=>b.points-a.points||b.progress-a.progress)
    const box=el('scores').querySelector('section')
    scoreRows(box,rows,watching,uid=>send({type:'view',id:uid}),(row,p)=>{
      if(!row.firstChild)row.innerHTML='<span></span><small></small><b></b>'
      row.classList.toggle('mine',p.id===self()?.id)
      row.title=p.name
      text(row.firstChild,p.name)
      text(row.children[1],p.online?place(p)+' · '+progress(state.match.goal,p.progress):'Offline')
      text(row.lastChild,p.points+' ★')
    })
    text(el('scores').querySelector(':scope > small'),state.exits+(state.exits===1?' Ausgang · ':' Ausgänge · ')+(watching?'Zum Zuschauen Namen wählen':'Ein Punkt pro gewonnenem Ziel'))
  }
  function toggleScores(){
    const hidden=el('scores').hidden=!el('scores').hidden
    el('points').setAttribute('aria-expanded',String(!hidden))
    if(state?.match.domination)territory.show(state,self(),watching)
    else scores()
    const focus=hidden?el('points'):el('scores').querySelector('button')
    focus.focus({preventScroll:true})
  }
  el('points').onclick=toggleScores
  el('scores').querySelector('button').onclick=toggleScores

  // Match the tile grid. The separate 3x plane is for labels and controls.
  const sprites=spriteLayer()
  let picture
  let visuals,viewer,scoreOwner,title,recovery,source
  const graphics=()=>watching?'ultra':profile()
  function display(pixels,seq,pose,compose,game){
    if(source!==game){source=game;recovery=recoveryMark()}
    const release=recovery(pose,seq,game.ram(),reduced())
    // The loading title is drawn in bright letters on black for one frame.
    // Keep its surrounding paper dark until the destination fades in.
    setLight(pose.mode===18?0:pose.light)
    // Switch the level frame while the image is dark, before fading back in.
    if(pose.mode===12||pose.mode===13)pane.classList.remove('inLevel')
    if(pose.mode===18||pose.mode===19)pane.classList.add('inLevel')
    if(compose){
      format(false)
      const setting=graphics()
      const raw=compose(rgba=>{
        const used=ghosts(pose,rgba,release,game.visibility())
        if(setting!=='original')visuals.mark(rgba,used)
        return used
      })
      if(setting==='ultra')title(ctx,pose,seq,reduced(),!el('earned').hidden)
      const data=visuals.draw(raw,pose,seq,state,game,setting)
      if(picture?.data.buffer!==data.buffer)picture=new ImageData(data,256,224)
      screen.putImageData(picture,0,0)
      el('snes').dataset.frame=seq
      // Rewriting hidden on every frame invalidates the cached CRT interface.
      if(!boot.hidden)boot.hidden=true
      return
    }
    const expanded=pixels.length===largeRGB.length,out=expanded?largeRGB:rgb
    format(expanded)
    for(let i=0;i<out.length;i++){
      const n=pixels[i]
      out[i]=0xff000000|(n&255)<<16|(n&65280)|(n>>16&255)
    }
    screen.putImageData(expanded?large:img,0,0)
    el('snes').dataset.frame=seq
    ghosts(pose,null,release)
    if(!boot.hidden)boot.hidden=true
  }
  const local=localPlay(send,display,play,message=>{text(boot,message);boot.hidden=false},wide)
  const timing=el('jpTiming'),optIn=timing.querySelector('input'),save=timing.querySelector('button')
  let nextReport=0
  function reportTiming(){
    const report=local.timing.report()
    save.disabled=!report.history.length
    text(timing.querySelector('output'),optIn.checked?report.text:'')
    nextReport=performance.now()+400
  }
  timing.ontoggle=reportTiming
  optIn.onchange=()=>{local.timing.enable(optIn.checked);reportTiming()}
  save.onclick=()=>{
    const blob=new Blob([JSON.stringify(local.timing.report())],{type:'application/json'})
    const link=document.createElement('a')
    link.download='jump-mania-latenz.json';link.href=URL.createObjectURL(blob)
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }

  function finishCue(status){
    if(!sound||ctxAudio?.state!=='running'||document.hidden||globalThis.LANcadeAudio?.effects===false)return
    const tone=ctxAudio.createOscillator(),gain=ctxAudio.createGain(),now=ctxAudio.currentTime
    tone.frequency.value=status==='tie'?410:880
    gain.gain.setValueAtTime(.035,now)
    gain.gain.exponentialRampToValueAtTime(.0001,now+(status==='tie'?.045:.11))
    tone.connect(gain).connect(ctxAudio.destination)
    tone.start(now);tone.stop(now+.12)
  }
  const territory=flags(local.travel,id=>send({type:'view',id}),toggleScores,key=>keys.label('jumpprixWorld',key),finishCue)
  let track,recordTrack
  function update(s,uid){
    const fresh=!state||s.round!==state.round
    state=s;id=uid;watching=!s.players.some(p=>p.id===uid)
    if(fresh){
      timing.hidden=watching
      timing.open=optIn.checked=false
      local.timing.enable(false)
      el('scores').querySelector('section').replaceChildren()
      const timer=el('objective').firstElementChild
      timer.querySelector('canvas')?.remove()
      delete timer.dataset.discipline
      visuals=remaster();title=courseTitle();source=null
      pane.dataset.graphics=graphics()
      pane.classList.toggle('animated',graphics()!=='original'&&!reduced())
      setLight(15)
      pane.classList.remove('inLevel')
      track=motion()
      recordTrack=motion()
      territory.reset()
      pane.classList.toggle('domination',!!s.match.domination)
      const board=el('board')
      board.querySelector('section').replaceChildren()
      text(el('leftWing').firstElementChild,s.match.domination?'Schnellreise':'Rangliste')
      text(el('rightWing').firstElementChild,s.match.domination?'Spielstand':'Mission')
      if(s.match.domination)el('brief').append(board)
      else el('leftWing').append(board)
      pane.classList.remove('rush')
      current++;shown=0;lastGoal=s.match.number;pending=null
      el('scores').hidden=el('earned').hidden=true
      el('points').setAttribute('aria-expanded','false')
      boot.hidden=false;text(boot,'Weltkarte wird geladen …')
      format(false);lastBrief=null
      el('wide').hidden=!widescreenEnabled||watching
      el('snes').dataset.engine=watching?'viewer':'wasm'
      screen.clearRect(0,0,256,224);ctx.clearRect(0,0,ctx.canvas.width,672)
    }
    track.push(s,performance.now())
    if(!watching)local.update(s,self())
    if(!el('scores').hidden&&timing.open&&performance.now()>=nextReport)reportTiming()
    pane.hidden=false
    const {goal,number,total,history}=s.match,p=self(),g=goals[goal]
    score(p?.points||0,!fresh&&p?.id===scoreOwner&&pane.classList.contains('animated'))
    scoreOwner=p?.id
    if(pane.classList.contains('animated')){
      // Low frequency glints in the side paper and the remaining time bar.
      const phase=Math.floor(s.t/6)%44
      if(pane.dataset.phase!==String(phase)){
        pane.dataset.phase=phase
        pane.style.setProperty('--glint',Math.min(110,phase*5-5)+'%')
        pane.style.setProperty('--paperAlpha',String(.94+.06*Math.cos(phase*Math.PI/22)))
      }
    }
    if(s.match.domination){
      const ghost=p?.ghost
      recordTrack.push({round:s.round,t:s.t,players:ghost?[{...ghost,id:'record',scene:'level',level:p.level,online:true}]:[]},performance.now())
      territory.show(s,p,watching)
      return
    }
    el('board').firstElementChild.textContent='Rangliste'
    const row=el('objective').firstElementChild
    text(row.children[0],watching?(p?.name||'Gast'):'Ziel '+number+'/'+total)
    text(row.children[1],g.title)
    text(row.children[2],progress(goal,p?.progress||0))
    const meter=el('objective').lastElementChild
    meter.max=g.target;meter.value=p?.progress||0
    if(number!==lastGoal){
      lastGoal=number
      const names=history.at(-1).winners.map(uid=>s.players.find(p=>p.id===uid)?.name)
      text(el('earned'),names.join(' & ')+'  +1 ★')
      clearTimeout(notice);el('earned').hidden=false
      notice=setTimeout(()=>{el('earned').hidden=true},2250)
    }
    scores();rails()
  }

  function ghosts(pose,rgba,release,visibility){
    sprites.begin(rgba)
    ctx.clearRect(0,0,ctx.canvas.width,672)
    const owner=self()
    if(!owner)return false
    const me=pose||owner
    const map=me.scene==='map'
    if(map||me.scene==='level')pane.classList.toggle('inLevel',!map)
    if(!map&&me.scene!=='level')return false
    const labels=[],placed=[]
    const {runners,pins}=groups(state.players,owner,me,track,performance.now())
    if(!map&&owner.ghost?.room===me.room&&owner.level===me.level){
      const ghost=recordTrack.sample({...owner.ghost,id:'record',scene:'level'},performance.now())
      runners.unshift({p:{...ghost,name:'Rekord',record:true},count:1})
    }
    const shift=me.origin??(ctx.canvas.width/3-256)/2
    const ownX=me.x-me.cx+(map?0:8)+shift,ownY=footY(me)-me.cy
    const protect=(x,y,w,h)=>placed.push({left:x*3,top:(y-h)*3,width:w*3,height:h*3})
    protect(ownX,ownY+2,map?22:36,map?28:52)
    ctx.save()
    if(map&&state.match.domination)sprites.territories(ctx,state,me,placed)
    ctx.beginPath()
    const {left:l,top:t,right:r,bottom:b}=mapWindow
    if(map)ctx.rect(l*3,t*3,(r-l)*3,(b-t)*3)
    else ctx.rect(0,120,ctx.canvas.width,552)
    ctx.clip()
    for(const {p,count} of runners){
      const x=p.x-me.cx+(map?0:8)+shift,y=footY(p)-me.cy
      if(x< -12||x>ctx.canvas.width/3+12||y<0||y>256)continue
      const distance=Math.hypot(me.x-p.x,(ownY-y)*.65)
      const opacity=(map?.93:Math.min(1,Math.max(0,(distance-15)/18))*(p.record?.64:p.difficulty==null?.43:.31))*((globalThis.lcPersonal?.opacity??95)/95)
      if(!opacity)continue
      const center=map?x+(ownX<(l+r)/2?17:-17)*Math.max(0,1-distance/18):x
      const blink=!p.stun?1:reduced() ? .65:state.t&4 ? .25:1
      sprites.actor(ctx,p,map,state.t,center,y,opacity*blink)
      const height=map?22:(p.power?29:22)+(p.mounted?10:0)
      protect(center,y,map?16:26,height)
      const name=map?p.name+(count>1?' +'+(count-1):''):count>1?'×'+count:p.difficulty==null?p.name:''
      if(globalThis.lcPersonal?.names!==false&&name&&(map?p.action<200||!p.action:distance>36))labels.push({name,center:center*3,y:(y-height)*3-32})
    }
    if(map){
      if(globalThis.lcPersonal?.names!==false)drawPins(ctx,pins,me,placed)
    }else if(me.stun){
      const x=Math.max(24,Math.min(ctx.canvas.width-24,Math.round(ownX*3)))
      const y=Math.max(120,Math.min(636,Math.round((ownY-20)*3)-36))
      sign(ctx,x,y,48,36)
      pixelLine(ctx,String(Math.ceil(me.stun/60)),x,y+8,48,'#ffe840')
      ctx.fillStyle='#ff8040'
      ctx.fillRect(x-15,y+25,Math.ceil(me.stun/6),3)
      placed.push({left:x,top:y,width:48,height:36})
    }else if(release){
      const x=Math.round(ownX)*3,y=Math.round(ownY)*3
      ctx.save()
      ctx.globalAlpha=release
      ctx.fillStyle='#080810'
      ctx.fillRect(x-21,y,42,9)
      ctx.fillStyle='#83f5c5'
      ctx.fillRect(x-18,y+3,36,3)
      ctx.restore()
    }
    for(const label of labels){
      const width=Math.min(216,lineWidth(label.name))
      const left=Math.max((map?l*3:0)+width/2,Math.min((map?r*3:ctx.canvas.width)-width/2,label.center))
      const top=Math.round(label.y)
      if(top<(map?t*3:122)||top>(map?b*3-28:640)||placed.some(p=>Math.abs(p.left-left)<(width+p.width)/2+2&&
        top+29>p.top&&top<p.top+p.height+2))continue
      if(!map&&labelCoversActor(visibility,left,top,width))continue
      placed.push({width,left,top,height:27})
      sign(ctx,left,top,width,28)
      pixelLine(ctx,label.name,left,top+7,width,map?'#ffe840':'#fff')
    }
    ctx.restore()
    return sprites.active()
  }

  async function decode(){
    working=true
    while(pending){
      const {data,t,epoch}=pending;pending=null
      const h=new Uint16Array(data,0,8)
      let payload=new Uint8Array(data,16+h[5])
      if(h[6])try{
        const stream=new Blob([payload]).stream().pipeThrough(new DecompressionStream('deflate'))
        payload=new Uint8Array(await new Response(stream).arrayBuffer())
      }catch{
        if(current===epoch)send({type:'viewerFormat',raw:true})
        continue
      }
      try{
        if(!state||current!==epoch||shown>=t)continue
        viewer??=streamCodec(tileIndex).viewer()
        const seq=viewer.read(payload)
        display(null,seq,framePose(viewer),viewer.compose,viewer)
        shown=t
      }catch(error){
        console.error(error)
      }
    }
    working=false
  }
  function frame(data){
    if(!state||data.byteLength<16)return
    const [round,t]=new Uint32Array(data,0,2)
    if(round===tag)return local.load(data)
    if(round!==state.round||document.hidden)return
    const header=new Uint16Array(data,0,8)
    if(!watching||header[5]%4||16+header[5]>=data.byteLength)return
    audio(data,header)
    pending={data,t,epoch:current}
    if(!working)decode()
  }

  function sendPad(){
    let mask=gamepad
    for(const m of down.values())mask|=m
    if((mask&48)===48)mask&=~48
    if((mask&192)===192)mask&=~192
    if(!state||watching||lastMask===mask)return
    lastMask=mask
    local.pad(mask)
  }
  let prevRetreat=false
  function clear(){down.clear();gamepad=0;prevPad=prevRetreat=false;sendPad()}
  function close(){
    sprites.begin(null);picture=viewer=visuals=source=null
    local.close();clear();state=null;current++;pending=null;pane.hidden=true
    clearTimeout(notice);nextAudio=0;ctxAudio?.suspend().catch(()=>{})
  }
  function key(e,pressed){
    // Release what actually went down, even after a modifier or binding change.
    if(!pressed){
      if(down.delete(e.code))sendPad()
      return
    }
    if(!state||e.ctrlKey||e.altKey||e.metaKey)return
    if(!el('scores').hidden){
      if(e.code==='Escape'){e.preventDefault();return toggleScores()}
      if(el('scores').contains(e.target)&&['Tab','Enter','Space'].includes(e.code))return
    }
    const action=keys.action(watching?'jumpprixWatch':'jumpprixWorld',e.code)
    if(!action)return
    e.preventDefault()
    if(!e.repeat){
      wake()
      if(action==='ranks')return toggleScores()
      if(watching)return cycle(action)
      if(action==='retreat')return local.retreat()
      if(buttons.includes(action))down.set(e.code,bit(action))
    }
    sendPad()
  }
  function cycle(action){
    if(action!=='left'&&action!=='right')return
    const list=state.players.filter(p=>p.online)
    if(!list.length)return
    const i=list.findIndex(p=>p.id===selected)
    send({type:'view',id:list[(i+list.length+(action==='left'?-1:1))%list.length].id})
  }
  let watchPad=new Set()
  function poll(layout,watchLayout){
    if(!state||document.hidden)return
    let dev
    try{if(document.hasFocus()&&!parent.document.querySelector('dialog[open]'))dev=Array.from(navigator.getGamepads?.()||[]).find(Boolean)}catch{}
    if(watching){
      const active=new Set()
      if(dev)for(const [action,codes] of Object.entries(watchLayout||{})){
        if(!codes.some(n=>n<32?dev.buttons[n]?.pressed:(dev.axes[(n-32)>>1]||0)*(n%2?1:-1)>.45))continue
        active.add(action)
        if(!watchPad.has(action))action==='ranks'?toggleScores():cycle(action)
      }
      watchPad=active
      return
    }
    let next=0,ranks=false,retreat=false
    if(dev)for(const [action,codes] of Object.entries(layout||{})){
      if(!codes.some(n=>n<32?dev.buttons[n]?.pressed:(dev.axes[(n-32)>>1]||0)*(n%2?1:-1)>.45))continue
      if(action==='ranks')ranks=true
      else if(action==='retreat')retreat=true
      else if(buttons.includes(action))next|=bit(action)
    }
    if(ranks&&!prevPad)toggleScores()
    if(retreat&&!prevRetreat)local.retreat()
    prevRetreat=retreat
    prevPad=ranks
    if(next!==gamepad){gamepad=next;sendPad()}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()})
  function view(uid){
    if(selected===uid)return
    selected=uid;current++;shown=0;pending=source=null
    visuals=remaster();title=courseTitle();recordTrack=motion()
  }
  return {update,frame,close,clear,key,poll,tick:local.tick,wake,setSound,raw,view}
}
