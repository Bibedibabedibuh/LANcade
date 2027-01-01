// The same illustrations and live help nodes serve the lobby and the game.
// Only move them while the lobby is visible. Their IDs and handlers stay intact.
const topics={
  brickstorm:{
    blocks:['Tempo und Konter','Speed and counters'],
    items:['Power-ups','Power-ups','#items'],
    awards:['Auszeichnungen','Awards','#titleList'],
  },
  dagebaem:{moves:['Angriff und Deckung','Attacking and guarding']},
  galaxy:{
    flight:['Flug und Orientierung','Flight and navigation'],
    pickups:['Sammelobjekte','Pickups'],
    weapons:['Waffen ausbauen','Weapon upgrades'],
    formation:['Formationen und Boni','Formations and bonuses'],
    sabotage:['Sabotage','Sabotage'],
    respawn:['Aufholen und Wiedereinstieg','Catch-up and respawning'],
    awards:['Auszeichnungen','Awards']
  },
  hoehenrausch:{
    flow:['Sprünge und Pogo Flow','Jumps and Pogo Flow'],
    pickups:['Power-ups und Störungen','Power-ups and hazards','#legend'],
    routes:['Routen und Abkürzungen','Routes and shortcuts'],
    finish:['Zielhöhe und Andocken','Finish height and docking'],
    catchup:['Aufholboni','Catch-up bonuses']
  },
  jetpackjumble:{
    events:['Items und Ereignisse','Items and events'],
    draft:['Windschatten','Slipstream'],
    coins:['Münzserien und Adrenalin','Coin streaks and adrenaline'],
    routes:['Abkürzungen und Hindernisse','Shortcuts and obstacles']
  },
  kickring:{tackle:['Grätschen und Serien','Tackles and streaks'],shot:['Powerschuss und Abstauber','Power shots and rebounds']},
  rohrkrepierer:{
    weapons:['Waffen und Kisten','Weapons and crates'],
    turns:['Rundenbasierter Kampf','Turn-based combat'],
    aim:['Zielen und Schießen','Aiming and firing'],
    protection:['Schild und Teleport','Shield and teleport'],
    bonus:['Kopfgeld und Vorlagen','Bounties and assists']
  },
  rtminigolf:{
    tee:['Abschlag und Spielzeit','Tee and timing'],
    terrain:['Höhen und Untergrund','Elevation and surfaces'],
    hazards:['Hindernisse und Ballkontakt','Obstacles and collisions']
  },
  toyboxtnt:{
    bombs:['Bomben und Zündzeiten','Bombs and fuses'],
    items:['Extras','Items','#tiles'],
    revenge:['Geisterbomben','Ghost bombs'],
    switches:['Flammen umlenken','Redirecting flames'],
    finale:['Finale und Anzeigen','Finale and indicators']
  },
  triggerfriends:{
    weapons:['Waffen und Fundorte','Weapons and pickups','#arsenal'],
    tactical:['Ausrüstung und Einsatzziele','Equipment and objectives','#tacticalGuide']
  }
}

