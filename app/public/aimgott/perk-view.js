import { ITEMS,MODES,description,effect,itemDetails,pools } from './perks.js'
import { customRules } from './custom.js'

const el=id=>document.getElementById(id)
function guide(mode,custom){
  const body=el('guideItems').tBodies[0]
  const active=new Set(mode==='classic'?[]:Object.values(pools(mode,custom)).flat())
  body.replaceChildren()
  for(const [kind,item] of Object.entries(ITEMS)){
    const row=body.insertRow(),icon=row.insertCell(),title=row.insertCell(),hint=row.insertCell()
    const {type,duration,info}=itemDetails(kind,mode,custom)
    row.dataset.kind=kind
    row.dataset.active=String(active.has(kind))
    icon.textContent=item.symbol
    icon.style.color=item.color
    const category=document.createElement('b'),time=document.createElement('small')
    category.textContent=type
    category.dataset.type=type
    time.textContent=duration
    title.append(item.name,category,time)
    hint.textContent=info
    if(!active.has(kind)){
      const off=document.createElement('small')
      off.textContent='Inaktiv'
      hint.append(off)
    }
  }
}
export function modeControls(send){
  const rules=customRules(send)
  el('openRules').dataset.tip=MODES.custom.info
  const buttons=Object.entries(MODES).filter(([mode])=>mode!=='custom').map(([mode,info])=>{
    const button=document.createElement('button')
    button.textContent=info.name
    button.title=info.info
    button.dataset.mode=mode
    button.disabled=true
    button.onclick=()=>send({type:'mode',mode})
    el('openRules').before(button)
    return button
  })
  let last
  return {
    rules,
    next(mode){
      const index=buttons.findIndex(b=>b.dataset.mode===mode)
      buttons[(index+1)%buttons.length].click()
    },
    show(mode,host,custom){
      rules.show(mode,host,custom)
      for(const b of buttons){
        b.disabled=!host
        b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
      }
      const key=mode+JSON.stringify(custom)
      if(key===last)return
      last=key
      guide(mode,custom)
      const classic=mode==='classic'
      el('modeInfo').textContent=MODES[mode].info
      el('ruleTitle').textContent=classic?'Erster Treffer, ein Kill':'Zusatzscheiben treffen'
      el('ruleText').textContent=classic?'Triff die rote Scheibe vor den anderen. Am Ende zählen alle Kills.':
        'Triff die rote Scheibe mit dem weißen Punkt. Triff farbige Scheiben für Extras, meide den Totenkopf. Nach jeder Runde kommt ein neuer Scheibentyp dazu.'
      el('ruleLimit').textContent=classic?'3 Kills':'5 Punkte'
      if(custom){
        const count=custom.enabled.length
        const points=custom.goal+(custom.goal===1?' Punkt':' Punkte')
        el('modeInfo').textContent=points+' pro Runde · '+count+' von '+Object.keys(ITEMS).length+' Extras aktiv'
        el('ruleLimit').textContent=points
        el('ruleTitle').textContent=count?'Eigene Regeln':'Nur rote Scheiben'
        el('ruleText').textContent='Triff die rote Scheibe mit dem weißen Punkt. '+(count?'Es gelten nur die ausgewählten Extras. ':'')+'Am Ende zählen alle Punkte.'
      }
    }
  }
}

export function announceUnlock(box,kind,mode,custom){
  const item=ITEMS[kind]
  const title=document.createElement('strong'),text=document.createElement('p')
  title.className='unlock'
  title.style.setProperty('--item',item.color)
  title.textContent='Ab sofort mit '+item.name
  text.className='explain'
  text.textContent=item.symbol+'  '+description(kind,mode,custom)
  box.append(title,text)
}

const messages={
  eagle:'Deine rote Scheibe ist 30 % größer.',
  magnet:'Dein Fadenkreuz zieht zum Ziel.',
  wall:'Du siehst die Kontur 0,5 s früher.',
  smoke:'Rauch versperrt dir die Sicht.',
  flash:'Der Lichtschleier klingt langsam ab.',
  sway:'Deine Sicht schwankt. Das Fadenkreuz bleibt ruhig.'
}
const categories={buff:'Power-up',debuff:'Sabotage',attack:'Für Gegner'}

export function playerName(player){
  const name=document.createElement('bdi')
  name.translate=false
  name.textContent=player.name
  name.style.color=player.ink??player.color
  return name
}

