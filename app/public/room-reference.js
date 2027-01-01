export const optionTitles={
  round:['Spielablauf','Round setup'],field:['Spielfeld und Umgebung','Field and environment'],
  rules:['Regeln und Wertung','Rules and scoring'],extras:['Zusatzregeln','Modifiers'],
  personal:['Persönliche Einstellungen','Personal settings'],teams:['Bots und Teams','Bots and teams']
}

// Irrelevant controls retain their settings tooltips. The guide only lists
// rules that explain a consequence in the selected round.
const omit={
  hoehenrausch:['#seconds','#assist','#contact'],
  aimgott:['#ruleLimit','#openRules','#teams'],
  brickstorm:['#minutes','#speed','#scenes button[aria-pressed=true]','#wins'],
  cableclash:['#cableStyle','#plugStyle','#highlight','#nameTags','#gridStyle','#powers','#events','#retain'],
  castle:['select[data-key=land]','select[data-key=gore]','#roster [aria-pressed=true] b'],
  dagebaem:['#selectedName'],galaxy:['#ships [aria-pressed=true] b'],
  jumpprix:['#weather','#daylight','#skin','#events'],
  kart95:['#track','#world','#driftSounds','#driver','#field','#coinLine'],
  kickring:['#minutes .active'],kronenkrawall:['#theme'],
  funtracks:['#daylight','#weather','#car'],
  rohrkrepierer:['#bounty','#tiebreak'],
  rtminigolf:['#contacts'],toyboxtnt:['#switches'],
  triggerfriends:['#friendlyFire','#winTarget']
}

export function optionGuide(options,t,make,id,scope){
  const entries=options.filter(([selector,,,,,meta])=>!meta.overview&&!meta.live&&!omit[id]?.includes(selector))
  const root=make('div','room-reference')
  root.translate=false
  const allowed=(selector,key)=>{
    if(id==='aimgott'&&selector.startsWith('[data-side]'))return scope.querySelector('#teams').checked
    if(id==='brickstorm'){
      if(selector.startsWith('#chaos')&&selector!=='#chaos'){
        return scope.querySelector('#chaos')?.checked && scope.querySelector(selector)?.checked &&
          (key==='storm'||selector!=='#chaosKernschmelze')
      }
      if(selector==='#strength')return key!=='classic'
      if(selector.includes('[data-team]'))return scope.querySelector('#goal [aria-pressed=true]')?.value==='team'
      const input=selector&&scope.querySelector(selector)
      if(input?.type==='checkbox')return input.checked
    }
    if(id==='kart95'){
      if(key==='trial')return ['#cc','#mirror','#automatic','#driftTurbo'].includes(selector)
      if(key==='arena'&&['#laps:not([hidden]),#balloons:not([hidden])','#startTurbo','#slipstream','#driftTurbo'].includes(selector))return false
    }
    if(id==='rohrkrepierer'){
      const turns=scope.querySelector('#combat').value==='1'
      if(selector.startsWith('#turn'))return turns
      if(selector==='#duration')return !turns
    }
    if(id==='funtracks'){
      if(selector==='#lapCount'||selector==='#teamMode')return key!=='sprint'
      if(selector==='#track')return key==='cup'
    }
    if(id==='chaosconquer'&&selector==='#teamCount')return key==='teams'
    return true
  }
  function list(rows){
    const dl=make('dl','room-option-help')
    for(const [,de,tip,en,description] of rows){
      dl.append(make('dt','',t(de,en)),make('dd','',t(tip,description)))
    }
    return dl
  }
  // An option shared by several modes is explained once, when one of them
  // is selected. Unique rules can also be found next to the alternative.
  function related(mode,current){
    if(!mode||mode===current)return
    const rows=entries.filter(row=>row[5].modes?.length===1&&row[5].modes[0]===mode)
    if(!rows.length)return
    const details=make('details','room-chapter')
    details.append(make('summary','',t('Details','Details')+' ('+rows.length+')'),list(rows))
    return details
  }
  let previous
  function refresh(key){
    const active=entries.filter(([selector,,,,,meta])=>(!meta.modes||meta.modes.includes(key))&&allowed(selector,key))
    const signature=JSON.stringify(active.map(row=>row[0]))
    if(previous===signature)return
    previous=signature
    const expanded=new Set([...root.querySelectorAll('details[open]')].map(d=>d.dataset.group))
    const categories=active.length>10?[
      ['round',['Rundeneinstellungen','Round settings'],['round','field','rules']],
      ['extras',optionTitles.extras,['extras']],
      ['players',['Spieler und Teams','Players and teams'],['personal','teams']]
    ]:[['round',['Rundeneinstellungen','Round settings'],Object.keys(optionTitles)]]
    const nodes=[]
    for(const [group,title,include] of categories){
      const rows=active.filter(row=>include.includes(row[5].group))
      if(!rows.length)continue
      if(active.length<=5){nodes.push(list(rows));continue}
      const category=make('details','room-chapter')
      category.dataset.group=group
      category.open=expanded.has(group)
      category.append(make('summary','',t(...title)),list(rows))
      nodes.push(category)
    }
    root.replaceChildren(...nodes)
  }
  return {root,refresh,related,available:entries.length>0}
}

