import {choices,publicStyles,validStyle} from './styles.js'
import {drawLook} from './renderer.js'

export function preferences(party,send,renderer){
  const fields=Object.keys(choices).map(key=>document.getElementById(key))
  const canvas=document.getElementById('lookPreview')
  const view=renderer.view
  let storageKey,player,frame,connected=false
  function publish(){
    if(player)send({type:'design',cableStyle:view.cableStyle,plugStyle:view.plugStyle})
  }
  function preview(now=performance.now()){
    cancelAnimationFrame(frame)
    if(document.getElementById('menu').hidden)return
    drawLook(canvas,player,view,now,renderer.reduced)
    if(view.highlight==='pulse'&&!renderer.reduced)frame=requestAnimationFrame(preview)
  }
  window.addEventListener('lancadepersonalchange',()=>preview())
  for(const field of fields){
    for(const [key,text] of Object.entries(choices[field.id]))field.add(new Option(text,key))
    field.onchange=()=>{
      if(!validStyle(field.id,field.value))return
      view[field.id]=field.value
      try{localStorage.setItem(storageKey,JSON.stringify(view))}catch{}
      if(publicStyles.includes(field.id))publish()
      preview()
    }
  }
  function update(me,lobby){
    const key='lancade.cableclash.look.'+(party.preferenceProfile??'guest')
    const changed=storageKey!==key
    if(changed){
      storageKey=key
      let saved
      try{saved=JSON.parse(localStorage.getItem(key))}catch{}
      for(const field of fields){
        const value=saved?.[field.id]
        field.value=view[field.id]=validStyle(field.id,value)?value:field.options[0].value
      }
    }
    if(!lobby){connected=false;return}
    player=me
    for(const field of fields)field.disabled=!player&&(publicStyles.includes(field.id)||field.id==='highlight')
    if(player&&(changed||!connected)&&publicStyles.some(k=>view[k]!==me[k]))publish()
    connected=true
    preview()
  }
  return {update}
}
