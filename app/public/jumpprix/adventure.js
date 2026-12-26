import {zones} from './zones.js'
import {customCape} from './characters.js'
import {localPlay} from './local.js'
import {tag} from './machine.js'
import {goals,place,progress} from './goals.js'
import {motion,groups,drawPins,footY,sign,lineWidth,pixelLine} from './echoes.js'
import {flags,drawTerritories} from './flags.js'
import {scene} from './scene.js'

const widescreenEnabled=false
const buttons=['jump','use','select','start','up','down','left','right','spin','run','l','r']
const bit=k=>1<<buttons.indexOf(k)
const el=id=>document.getElementById(id)
const text=(node,value)=>{if(node.textContent!==value)node.textContent=value}
const finale=new Image()
finale.src='./ending.png'
const atlas=new Image(),fire=new Image(),items=new Image(),flight=new Image()
const moves=new Image(),capes=new Image()
capes.src='./capes.png'
moves.src='./moves.png'
atlas.src='./native.png';fire.src='./fire.png';items.src='./items.png';flight.src='./flight.png'
const palette=new Uint32Array(65536)
for(let i=0;i<65536;i++){
  const r=i>>11,g=i>>5&63,b=i&31
  palette[i]=0xff000000|((b<<3|b>>2)<<16)|((g<<2|g>>4)<<8)|(r<<3|r>>2)
}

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
      <div id="boot">Weltkarte wird geladen …</div>
      <div id="earned" role="status" hidden></div>
    </div>
    <div class="wing" id="rightWing">
    <h2 class="cap">Spielstand</h2>
    <aside class="rail" id="brief">
      <small></small><h2></h2><p></p><strong></strong><div></div>
      <h3>Zuletzt gewonnen</h3><section></section>
    </aside></div></div>
    <aside id="scores" hidden><div><strong>Punktestand</strong><button aria-label="Schließen">×</button></div><p></p><section></section><small></small></aside>`
  el('stage').append(pane)
  scene(pane)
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
    if(!sound||!pcm.length||ctxAudio?.state!=='running'||document.hidden)return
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
    let rank=1
    for(const [i,p] of sorted.entries()){
      if(i&&p.points!==sorted[i-1].points)rank=i+1
      let row=box.children[i]
      if(!row){
        row=document.createElement('button')
        row.innerHTML='<small></small><span class="head"></span><strong></strong><b></b><em></em><progress></progress><span class="location"></span>'
        box.append(row)
      }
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
    while(box.children.length>sorted.length)box.lastChild.remove()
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
    for(const [i,p] of rows.entries()){
      let row=box.children[i]
      if(!row){
        row=document.createElement('button');row.innerHTML='<span></span><small></small><b></b>'
        box.append(row)
      }
      row.classList.toggle('mine',p.id===self()?.id)
      row.disabled=!watching||!p.online
      row.onclick=()=>send({type:'view',id:p.id})
      text(row.firstChild,p.name)
      text(row.children[1],p.online?place(p)+' · '+progress(state.match.goal,p.progress):'Offline')
      text(row.lastChild,p.points+' ★')
    }
    while(box.children.length>rows.length)box.lastChild.remove()
    text(el('scores').querySelector(':scope > small'),state.exits+(state.exits===1?' Ausgang · ':' Ausgänge · ')+(watching?'Zum Zuschauen Namen wählen':'Ein Punkt pro gewonnenem Ziel'))
  }
  function toggleScores(){
    const hidden=el('scores').hidden=!el('scores').hidden
    el('points').setAttribute('aria-expanded',String(!hidden))
    if(state?.match.domination)territory.show(state,self(),watching)
    else scores()
  }
  el('points').onclick=toggleScores
  el('scores').querySelector('button').onclick=toggleScores

  const local=localPlay(send,(pixels,seq,pose)=>{
    const expanded=pixels.length===largeRGB.length,out=expanded?largeRGB:rgb
    format(expanded)
    for(let i=0;i<out.length;i++){
      const n=pixels[i]
      out[i]=0xff000000|(n&255)<<16|(n&65280)|(n>>16&255)
    }
    screen.putImageData(expanded?large:img,0,0)
    el('snes').dataset.frame=seq
    ghosts(pose);el('boot').hidden=true
  },play,message=>{text(el('boot'),message);el('boot').hidden=false},wide)

  const territory=flags(local.travel,id=>send({type:'view',id}),toggleScores,()=>keys.label('jumpprixWorld','retreat'))
  let track,recordTrack
  function update(s,uid){
    const fresh=!state||s.round!==state.round
    state=s;id=uid;watching=!s.players.some(p=>p.id===uid)
    if(fresh){
      track=motion()
      recordTrack=motion()
      territory.reset()
      pane.classList.toggle('domination',!!s.match.domination)
      const board=el('board')
      text(el('leftWing').firstElementChild,s.match.domination?'Schnellreise':'Rangliste')
      text(el('rightWing').firstElementChild,s.match.domination?'Spielstand':'Mission')
      if(s.match.domination)el('brief').append(board)
      else el('leftWing').append(board)
      pane.classList.remove('rush')
      current++;shown=0;lastGoal=s.match.number;pending=null
      el('scores').hidden=el('earned').hidden=true
      el('points').setAttribute('aria-expanded','false')
      el('boot').hidden=false;text(el('boot'),'Weltkarte wird geladen …')
      format(false);lastBrief=null
      el('wide').hidden=!widescreenEnabled||watching
      el('snes').dataset.engine=watching?'viewer':'wasm'
      screen.clearRect(0,0,256,224);ctx.clearRect(0,0,ctx.canvas.width,672)
    }
    track.push(s,performance.now())
    if(!watching)local.update(s,self())
    pane.hidden=false
    const {goal,number,total,history}=s.match,p=self(),g=goals[goal]
    text(el('points').firstElementChild,String(p?.points||0))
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

  function ghosts(pose){
    ctx.clearRect(0,0,ctx.canvas.width,672)
    const owner=self()
    if(!owner||!atlas.naturalWidth)return
    const me=pose||owner
    const map=me.scene==='map'
    if(map||me.scene==='level')pane.classList.toggle('inLevel',!map)
    if(!map&&me.scene!=='level')return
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
    if(map&&state.match.domination)drawTerritories(ctx,state,me,placed)
    if(!map){
      ctx.beginPath();ctx.rect(0,120,ctx.canvas.width,552);ctx.clip()
    }
    for(const {p,count} of runners){
      const x=p.x-me.cx+(map?0:8)+shift,y=footY(p)-me.cy
      if(x< -12||x>ctx.canvas.width/3+12||y<0||y>256)continue
      const distance=Math.hypot(me.x-p.x,(ownY-y)*.65)
      const opacity=map?.93:Math.min(1,Math.max(0,(distance-15)/18))*(p.record?.64:p.difficulty==null?.43:.31)
      if(!opacity)continue
      const center=map?x+(ownX<220?17:-17)*Math.max(0,1-distance/18):x
      // The verifier reports the same atlas cell used by the local PPU.
      const cell=(p.action||0)-1
      const drawY=p.mounted&&!map?-10:0
      ctx.save()
      ctx.translate(Math.round(center*3),Math.round(y*3));ctx.scale(p.right?-3:3,3)
      ctx.globalAlpha=p.stun&&(state.t&4)?opacity*.25:opacity
      if(p.record)ctx.filter='sepia(1) saturate(4) brightness(1.25)'
      const big=!map&&!!p.power,flame=big&&p.power===3&&fire.naturalWidth
      const stride=Math.min(p.step,big?2:1)
      const frame=map?0:p.mounted?p.tongue?20:18:p.air?p.falling?12:11:stride
      if(!map&&p.mounted&&items.naturalWidth)ctx.drawImage(items,(p.tongue?6:stride)*32,32,32,32,-16,-32,32,32)
      if(map&&p.action>=120&&p.action<186){
        // Same crop and wake phase as the other player's overworld sprite.
        const cut=(p.action-120)>>1,wideWake=p.action&1
        ctx.drawImage(atlas,0,p.skin*64,32,cut,-16,-cut-3,32,cut)
        ctx.fillStyle='#fff'
        ctx.fillRect(-7,-3,14,1)
        ctx.fillRect(-5,-2,10,1)
        ctx.fillRect(-7-wideWake,-1,2,1);ctx.fillRect(5+wideWake,-1,2,1)
        ctx.fillRect(-3,wideWake,6,1)
      }else if(map){
        const pose=cell===1?1:0,size=p.action>=200?p.action-200:32
        if(size)ctx.drawImage(atlas,pose*32,p.skin*64,32,32,-size/2,-size-(p.skin===9&&pose?1:0),size,size)
      }else if(!map&&cell>=65&&cell<71&&flight.naturalWidth){
        ctx.drawImage(flight,(cell-65)*48,p.skin*48,48,48,-24,-40,48,48)
      }else if(!map&&cell<0&&p.power===2&&p.flight>=1&&p.flight<=6&&flight.naturalWidth){
        ctx.drawImage(flight,(p.flight-1)*48,p.skin*48,48,48,-24,-40,48,48)
      }else{
        if(!map&&p.power===2&&items.naturalWidth){
          ctx.save();ctx.scale(-1,1)
          const custom=customCape(p.skin)&&capes.naturalWidth
          ctx.drawImage(custom?capes:items,(p.air?7+(state.t>>2)%4:0)*32,custom?p.skin*32:64,32,32,p.skin===12?-26:-24,drawY-(p.air?51:36),32,32)
          ctx.restore()
        }
        if(!map&&cell>=101&&cell<108&&finale.naturalWidth){
          ctx.drawImage(finale,(cell-101)*32,p.skin*32,32,32,-16,-32,32,32)
        }else if(!map&&cell>=0&&cell<42){
          ctx.drawImage(atlas,cell%21*32,(2*p.skin+Math.floor(cell/21))*32,32,32,-16,-32+drawY,32,32)
        }else if(!map&&cell>=42&&cell<65&&fire.naturalWidth){
          ctx.drawImage(fire,(cell-42)*32,p.skin*32,32,32,-16,-32+drawY,32,32)
        }else if(!map&&p.skin>=2&&cell>=71&&cell<95&&moves.naturalWidth){
          ctx.drawImage(moves,(cell-71)%8*32,(3*p.skin+Math.floor((cell-71)/8))*32,32,32,-16,-32+drawY,32,32)
        }else ctx.drawImage(flame?fire:atlas,frame*32,32*(flame?p.skin:2*p.skin+Number(big)),32,32,-16,-32+drawY,32,32)
      }
      ctx.restore()
      const height=map?22:(big?29:22)-drawY
      protect(center,y,map?16:26,height)
      const name=map?p.name+(count>1?' +'+(count-1):''):count>1?'×'+count:p.difficulty==null?p.name:''
      if(name&&(map||distance>36))labels.push({name,center:center*3,y:(y-height)*3-32})
    }
    if(map){
      drawPins(ctx,pins,me,placed)
    }else if(me.stun){
      const x=Math.max(24,Math.min(ctx.canvas.width-24,Math.round(ownX*3)))
      const y=Math.max(120,Math.min(636,Math.round((ownY-20)*3)-36))
      sign(ctx,x,y,48,36)
      pixelLine(ctx,String(Math.ceil(me.stun/60)),x,y+8,48,'#ffe840')
      ctx.fillStyle='#ff8040'
      ctx.fillRect(x-15,y+25,Math.ceil(me.stun/6),3)
      placed.push({left:x,top:y,width:48,height:36})
    }
    for(const label of labels){
      const width=Math.min(216,lineWidth(label.name))
      const left=Math.max(width/2,Math.min(ctx.canvas.width-width/2,label.center))
      const top=Math.round(label.y)
      if(top<(map?90:122)||top>640||placed.some(p=>Math.abs(p.left-left)<(width+p.width)/2+2&&
        top+29>p.top&&top<p.top+p.height+2))continue
      placed.push({width,left,top,height:27})
      sign(ctx,left,top,width,28)
      pixelLine(ctx,label.name,left,top+7,width,map?'#ffe840':'#fff')
    }
    ctx.restore()
  }

  async function decode(){
    working=true
    while(pending){
      const {data,t,epoch}=pending;pending=null
      try{
        const h=new Uint16Array(data,0,8),payload=new Uint8Array(data,16+h[5])
        const buffer=h[6]?await new Response(new Blob([payload]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer():data
        if(!state||current!==epoch||shown>=t)continue
        const src=new Uint16Array(buffer,h[6]?0:payload.byteOffset)
        if(src.length!==rgb.length)throw Error('SNES frame')
        for(let i=0;i<src.length;i++)rgb[i]=palette[src[i]]
        screen.putImageData(img,0,0);shown=t
        ghosts();el('boot').hidden=true
      }catch{send({type:'viewerFormat',raw:true})}
    }
    working=false
  }
  function frame(data){
    if(!state||data.byteLength<16)return
    const [round,t]=new Uint32Array(data,0,2)
    if(round===tag)return local.load(data)
    if(round!==state.round||document.hidden)return
    audio(data,new Uint16Array(data,0,8))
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
    local.close();clear();state=null;current++;pending=null;pane.hidden=true
    clearTimeout(notice);nextAudio=0;ctxAudio?.suspend().catch(()=>{})
  }
  function key(e,pressed){
    if(!state||e.ctrlKey||e.altKey||e.metaKey)return
    const action=keys.action(watching?'jumpprixWatch':'jumpprixWorld',e.code)
    if(!action)return
    e.preventDefault()
    if(pressed&&!e.repeat){
      wake()
      if(action==='ranks')return toggleScores()
      if(watching)return cycle(action)
      if(action==='retreat')return local.retreat()
      if(buttons.includes(action))down.set(e.code,bit(action))
    }else if(!pressed)down.delete(e.code)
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
  return {update,frame,close,clear,key,poll,tick:local.tick,wake,setSound,raw,view:uid=>{selected=uid}}
}
