'use strict'
window.createAdminDebug=({send,show,titles})=>{
  const el=id=>document.getElementById('debug'+id)
  const panel=el('Panel'),open=el('Open'),target=el('Target'),pin=el('Pin'),hud=el('Hud')
  const actions=el('Actions'),enable=el('Enable'),result=el('Result'),info=el('Info')
  const english=document.documentElement.lang==='en'
  const t=(de,en)=>english?en:de
  const metrics={Treffer:'Hits',Punkte:'Score',Schüsse:'Shots',Zeilen:'Lines',Viren:'Viruses',Angriffe:'Attacks',
    Paare:'Pairs',Länge:'Length',Werk:'HQ',Sektoren:'Sectors',Abschüsse:'Kills',Energie:'Energy',Runden:'Laps',
    Tempo:'Speed','Schutz (s)':'Shield (s)',Meter:'Metres',Höhe:'Height',Uran:'Uranium',Sprünge:'Jumps',
    Jetonis:'Tokens',Münzen:'Coins',Schild:'Shield',Platz:'Rank',Gebiete:'Zones',Runde:'Lap',Tore:'Goals',
    Holz:'Wood',Nahrung:'Food',Stürze:'Crashes',Kette:'Chain','Stopp (s)':'Stop (s)',Schläge:'Strokes',Bahn:'Hole',
    'Rest (s)':'Left (s)',Züge:'Pulls',Links:'Left',Rechts:'Right',Bomben:'Bombs',Reichweite:'Range',Rüstung:'Armour'}
  let game='',data,timer,buttons='',roster=''
  const active=()=>game&&!open.hidden&&(panel.open||pin.checked)
  function request(op='read',index){
    if(active())send({type:'adminDebug',game,op,id:data?.id,index,target:target.value})
  }
  function poll(){
    clearInterval(timer)
    if(active())timer=setInterval(()=>request(),500)
  }
  function reset(){
    data=null
    roster=buttons=''
    actions.replaceChildren()
    target.replaceChildren()
    enable.hidden=el('Live').hidden=hud.hidden=true
    result.textContent=''
  }
  function update(id,admin,marked){
    if(id!==game||!admin){
      if(panel.open)panel.close()
      pin.checked=false
      clearInterval(timer)
      reset()
    }
    game=id
    open.hidden=!admin
    el('Mark').hidden=!marked
    open.classList.toggle('active',marked)
  }
  function draw(){
    const p=data?.players.find(q=>q.key===target.value)
    hud.hidden=!pin.checked||!p||panel.open
    for(const button of actions.children)button.disabled=!p
    if(!p){
      el('Stats').replaceChildren()
      return
    }
    const values=Object.entries(p.stats).map(([k,v])=>[english?metrics[k]??k:k,v])
    hud.textContent=[p.name,...values.map(([k,v])=>k+' '+v)].join('  ·  ')
    if(!panel.open)return
    el('Stats').replaceChildren(...values.map(([k,v])=>{
      const group=document.createElement('div'),label=document.createElement('dt'),value=document.createElement('dd')
      label.textContent=k;value.textContent=v
      group.append(label,value)
      return group
    }))
  }
  function receive(m){
    if(!active()||m.game!==game)return
    if(m.blocked||m.failed){
      reset()
      pin.checked=false
      poll()
      info.textContent=m.blocked?t('Bei einer LANdash-Veranstaltung oder laufenden Wertung ist Debug gesperrt.','Debug is locked during LANdash events or ranked matches.'):
        t('Keine Spieldaten verfügbar.','Game data unavailable.')
      return
    }
    data=m
    const live=!!m.players.length
    info.textContent=!m.enabled?t('Alle sehen die Testmarkierung. Dieser Raum bleibt bis zum Schließen ohne LANdash-Wertung.','Everyone sees the test marker. LANdash scoring stays off until the room closes.'):
      live?t('Testbetrieb · Die Partie läuft weiter.','Test mode · The game keeps running.'):
      t('Testbetrieb · Aktionen sind während der Runde verfügbar.','Test mode · Actions are available during play.')
    enable.hidden=m.enabled
    el('Live').hidden=!live
    const next=JSON.stringify(m.players.map(p=>[p.key,p.name]))
    if(roster!==next){
      const previous=target.value,previousName=target.selectedOptions[0]?.text
      roster=next
      target.replaceChildren(...m.players.map(p=>new Option(p.name,p.key)))
      // Never redirect a pending click to another seat on elimination or respawn.
      if(previous&&live){
        if(!m.players.some(p=>p.key===previous)){
          const item=new Option(previousName,previous)
          item.disabled=true
          target.prepend(item)
        }
        target.value=previous
      }else pin.checked=false
      result.textContent=''
    }
    const key=m.id+live
    if(buttons!==key){
      buttons=key
      actions.replaceChildren(...m.actions.map((a,i)=>{
        const b=document.createElement('button')
        b.textContent=t(a.de,a.en)
        b.onclick=()=>request('apply',i)
        return b
      }))
    }
    if(live&&target.selectedOptions[0]?.disabled)
      result.textContent=t('Ziel inaktiv. Anderen Spieler wählen.','Inactive target. Choose another player.')
    else if(m.applied!==undefined)result.textContent=m.applied?
      t('Ausgeführt','Applied')+' · '+target.selectedOptions[0]?.text+' · #'+m.uses:
      t('Aktion derzeit nicht möglich.','Action unavailable right now.')
    draw()
    poll()
  }
  function shortcut(e){
    if(open.hidden||!game||e.code!=='F6'||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return
    if(!panel.open&&document.querySelector('dialog[open]'))return
    e.preventDefault();e.stopImmediatePropagation()
    if(!e.repeat)panel.open?panel.close():open.click()
  }
  panel.querySelector('.x').ariaLabel=t('Schließen','Close')
  el('Title').textContent=t('Debug & Cheats','Debug & cheats')
  el('Return').textContent=t('Zurück zum Spiel · F6','Back to game · F6')
  el('Return').onclick=()=>panel.close()
  el('Live').querySelector('label').textContent=t('Spieler oder Bot','Player or bot')
  pin.nextElementSibling.textContent=t('Live-Werte im Spiel einblenden','Show live stats in game')
  target.onchange=()=>{result.textContent='';draw()}
  pin.onchange=draw
  enable.textContent=t('Testmodus aktivieren','Enable test mode')
  enable.onclick=()=>request('enable')
  open.onclick=()=>{
    if(!game||open.hidden)return
    el('Game').textContent=titles[game]
    info.textContent=t('Verbinde …','Connecting …')
    show('debugPanel')
    draw()
    request()
    poll()
  }
  panel.addEventListener('close',()=>{poll();draw()})
  window.addEventListener('keydown',shortcut,true)
  return {update,shortcut,receive}
}
