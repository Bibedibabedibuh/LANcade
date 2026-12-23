import {arenas,happenings,powers} from './arena.js'
import {collectible} from './renderer.js'

const $=id=>document.getElementById(id)
function element(tag,text=''){
  const node=document.createElement(tag)
  node.textContent=text
  return node
}
function icon(key){
  const canvas=element('canvas')
  canvas.width=canvas.height=44
  const g=canvas.getContext('2d')
  g.translate(22,22)
  collectible(g,key)
  return canvas
}
function preview(key){
  const canvas=element('canvas')
  canvas.width=210
  canvas.height=90
  const g=canvas.getContext('2d')
  g.fillStyle='#071325'
  g.fillRect(0,0,210,90)
  for(let x=5;x<210;x+=10)for(let y=5;y<90;y+=10){
    g.fillStyle='#223753'
    g.fillRect(x,y,2,2)
  }
  g.strokeStyle=key==='infinity'?'#63dcff':'#405b77'
  g.lineWidth=3
  g.strokeRect(2,2,206,86)
  g.fillStyle='#f9a353'
  if(key==='maze')for(let i=0;i<4;i++)g.fillRect(54+i*32,i%2?25:5,7,60)
  if(key==='serverroom')for(const x of [70,123])for(const y of [11,56]){
    for(let i=0;i<4;i++)g.fillRect(x,y+i*6,17,5)
  }
  if(key==='crossconnect')for(const x of [1,-1])for(const y of [1,-1]){
    g.fillRect(105+x*13,45+y*10,x*32,y*5)
    g.fillRect(105+x*13,45+y*10,x*5,y*22)
  }
  if(key==='wormhole')for(const [x,y,color] of [[52,20,'#b899ff'],[150,23,'#34deff'],[26,45,'#ff77ac']]){
    for(const [a,b] of [[x,y],[210-x,90-y]]){
      g.strokeStyle=color
      g.beginPath();g.arc(a,b,7,0,Math.PI*2);g.stroke()
    }
  }
  g.lineWidth=7
  g.lineJoin=g.lineCap='round'
  for(const flip of [false,true]){
    g.save()
    if(flip){g.translate(210,90);g.rotate(Math.PI)}
    g.strokeStyle=flip?'#ff637f':'#26e8ce'
    g.beginPath();g.moveTo(18,18);g.lineTo(32,18);g.lineTo(32,65)
    g.lineTo(key==='infinity'?0:45,65);g.stroke()
    if(key==='infinity'){g.beginPath();g.moveTo(210,65);g.lineTo(190,65);g.stroke()}
    g.restore()
  }
  return canvas
}
export function setupArena(send){
  for(const [key,[name]] of Object.entries(arenas)){
    const label=element('label'),input=element('input')
    input.type='radio';input.name='arena';input.value=key
    input.onchange=()=>{if(input.checked)send({type:'config',arena:key})}
    label.append(input,preview(key),element('span',name))
    $('maps').append(label)
  }
  for(const [key,[name,color,description]] of Object.entries(powers)){
    const row=element('span'),title=element('strong',name)
    title.style.color=color
    row.append(icon(key),title,element('span',description))
    $('powerHelp').querySelector('div').append(row)
  }
  for(const [name,description] of Object.values(happenings)){
    const row=element('span')
    row.append(element('strong',name),element('span',description))
    $('eventHelp').querySelector('div').append(row)
  }
}
export function configure(options,host){
  for(const input of $('maps').querySelectorAll('input')){
    input.disabled=!host
    input.checked=input.value===options.arena
  }
  $('powerHelp').hidden=!options.powers
  $('eventHelp').hidden=!options.events
  $('returnInfo').textContent=options.retain?'Du behältst ein Viertel deiner Länge, mindestens vier Glieder.':'Du startest wieder mit vier Gliedern.'
}

let rival,announced,flash='',until=0,lastBeep=0
export function competition(s,last,me,fresh,sound){
  if(fresh){announced=null;until=lastBeep=0;flash='';$('effects').replaceChildren();delete $('effects').dataset.keys}
  const ranked=s.players.filter(p=>!p.dnf).sort((a,b)=>a.rank-b.rank)
  rival=me&&(ranked.find(p=>p.id!==me.id&&p.rank===me.rank)??
    ranked.filter(p=>p.points>me.points).at(-1)??ranked.find(p=>p.id!==me.id))
  const previous=last?.players.find(p=>p.id===me?.id)
  const leader=ranked[0]
  if(announced&&(leader?.id!==announced||ranked[1]?.rank===1)){
    until=0
    announced=null
  }
  if(!fresh&&s.time>3000&&s.time>=until&&leader){
    const was=last.players.find(p=>p.id===leader.id)
    const overtaken=me&&previous&&ranked.find(p=>p.rank>me.rank&&last.players.find(q=>q.id===p.id)?.rank<previous.rank)
    if(was?.rank>1&&ranked[1]?.rank!==1){
      announced=leader.id
      flash=leader.name+' übernimmt die Führung!'
      until=s.time+1700
      sound.play('lead')
    }else if(overtaken){
      announced=null
      flash=overtaken.name+' überholt! ↑ '+me.rank
      until=s.time+1200
      sound.play('pass')
    }
  }
  const gap=rival?me.points-rival.points:0
  $('chase').classList.toggle('close',!!rival&&Math.abs(gap)<=3)
  $('chase').textContent=s.time<until?flash:rival?
    (gap===0?'Gleichauf mit ':gap<0?(-gap)+' P. bis ':'+'+gap+' P. vor ')+rival.name:''
  return rival?.id
}
function updatePowers(p,time){
  const root=$('effects')
  const active=p?.body.length?['safe','firewall','magnet','ghost','lag','clock'].filter(k=>k==='firewall'?p.firewall:p[k]>time):[]
  const keys=active.join()
  if(root.dataset.keys!==keys){
    root.dataset.keys=keys
    root.replaceChildren(...active.map(key=>{
      const [name,color]=powers[key]??['Schutz','#62ffda']
      const row=element('span')
      row.style.color=color
      row.title=name
      row.append(icon(key==='safe'?'firewall':key),element('em',name),element('b'))
      return row
    }))
  }
  active.forEach((key,i)=>{
    const text=key==='firewall'?'×1':Math.ceil((p[key]-time)/1000)+'s'
    const node=root.children[i].lastChild
    if(node.textContent!==text)node.textContent=text
  })
}
export function showClock(s,me,left,sound,reduced){
  const time=s.end-left,seconds=Math.ceil(left/1000)
  $('game').classList.toggle('final',left<=15000)
  $('game').classList.toggle('reduced',reduced)
  $('game').classList.toggle('last',left<=5000)
  if(seconds>0&&seconds<=5&&lastBeep!==seconds){
    sound.play(seconds===1?'last':'beep')
    lastBeep=seconds
  }
  const event=s.active??s.upcoming
  $('eventBox').hidden=!event
  document.querySelector('.badge').hidden=!!event
  if(event){
    const [name,line]=happenings[event.kind]
    const remaining=Math.max(0,Math.ceil(((s.active?event.until:event.start)-time)/1000))
    const title=name+(s.active?' · ':' in ')+remaining+' s'
    if($('eventName').textContent!==title)$('eventName').textContent=title
    if($('eventText').textContent!==line)$('eventText').textContent=line
  }
  updatePowers(me,time)
}
