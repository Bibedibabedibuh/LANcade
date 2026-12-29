// Input preview is private. Only authoritative motion or a newer snapshot
// can turn on the arrows. Neither a reply nor a timer can start a boost.
export function raceFeedback($,t){
  const boost=$('boost'),hint=$('boostHint'),gain=$('nitroGain'),returning=$('returning')
  const reasons={
    countdown:t('Start abwarten','Wait for green'),
    recovery:t('Wiedereinstieg','Recovering'),air:t('In der Luft','Airborne'),
    flat:t('Plattgedrückt','Flattened'),active:t('Schon aktiv','Already active'),
    unavailable:t('Turbo gesperrt','Turbo unavailable')
  }
  const reserve=$('reserve')
  let hideReserve
  let driver,previous,seq=0,pending,timeout,hideHint,hideGain,hideReturn,landing=false
  function cancel(){
    clearTimeout(timeout)
    pending=null
    boost.removeAttribute('data-pressed')
  }
  function reset(){
    cancel()
    clearTimeout(hideHint)
    clearTimeout(hideGain)
    clearTimeout(hideReturn)
    clearTimeout(hideReserve)
    reserve.classList.remove('converting')
    reserve.hidden=gain.hidden=hint.hidden=returning.hidden=true
    boost.classList.remove('active')
    driver=previous=null
    landing=false
  }
  function press(){
    cancel()
    hint.hidden=true
    boost.setAttribute('data-pressed','')
    pending=++seq
    timeout=setTimeout(cancel,350)
    return pending
  }
  function reply({seq,result}){
    if(!pending||seq!==pending||result==='started')return
    cancel()
    clearTimeout(hideHint)
    if(result==='charging')return
    hint.textContent=reasons[result]??reasons.unavailable
    hint.hidden=false
    hideHint=setTimeout(()=>hint.hidden=true,420)
  }
  function active(on){
    if(on&&!boost.classList.contains('active')){
      cancel()
      hint.hidden=true
    }
    boost.classList.toggle('active',on)
    if(on)$('draft').hidden=true
  }
  function status(state,p,own){
    const key=state.round+'-'+p.slot+'-'+own
    if(driver!==key){reset();driver=key}
    // A redraw after changing preferences may reuse an older HUD snapshot.
    if(previous!==p)active(!!p.turbo)
    const charge=$('charge')
    charge.value=p.charge??0
    $('fuel').style.width=charge.value+'%'
    const badge=$('nitro')
    badge.hidden=state.boostMode!=='expanded'
    if(badge.hidden){
      reserve.hidden=true
      charge.removeAttribute('aria-valuetext')
      previous=p
      return
    }
    badge.textContent='N₂O × '+(p.nitro??0)
    badge.setAttribute('aria-label',t('Gesammelte Nitro-Flaschen','Nitro bottles collected')+' '+(p.nitro??0))
    const bank=p.nitroReserve??0
    const pickup=previous&&p.nitro>(previous.nitro??0)
    const tank=p.nitroTank-(previous?.nitroTank??0)
    // A pickup in the final boost step can be credited between HUD snapshots.
    const converted=previous?.nitroReserve||(pickup&&!tank?p.nitroGain:0)
    if(bank||converted){
      clearTimeout(hideReserve)
      reserve.style.width=(bank||Math.min(charge.value,converted))+'%'
      reserve.hidden=false
      reserve.classList.toggle('converting',!bank)
      if(!bank)hideReserve=setTimeout(()=>reserve.hidden=true,340)
    }
    charge.setAttribute('aria-valuetext',charge.value+'%'+(bank?', Reserve '+bank+'%':''))
    if(own&&pickup){
      const saved=Math.max(0,bank-(previous.nitroReserve??0))
      gain.textContent=tank>0?'N₂O  Tank +'+tank+'%':'N₂O +'+(saved||p.nitroGain)+'%'
      gain.hidden=false
      clearTimeout(hideGain)
      hideGain=setTimeout(()=>gain.hidden=true,700)
    }
    previous=p
  }
  function motion(poses,slot,own){
    const n=slot*40,flags=poses[n+7],status=poses[n+31]
    active(!!(flags&8))
    if(!own)return
    const recovering=!!(flags&160||status&1)
    if(!recovering&&!landing)return
    landing=!!(recovering||flags&1||status&2)
    if(landing&&hint.textContent===reasons.recovery)hint.hidden=true
    const label=recovering?t('Wiedereinstieg','Recovering'):landing?t('Landung','Landing'):t('Weiter!','Go!')
    if(returning.textContent!==label||returning.hidden){
      clearTimeout(hideReturn)
      returning.textContent=label
      returning.hidden=false
      returning.classList.toggle('ready',!landing)
      if(!landing)hideReturn=setTimeout(()=>returning.hidden=true,550)
    }
  }
  return {status,motion,reset,press,reply}
}
