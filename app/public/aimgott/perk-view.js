import { ATTACKS,ITEMS,MODES,description,effect } from './perks.js'
import { customRules } from './custom.js'

const el=id=>document.getElementById(id)
export function modeControls(send){
  const rules=customRules(send)
  const buttons=Object.entries(MODES).map(([mode,info])=>{
    const button=document.createElement('button')
    button.textContent=info.name
    button.title=info.info
    button.dataset.mode=mode
    button.disabled=true
    button.onclick=()=>send({type:'mode',mode})
    el('modeChoices').append(button)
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
      rules.show(custom,host)
      for(const b of buttons){
        b.disabled=!host
        b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
      }
      if(mode===last&&!custom)return
      last=mode
      const classic=mode==='classic'
      el('modeInfo').textContent=MODES[mode].info
      el('ruleTitle').textContent=classic?'Erster Treffer, ein Kill':'Zusatzscheiben treffen'
      el('ruleText').textContent=classic?'Triff die rote Scheibe vor den anderen. Am Ende zählen alle Kills.':
        'Triff die rote Scheibe mit dem weißen Punkt. Triff farbige Scheiben für Extras, meide den Totenkopf. Nach jeder Runde kommt ein neuer Scheibentyp dazu.'
      el('ruleLimit').textContent=classic?'3 Kills':'5 Punkte'
      const guide=el('guideItems')
      if(custom){
        const count=custom.enabled.length
        const points=custom.goal+(custom.goal===1?' Punkt':' Punkte')
        el('modeInfo').textContent=points+' pro Runde · '+count+' von '+Object.keys(ITEMS).length+' Extras aktiv'
        el('ruleLimit').textContent=points
        el('ruleTitle').textContent=count?'Eigene Regeln':'Nur rote Scheiben'
        el('ruleText').textContent='Triff die rote Scheibe mit dem weißen Punkt. '+(count?'Es gelten nur die ausgewählten Extras. ':'')+'Am Ende zählen alle Punkte.'
        guide.hidden=true
        return
      }
      guide.hidden=classic
      guide.replaceChildren(guide.querySelector('summary'))
      for(const [kind,item] of Object.entries(ITEMS)){
        if(mode==='arcade'&&ATTACKS.includes(kind))continue
        const row=document.createElement('p'),title=document.createElement('b')
        title.style.color=item.color
        title.textContent=item.symbol+' '+item.name+(item.ms?' · '+item.ms/1000+' s':'')
        row.append(title,description(kind,mode))
        guide.append(row)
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
  sway:'Dein Fadenkreuz schwankt.'
}
const categories={buff:'Power-up',debuff:'Sabotage',attack:'Für Gegner'}
const seconds=new Intl.NumberFormat(globalThis.document?.documentElement.lang||'de',{minimumFractionDigits:1,maximumFractionDigits:1})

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
    const value=seconds.format(Math.ceil(left/100)/10)+' s'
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
let clouds
export function vision(c,w,h,player,now){
  const status=player?.debuff
  if(!status||status.until<=now)return
  const age=now-status.start,remaining=status.until-now
  if(effect(player,'flash',now)){
    c.fillStyle='rgba(255,244,208,'+((.25+.66*Math.exp(-age/2000))*Math.min(1,age/120,remaining/1400))+')'
    c.fillRect(0,0,w,h)
  }
  if(effect(player,'smoke',now)){
    clouds??=[puff('#9ca8b7dd'),puff('#606d7ce6')]
    const radius=Math.max(w,h)*.43
    c.save()
    c.globalAlpha=Math.min(.78,age/330,remaining/850)
    for(let i=0;i<14;i++){
      const x=w*(.5+.49*Math.sin(i*2.39+age*.00044)),y=h*(.55+.41*Math.cos(i*4.11+age*.00068))
      c.drawImage(clouds[i%2],x-radius,y-radius,2*radius,2*radius)
    }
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
