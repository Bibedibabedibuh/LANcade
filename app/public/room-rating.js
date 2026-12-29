// Only the server knows the vote totals. Keep them independent of room settings.
export function roomRating(tabs,party,make,t){
  const box=make('div','room-rating')
  box.translate=false
  box.setAttribute('role','group')
  box.ariaLabel=t('Spiel bewerten','Rate this game')
  const choices=make('div','room-stars')
  const prompt=make('button','room-rate-now',t('Jetzt bewerten!','Rate now!'))
  prompt.onclick=()=>buttons[0].focus({preventScroll:true,focusVisible:true})
  const result=make('button','room-average')
  const value=make('strong','')
  const count=make('span','room-vote-count')
  result.setAttribute('aria-live','polite')
  const star=()=>{
    const icon=make('span','room-star')
    icon.ariaHidden='true'
    return icon
  }
  const buttons=[]
  result.append(star(),value,count)
  let editing=false
  for(let n=1;n<=5;n++){
    const button=make('button','')
    button.dataset.stars=n
    button.ariaLabel=n===1?t('1 Stern vergeben','Give 1 star'):t(n+' Sterne vergeben','Give '+n+' stars')
    button.append(star())
    button.onclick=()=>{
      editing=false
      party.rateGame(n)
    }
    choices.append(button)
    buttons.push(button)
  }
  box.append(prompt,choices,result)
  tabs.append(box)

  function refresh(){
    const vote=party.rating
    box.hidden=!vote
    if(!vote)return
    const {mine,names,average,temporary,pending,global,cached,canRate}=vote
    const readOnly=party.watching||!canRate
    if(readOnly)editing=false
    const total=vote.count??names.length
    const voters=names.length?t('Bewertet von ','Rated by ')+names.join(', '):
      total?t('Namen mit verbundenem LANdash-Profil verfügbar','Link a LANdash profile to see names'):
      t('Noch keine Bewertungen','No ratings yet')
    const info=[
      global?(cached?t('LANdash · letzter Stand','LANdash · last update'):'LANdash'):t('Lokaler Durchschnitt','Local average'),
      !canRate&&!party.watching&&t('Zum Bewerten bei LANdash anmelden.','Sign in to LANdash to rate games.'),
      pending&&t('LANdash-Synchronisierung ausstehend','Waiting for LANdash sync'),
      canRate&&temporary&&(!global||pending)&&t('Nur bis zum Serverneustart gespeichert','Saved until the server restarts'),
      voters
    ].filter(Boolean).join('\n')
    const showResult=readOnly||!!mine&&!editing
    const hadFocus=choices.contains(document.activeElement)
    prompt.hidden=showResult||!!mine
    choices.hidden=showResult
    result.hidden=!showResult
    for(const button of buttons){
      button.dataset.tip=button.ariaLabel+'\n'+info
      button.setAttribute('aria-description',info)
      button.classList.toggle('rated',Number(button.dataset.stars)<=mine)
    }
    if(!showResult)return
    const score=average===null?'–':t(average.toFixed(1).replace('.',','),average.toFixed(1))
    const text=score+' / 5'
    value.textContent=text
    count.textContent='('+total+')'
    result.ariaLabel=t('Durchschnitt ','Average ')+text+' ('+total+')'
    result.setAttribute('aria-disabled',String(readOnly))
    result.dataset.tip=info+(mine&&!readOnly?'\n'+t('Deine Wertung ändern','Change your rating')+' · '+mine+' / 5':'')
    result.setAttribute('aria-description',result.dataset.tip)
    if(hadFocus)result.focus({preventScroll:true})
  }
  result.onclick=()=>{
    if(party.watching||!party.rating?.canRate||!party.rating.mine)return
    editing=true
    refresh()
    buttons[party.rating.mine-1].focus({preventScroll:true})
  }
  choices.onfocusout=e=>{
    if(editing&&!box.contains(e.relatedTarget)){
      editing=false
      refresh()
    }
  }
  window.addEventListener('partyratingchange',refresh)
  refresh()
  return {refresh,dispose(){window.removeEventListener('partyratingchange',refresh)}}
}