// Use the server clock for both the countdown and progress bar.
// A later hit must not dismiss an active notification.
export function effectTimers(player,{players,now},point){
  let attack,latest,category,source,token
  if(player)for(const other of players){
    const status=other.debuff
    if(other!==player&&!other.dnf&&status?.sourceId===player.id&&status.until>now&&
       (!attack||status.start>attack.start))attack=status
  }
  const statuses=[player?.buff,player?.otherBuffs?.[0],player?.otherBuffs?.[1],player?.debuff,attack]
  const slots=el('effects').children
  for(const [index,status] of statuses.entries()){
    const node=slots[index],key=node.dataset.type??node.id
    if(!status||status.until<=now||status.start>now){
      if(!node.hidden)node.hidden=true
      continue
    }
    const owner=key==='buff'?null:players.find(p=>p.id===status.sourceId)
    const identity=key+':'+status.kind+':'+status.start+':'+(owner?.id??'')+':'+(owner?.name??'')
    if(!latest||status.start>latest.start){latest=status;category=key;source=owner;token=identity}
    if(node.hidden||node.dataset.token!==identity){
      const item=ITEMS[status.kind]
      node.dataset.kind=status.kind
      node.dataset.token=identity
      node.firstElementChild.textContent=key==='attack'?'↗':item.symbol
      const label=node.querySelector('span')
      label.textContent=item.name
      if(owner&&key==='debuff')label.append(playerName(owner))
      node.hidden=false
    }
    const left=status.until-now
    const value='bis Rundenende'
    if(node.lastElementChild.textContent!==value)node.lastElementChild.textContent=value
    node.style.setProperty('--left',Math.ceil(left*100/(status.until-status.start))+'%')
  }
  const box=el('activation')
  if(!latest||now-latest.start>=1900){
    if(!box.hidden)box.hidden=true
    return
  }
  if(box.hidden||box.dataset.token!==token){
    const item=ITEMS[latest.kind]
    box.dataset.token=token
    box.dataset.effect=category
    box.querySelector('b').textContent=item.symbol
    const heading=box.querySelector('small')
    if(source)heading.replaceChildren('Sabotage von ',playerName(source))
    else heading.textContent=categories[category]
    box.querySelector('strong').textContent=item.name
    box.querySelector('p').textContent=category==='attack'?item.info:messages[latest.kind]
    box.classList.toggle('above',!!point&&point.dy>18&&Math.abs(point.dx)<205)
    box.hidden=false
  }
  box.style.opacity=Math.min(1,(latest.until-now)/180,(1900-now+latest.start)/220)
}

// Gentle angular correction only while already aiming near a live red plate.
export function assist(view,target,dt){
  const x=(target.x-.5)*2,y=(target.y-.5)*1.125
  const dx=Math.atan(x)-view.yaw,dy=Math.atan2(y,Math.hypot(1,x))-view.pitch
  const distance=Math.hypot(dx,dy)
  const reach=Math.min(.13,Math.max(.034,2/target.depth))
  if(distance>=reach)return
  const factor=(1-Math.exp(-dt*5))*(1-distance/reach)
  view.yaw+=dx*factor
  view.pitch+=dy*factor
}

function puff(color){
  const image=document.createElement('canvas')
  image.width=image.height=256
  const c=image.getContext('2d')
  const cloud=c.createRadialGradient(128,128,0,128,128,128)
  cloud.addColorStop(0,color)
  cloud.addColorStop(1,'#57637200')
  c.fillStyle=cloud
  c.fillRect(0,0,256,256)
  return image
}
let clouds,smokeLayer
export function vision(c,w,h,player,now){
  const status=player?.debuff
  if(!status||status.until<=now)return
  const age=now-status.start,remaining=status.until-now
  if(effect(player,'flash',now)){
    // Keep the same loss of visibility without the bright full-screen flash.
    const veil=globalThis.LANcadeMotion?.matches?'rgba(40,48,66,':'rgba(255,244,208,'
    c.fillStyle=veil+((.25+.66*Math.exp(-age/2000))*Math.min(1,age/120,remaining/1400))+')'
    c.fillRect(0,0,w,h)
  }
  if(effect(player,'smoke',now)){
    clouds??=[puff('#9ca8b7dd'),puff('#606d7ce6')]
    // Apply the 15% reduction once to the whole plume, including overlaps.
    smokeLayer??=document.createElement('canvas').getContext('2d')
    const scale=Math.min(1,768/Math.max(w,h))
    const sw=Math.ceil(w*scale),sh=Math.ceil(h*scale)
    if(smokeLayer.canvas.width!==sw)smokeLayer.canvas.width=sw
    if(smokeLayer.canvas.height!==sh)smokeLayer.canvas.height=sh
    smokeLayer.setTransform(sw/w,0,0,sh/h,0,0)
    smokeLayer.clearRect(0,0,w,h)
    const radius=Math.max(w,h)*.43
    smokeLayer.globalAlpha=Math.min(.78,age/330,remaining/850)
    for(let i=0;i<14;i++){
      const x=w*(.5+.49*Math.sin(i*2.39+age*.00044)),y=h*(.55+.41*Math.cos(i*4.11+age*.00068))
      smokeLayer.drawImage(clouds[i%2],x-radius,y-radius,2*radius,2*radius)
    }
    c.save()
    c.globalAlpha=.85
    c.drawImage(smokeLayer.canvas,0,0,w,h)
    c.restore()
  }
}

export function itemLabel(c,kind,x,y,r,w,h){
  const item=ITEMS[kind]
  c.save()
  c.font='700 '+(w<600?13:16)+'px "Barlow Condensed",sans-serif'
  const width=Math.ceil(c.measureText(item.name).width)+18
  const left=Math.max(2,Math.min(w-width-2,x-width/2))
  const top=y-r<28?y+r+6:y-r-27
  c.fillStyle='#071223ed'
  c.beginPath();c.roundRect(left,top,width,22,5);c.fill()
  c.fillStyle=item.color;c.textAlign='center';c.textBaseline='middle'
  c.fillText(item.name,left+width/2,top+11)
  c.restore()
}
