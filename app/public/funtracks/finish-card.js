// The same still appears between Cup legs and in the common ceremony.
// Display timings come from the server, never from animation frames.
export function finishCard(t,time){
  const button=document.createElement('button')
  button.type='button'
  button.id='finishCard'
  button.innerHTML='<canvas width="1280" height="800" hidden></canvas><span><b></b><small></small><small></small></span><strong></strong>'
  const canvas=button.firstElementChild,ctx=canvas.getContext('2d')
  const dialog=document.createElement('dialog')
  dialog.id='photoZoom'
  dialog.innerHTML='<form method="dialog"><strong></strong><button>×</button></form><canvas width="1280" height="800"></canvas><p></p>'
  dialog.querySelector('button').ariaLabel=t('Schließen','Close')
  document.body.append(dialog)
  let round
  const clear=()=>{
    round=null
    dialog.close()
    button.remove()
    button.disabled=canvas.hidden=true
  }
  clear()
  button.onclick=()=>{
    dialog.querySelector('canvas').getContext('2d').drawImage(canvas,0,0)
    dialog.showModal()
  }
  function show(state,parent){
    if(round!==state.round){clear();round=state.round}
    const {gap,slots}=state.photo
    const caption=t('Zielfoto','Photo finish')
    const delta=gap===0?t('Zeitgleich','Dead heat'):(gap/1000).toFixed(3).replace('.',t(',','.'))+' s'
    button.querySelector('b').textContent=caption
    button.querySelector('strong').textContent=delta
    const labels=slots.map((slot,i)=>{
      const p=state.players[slot]
      const text='#'+(slot+1)+'  '+(window.lcPersonal?.names===false?'':p.name+'  ·  ')+time(p.finish)
      const row=button.querySelectorAll('small')[i]
      row.textContent=text
      row.translate=false
      return text
    })
    button.title=t('Zielfoto vergrößern','Enlarge finish photo')
    dialog.querySelector('strong').textContent=caption+'  ·  '+delta
    dialog.querySelector('p').textContent=labels.join('   /   ')
    if(button.parentNode!==parent)parent.append(button)
  }
  function capture(source,markers,mirror){
    canvas.height=dialog.querySelector('canvas').height=source.height
    ctx.save()
    if(mirror){ctx.translate(1280,0);ctx.scale(-1,1)}
    ctx.drawImage(source,0,0)
    ctx.restore()
    // Put the two number tabs on opposite sides, leaving both cars visible.
    markers.sort((a,b)=>a.y-b.y)
    ctx.textAlign='center'
    ctx.font='900 34px system-ui'
    for(const [i,m] of markers.entries()){
      const x=Math.max(58,Math.min(1222,mirror?1280-m.x:m.x))
      const y=Math.max(42,Math.min(source.height-42,m.y+(i?154:-154)))
      ctx.fillStyle='#061524ef'
      ctx.strokeStyle='#7fffe2'
      ctx.lineWidth=4
      ctx.beginPath()
      ctx.roundRect(x-48,y-27,96,54,10)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle='#ffffff'
      ctx.fillText('#'+(m.slot+1),x,y+12)
    }
    button.disabled=canvas.hidden=false
  }
  return {show,capture,clear}
}