// Compact lobby references. Native dialogs retain the full technical notes.
const catalog={
  jetpackjumble:{
    events:[
      ['Super Magnet · Portal','Super Magnet · Portal','Münzen anziehen oder 9 m vorspringen.','Attract coins or jump 9 m ahead.'],
      ['Overdrive · Ghost Mode','Overdrive · Ghost Mode','Geschützter Schub oder 4 Sekunden unverwundbar.','Protected boost or 4 seconds of invulnerability.'],
      ['Homing Rocket','Homing Rocket','Trifft den Nächsten vor dir, sonst schützt sie einmal. Erst bei „Höhe wechseln!“ ausweichen.','Targets the next pilot ahead or blocks one hit. Dodge on the height warning.'],
      ['Ereignisse','Events','Doppelte Münzen, mehr Tempo, Raketen oder Dunkelheit. Bei 10 / 25 / 50 / 80 m Rückstand helfen Sammelradius, Overdrive, Sprintringe und Kapseln.','Double coins, speed, rockets or darkness. At 10 / 25 / 50 / 80 m behind, gain pickup range, Overdrive, sprint rings and capsules.']
    ],
    draft:[
      ['Windschatten','Slipstream','Türkisen Pfeilen folgen und nach 0,3 / 0,7 / 1,2 s ausscheren. Stufe 3 zündet automatisch. Pause 5 s, beim selben Piloten 8 s.','Follow cyan arrows and exit after 0.3 / 0.7 / 1.2 s. Level 3 triggers automatically. Wait 5 s, or 8 for the same pilot.'],
      ['Abstand','Gap','Ab Halle 2 zeigt P7 −3,4 m den Rückstand auf Platz sieben. Das Porträt zeigt den Windschattengeber.','From hall 2, P7 −3.4 m means 3.4 m behind seventh. The portrait identifies the pilot ahead.']
    ],
    coins:[
      ['Münzserie','Coin streak','Je 10 Münzen 2 s Schub. Bei 20 Magnet und doppeltes Adrenalin, bei 30 Adrenalin, bei 50 fünf Extramünzen und Schub. Lücken zählen nicht.','Every 10 coins grant 2 s boost. At 20 gain a magnet and double adrenaline, at 30 adrenaline, at 50 five coins and boost. Gaps do not count.'],
      ['Risiko','Risk','Knappes Ausweichen +15–25 %, jedes dritte Mal weitere 30 %. Bei 100 % Schub und Schutz.','Near misses +15–25%, every third adds 30%. At 100% gain speed and protection.']
    ],
    routes:[
      ['Abkürzungen','Shortcuts','Nutze Förderbänder, blaue Röhren, violette Portale und die goldene Mitte der Doppelbügel. Grüne Ringe in den letzten 15 Sekunden.','Use conveyors, blue tubes, purple portals and the gold centre of double gates. Green rings appear in the final 15 seconds.'],
      ['Schutz','Protection','Magnet 7 Sekunden, Münzbonus +5, Luftpolster für einen Treffer. Luftströme versetzen dich.','Magnet 7 seconds, coin bonus +5, cushion blocks one hit. Air currents shift your position.']
    ]
  },
  toyboxtnt:{
    bombs:[
      ['Vorrat','Stock','Erste Zahl an der Bombe. Auf kleinen Bildschirmen blinkt sie bei Nachschub.','First number by the bomb. Flashes on small screens when refilled.'],
      ['Explosion','Blast','Nach 2,4 Sekunden kreuzförmig. Bomben sperren den Rückweg und zünden einander sofort. Kisten bremsen das Feuer einen Schritt.','Cross-shaped after 2.4 seconds. Bombs block the way back and trigger each other instantly. Crates delay fire one step.'],
      ['Extras','Items','Nach dem Feuer einsammeln. Priorität beim Einsatz · gekickte Bombe stoppen, Nachbarbombe schlagen, älteste Funkbombe zünden.','Collect after the fire clears. Priority · stop a kicked bomb, punch an adjacent bomb, detonate the oldest remote bomb.']
    ],
    revenge:[
      ['Geist','Ghost','Am Rand bewegen und Wurfweite ändern. Erster Wurf nach 1 s, dann alle 8 s. Flugzeit 1,25 s bis spätestens zum Finale.','Move along the edge and adjust range. Throw after 1 s, then every 8 s. Flight takes 1.25 s and must finish before the finale.'],
      ['Herz','Heart','Ein direkter Treffer ohne Schutz ermöglicht die Rückkehr mit Grundausstattung. Ein verbrauchtes Schutzherz zählt. Nach erneutem Aus kannst du weiterwerfen.','A direct hit without protection lets you return with basic gear. A spent shield heart counts. Keep throwing after another elimination.']
    ]
  },
  hoehenrausch:{
    flow:[
      ['Rekordlandungen','Record landings','5 Farbspur · 10 Feder +20 % · 15 Musik · 20 Sprung 7 m. Tiefere oder gleiche Landung −2, Absturz −4.','5 trail · 10 spring +20% · 15 music · 20 jump 7 m. Lower or equal landing −2, fall −4.'],
      ['Landung','Landing','Der Pfeil zeigt den Landepunkt. Am Rand wechselst du die Seite. Nach 4 m Fall kehrst du zum höchsten sicheren Tritt zurück.','Follow the landing arrow. Edges wrap around. Fall 4 m to return to the highest safe ledge.'],
      ['Sprünge','Jumps','2,5 m je Sprung, 2,4 s Ladezeit. Doppelsprung auch im Fallen. Pilz und Boostplatte 5 m, erhöhte Pilzseite 6 m.','2.5 m per jump, 2.4 s recharge. Double jump even while falling. Boosters and mushrooms 5 m, raised side 6 m.']
    ],
    routes:[
      ['Sicher','Safe','Türkise Haken markieren breite Tritte. Gegenüber jeder zweiten Risikogabel hilft ein Pilz oder Booster.','Cyan hooks mark wide steps. Every second risk fork offers a mushroom or booster opposite.'],
      ['Risiko','Risk','Orange Ausrufezeichen führen zu mehr Uran. Goldstern +150 Punkte. Ohne Power-ups und Party gibt es gegenüber bei fehlendem Stern einen Kristall.','Orange signs lead to more uranium. Gold star +150 points. Without power-ups or Party, starless forks add a crystal opposite.'],
      ['Abkürzungen','Shortcuts','Tunnel mittig treffen, 0,8 s offen. Risse brechen nach 0,45 s für 4 s. Violette Brücken tragen 1,6 s und verschwinden für 1 s.','Land centrally on tunnels, open 0.8 s. Cracks break after 0.45 s for 4 s. Purple bridges alternate 1.6 s solid and 1 s open.']
    ]
  },
  galaxy:{
    flight:[
      ['Tempo','Speed','Oben bis +20 %, unten bis −20 %. Halte Feuer für Dauerfeuer.','Up to +20% at the top and −20% at the bottom. Hold fire to keep shooting.'],
      ['Orientierung','Navigation','Pfeile zeigen Rivalen, oben voraus und unten dahinter. Grün markiert Ranggewinne, Rot Verluste.','Arrows track rivals ahead at the top and behind at the bottom. Green means a rank gained, red a rank lost.'],
      ['Hindernisse','Obstacles','Kollisionen sind tödlich. Zerschieße Minen und Asteroiden. Bei roten Sperren bleibt nur die Lücke.','Collisions kill. Shoot mines and asteroids. Use gaps in red barriers.'],
      ['Bodenziele','Ground targets','Zerstöre Gebäude, Brücken, Panzer und Schiffe für Punkte. Trümmer sind harmlos.','Destroy buildings, bridges, tanks and ships for points. Debris is harmless.'],
      ['Ausweichen','Dodging','Bei roter Ziellinie seitlich ausweichen, bei Seitenpfeilen nach oben oder unten.','Dodge sideways at a red targeting line, vertically at side arrows.'],
      ['Gegner','Enemies','Falcon zielt direkt, Manta feuert paarweise, Corsair im Fünferfächer. Talons schießen zweimal in dieselbe Richtung.','Falcons aim directly, Mantas fire pairs and Corsairs fire five-shot spreads. Talons fire twice in the same direction.']
    ],
    formation:[
      ['Tempo','Speed','Ab 105 % Tempo +5 %, ab 115 % +10 % für Abschüsse, Bodenziele, Formationen und Arcade-Boni.','At 105% speed gain 5%, at 115% gain 10% on kills, ground targets, formations and arcade bonuses.','score team'],
      ['Staffel','Formation','Ab drei Schiffen alle abschießen, auch mit Nova. +50 pro Schiff. Rammen oder Entkommen bricht die Serie.','Destroy all three or more ships, including with Nova. +50 each. Rams and escapes break the streak.'],
      ['Serie','Streak','Dritte Staffel +500, fünfte +1.000, dann Neustart. Zehn Abschüsse in drei Sekunden +300.','Third formation +500, fifth +1,000 then reset. Ten kills in three seconds +300.'],
      ['Ohne Treffer','Untouched','Vorhut oder Endboss +1.000, je 30 Sekunden Flug +250.','Vanguard or boss +1,000, every 30 seconds in flight +250.'],
      ['Finale','Finale','Ab 30 Sekunden siehst du den Abstand. Bei 15 Sekunden zwei Goldziele für je 150 Punkte. Ab fünf Sekunden nur kurze Angriffe, in der letzten Sekunde keine neuen.','Gap shown at 30 seconds. Two gold targets worth 150 each at 15 seconds. Only short attacks in the last five seconds, none in the final second.','score team boss sabotage']
    ],
    sabotage:[
      ['Angriff','Attack','Ziel wählen und volle Leiste auslösen. Die farbige Kugel trifft nach einer Sekunde.','Select a target and spend a full bar. The coloured orb hits after one second.'],
      ['Schutz','Protection','Rote Sekunden sperren das Ziel für alle, 10 an der Spitze bis 30 am Ende. Aufladung je nach Rang bis zu 5 % schneller.','Red timers lock targets for everyone, 10 seconds for first to 30 for last. Rank speeds charging by up to 5%.'],
      ['Störungen','Disruptions','Je 10 Sekunden. Schrott kostet 12 Energie, Fehlzündung stört nur die Hauptwaffe. Bei Magnetstörung direkt auf Extras zufliegen.','Last 10 seconds. Debris costs 12 energy and misfires only affect the main gun. Fly straight at pickups during magnet failure.'],
      ['Anzeige','Display','Oben siehst du Spiegelung, EMP, Waffenstörung, Schatten oder träge Steuerung durch schwere Fracht. „AKT“ warnt vor Gegnern und Raketen.','Check the top for mirror, EMP, weapon failure, shadows or sluggish heavy cargo. The active indicator warns of enemies and missiles.']
    ],
    awards:[
      ['Titelbonus','Award bonus','250 Punkte pro Spielminute, mindestens 500. Gleichstände zählen nicht. Der erste Titel zählt immer.','250 points per minute played, minimum 500. Ties earn nothing. Your first title always counts.'],
      ['Rückstand','Deficit','Ein oder zwei Titelwerte unter dem Median schalten den zweiten bzw. dritten Bonus frei. Flug und Kampf zählen zuerst.','One or two award values below the median unlock the second or third bonus. Flight and combat come first.'],
      ['Team','Team','Es zählt die Mitte beider Teamstände. Boni gehen ans Team.','Use the midpoint of both teams’ scores. Bonuses go to the team.','team'],
      ['Survival','Survival','Ein oder zwei Leben Rückstand zählen. Punkte entscheiden bei gleichzeitigem Ausscheiden.','Trail by one or two lives. Points break simultaneous eliminations.','survival'],
      ['Boss Rush','Boss Rush','Jeder fehlende Boss zählt, bei Gleichstand die Punkte.','Each missed boss counts, then points break ties.','boss']
    ]
  },
  rohrkrepierer:{
    bonus:[
      ['Schaden','Damage','Rot · eigener Schaden. Gold · direkter Treffer. Türkis · weiterer Schaden. Trefferabzeichen geben keine Punkte.','Red · self damage. Gold · direct hit. Cyan · other damage. Hit awards add no points.'],
      ['Erzfeind','Nemesis','Zwei Abschüsse ohne Revanche markieren den Rivalen. Der dritte gibt drei Streifen. Ein Gegenschlag beendet die Serie.','Two unanswered kills mark your rival. The third earns stripes. Kill them to end the streak.'],
      ['Vorlage','Assist','Ab 25 Schaden oder durch Wegsprengen des Bodens möglich.','Deal at least 25 damage or blast the ground away.']
    ],
    weapons:[
      ['Kesselbolzen','Boiler bolt','Schnell und präzise, 45 Schaden.','Fast and accurate, 45 damage.'],
      ['Maulwurf','Mole','Gräbt sich ein, 32 Schaden.','Burrows before exploding, 32 damage.'],
      ['Drilling','Triple','Teilt sich am Scheitelpunkt, 3 × 24 Schaden.','Splits at the peak, 3 × 24 damage.'],
      ['Pfuschfix','Quick fix','An Kanten entsteht eine Schaumrampe für 12 Sekunden.','Builds a foam ramp on edges for 12 seconds.'],
      ['Hangroller · Kaskade · Kesselknall','Roller · Cascade · Blast','Rollt bergab, setzt fünf Ladungen frei oder erzeugt einen großen Krater.','Rolls downhill, releases five charges or creates a large crater.'],
      ['Schaf · Banane · Suchfunke','Sheep · Banana · Seeker','Im Flug erneut feuern zum Zünden, Teilen in fünf Bananen oder Zielsuchen. Das Schaf zündet spätestens 5 Sekunden nach Landung.','Fire again in flight to detonate, split into five bananas or home in. Sheep detonate within 5 seconds of landing.'],
      ['Hüpfgranate · Luftangriff','Bouncing grenade · Air strike','Vorher Zünder auf 2–5 Sekunden oder Anflugrichtung für fünf Bomben setzen. Panzerkontakt zündet sofort.','Preset a 2–5 second fuse or direction for five bombs. Tank contact detonates immediately.'],
      ['Napalm · Atombombe','Napalm · Nuke','Feuer zieht mit Wind und Gefälle, in Echtzeit 4 Sekunden. Atomexplosion 3 Sekunden nach Aufprall im Warnkreis.','Fire spreads downwind and downhill for 4 seconds in real time. The nuke explodes in the marked circle 3 seconds after impact.'],
      ['Bodentruppen','Ground troops','Fünf Soldaten laufen zum nächsten Gegner und feuern je dreimal. Explosionen stoppen sie.','Five troops approach the nearest enemy and fire three times each. Explosions stop them.'],
      ['Kisten','Crates','Überfahren oder in der Luft sprengen. Grün 55 %, Violett 35 %, Gold 10 %. Weitere Goldkisten landen zwischen Panzern.','Drive over crates or shoot them in midair. Green 55%, purple 35%, gold 10%. Extra gold crates land between tanks.']
    ]
  }
}

