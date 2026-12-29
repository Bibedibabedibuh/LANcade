import {weapons,levels} from './rules.js'

export const tr=(de,en)=>document.documentElement.lang==='en'?en:de
const weapon=w=>window.lancadeText(weapons[w].name)
const signed=n=>n>0?'+'+n:String(n)
export const versus=sizes=>sizes.join(tr(' gegen ',' vs '))

export function shotLine(mark,p,pow,compact){
  if(!mark)return ''
  const angle=Math.round(mark.angle),power=Math.round(mark.power)
  const delta=signed(Math.round(p.angle)-angle)+'°  '+signed(pow-power)+' %'
  const moved=mark.moved?' · '+tr('Standort geändert','Moved'):''
  const kind=mark.kind==='main'?tr(' · Hauptladung',' · Main'):mark.kind==='middle'?tr(' · Mitte',' · Middle'):''
  return (compact?'Δ ':('✕ '+weapon(mark.w)+kind+'  '+angle+'°  '+power+' %  → '))+delta+moved
}

export function koLine(ko,players,me,compact=false){
  const name=slot=>slot===me?tr('Du','You'):compact?'#'+(slot+1):players[slot].name
  const parts=ko.causes.map(({w,n,by})=>{
    const cause=w==='fall'?tr('↓ Sturz','↓ Fall'):w==='fire'?tr('♨ Napalmbrand','♨ Napalm fire'):'✦ '+weapon(w)
    return (by==null?'':name(by)+' ')+cause+' −'+n
  })
  if(ko.rest)parts.unshift(tr('Rest','Other')+' −'+ko.rest)
  if(ko.credit===me)parts.push(tr('Eigenunfall','Accident'))
  else if(ko.credit!=null&&(ko.rest||ko.causes.length!==1||ko.causes[0].by!==ko.credit))
    parts.push('KO '+name(ko.credit))
  if(ko.assist!=null)parts.push(tr('Vorlage ','Assist ')+name(ko.assist))
  return parts.join(' · ')
}

export function preview(node,state,host,send,level){
  const plan=state.plan
  node.replaceChildren()
  if(!plan){
    node.textContent=tr('Startplätze werden ausgelost und wechseln bei gleicher Besetzung jede Runde.',
      'Starting positions are drawn at random and rotate each round with the same players.')
    return
  }
  const {revision,sizes,missing,members,blocked}=plan
  function add(tag,text,action){
    const el=document.createElement(tag)
    el.textContent=text
    if(action)el.onclick=action
    node.append(el)
  }
  const again=state.phase==='finished'
  add('strong',versus(sizes))
  if(again)for(const [i] of sizes.entries()){
    const names=members.filter(m=>m.team===i).map(m=>state.players.find(p=>p.id===m.id)?.name)
    add('div','T'+(i+1)+' · '+names.join(', '))
  }
  if(sizes.includes(1))add('span',tr('Einzelpanzer im Team? Für Einzelduelle passt Classic.','Solo tanks? Try Classic for individual play.'))
  if(missing)add('span',state.session?tr('Ungleiche Teamgrößen','Uneven teams'):blocked?
    tr('Ungleiche Teams · Host entscheidet','Uneven teams · Host decides'):tr('Ungleiche Teams bestätigt','Uneven teams accepted'))
  if(!host||state.session)return
  if(again){
    add('button',tr('Zur Besatzung','Edit lineup'),()=>{node.close();send({type:'lobby'})})
    add('button',tr('Abbrechen','Cancel'),()=>node.close())
  }else{
    if(sizes.includes(1))add('button','Classic',()=>send({type:'settings',mode:0}))
    if(missing){
      for(const teams of [2,3,4])if(members.length%teams===0&&members.length/teams>=2)
        add('button',teams+tr(' Teams à ',' teams of ')+members.length/teams,()=>send({type:'settings',teams}))
      if(plan.canAdd)add('button','+ '+missing+' Bot'+(missing>1?'s':'')+' · '+levels[plan.level??level],
        ()=>send({type:'bot',action:'balance',revision,level}))
    }
  }
  if(blocked)add('button',versus(sizes)+tr(' bestätigen',' · Accept'),()=>{
    send({type:'acceptTeams',revision})
    if(again){node.close();send({type:'start',round:state.round})}
  })
}
