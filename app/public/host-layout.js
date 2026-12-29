// The menu owns placement, not values. Move the live controls once, after
// room-help has collected descriptions and before the menu starts observing.
const layouts={
  aimgott:'tab',brickstorm:'tab',cableclash:'tab',castle:'tab',kart95:'tab',triggerfriends:'tab',
  hoehenrausch:'group',rohrkrepierer:'group',
  galopp:'inline',tauziehen:'fixed',
  bugbusters:'inline',dagebaem:'inline',galaxy:'inline',jetoni:'inline',jetpackjumble:'inline',
  jumpprix:'inline',kickring:'inline',funtracks:'inline',motocross:'inline',panic:'inline',rtminigolf:'inline',
  thronewars:'inline',toyboxtnt:'inline'
}

export function hostLayout({id,scope,main,rules,lineup,make,t}){
  const kind=layouts[id]??'tab'
  const view={separate:kind==='tab'}
  const find=key=>scope.querySelector('#'+key)
  const field=key=>find(key).closest('label')
  const title=(de,en)=>{
    const node=make('div','host-title',t(de,en))
    node.setAttribute('role','heading')
    node.setAttribute('aria-level','3')
    node.translate=false
    return node
  }
  const group=(...children)=>{
    const box=make('div','host-fields')
    box.append(...children)
    return box
  }
  const fold=(de,en,...children)=>{
    const box=make('details','host-fold')
    const summary=make('summary','',t(de,en))
    summary.translate=false
    box.append(summary,...children)
    return box
  }
  function caption(key,de,en){
    const select=find(key),label=make('label','host-caption room-field')
    const text=make('span','',t(de,en))
    text.translate=false
    select.before(label)
    label.append(text,select)
  }
  const modeTitle=()=>title('Spielmodus','Game mode')
  if(kind==='fixed'){
    main.prepend(title('Spielformat','Game format'))
    const facts=make('dl','host-facts')
    facts.translate=false
    const entries=[
      ['Teams',t('Blau gegen Orange','Blue vs Orange')],
      ['Start',t('Mindestens ein Spieler oder Bot je Seite','At least one player or bot per side')],
      [t('Ziel','Goal'),t('Rotes Band zum eigenen Pfosten ziehen','Pull the red ribbon to your post')]
    ]
    for(const [name,value] of entries)facts.append(make('dt','',name),make('dd','',value))
    main.append(facts)
  }
  switch(id){
    case 'funtracks':
      main.prepend(title('Rennformat','Race format'))
      break
    case 'galopp':
      main.prepend(title('Rennformat','Race format'))
      break
    case 'aimgott':
      main.prepend(find('modes'),find('teamToggle'),find('teamInfo'),find('teamWarning'))
      break
    case 'brickstorm':{
      main.prepend(find('modeSettings'))
      field('same').before(title('Steine und Reihen','Pieces and rows'))
      field('auto').before(title('Ausgleich und Endphase','Balance and endgame'))
      field('auto').after(field('comeback'),field('feverMode'),field('sudden'),field('finale'))
      field('chaos').before(title('Ereignisse und Extras','Events and extras'))
      const powers=find('powerRules'),count=find('powerCount')
      const box=fold('Power-ups','Power-ups',find('powerChoices'))
      box.firstChild.append(count)
      powers.querySelector('h2').replaceWith(box)
      const chaos=find('chaosSettings')
      chaos.classList.add('host-fold')
      const actions=[]
      view.refresh=host=>{
        for(const row of actions)row.toggleAttribute('hidden',!host)
      }
      for(const list of [find('powerChoices'),find('chaosChecks')]){
        const tools=group()
        actions.push(tools)
        for(const value of [true,false]){
          const button=make('button','',value?t('Alle','All'):t('Keine','None'))
          button.translate=false
          button.onclick=()=>{
            for(const input of list.querySelectorAll('input[type=checkbox]:enabled')){
              if(input.checked!==value)input.click()
            }
          }
          tools.append(button)
        }
        list.before(tools)
      }
      break
    }
    case 'cableclash':
      find('parameterFields').prepend(field('mode'))
      break
    case 'galaxy':{
      const sector=find('sectorSettings'),choices=find('sectorChoices')
      const box=fold('','',choices),selected=make('span','host-current')
      const summary=box.firstChild
      summary.append(find('sectorTitle'),selected)
      summary.translate=true
      box.open=innerWidth>=1200
      sector.append(box)
      main.prepend(sector,find('modeSettings'))
      view.refresh=()=>{
        const value=choices.querySelector('[aria-pressed=true]')?.getAttribute('aria-label')||''
        if(selected.textContent!==value)selected.textContent=value
      }
      break
    }
    case 'jetpackjumble':
      view.refresh=host=>find('repeat').toggleAttribute('disabled',!host)
      break
    case 'panic':
      main.prepend(modeTitle(),find('modes'))
      lineup.querySelector('#names').after(find('balance'))
      break
    case 'bugbusters':
      find('modeField').after(field('seconds'))
      find('rules').prepend(title('Zusatzregeln','Extra rules'))
      break
    case 'hoehenrausch':
      rules.prepend(field('contact'))
      rules.append(field('assist'))
      break
    case 'jumpprix':{
      const options=find('missionOptions')
      find('distance').hidden=true
      for(const key of ['contest','zone','areaCount','minutes','targetCount','events','weather','daylight']){
        const select=find(key)
        options.append(select.labels[0],select)
      }
      main.prepend(options)
      break
    }
    case 'thronewars':{
      const controls=find('visionSettings'),teams=find('teams').closest('.row')
      main.prepend(modeTitle(),find('rules'))
      const grouped=find('grouped'),duration=find('duration')
      teams.append(grouped.labels[0],grouped)
      teams.classList.add('host-fields')
      controls.before(duration.labels[0],duration,title('Darstellung','Presentation'))
      break
    }
    case 'rtminigolf':{
      const worlds=main.querySelector('.worlds')
      worlds.before(title('Kurs','Course'))
      const stages=find('stages')
      worlds.after(fold('Kursvorschau','Course preview',stages))
      field('tour').hidden=true
      find('mode').hidden=true
      main.querySelector('.choices').append(field('seconds'))
      find('hostTools').hidden=true
      break
    }
    case 'kart95':{
      const sky=find('skyTrack').parentElement
      field('weather').after(fold('Wetter pro Strecke','Weather by track',sky))
      for(const row of [sky,find('cc').parentElement])row.classList.add('host-fields')
      caption('cc','Klasse','Class')
      caption('laps','Runden','Laps')
      caption('balloons','Arena-Regel','Arena rule')
      caption('skyTrack','Strecke','Track')
      caption('localSky','Streckenwetter','Track weather')
      const extra=rules.querySelector('.extraRules')
      const technique=group(...['mirror','coinLine','driftTurbo','startTurbo','driftSounds'].map(field))
      extra.classList.add('host-fields')
      extra.before(title('Strecke und Fahrtechnik','Track and driving'),technique,title('Items','Items'))
      extra.after(find('items'),title('Wertung','Scoring'),field('bonusAwards'))
      break
    }
    case 'triggerfriends':
      find('mapChoice').after(fold('Kartenvorschau','Map preview',find('preview')))
      caption('arenaChoice','Karte','Map')
      caption('layout','Waffenverteilung','Weapon layout')
      find('missionOptions').prepend(title('Rundenziel','Round objective'))
      field('fuse').before(title('Bombe','Bomb'))
      find('survivalOptions').prepend(title('Wellen','Waves'))
      find('roundOptions').prepend(title('Rundenziel','Round objective'))
      field('lives').before(title('Rundenziel','Round objective'))
      rules.append(title('Teams','Teams'),find('fireRule'))
      break
  }
  if(kind==='group'){
    const fields=group(...rules.children)
    fields.classList.add('host-extra-rules')
    main.append(title('Zusatzregeln','Extra rules'),fields)
  }else if(!view.separate)main.append(...rules.children)
  return view
}
