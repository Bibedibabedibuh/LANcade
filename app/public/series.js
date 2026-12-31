'use strict'
window.createSeriesUI=function({titles,send,openGame,toast,confirmChoice,show,svg,render}){
  let draft=[],editing=false,current,online=[],user,seenKey='',inside='',last='',lastPhase=''
  const root=$('#series')
  const cover={kickring:'kickArt',dagebaem:'fightArt',jetoni:'jetoniArt',galopp:'galoppArt',aimgott:'aimgottArt',galaxy:'galaxyArt',panic:'panicArt',bugbusters:'bugbustersArt',brickstorm:'brickArt',toyboxtnt:'toyboxtntArt'}
  cover.triggerfriends='triggerArt'
  cover.kronenkrawall='kronenkrawallArt'
  cover.vectorfall='vectorfallArt'
  cover.funtracks='funtracksArt'
  cover.motocross='motocrossArt'
  cover.jetpackjumble='jetpackjumbleArt'
  cover.hoehenrausch='pogoArt'
  cover.rohrkrepierer='rohrArt'
  cover.rtminigolf='golfArt'
  cover.tauziehen='tauziehenArt'
  cover.cableclash='cableclashArt'
  cover.jumpprix='jumpprixArt'
  cover.kart95='kart95Art'
  const roundKey=s=>s?s.key.split('/').slice(0,2).join('/'):''
  const next=s=>s.phase==='break'?s.round+1:s.round
  const mine=()=>current.players.find(p=>p.id===user.id&&!p.inactive)
  const person=id=>current.players.find(p=>p.id===id)
  function displayName(player,showSelf=true,cls=''){
    const label=node('b',cls)
    const text=node('span','',player.name)
    text.translate=false
    label.append(text)
    if(showSelf&&player.id===user.id)label.append(' · du')
    return tintPlayer(label,player.profileColor)
  }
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
      root.append(node('p','note',draft.length<2?'Füge noch ein Spiel hinzu.':'Die Reihenfolge gilt für alle. Bis zu 12 Personen können mitspielen.'))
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
      label.append(displayName(p))
      const status=p.inactive?'Platz freigegeben':!present(p.id)?'Offline':
        s.phase==='playing'?(online.find(u=>u.id===p.id)?.game===s.list[s.round]?'Im Spielraum':'In der Lobby'):''
      label.append(node('small','',(status?status+' · ':'')+'★ '+(p.priority+1)+' · '+titles[s.list[p.priority]]))
      row.append(avatarFor(p),label)
      if(!pending){
        const bonus=latest?.awards.find(a=>a.id===p.id)
        if(bonus&&['break','done'].includes(s.phase))row.append(node('span',bonus.bonus?'gain double':'gain',(bonus.bonus?'★ ':'')+'+'+bonus.points))
        row.append(node('strong','totalScore',p.points))
      }else row.append(node('span','gain',present(p.id)?'Bereit':'Offline'))
      if(user.host&&!p.inactive&&!present(p.id)&&(pending||s.phase==='break')){
        const release=()=>send({type:'series',action:'release',key:s.key,id:p.id})
        row.append(button('Freigeben',()=>confirmChoice('Platz von '+p.name+' freigeben?',
          pending?'Die Anmeldung wird entfernt.':'Die Punkte bleiben erhalten. Bei einem freien Platz ist ein Wiedereinstieg in einer Pause möglich.',
          'Platz freigeben',release),'soft releaseSeat'))
      }
      ranking.append(row)
    })
    if(pending){
      for(const p of online.filter(u=>!person(u.id))){
        const row=node('div','rankRow waiting')
        row.append(avatarFor(p),displayName(p,true,'scoreName'),node('span','',!s.free&&!p.host?'Kein Platz':'Wählt …'))
        ranking.append(row)
      }
    }
    const label=pending?'Mitspieler':s.phase==='done'?'Endstand':'Gesamtpunkte'
    box.append(heading(label,pending?s.players.filter(p=>present(p.id)).length+' BEREIT · '+s.limit+' PLÄTZE':'PARTY-SESSION'),ranking)
    return box
  }
  function roundDetails(result,i){
    const details=node('details','roundDetails')
    details.dataset.round=i
    const results=result.results.slice().sort((a,b)=>(a.place??99)-(b.place??99))
    const statuses={finished:'Ohne Podiumsplatz',absent:'Nicht angetreten',quit:'Aufgegeben',
      disconnected:'Verbindung verloren',dnf:'Nicht beendet'}
    const count=results.filter(p=>p.status!=='absent').length
    const summary=node('summary','', 'Rundenergebnis · '+count+' von '+results.length+' angetreten')
    const header=node('div','roundResult resultHeader')
    for(const title of ['Spieler','Ergebnis','Punkte','Gesamt'])header.append(node('span','',title))
    details.append(summary,header)
    for(const r of results){
      const row=node('div','roundResult'+(r.id===user.id?' self':''))
      const name=displayName(person(r.id))
      if(r.bonus)name.append(node('span','double',' ★ Prio'))
      row.append(name,node('span','',r.place?r.place+'. Platz':statuses[r.status]),
        node('strong',r.bonus?'double':'',r.points?'+'+r.points:'0'),node('strong','',r.total))
      details.append(row)
    }
    return details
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
          const earned=node('span',a.bonus?'double':'',a.place+'. ')
          const player=person(a.id)
          earned.append(displayName(player,false),' +'+a.points+(a.bonus?' ★':''))
          line.append(earned)
        }
        if(!result.awards.length)line.textContent=result.skipped?'Übersprungen':'Keine Punkte'
        block.append(row,line)
        if(!result.skipped)block.append(roundDetails(result,i))
      }else{
        if(i===next(s)&&!canPick&&s.phase!=='pick'){
          row.classList.add('currentGame')
          row.append(node('small','gain',s.phase==='playing'?'Aktiv':s.phase==='result'?'Siegerehrung':'Als Nächstes'))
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
    const released=person(user.id)?.inactive
    const canPick=picking?(!!own||user.host||s.free>0):pause&&!released&&
      (own?own.editableAfter===s.round:s.free>0&&!s.reportFull)
    const round=next(s),id=s.list[round]
    const info=node('div','roundInfo')
    const winners=s.players.filter(p=>p.points>0&&p.points===s.players[0]?.points)
    const title=canPick?'Dein Priospiel':picking?'Session voll':done?'Session beendet':pause?'Weiter mit '+titles[id]:titles[id]
    const kicker=picking?s.list.length+' RUNDEN':done?'FINALE':(pause?'NÄCHSTE RUNDE ':'RUNDE ')+(round+1)+' / '+s.list.length
    info.append(heading(title,kicker))
    if(done&&winners.length){
      const h=info.querySelector('h3')
      h.replaceChildren()
      for(const p of winners){
        if(h.firstChild)h.append(' & ')
        h.append(displayName(p,false))
      }
      h.append(' auf Platz 1')
    }
    if(canPick){
      const prefix=pause&&own?.replacement?'Deine Prio wurde übersprungen. ':''
      info.append(node('p','note',own?prefix+'Deine Prio ist Runde '+(own.priority+1)+'. Bis zum Start kannst du wechseln.':'Klicke auf eine Runde, um mitzuspielen. Alle dürfen dieselbe wählen.'))
      const rules=node('div','rules')
      rules.append(node('span','','Podium  5 / 3 / 1'),node('span','double','★ Prio  10 / 6 / 2'))
      info.append(rules)
    }else if((picking||pause)&&!own){
      info.append(node('p','note',released&&s.free?'Du kannst mit deinem bisherigen Punktestand wieder einsteigen.':
        s.free&&s.reportFull?'Das LANDashboard ist auf 12 Personen pro Session begrenzt.':'Alle Plätze sind belegt.'))
    }else if(pause||done){
      info.append(node('p','note',s.history.at(-1)?.skipped?'Letzte Runde übersprungen.':done?'Alle Runden sind gewertet.':'Die Punkte der letzten Runde sind eingerechnet.'))
    }else if(!own)info.append(node('p','note',round+1<s.list.length?'Bei freien Plätzen kannst du in der nächsten Pause einsteigen.':'Die letzte Runde läuft.'))
    info.append(schedule(s,canPick))
    const actions=node('div','roundActions')
    if(pause&&released&&s.free)actions.append(button('Wieder einsteigen',()=>command('rejoin'),'planPrimary'))
    if(user.host&&pause&&s.free&&s.reportFull){
      actions.append(button('Lokal fortsetzen',()=>confirmChoice('Dashboard-Wertung beenden?',
        'Das LANDashboard kann insgesamt 12 Personen speichern. Die Session gilt dort als abgebrochen. Lokal bleiben alle Punkte erhalten und neue Gäste können beitreten.',
        'Nur lokal weiterspielen',()=>send({type:'series',action:'local',key:s.key}))))
    }
    if(user.host&&s.canSettle)actions.append(button('Siegerehrung abschließen',()=>confirmChoice(
      'Siegerehrung für alle abschließen?','Die Punkte stehen fest und bleiben erhalten.','Abschließen',
      ()=>send({type:'series',action:'settle',key:s.key}))))
    if(['playing','result'].includes(s.phase)&&own)actions.append(button(s.phase==='result'?'Zur Siegerehrung':retired?'Zuschauen':'Zur Runde',()=>openGame(id),'planPrimary','play'))
    if(['playing','result'].includes(s.phase)&&!own)actions.append(button('Zuschauen',()=>openGame(id,false,true),'planPrimary','eye'))
    if(user.host&&(picking||pause)){
      const btn=button(picking?'Session starten':'Nächste Runde',()=>{
        const waiting=online.filter(p=>!person(p.id))
        const go=()=>send({type:'series',action:'start',key:s.key})
        if(picking&&waiting.length&&s.free)
          confirmChoice('Ohne alle starten?',waiting.map(p=>p.name).join(', ')+' – noch keine Prio gewählt. Ein Einstieg ist in der nächsten Pause möglich.','Jetzt starten',go)
        else go()
      },'planPrimary','play')
      btn.id='seriesStart';btn.disabled=!own
      actions.append(btn)
    }else if(!user.host&&own&&(picking||pause))actions.append(node('span','gain','Warte auf den Host …'))
    if(!user.host&&picking&&own)actions.append(button('Aussetzen',()=>command('pick',{priority:null})))
    if(user.host&&!done&&s.phase!=='result'&&own){
      const prios=s.players.filter(p=>!p.inactive&&p.priority===round).map(p=>p.name)
      const hint=!prios.length?'':' Prio von '+prios.join(', ')+(round+1<s.list.length?' wechselt zur nächsten Runde und kann geändert werden.':' verfällt im Finale.')
      actions.append(button('Überspringen',()=>confirmChoice('Runde überspringen?',titles[id]+' endet für alle ohne Punkte.'+hint,'Überspringen',()=>send({type:'series',action:'skip',key:s.key})),'subtle'))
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
  let retired=false
  function display(state,me){
    user=me;online=state.users;current=state.series
    retired=!!state.active[current?.list[current.round]]?.quitIds?.includes(me.id)
    hasRooms=!!Object.keys(state.active).length
    if(current||!me.host)editing=false
    const mode=!!current
    $('#modes').hidden=mode||!me.host
    $('#soloMode').setAttribute('aria-pressed',String(!editing))
    $('#seriesMode').setAttribute('aria-pressed',String(editing))
    $('.games').classList.toggle('hasSeries',mode)
    $('.games').classList.toggle('building',editing)
    root.hidden=!mode&&!editing
    $('#scoreButton').hidden=!mode||current.phase==='result'
    if(current?.phase==='result')$('#scoresDialog').close()
    if(mode||editing){
      $('#pick').textContent=mode?'Party-Session':'Spiele hinzufügen'
      $('#hint').textContent=''
      $('#tip').textContent=editing?'Klicke mehrmals auf ein Spiel, um es zu wiederholen.':'Platz 1, 2 und 3 bringen 5, 3 und 1 Punkt. Deine Prio zählt doppelt.'
    }
    const key=JSON.stringify([current,retired,editing,draft,user.id,online.map(u=>[u.id,u.name,u.avatar,u.avatarUrl,u.profileColor,u.game])])
    if(last===key)return editing
    last=key
    const offset=root.querySelector('.schedule')?.scrollTop
    const expanded=new Set([...root.querySelectorAll('details[open]')].map(d=>d.dataset.round))
    const rankOffset=root.querySelector('.ranking')?.scrollTop
    root.replaceChildren()
    if(mode){
      board(current)
      for(const d of root.querySelectorAll('details'))d.open=expanded.has(d.dataset.round)
      if(rankOffset&&current.phase===lastPhase)root.querySelector('.ranking').scrollTop=rankOffset
      if(offset!==undefined&&current.phase===lastPhase)root.querySelector('.schedule').scrollTop=offset
      lastPhase=current.phase
      $('#liveScores').replaceChildren(standings(current))
      $('#scoreButton span').textContent=(current.round+1)+' / '+current.list.length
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
      if(!['playing','result'].includes(s.phase)||!s.players.some(p=>p.id===me.id&&!p.inactive)||seenKey===roundKey(s))return
      seenKey=roundKey(s)
      if(!retired)return s.list[s.round]
    },
    play(s){inside=roundKey(s)},
    leave(){inside=''},
    stale:s=>inside!==roundKey(s),
    inRound:()=>!!inside,
    frame(frame,id){
      if(!inside)return
      const css={jetoni:'#practice,#restart,#quit'}
      if(!css[id])return
      const style=node('style')
      style.textContent=css[id]+'{display:none!important}'
      frame.contentDocument.head.append(style)
    }
  }
}
