import {arcadeKit} from './portraits.js'

// Local film-crew captions, separate from the timing and obstacle cues.
const lines={
  start:[
    ['Reiterstellung? Diesmal mit Steigbügeln.','Riding position? This time with stirrups.'],
    ['Im Drehbuch stand „oben ohne“. Dann kam die Helmpflicht.','The script said “topless”. Then came the helmet rule.'],
    ['Beim Casting war von einem Hengst die Rede. Der hier wiehert.','Casting called for a stud. This one neighs.']
  ],
  bonus:['Achtmal am Stück. Und das ohne Schnitt!','Eight in a row. All in one take!'],
  early:['Zu früh gekommen? Wir schneiden das raus.','Came too soon? We’ll cut that bit.'],
  late:['Na, brauchst du noch einen Moment?','Need another minute?'],
  streak:['Sechzehn am Stück? Ganz schön ausdauernd!','Sixteen in a row? That’s stamina!'],
  full:['Kurz vor dem Höhepunkt!','Ready for the climax!'],
  turbo:['Jetzt gibt’s kein Halten mehr!','No holding back now!'],
  hit:['Ein bisschen härter darf’s sein!','A little harder, please!'],
  block:['Heute gibt’s keine Sonderbehandlung!','No special treatment today!'],
  pass:['Das Feld wird von hinten aufgerollt!','Coming from behind!'],
  risk:['Das war ’ne ganz enge Nummer.','Now that was a tight squeeze.'],
  again:['Schon bereit für die nächste Runde?','Ready for another round already?'],
  rest:['Auch ein guter Ritt braucht mal ’ne Drehpause.','Even a great ride needs a break between takes.'],
  half:['Halbzeit. Wer hat hier „Kurzfilm“ gesagt?','Halfway there. Who said this was a short?'],
  clear:['Die Latte steht noch. Perfekt!','Cleared it and the pole’s still up!'],
  crash:['Die Latte ist gefallen. Schnitt!','The pole’s gone down. Cut!'],
  sprint:['Heute gewinnt, wer zuerst kommt!','Today you win by coming first!'],
  rhythm:['Was für ein Rhythmus! Die Kamera wackelt schon.','What a rhythm! Even the camera’s shaking.'],
  first:['Die Kameras laufen. Aufsitzen!','Cameras rolling. Mount up!']
}

export function raceCommentary(){
  const shown=new Set()
  let startAt,until,caption,last,repeat=false
  return (state,player,english)=>{
    if(globalThis.lcPersonal?.comments===false||!arcadeKit(player?.portrait)||player.finishAt!=null||state.startAt==null)return ''
    const {now,trackLength}=state
    if(startAt!==state.startAt){
      repeat=startAt!=null
      startAt=state.startAt
      last=null
      shown.clear()
      until=-Infinity
    }
    const previous=last
    last=player
    if(now<until)return caption
    // Let a caption breathe, and never replay a stale event after a reconnect.
    if(now<until+3500)return ''
    const recent=at=>at!=null&&now-at<300
    let key
    if(now<startAt)key=repeat?'again':player.portrait%4===0?'first':'start'
    else if(player.distance>=trackLength-130)key='sprint'
    else if(recent(player.parryAt))key='block'
    else if(previous&&player.turboUntil>previous.turboUntil)key='turbo'
    else if(previous&&player.landed>previous.landed)key='hit'
    else if(recent(player.clearAt))key=player.jumpGrade==='risk'?'risk':'clear'
    else if(recent(player.crashAt))key='crash'
    else if(recent(player.bonusAt))key=player.combo>=24?'rhythm':player.combo>=16?'streak':'bonus'
    else if(player.energy===100&&!shown.has('full'))key='full'
    else if(previous&&player.liveRank<previous.liveRank)key='pass'
    else if(recent(player.missAt)&&player.missAt===player.kickAt)
      key=player.restMiss?'rest':player.offset<0?'early':'late'
    else if(player.distance>=trackLength/2&&player.distance<trackLength/2+15)key='half'
    if(!key||shown.has(key))return ''
    shown.add(key)
    const line=key==='start'?lines.start[(player.portrait+Math.floor(startAt/1000))%lines.start.length]:lines[key]
    until=key==='start'?startAt:now+3000
    caption=line[english?1:0]
    return caption
  }
}
