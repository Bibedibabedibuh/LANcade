'use strict'
window.createSeriesUI=function({titles,send,toast,confirmChoice,show,svg,render}){
  let draft=[],editing=false,current,online=[],user,seenKey='',inside='',last='',lastPhase=''
  const root=$('#series')
  const cover={kickring:'kickArt',dagebaem:'fightArt',jetoni:'jetoniArt',galopp:'galoppArt',aimgott:'aimgottArt'}
  const roundKey=s=>s?s.key.split('/').slice(0,2).join('/'):''
  const next=s=>s.phase==='break'?s.round+1:s.round
  const mine=()=>current.players.find(p=>p.id===user.id)
  const person=id=>current.players.find(p=>p.id===id)
  const present=id=>online.some(p=>p.id===id)
  const command=(action,params={})=>send({type:'series',action,key:current?.key,...params})
  function node(tag,cls='',text){
    const el=document.createElement(tag)
    if(cls)el.className=cls
    if(text!=null)el.textContent=text
    return el
  }
  function button(label,fn,cls='soft',icon){
    const b=node('button',cls)
    if(icon)b.innerHTML=svg(icon)
    if(label)b.append(label)
    b.onclick=fn
    return b
  }
  const action=(title,fn,icon)=>{const b=button('',fn,'smallAction',icon);b.title=title;b.setAttribute('aria-label',title);return b}
  function heading(text,kicker){
    const title=node('div','planHeading')
    const h=node('h3','',text)
    if(kicker)title.append(node('span','eyebrow',kicker))
    title.append(h)
    return title
  }
  function rowBase(row,id,i){
    const image=node('img','miniCover')
    image.src='/'+cover[id]+'.webp';image.alt=''
    row.append(node('span','roundNumber',String(i+1).padStart(2,'0')),image,node('b','gameName',titles[id]))
  }
  function setEdit(value){
    editing=value
    render()
  }
  $('#soloMode').onclick=()=>setEdit(false)
  $('#seriesMode').onclick=()=>setEdit(true)
  $('#scoreButton').onclick=()=>show('scoresDialog')
  function publish(){
    if(draft.length<2)return
    const list=draft.slice()
    const create=closeOpen=>command('create',{list,closeOpen})
    if(hasRooms)confirmChoice('Offene Spiele schließen?','Alle kommen zur Priowahl in die Lobby zurück. Laufende Einzelspiele enden ohne Wertung.','Schließen & weiter',()=>create(true))
    else create(false)
  }
  let hasRooms=false
  function builder(){
    const header=node('div','planTop')
    header.append(heading('Dein Spielplan',draft.length+' / 32 RUNDEN'))
    const publishBtn=button('Zur Priowahl',publish,'planPrimary','arrow')
    publishBtn.id='publishPlan';publishBtn.disabled=draft.length<2
    header.append(publishBtn)
    root.append(header)
    if(!draft.length)root.append(node('p','note','Füge oben mindestens zwei Spiele hinzu. Dasselbe Spiel darf mehrfach in die Liste.'))
    else{
      const list=node('div','orderList')
      draft.forEach((id,i)=>{
        const row=node('div','roundLine')
        rowBase(row,id,i)
        const move=step=>{
          const to=i+step
          if(to<0||to>=draft.length)return
          draft.splice(to,0,...draft.splice(i,1))
          render()
        }
        const up=action('Runde '+(i+1)+' nach oben',()=>move(-1),'arrow')
        const down=action('Runde '+(i+1)+' nach unten',()=>move(1),'arrow')
        up.classList.add('rise');down.classList.add('fall')
        up.disabled=i===0;down.disabled=i===draft.length-1
        row.append(up,down,action('Runde '+(i+1)+' entfernen',()=>{draft.splice(i,1);render()},'cross'))
        list.append(row)
      })
      root.append(list)
      root.append(node('p','note',draft.length<2?'Füge noch ein Spiel hinzu.':'Die Reihenfolge gilt für alle. '+(draft.some(id=>id==='kickring'||id==='dagebaem')?'Bis zu 8':'Bis zu 12')+' Personen können mitspielen.'))
    }
  }
  function standings(s){
    const box=node('div','standings')
    const pending=s.phase==='pick'
    const latest=s.history.at(-1)
    const ranking=node('div','ranking')
    let rank=0
    s.players.forEach((p,i)=>{
      if(!i||s.players[i-1].points!==p.points)rank=i+1
      const row=node('div','rankRow'+(user.id===p.id?' self':''))
      if(!pending){
        const position=node('span','position',rank+'.')
        if(rank===1&&p.points>0)position.innerHTML=svg('cup')
        row.append(position)
      }
      const label=node('div','scoreName')
      label.append(node('b','',p.name+(user.id===p.id?' · du':'')))
      label.append(node('small','',(!present(p.id)?'Offline · ':'')+'★ '+(p.priority+1)+' · '+titles[s.list[p.priority]]))
      row.append(avatarSprite(p.avatar),label)
      if(!pending){
        const bonus=latest?.awards.find(a=>a.id===p.id)
        if(bonus&&s.phase!=='playing')row.append(node('span',bonus.bonus?'gain double':'gain',(bonus.bonus?'★ ':'')+'+'+bonus.points))
        row.append(node('strong','totalScore',p.points))
      }else row.append(node('span','gain',present(p.id)?'Bereit':'Offline'))
      ranking.append(row)
    })
    if(pending){
      for(const p of online.filter(u=>!person(u.id))){
        const row=node('div','rankRow waiting')
        row.append(avatarSprite(p.avatar),node('b','scoreName',p.name+(p.id===user.id?' · du':'')),node('span','',s.players.length>=s.limit?'Kein Platz':'Wählt …'))
        ranking.append(row)
      }
    }
    const label=pending?'Mitspieler':s.phase==='done'?'Endstand':'Gesamtpunkte'
    box.append(heading(label,pending?s.players.filter(p=>present(p.id)).length+' BEREIT · '+s.limit+' PLÄTZE':'PARTY-SESSION'),ranking)
    return box
  }
  function schedule(s,canPick){
    const rows=node('div','schedule')
    s.list.forEach((id,i)=>{
      const result=s.history[i]
      const picked=mine()?.priority===i
      const enabled=canPick&&i>=next(s)
      const block=node('div','roundBlock')
      const row=node(enabled?'button':'div','roundLine'+(picked?' picked':''))
      rowBase(row,id,i)
      if(enabled){
        row.dataset.priority=i
        row.setAttribute('aria-pressed',String(picked))
        row.setAttribute('aria-label','Runde '+(i+1)+' · '+titles[id]+' als Priospiel')
        row.onclick=()=>command('pick',{priority:i})
        const star=node('span','selectPrio')
        star.innerHTML=svg('star')
        star.append(picked?'Prio ×2':'Prio')
        row.append(star)
      }else if(picked)row.append(node('span','selectPrio','★ ×2'))
      if(result){
        const line=node('div','earned')
        for(const a of result.awards){
          const earned=node('span',a.bonus?'double':'',a.place+'. '+person(a.id).name+' +'+a.points+(a.bonus?' ★':''))
          line.append(earned)
        }
        if(!result.awards.length)line.textContent=result.skipped?'Übersprungen':'Keine Punkte'
        block.append(row,line)
      }else{
        if(i===next(s)&&!canPick&&s.phase!=='pick'){
          row.classList.add('currentGame')
          row.append(node('small','gain',s.phase==='playing'?'Aktiv':'Als Nächstes'))
        }
        block.append(row)
      }
      rows.append(block)
    })
    return rows
  }
  function board(s){
    const picking=s.phase==='pick',done=s.phase==='done',pause=s.phase==='break'
    const own=mine()
    const canPick=picking||pause&&!own
    const round=next(s),id=s.list[round]
    const info=node('div','roundInfo')
    const winners=s.players.filter(p=>p.points>0&&p.points===s.players[0]?.points).map(p=>p.name)
    const title=canPick?'Dein Priospiel':done?(winners.length?winners.join(' & ')+' auf Platz 1':'Session beendet'):pause?'Weiter mit '+titles[id]:titles[id]
    const kicker=picking?s.list.length+' RUNDEN':done?'FINALE':(pause?'NÄCHSTE RUNDE ':'RUNDE ')+(round+1)+' / '+s.list.length
    info.append(heading(title,kicker))
    if(canPick){
      info.append(node('p','note',own?'Du hast Runde '+(own.priority+1)+' gewählt. Bis zum Start kannst du wechseln.':'Tippe auf eine Runde, um mitzuspielen. Alle dürfen dieselbe wählen.'))
      const rules=node('div','rules')
      rules.append(node('span','','Podium  5 / 3 / 1'),node('span','double','★ Prio  10 / 6 / 2'))
      info.append(rules)
    }else if(pause||done){
      info.append(node('p','note',s.history.at(-1)?.skipped?'Letzte Runde übersprungen.':done?'Alle Runden sind gewertet.':'Die Punkte der letzten Runde sind eingerechnet.'))
    }else if(!own)info.append(node('p','note','Du siehst den Punktestand. In der nächsten Pause kannst du bei freien Plätzen einsteigen.'))
    info.append(schedule(s,canPick))
    const actions=node('div','roundActions')
    if(s.phase==='playing'&&own)actions.append(button('Zur Runde',()=>send({type:'open',game:id}),'planPrimary','play'))
    if(user.host&&(picking||pause)){
      const btn=button(picking?'Session starten':'Nächste Runde',()=>{
        const waiting=online.filter(p=>!person(p.id))
        const go=()=>send({type:'series',action:'start',key:s.key})
        if(picking&&waiting.length&&s.players.length<s.limit)
          confirmChoice('Ohne alle starten?',waiting.map(p=>p.name).join(', ')+' – noch keine Prio gewählt. Ein Einstieg ist in der nächsten Pause möglich.','Jetzt starten',go)
        else go()
      },'planPrimary','play')
      btn.id='seriesStart';btn.disabled=!own
      actions.append(btn)
    }else if(!user.host&&own&&(picking||pause))actions.append(node('span','gain','Warte auf den Host …'))
    if(!user.host&&picking&&own)actions.append(button('Aussetzen',()=>command('pick',{priority:null})))
    if(user.host&&!done&&s.phase!=='result'&&own){
      actions.append(button('Überspringen',()=>confirmChoice('Runde überspringen?',titles[id]+' endet für alle ohne Punkte.','Überspringen',()=>send({type:'series',action:'skip',key:s.key})),'subtle'))
    }
    if(user.host){
      const end=()=>send({type:'series',action:'end',key:s.key})
      const b=button(done?'Zurück zu den Spielen':'Session beenden',()=>done?end():confirmChoice('Session beenden?','Der Spielplan und alle Session-Punkte werden zurückgesetzt.','Beenden',end),done?'planPrimary':'subtle stopPlan')
      b.id='endSeries';actions.append(b)
    }
    const scoreboard=standings(s)
    if(done)root.append(scoreboard,info,actions)
    else root.append(info,scoreboard,actions)
    const rows=root.querySelector('.schedule')
    if(lastPhase!==s.phase&&!picking&&!done&&round>1)rows.scrollTop=rows.children[round-1].offsetTop
  }
  function display(state,me){
    user=me;online=state.users;current=state.series
    hasRooms=!!Object.keys(state.active).length
    if(current||!me.host)editing=false
    const mode=!!current
    $('#modes').hidden=mode||!me.host
    $('#soloMode').setAttribute('aria-pressed',String(!editing))
    $('#seriesMode').setAttribute('aria-pressed',String(editing))
    $('.games').classList.toggle('hasSeries',mode)
    $('.games').classList.toggle('building',editing)
    root.hidden=!mode&&!editing
    $('#scoreButton').hidden=!mode
    if(mode||editing){
      $('#pick').textContent=mode?'Party-Session':'Spiele hinzufügen'
      $('#hint').textContent=''
      $('#tip').textContent=editing?'Klicke mehrmals auf ein Spiel, um es zu wiederholen.':'Platz 1, 2 und 3 bringen 5, 3 und 1 Punkt. Deine Prio zählt doppelt.'
    }
    const key=JSON.stringify([current,editing,draft,user.id,online.map(u=>[u.id,u.name,u.avatar])])
    if(last===key)return editing
    last=key
    const offset=root.querySelector('.schedule')?.scrollTop
    root.replaceChildren()
    if(mode){
      board(current)
      if(offset!==undefined&&current.phase===lastPhase)root.querySelector('.schedule').scrollTop=offset
      lastPhase=current.phase
      $('#liveScores').replaceChildren(standings(current))
      $('#scoreButton span').textContent=(current.round+1)+' / '+current.list.length
      if(current.phase==='result'){
        const points=current.history.at(-1).awards.find(a=>a.id===me.id)
        const msg=points?points.place+'. Platz · +'+points.points+(points.bonus?' Punkte (Prio ×2)':' Punkte'):'Runde beendet'
        toast(msg+' · Gleich zurück zur Session')
      }
    }else if(editing)builder()
    else {seenKey='';lastPhase='';$('#scoresDialog').close()}
    return editing
  }
  return {
    render:display,building:()=>editing,full:()=>draft.length>=32,
    count:id=>draft.filter(g=>g===id).length,
    add(id){
      if(draft.length>=32)return
      draft.push(id);render()
      if(matchMedia('(max-width:660px)').matches)toast('Runde '+draft.length+' · '+titles[id]+' hinzugefügt')
      const list=root.querySelector('.orderList')
      if(list)list.scrollTop=list.scrollHeight
    },
    autoEnter(s,me){
      if(s.phase!=='playing'||!s.players.some(p=>p.id===me.id)||seenKey===s.key)return
      seenKey=s.key
      return s.list[s.round]
    },
    play(s){inside=roundKey(s)},
    leave(){inside=''},
    stale:s=>inside!==roundKey(s),
    inRound:()=>!!inside,
    frame(frame,id){
      if(!inside)return
      const css={dagebaem:'#rematchBtn,#backBtn',jetoni:'#practice,#restart,#again,#rematchInfo,#quit'}
      if(!css[id])return
      const style=node('style')
      style.textContent=css[id]+'{display:none!important}'
      frame.contentDocument.head.append(style)
    }
  }
}
