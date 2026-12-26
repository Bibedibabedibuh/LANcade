import {showDuration,showStep} from './reveal.js'

export const number=value=>typeof value==='number'?value.toLocaleString('de-DE'):value??'–'
export const bonus=value=>value?'+'+number(value):'–'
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
        <ol class="lc-track"><li>Plätze</li><li>Titel</li><li>Endstand</li></ol></div>
      <div class="lc-focus" aria-live="polite" aria-atomic="true"></div>
      <div class="lc-ledger">
        <div class="lc-block"><div class="lc-caption">Rangliste<small id="reportMeta"></small></div>
          <div id="ranks" tabindex="0" role="table" aria-label="Rangliste"></div></div>
        <div class="lc-block"><div class="lc-caption">Auszeichnungen<small id="medalTitle"></small></div>
          <div id="medals" tabindex="0"></div></div>
      </div>
      <div class="lc-extra"></div>
      <div class="lc-actions">
        <button id="details" class="lc-action">Statistik</button>
        <span id="reportNote"></span>
        <div class="lc-result-ready"></div>
        <button id="skipReport" class="lc-action">Plätze überspringen</button>
        <button id="finishReport" class="lc-action">Direkt zum Endstand</button>
        <button id="nextAward" class="lc-action lc-go">Weiter</button>
        <button id="reportBack" class="lc-action" hidden>Zur Auswahl</button>
        <button id="again" class="lc-action lc-go">Neue Runde</button>
      </div>
    </div>
    <dialog id="statistics" aria-labelledby="statsTitle">
      <form method="dialog"><strong id="statsTitle">Rundenstatistik</strong><button class="lc-action">Schließen</button></form>
      <div id="statTable" tabindex="0"></div><p id="scoring"></p>
    </dialog>`
  const $=q=>root.querySelector(q)
  $('.lc-kicker').textContent=game
  const dialog=$('#statistics'),focus=$('.lc-focus'),ranks=$('#ranks'),medals=$('#medals')
  $('#details').onclick=()=>dialog.showModal()
  let timer,last,previous,initial,round,start,cueRound,cueIndex=-1
  const background=[]
  function setVisible(visible){
    if(root.hidden===!visible)return
    root.hidden=!visible
    window.dispatchEvent(new Event('lancadeceremony'))
  }
  function stop(){
    clearInterval(timer)
    last=previous=initial=round=start=null
    dialog.close()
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
    const watching=!!window.parent.PARTY?.watching
    const {count,awards=[],timing,rank,columns,host,session,send,canAdvance=true,again,
      meta='',unit=columns.at(-1),stats,description='',onStep,onCue,summary}=options
    const leader=host&&!watching
    const duration=timing.duration??showDuration(count)
    clearInterval(timer)
    if(round!==timing.round){
      round=timing.round
      last=previous=initial=start=null
    }
    if(!background.length){
      for(const node of document.body.children){
        if(node===root||node.inert||node.matches('dialog,script,style,[popover]'))continue
        node.inert=true
        background.push(node)
      }
      root.scrollTop=0
    }
    setVisible(true)
    const sampledStart=performance.now()-timing.elapsed
    start=start===null?sampledStart:Math.min(start,sampledStart)
    const names=JSON.stringify(rank(0,false).map(p=>p.name))
    function render(refresh=false){
      const age=performance.now()-start
      const {from,paid,done}=showStep(count,awards.length,age,timing.step,duration)
      const intro=age<duration
      const stage=done?2:intro?0:1
      const key=[timing.round,from,paid,stage,names,watching,age>=0].join('/')
      $('#nextAward').disabled=age<timing.unlock
      if(key===last&&!refresh)return
      const command=name=>()=>send(name,{round:timing.round,step:timing.step})
      $('#details').hidden=intro
      button('#skipReport',leader&&!session&&intro&&age>=0&&command('skipReport'))
      button('#finishReport',leader&&!session&&stage===1&&paid<awards.length&&command('finishReport'))
      button('#nextAward',stage===1&&!watching&&(leader||canAdvance)&&command('nextAward'),paid===awards.length?'Endstand':'Weiter')
      button('#reportBack',done&&!session&&options.back,options.backLabel)
      button('#again',done&&!session&&!watching&&again,options.againLabel||'Neue Runde')
      $('#reportNote').textContent=done?(options.note?.()||(session?'Gleich zurück zur Session …':host?'Endstand':'Warte auf den Spielleiter …')):
        intro?'Platzierungen':!paid?'Jetzt folgen die Auszeichnungen.':paid+' / '+awards.length+' Auszeichnungen'
      if(done)clearInterval(timer)
      if(key===last)return
      last=key
      const rows=rank(paid,done)
      if(!initial&&paid)initial=new Map(rank(0,false).map(row=>[row.id,row.rank]))
      const award=stage===1&&awards[paid-1]
      const leaders=rows.filter(row=>row.rank===1)
      const entry=award?rows.find(row=>row.id===award.id):done?leaders[0]:rows[from]
      const shared=leaders.length>1
      const winners=leaders.map(p=>p.name).join(' & ')
      const outcome=done&&summary?.(leaders,rows)
      const title=done?'Endstand':intro?'Platzierungen':paid?'Auszeichnung '+paid+' von '+awards.length:'Auszeichnungen'
      $('#reportTitle').textContent=title
      $('#reportMeta').textContent=meta
      root.dataset.stage=stage
      $('.lc-track').children[1].hidden=!awards.length
      for(const [i,el] of [...$('.lc-track').children].entries())el.setAttribute('aria-current',i===stage?'step':'false')
      const hero=element('div',null,'lc-hero')
      const label=done?(outcome?.label||(shared?'Geteilter Sieg':entry?'Sieg':'Kein Sieger')):
        award?award.name:!entry?'Runde beendet':intro?(entry.rank?entry.rank+'. Platz':'Ohne Platzierung'):'Vorläufiger Stand'
      const name=done?(outcome?.name||winners||'Partie beendet'):award?.recipient||entry?.name||game
      const info=done?(outcome?.info??(shared?'Geteilter erster Platz':entry?.detail)):award?award.goal+' · '+award.result:entry?.detail
      hero.append(element('small',label),element('strong',name,done?'champ':''),element('span',info))
      const amount=element('div',null,'lc-value')
      const value=award?(award.points?bonus(award.points):'Titel'):number(entry?.amount??entry?.values.at(-1))
      const caption=award?(award.catchup?'Aufholbonus':award.points?'Bonuspunkte':award.honor?'Ehrentitel':'Limit erreicht'):done&&options.finalUnit||unit
      if(entry)amount.append(element('strong',value),element('small',caption))
      const badge=element('div',null,'lc-badge')
      badge.setAttribute('aria-hidden','true')
      badge.innerHTML=done&&entry?'<svg viewBox="0 0 48 48"><path d="M12 6h24v10c0 11-7 16-12 16s-12-5-12-16zM12 10H4c0 10 3 14 10 14m22-14h8c0 10-3 14-10 14M24 32v9m-9 1h18"/></svg>':'★'
      if(entry&&!done&&!award&&entry.icon)badge.replaceChildren(entry.icon())
      if(entry&&(!done||leaders.length===1)&&!outcome?.name)parent.PARTY?.portrait(hero.querySelector('strong'),entry.partyId??entry.id)
      focus.replaceChildren(badge,hero,amount)
      const header=element('div',null,'rankLine rankHead')
      header.setAttribute('role','row')
      for(const text of ['#',options.identity||'Spieler',...(done&&options.finalColumns||columns)]){
        const col=element('span',text);col.setAttribute('role','columnheader');header.append(col)
      }
      ranks.replaceChildren(header)
      for(const row of rows.slice(from)){
        const line=element('div',null,'rankLine')
        line.setAttribute('role','row')
        if(row.slot!=null)line.dataset.slot=row.slot
        if(!watching&&row.own)line.classList.add('mine','own')
        if(done&&row.rank===1)line.classList.add('first')
        if(award&&award.id===row.id)line.classList.add('earned')
        const place=element('b',row.rank||'–')
        const old=(done?initial:previous)?.get(row.id)
        const diff=old&&row.rank?old-row.rank:0
        if(diff){
          line.classList.add('moved')
          place.append(element('small',(diff>0?'▲':'▼')+Math.abs(diff),diff>0?'up':'down'))
        }
        const player=element('div',row.name,'lc-name')
        parent.PARTY?.portrait(player,row.partyId??row.id)
        if(row.hint)player.append(element('small',row.hint))
        if(row.ready!=null){const ready=element('small');ready.dataset.rematch=row.ready;player.append(ready)}
        line.append(place,player,...row.values.map(v=>element('span',number(v))))
        for(const cell of line.children)cell.setAttribute('role','cell')
        ranks.append(line)
      }
      previous=new Map(rows.map(p=>[p.id,p.rank]))
      if(!paid)initial=previous
      const highlighted=ranks.querySelector('.earned')
      ranks.scrollTop=highlighted&&highlighted.offsetTop+highlighted.offsetHeight>ranks.clientHeight?
        Math.max(0,highlighted.offsetTop-ranks.clientHeight/2):0
      $('#medalTitle').textContent=paid+' / '+awards.length
      medals.replaceChildren()
      if(!paid)medals.append(element('p',awards.length?'Nach den Platzierungen werden die Titel aufgedeckt.':'Diese Runde wurden keine Titel vergeben.'))
      for(const a of awards.slice(0,paid).reverse()){
        const medal=element('div',null,'lc-medal')
        medal.title=a.goal+' · '+a.result
        medal.append(element('b',a.name),element('span',(a.recipient||rows.find(row=>row.id===a.id)?.name)+' · '+a.result),
          element('strong',a.points?bonus(a.points):'★'))
        medals.append(medal)
      }
      medals.scrollTop=0
      const box=$('#statTable')
      box.replaceChildren()
      if(stats)stats(box,rows,paid,done)
      else box.append(statistics(['Platz','Name',...columns],rows.map(r=>({values:[r.rank||'–',r.name,...r.values]}))))
      $('#scoring').textContent=description
      const step={done,award,rows,from,paid,leaders}
      onStep?.(step)
      if(cueRound!==timing.round){cueRound=timing.round;cueIndex=-1}
      const cue=done?'final':award?'award':intro&&from<count?'place':null
      const index=done?count+awards.length+1:award?count+paid:count-from
      if(cue&&index>cueIndex){
        cueIndex=index
        onCue?.({...step,cue})
      }
    }
    timer=setInterval(render,90)
    render(true)
  }
  return {root,stop,update,actions:$('.lc-actions'),extra:$('.lc-extra')}
}

// Adapters for games that settle the entire result before revealing titles.
export function gameReport(game,id){
  const view=ceremony(game,id)
  return { ...view, present({report,rows,send,...options}){
    if(!report)return
    view.update({...options,count:rows.length,timing:report,awards:report.awards,
      rank:()=>rows,send:(type,data)=>send({type,...data})})
  }}
}