const notes={
  rohrkrepierer:{protection:[['Ein Teleport pro Start. Rot markiert blockierte Ziele. Bestätige eine freie Stelle oder wechsle zum Abbrechen die Waffe.','One teleport per spawn. Red marks blocked targets. Confirm a free spot or change weapons to cancel.']]},
  brickstorm:{
    blocks:[
      ['Du kannst jeden Stein einmal parken. Alle 30 Sekunden und nach je zehn Reihen steigt das Tempo.','Hold once per piece. Speed increases every 30 seconds and every ten lines.'],
      ['Aufsetzen · 0,5 s zum Korrigieren. Drehen und Verschieben erneuern die Frist 15-mal je Höhe. Sofortiges Ablegen fixiert den Stein.','Landing · 0.5 s to adjust. Moving or rotating resets the timer 15 times per height. A hard drop locks immediately.'],
      ['Ein komplett leeres Feld bringt 1.500 Punkte pro Level. H3 neben einem Namen bedeutet drei Startreihen.','An empty board earns 1,500 points per level. H3 next to a name means three starting rows.']
    ],
    defense:[
      ['Gelb · Ziel. Ausrufezeichen · Angreifer. In den letzten 3 Sekunden wehrt jede Reihe eine Störreihe ab.','Yellow · target. Exclamation mark · attacker. Each line cleared in the final 3 seconds cancels one incoming line.'],
      ['Treffer in 15 s geben 3 / 5 / 7 s Schutz. Maximal zwei Zeiteffekte. Frost und Spiegel teilen 12 s Sperre.','Hits within 15 seconds grant 3, 5 and then 7 seconds of protection. At most two timed penalties apply at once. Frost and Mirror share a 12-second cooldown.']
    ],
    items:[
      ['Alle 10 bis 15 Steine erscheint ein Kern ✦. Räume ihn für ein Extra ab. Sind deine drei Plätze voll, verfällt es. Gold hilft dir, Rot trifft dein Ziel.','A core ✦ appears every 10–15 pieces. Clear it for an item. If all three slots are full, the reward is lost. Gold helps you, red affects your target.'],
      ['Schild oder Bumerang wehren Extras innerhalb von 1,2 Sekunden ab. Beim Laser wählst du die Spalte, bestätigst mit Ablegen oder brichst mit Linksdrehung ab.','Shield or Boomerang can counter an item within 1.2 seconds. For a laser, choose the column, fire with Drop or cancel with Rotate left.']
    ],
    awards:[['Nur alleinige Bestwerte zählen. Überleben hat in Last Man Standing und Team Battle Vorrang. Pazifist erfordert zwei aktive Spieler und mögliche Angriffe.','Only outright records count. Survival takes priority in Last Man Standing and Team Battle. Pacifist requires two active players and attacks enabled.']]
  },
  dagebaem:{moves:[
    ['Schläge treffen vor dir, Flächenangriffe auch neben dir. Ducken bremst dich und schwächt beide ab. Gegen Spezialangriffe hilft es nicht. Zum Angriff musst du aufstehen.','Punches hit ahead, area attacks also hit nearby opponents. Crouching slows you and softens both, but does not stop specials. Stand to attack.'],
    ['Goldene Pfeile zeigen deine Lebenspunkte. Die Spezialenergie lädt von selbst.','Gold arrows mark your health. Special energy recharges automatically.']
  ]},
  kickring:{
    tackle:[
      ['Die früher gestartete Grätsche gewinnt. Bei gleichzeitigem Start entscheidet erst das Los, dann wechselt der Vorteil. Nach dem Aufstehen bist du 0,63 Sekunden geschützt.','The earlier tackle wins. Simultaneous tackles start with a draw of lots, then alternate. You are protected for 0.63 seconds after getting up.'],
      ['Ein Treffer füllt ein Serienfeld, die Rettung eines fremden Tors zwei. Wirst du umgegrätscht, verlierst du die Serie.','A tackle fills one streak bar, saving another goal fills two. Being tackled resets the streak.']
    ],
    shot:[
      ['Halte den Schuss gut eine halbe Sekunde und lenke zum Tor. Ohne Richtung zielst du auf das nächste fremde Tor.','Hold shoot for just over half a second and steer towards a goal. Without a direction, you aim at the nearest opposing goal.'],
      ['Verwerte nach einem fremden Schuss den Abpraller von Pfosten oder Torwart innerhalb von 3,5 Sekunden. Das bringt einen Punkt mehr, höchstens drei. Bei Eigentoren punktet der letzte Gegner am Ball.','Score within 3.5 seconds of another team’s shot rebounding off the post or keeper for one extra point, up to three. Own goals credit the last opponent to touch the ball.']
    ]
  }
}