const topics={
  points:['Punktevergabe','Points'],
  respawn:['Wiedereinstieg','Respawning'],tie:['Gleichstand','Ties'],example:['Beispiel','Example']
}

export function scoreGuide({id,scope,guide,make,t,score}){
  const goal=id==='bugbusters'?scope.querySelector('#modeHint'):null
  let previous
  if(goal)score.append(goal)
  return selected=>{
    const key=selected[0]?.key
    const settings=name=>scope.querySelector('select[data-key="'+name+'"]')?.value
    const checked=name=>scope.querySelector('#'+name)?.checked
    const bonus=checked('bonusAwards')
    const waves=settings('waves'),end=settings('finale')
    const powers=scope.querySelector('#powers')?.value,assist=scope.querySelector('#assist')?.value
    const signature=JSON.stringify([selected,waves,end,bonus,powers,assist,scope.querySelector('#combat')?.value])
    if(previous===signature)return
    previous=signature
    const parts={win:guide.scores?.[key]??guide.score}
    if(id==='triggerfriends'&&key==='4')parts.win=['Auch das Ausschalten des gegnerischen Teams entscheidet die Runde.','Eliminating the opposing team also wins the round.']
    if(id==='dagebaem')parts.tie=['Fallen die letzten Gegner gleichzeitig, teilen sie den Sieg.','The last fighters share victory if they fall together.']
    if(id==='bugbusters'){
      // The game supplies its live goal, overflow, and tie rules in #modeHint and #fuseHelp.
      parts.win=null
    }
    if(id==='castle'){
      parts.points=waves==='-1'?['Die letzte stehende Burg gewinnt sofort.','The last castle standing wins immediately.']:
        waves==='0'?['Beim Endlosrekord geht es weiter, bis auch die letzte Burg fällt.','An endless run continues until the last castle falls.']:
        end==='2'?['Nach der letzten Welle werden die Gegner immer stärker. Im Wettbewerb gewinnt die letzte stehende Burg.','After the final wave enemies keep getting stronger. The last castle standing wins in competitive play.']:
        end==='1'?['Wehre nach den regulären Wellen den Endgegner ab. Danach zählen die übrigen Burgleben.','Defeat the final boss after the regular waves. Remaining castle health determines the result.']:
        ['Besiege die letzten Gegner. Die Burg mit den meisten übrigen Lebenspunkten liegt vorn.','Defeat the remaining enemies. The castle with the most health leads.']
      if(key!=='0')parts.tie=['Bei gleichen Burgleben entscheidet der spätere Fall, danach die Zahl der Abschüsse.','For equal castle health, falling later wins, then more kills.']
    }
    if(id==='kickring')parts.example=['Mit zwei Serienfeldern bringt dein nächstes Tor zwei Punkte.','With two streak bars your next goal earns two points.']
    if(id==='toyboxtnt')parts.tie=['Bei gleich vielen Siegen gewinnt die kleinere Summe der Platzierungen.','Equal wins are decided by the lowest sum of finishing positions.']
    if(id==='triggerfriends'&&key==='0')parts.tie=['Bei gleicher Punktzahl gewinnt, wer seltener stirbt.','Fewer deaths break a points tie.']
    if(id==='rohrkrepierer'&&key!=='1'){
      parts.win=['Abschuss +3, Vorlage +1, Selbstunfall −1.','Kill +3, assist +1, self-destruct −1.']
      if(key==='3')parts.points=guide.scores[key]
      if(scope.querySelector('#combat').value==='0')parts.respawn=['Nach dem Abschuss kehrst du nach 2 Sekunden zurück. Dein Schutz endet nach 1,5 Sekunden oder beim Feuern.','Respawn after 2 seconds. Protection ends after 1.5 seconds or when you fire.']
    }
    if(id==='panic'&&['endless','time'].includes(key))parts.win=['Dreierreihe 30 Punkte, Viererreihe 60. Zwei Dreierreihen in einer Kette ergeben 30 + 30 + 50 = 110 Punkte.','Three tiles earn 30 points and four earn 60. Two matches of three in a chain earn 30 + 30 + 50 = 110 points.']
    if(id==='hoehenrausch'){
      const rate=key==='long'?10:powers==='0'&&assist!=='2'?40:35
      parts.win=[rate+' Punkte pro Meter, 25 pro Uran.',rate+' points per metre, 25 per uranium pickup.']
    }
    if(id==='funtracks'&&['solo','cup'].includes(key)){
      parts.win=['Letzter Platz 3 Punkte, jeder bessere Platz +3, Ausfall 0. Bei mindestens zwei menschlichen Fahrern im Ziel bringt die alleinige Bestzeit +2.','Last place earns 3 points, each higher place +3, retirements 0. With at least two human finishers the outright fastest lap earns +2.']
    }
    if(id==='kart95'){
      const format=selected[1]?.key
      if(key==='arena')parts.win=format==='true'?['Nach dem letzten Ballon scheidest du aus.','Lose your last balloon and you are out.']:['Treffer zählen bis zum Abpfiff.','Hits count until the final whistle.']
      if(key==='race')parts.win=Number(format)>=2?['Alle Platzierungspunkte deines Teams zählen zusammen.','Add the finishing points of all teammates.']:
        format==='1'?['Dein Ausscheiden bestimmt deine Platzierung.','Elimination order determines your rank.']:
        bonus?['Titel können die Reihenfolge im Ziel noch verändern.','Awards can change the finishing order.']:['Ohne Titelboni zählt nur die Zielreihenfolge.','Without award bonuses only finishing order counts.']
      if(['cup','series'].includes(key)||key==='race'&&(bonus||Number(selected[1]?.key)>=2)){
        const points='15 · 12 · 10 · 9 · 8 · 7 · 6 · 5 · 4 · 3 · 2 · 1'
        parts.points=['Plätze 1 bis 12 · '+points+(bonus?'. Pro Titel kommt ein Punkt dazu, höchstens zwei pro Rennen.':''),'Places 1 to 12 · '+points+(bonus?'. Add one point per title, up to two per race.':'')]
        if(key!=='race'){
          parts.tie=['Zuerst zählen mehr Siege, dann die bessere Platzierung im letzten Rennen.','More wins break ties, then the better finish in the last race.']
        }
      }
    }
    if(id==='cableclash'&&key==='combined'){
      parts.example=parts.win
      parts.win=['Addiere zur Sammelsumme das Dreifache deiner Endlänge.','Add three times your final length to your collection total.']
    }
    const nodes=[goal??make('p','room-score-text',t(...parts.win))]
    for(const [part,title] of Object.entries(topics)){
      if(!parts[part])continue
      nodes.push(make('h4','room-subtitle',t(...title)),make('div','room-score-text',t(...parts[part])))
    }
    score.replaceChildren(...nodes)
  }
}
