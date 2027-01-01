import {scoringAward,showStep} from './reveal.js'
import {ceremonyAudio} from './ceremony-audio.js'

export const number=value=>typeof value==='number'?value.toLocaleString('de-DE'):value??'–'
export const bonus=value=>value>0?'+'+number(value):value<0?number(value):'–'
function element(tag,text,cls){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(text!=null)node.textContent=text
  return node
}
export function statistics(headers,lines){
  const table=element('table')
  const head=table.createTHead().insertRow()
  for(const name of headers)head.append(element('th',name))
  const body=table.createTBody()
  for(const {values,slot} of lines){
    const row=body.insertRow()
    if(slot!=null)row.dataset.slot=slot
    for(const v of values)row.insertCell().textContent=number(v)
  }
  return table
}

// Each game supplies its authoritative ranking at a particular payout step.
// The view never sorts by displayed strings or assumes that first place is unique.
export function ceremony(game,id='results'){
  const root=document.getElementById(id)||element('div')
  root.id=id
  root.hidden=true
  root.classList.add('lc-show')
  root.setAttribute('role','region')
  root.setAttribute('aria-label','Siegerehrung')
  document.body.append(root)
  root.innerHTML=`
    <div class="lc-sheet">
      <div class="lc-top"><div><b class="lc-kicker"></b><strong id="reportTitle"></strong></div>
        <ol class="lc-track"><li>Grundwertung</li><li>Wertungsboni</li><li>Endstand</li></ol></div>
      <div class="lc-timing" hidden>
        <progress aria-hidden="true"></progress>
        <div><span class="lc-up-next"></span> · <span class="lc-time-left"></span></div>
      </div>
      <div class="lc-focus" aria-live="polite" aria-atomic="true"></div>
      <div class="lc-personal" hidden></div>
      <div class="lc-ledger">
        <div class="lc-block"><div class="lc-caption">Rangliste<small id="reportMeta"></small></div>
          <div id="ranks" tabindex="0" role="table" aria-label="Rangliste"></div></div>
        <div class="lc-block lc-bonuses" hidden>
          <div class="lc-caption">Gewertete Titel</div><div class="lc-featured-bonuses"></div></div>
      </div>
      <div class="lc-honors" hidden></div>
      <div class="lc-extra"></div>
      <div class="lc-actions">
        <button id="details" class="lc-action">Statistik</button>
        <button id="allAwards" class="lc-action" hidden>Alle Auszeichnungen</button>
        <span id="reportNote"></span>
        <div class="lc-result-ready"></div>
        <button id="skipReport" class="lc-action lc-go">Weiter zu den Boni</button>
        <button id="finishReport" class="lc-action lc-go">Weiter zum Endstand</button>
        <button id="nextAward" class="lc-action lc-go">Weiter</button>
        <button id="reportBack" class="lc-action" hidden></button>
        <button id="again" class="lc-action lc-go">Neue Runde</button>
      </div>
    </div>
    <dialog id="statistics" aria-labelledby="statsTitle">
      <form method="dialog"><strong id="statsTitle">Rundenstatistik</strong><button class="lc-action">Schließen</button></form>
      <div id="statTable" tabindex="0"></div><p id="scoring"></p>
    </dialog>
    <dialog id="reportAwards" aria-labelledby="medalTitle">
      <form method="dialog"><strong id="medalTitle">Auszeichnungen</strong><button class="lc-action">Schließen</button></form>
      <div id="medals" tabindex="0"></div>
    </dialog>`
  const $=q=>root.querySelector(q)
  $('.lc-kicker').textContent=game
  const dialog=$('#statistics'),awardDialog=$('#reportAwards'),focus=$('.lc-focus'),ranks=$('#ranks'),medals=$('#medals')
  const personal=$('.lc-personal'),feature=$('.lc-featured-bonuses')
  const pace=$('.lc-timing'),progressBar=pace.querySelector('progress'),audio=ceremonyAudio()
  $('#details').onclick=()=>dialog.showModal()
  $('#allAwards').onclick=()=>awardDialog.showModal()
  let timer,last,round,start,cueRound,showSession,cueIndex=-1
  const background=[]
  function setVisible(visible){
    if(root.hidden===!visible)return
    root.hidden=!visible
    window.dispatchEvent(new Event('lancadeceremony'))
  }
  function stop(){
    clearInterval(timer)
    last=round=start=null
    showSession=null
    audio.stop()
    dialog.close()
    awardDialog.close()
    for(const node of background.splice(0))node.inert=false
    setVisible(false)
  }
  function button(selector,action,label){
    const b=$(selector)
    b.hidden=!action
    b.onclick=action||null
    if(label)b.textContent=label
    return b
  }
  function update(options){
    const party=window.parent.PARTY,watching=!!party?.watching
    const {count,awards=[],timing,rank,columns,host,session,send,canAdvance=true,again,
      meta='',unit=columns.at(-1),stats,description='',onStep,onCue,summary}=options
    const leader=host&&!watching
    // Some games use the primary action to reopen setup instead of starting
    // a rematch. Keep the existing button IDs, shortcuts and callbacks.
    const lobby='Zur Spiellobby'
    const backLabel=options.backLabel??(leader&&!options.againToLobby?lobby:'Zur Lobby')
    const againLabel=options.againToLobby?lobby:options.againLabel||'Neue Runde'
    const scoring=awards.filter(scoringAward)
    clearInterval(timer)
    if(round!==timing.round){
      round=timing.round
      last=start=null
      audio.stop()
      dialog.close()
      awardDialog.close()
    }
    const sampledStart=performance.now()-timing.elapsed
    start=start==null?sampledStart:Math.min(start,sampledStart)
    const base=rank(0,false)
    const initial=new Map(base.map(row=>[row.id,row.rank]))
    const names=JSON.stringify(base.map(p=>[p.name,p.own]))
    const captionFor=a=>scoringAward(a)?(a.displayBonus||bonus(a.points)+' '+(a.catchup?'Aufholbonus':'Bonuspunkte')):
      a.honor?'Ehrentitel':'Ohne Wertungsbonus'
    function medal(a,rows){
      const item=element('div',null,'lc-medal')
      item.title=a.goal
      const recipient=a.recipient||rows.find(row=>row.id===a.id)?.name
      item.append(element('b',a.name),element('span',[recipient,a.goal,a.result].filter(Boolean).join(' · ')),
        element('strong',captionFor(a)))
      return item
    }
    function render(refresh=false){
      const age=performance.now()-start
      if(age<0)return
      if(root.hidden){
        for(const node of document.body.children){
          if(node===root||node.inert||node.matches('dialog,script,style,[popover]'))continue
          node.inert=true
          background.push(node)
        }
        root.scrollTop=0
        setVisible(true)
      }
      const {from,paid,done}=showStep(count,awards,age,timing.step)
      const intro=!done&&!paid
      const stage=done?2:intro?0:1
      const key=[timing.round,stage,names,watching].join('/')
      const remaining=timing.nextAt-age
      pace.hidden=done||!Number.isFinite(remaining)
      if(!pace.hidden){
        progressBar.max=Math.max(1,timing.nextAt-(timing.phaseAt??0))
        progressBar.value=Math.max(0,remaining)
        const time=$('.lc-time-left'),seconds=Math.ceil(Math.max(0,remaining)/1000)+' s'
        if(time.textContent!==seconds)time.textContent=seconds
      }
      $('#nextAward').disabled=!leader&&age<timing.unlock
      if(key===last&&!refresh)return
      const command=name=>()=>send(name,{round:timing.round,step:timing.step})
      $('#details').hidden=!done
      $('#allAwards').hidden=intro||!awards.length
      if(!intro){
        const awardsButton=$('#allAwards')
        if(awardsButton.dataset.complete!==String(done)){
          awardsButton.dataset.complete=String(done)
          awardsButton.textContent=done?'Alle Auszeichnungen':'Alle Wertungsboni'
        }
      }
      button('#skipReport',leader&&!session&&intro&&command('skipReport'))
      button('#finishReport',leader&&!session&&stage===1&&command('finishReport'))
      button('#nextAward',!done&&!watching&&(leader||canAdvance)&&!(leader&&!session)&&command('nextAward'),
        intro?'Weiter zu den Boni':'Weiter zum Endstand')
      button('#reportBack',done&&!session&&options.back,backLabel)
      button('#again',done&&!session&&!watching&&again,againLabel)
      function updateNote(){
        const progress=session&&party?.roundResult
        if(done&&progress?.canContinue){
          const next=button('#nextAward',()=>{if(party.continueRound())next.disabled=true},
            progress.next?'Weiter zur Session':'Gesamtwertung anzeigen')
        }
        const note=progress?[progress.result?(progress.result.points?bonus(progress.result.points):'0')+' Session-Punkte'+
          (progress.result.bonus?' · Prio ×2':''):'',progress.next?'Als Nächstes: '+progress.next:'Zur Gesamtwertung'].filter(Boolean).join(' · '):
          options.note?.()||(session?'Gleich zurück zur Session …':host?'':'Warte auf die Raumleitung …')
        const text=done?note:''
        const label=$('#reportNote')
        if(label.dataset.message!==text){
          label.dataset.message=text
          label.textContent=text
        }
      }
      showSession=done&&session?updateNote:null
      updateNote()
      if(done)clearInterval(timer)
      if(key===last)return
      const motion=window.LANcadeMotion?.matches??matchMedia('(prefers-reduced-motion: reduce)').matches
      const slide=stage===1&&root.dataset.stage==='0'&&!motion
      const previousY=new Map(slide?Array.from(ranks.querySelectorAll('[data-result-id]'),
        line=>[line.dataset.resultId,line.getBoundingClientRect().top]):[])
      const scroll=ranks.scrollTop
      last=key
      const rows=intro?base:rank(paid,done)
      const rankGain=row=>row?.rank&&initial.get(row.id)?initial.get(row.id)-row.rank:0
      const recipients=rows.filter(row=>scoring.some(a=>a.id===row.id))
      const mover=recipients.reduce((best,row)=>rankGain(row)>rankGain(best)?row:best,null)
      const featured=stage===1?[...scoring].sort((a,b)=>Number(b.id===mover?.id)-Number(a.id===mover?.id)):scoring
      const award=stage===1?featured[0]:null
      const leaders=rows.filter(row=>row.rank===1)
      const entry=award?rows.find(row=>row.id===award.id):done?leaders[0]:rows[from]
      const shared=leaders.length>1
      const winners=leaders.map(p=>p.name).join(' & ')
      const outcome=done&&summary?.(leaders,rows)
      const title=done?'Endstand':intro?'Vor den Boni':'Wertungsboni'
      $('#reportTitle').textContent=title
      $('.lc-up-next').textContent=intro?'Bis zu den Wertungsboni':'Bis zum Endstand'
      $('#reportMeta').textContent=meta
      root.dataset.stage=stage
      $('.lc-track').hidden=!scoring.length
      for(const [i,el] of [...$('.lc-track').children].entries())el.setAttribute('aria-current',i===stage?'step':'false')
      const hero=element('div',null,'lc-hero')
      const label=done?(outcome?.label||(shared?'Geteilter Sieg':entry?'Sieger':'Kein Sieger')):
        award?(scoring.length===1?award.name:'Wertungsboni'):
          shared?'Geteilte Führung':entry?.rank?'Vorläufig in Führung':'Zwischenstand'
      const name=done?(outcome?.name||winners||'Partie beendet'):award?.recipient||(intro&&shared?winners:entry?.name)||game
      const info=done?(outcome?.info??(shared?'Geteilter erster Platz':entry?.detail)):
        mover?initial.get(mover.id)+'. Platz → '+mover.rank+'. Platz':award?[award.goal,award.result].filter(Boolean).join(' · '):entry?.detail
      hero.append(element('small',label),element('strong',name,done?'champ':''),element('span',info))
      const amount=element('div',null,'lc-value')
      const value=award?(scoring.length===1?(award.displayBonus||bonus(award.points)):scoring.length):number(entry?.amount??entry?.values.at(-1))
      const caption=award?(scoring.length>1?'Gewertete Titel':award.displayBonus?'Zeitbonus':'Bonuspunkte'):done&&options.finalUnit||unit
      if(entry)amount.append(element('strong',value),element('small',caption))
      const badge=element('div',null,'lc-badge')
      badge.setAttribute('aria-hidden','true')
      badge.innerHTML=done&&entry?'<svg viewBox="0 0 48 48"><path d="M12 6h24v10c0 11-7 16-12 16s-12-5-12-16zM12 10H4c0 10 3 14 10 14m22-14h8c0 10-3 14-10 14M24 32v9m-9 1h18"/></svg>':'★'
      if(entry&&!done&&!award&&entry.icon)badge.replaceChildren(entry.icon())
      if(entry&&(!done||leaders.length===1)&&!outcome?.name)parent.PARTY?.portrait(hero.querySelector('strong'),entry.partyId??entry.id)
      const light=element('span',null,'lc-reveal-light')
      light.setAttribute('aria-hidden','true')
      focus.replaceChildren(light,badge,hero,amount)
      const own=watching?null:rows.find(row=>row.own)
      const highlights=done?awards.filter(a=>a.honor).slice(0,2):[]
      const honors=$('.lc-honors')
      honors.hidden=!highlights.length
      honors.replaceChildren(...highlights.map(a=>medal(a,rows)))
      personal.hidden=!own
      if(own){
        const ownAward=done&&awards.find(a=>!highlights.includes(a)&&a.id===own.id&&(!a.recipient||a.recipient===own.name))
        const position=own.rank?own.rank+'. Platz':own.hint||'Ohne Platzierung'
        personal.replaceChildren(element('b','Deine Runde'),element('strong',position),
          element('span',ownAward?[ownAward.name,ownAward.result].filter(Boolean).join(' · '):own.detail||own.hint))
      }
      const header=element('div',null,'rankLine rankHead')
      header.setAttribute('role','row')
      const visibleColumns=done&&options.finalColumns||columns
      for(const text of ['#',options.identity||'Spieler',...visibleColumns]){
        const col=element('span',text);col.setAttribute('role','columnheader');header.append(col)
      }
      ranks.replaceChildren(header)
      for(const row of rows.slice(from)){
        const line=element('div',null,'rankLine')
        line.dataset.resultId=row.id
        line.setAttribute('role','row')
        if(row.slot!=null)line.dataset.slot=row.slot
        if(!watching&&row.own)line.classList.add('mine','own')
        if(done&&row.rank===1)line.classList.add('first')
        if(stage===1&&recipients.includes(row))line.classList.add('earned')
        const place=element('b',row.rank||'–')
        const diff=paid&&!(done&&options.finalColumns)?rankGain(row):0
        if(diff){
          line.classList.add('moved')
          place.append(element('small',(diff>0?'▲':'▼')+Math.abs(diff),diff>0?'up':'down'))
        }
        const player=element('div',row.name,'lc-name')
        parent.PARTY?.portrait(player,row.partyId??row.id)
        if(!watching&&row.own)player.append(element('small','Du','lc-you'))
        if(row.hint)player.append(element('small',row.hint))
        if(row.ready!=null){const ready=element('small');ready.dataset.rematch=row.ready;player.append(ready)}
        line.append(place,player,...row.values.map(v=>element('span',number(v))))
        for(const cell of line.children)cell.setAttribute('role','cell')
        ranks.append(line)
      }
      ranks.scrollTop=scroll
      if(slide)for(const line of ranks.querySelectorAll('[data-result-id]')){
        const distance=previousY.get(line.dataset.resultId)-line.getBoundingClientRect().top
        if(distance&&Number.isFinite(distance))line.animate(
          [{transform:'translateY('+distance+'px)'},{transform:'translateY(0)'}],
          {duration:520,easing:'cubic-bezier(.2,.7,.25,1)'})
      }
      $('.lc-bonuses').hidden=stage!==1
      feature.replaceChildren(...(stage===1?featured.slice(0,2).map(a=>medal(a,rows)):[]))
      medals.replaceChildren(...(done?awards:paid?scoring:[]).map(a=>medal(a,rows)))
      const box=$('#statTable')
      box.replaceChildren()
      if(stats)stats(box,rows,paid,done)
      else box.append(statistics(['Platz','Name',...visibleColumns],rows.map(r=>({values:[r.rank||'–',r.name,...r.values]}))))
      if(done&&scoring.length){
        const before=element('details',null,'lc-before-bonuses')
        before.append(element('summary','Grundwertung vor den Boni'),
          statistics(['Platz','Name',...columns],base.map(r=>({values:[r.rank||'–',r.name,...r.values]}))))
        box.append(before)
      }
      $('#scoring').textContent=description
      const step={done,award,rows,from,paid,leaders}
      onStep?.(step)
      if(cueRound!==timing.round){cueRound=timing.round;cueIndex=-1}
      const cue=done?'final':award?'award':intro&&from<count?'place':null
      const index=stage
      if(cue&&index>cueIndex){
        cueIndex=index
        onCue?.({...step,cue})
        if(age-(timing.phaseAt??0)<1600)audio.effect(cue,!!onCue)
      }
      if(cue)audio.show(cue,options.createScore)
    }
    timer=setInterval(render,90)
    render(true)
  }
  window.addEventListener('lancadeseriesresult',()=>{if(!root.hidden)showSession?.()})
  return {root,stop,update,actions:$('.lc-actions'),extra:$('.lc-extra')}
}

// Adapters for games that settle the entire result before revealing titles.
export function gameReport(game,id){
  const view=ceremony(game,id)
  return { ...view, present({report,rows,rank=()=>rows,send,...options}){
    if(!report)return
    view.update({...options,count:rows.length,timing:report,awards:report.awards,
      rank,send:(type,data)=>send({type,...data})})
  }}
}