export function gameChapters(id,make,t){
  const sections=[],moves=[]
  const visibility={
    brickstorm:{items:key=>key==='storm'&&!!document.querySelector('#items > :not(.off)')},
    rohrkrepierer:{turns:()=>document.querySelector('#combat').value==='1',bonus:key=>key!=='1'},
    hoehenrausch:{
      finish:key=>key==='long',
      catchup:()=>document.querySelector('#assist').value!=='0',
      pickups:()=>['powers','hazards'].some(id=>document.getElementById(id).value!=='0')
    },
    jetpackjumble:{events:key=>key==='party'},
    toyboxtnt:{switches:key=>key!=='hot'&&document.querySelector('#switches').checked,bombs:key=>key!=='hot',items:key=>key!=='hot',revenge:key=>key==='revenge'},
    triggerfriends:{weapons:key=>!['3','4'].includes(key),tactical:key=>['3','4'].includes(key)}
  }[id]
  for(const [key,[de,en,selector]] of Object.entries(topics[id]??{})){
    const section=make('details','room-chapter')
    section.dataset.chapter=key
    const title=make('summary','',t(de,en))
    title.translate=false
    section.append(title)
    const rows=catalog[id]?.[key]
    if(rows){
      const dl=make('dl','room-option-help')
      dl.translate=false
      for(const [name,label,deText,enText,modes] of rows){
        const dt=make('dt','',t(name,label)),dd=make('dd','',t(deText,enText))
        if(modes)dt.dataset.helpModes=dd.dataset.helpModes=modes
        dl.append(dt,dd)
      }
      section.append(dl)
    }
    for(const pair of notes[id]?.[key]??[]){
      const p=make('p','',t(...pair))
      p.translate=false
      section.append(p)
    }
    if(id==='brickstorm'&&key==='blocks'){
      const battle=make('p','',t('Bei einfacher Stärke schicken 2, 3 oder 4 Reihen jeweils 1, 2 oder 4 Störreihen.','At normal strength, clearing 2, 3 or 4 lines sends 1, 2 or 4 garbage lines.'))
      battle.dataset.battle=''
      battle.translate=false
      section.append(battle)
      for(const pair of notes.brickstorm.defense){
        const p=make('p','',t(...pair))
        p.translate=false
        p.dataset.battle=''
        section.append(p)
      }
    }
    const targets=document.querySelectorAll('dialog [data-help-topic="'+key+'"]'+(selector?', dialog '+selector:''))
    for(const node of targets){
      if(rows&&!node.matches('#goals,#arcHelp,#vehicleHelp,#dangerHelp,#feedbackGuide,[data-help-setting],[data-realtime]'))continue
      const anchor=document.createComment('')
      node.before(anchor)
      moves.push({node,anchor,section,dialog:node.closest('dialog')})
    }
    sections.push(section)
  }
  const stun=id==='kickring'?make('p',''):null
  if(stun){
    stun.translate=false
    sections[0].querySelector('summary').after(stun)
  }
  let visible=false
  function place(){
    for(const {node,section,anchor,dialog} of moves){
      const inside=visible&&!dialog.open
      if(inside&&node.parentNode!==section)section.append(node)
      if(!inside&&node.parentNode===section){
        if(node.hasAttribute('data-help-modes'))node.hidden=false
        node.classList.remove('room-help-repeated')
        anchor.after(node)
      }
    }
  }
  const dialogs=new Set(moves.map(move=>move.dialog))
  for(const dialog of dialogs)dialog.addEventListener('toggle',place)
  return {
    sections,
    show(show){visible=show;place()},
    refresh(key){
      if(stun){
        const duration=document.querySelector('#stunMs [aria-pressed=true]')?.textContent
        const value=duration?t('Nach einer Grätsche bleibst du '+duration+' liegen.','A tackle stuns you for '+duration.replace(',','.')+'.'):''
        if(stun.textContent!==value)stun.textContent=value
      }
      for(const section of sections){
        for(const node of section.querySelectorAll('[data-battle]')){
          if(node.hidden!==(key==='classic'))node.hidden=key==='classic'
        }
        for(const node of section.querySelectorAll('[data-help-modes]')){
          const active=node.dataset.helpModes.split(' ').includes(key)
          if(node.hidden===active)node.hidden=!active
        }
        for(const node of section.querySelectorAll('[data-help-setting]')){
          const [name,value]=node.dataset.helpSetting.split('=')
          const control=document.getElementById(name)
          const active=value?control.value===value:control.value!=='0'
          node.classList.toggle('room-help-repeated',!active)
        }
        const enabled=visibility?.[section.dataset.chapter]?.(key)??true
        const hide=!enabled||!section.querySelector(':scope > :not(summary,[hidden],:empty)')
        if(section.hidden!==hide)section.hidden=hide
      }
    },
    dispose(){
      visible=false
      place()
      for(const dialog of dialogs)dialog.removeEventListener('toggle',place)
      for(const {anchor} of moves)anchor.remove()
    }
  }
}
