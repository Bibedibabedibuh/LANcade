// Bind to stable values, never translated labels or the order of options.
const groups={
  funtracks:{
    '#raceMode option':{
      sprint:['Fahre in der vorgegebenen Zeit beliebig viele Runden. Deine schnellste vollständige Runde zählt.','Run as many laps as you can before time expires. Your quickest complete lap counts.'],
      solo:['Fahre die gewählte Rundenzahl. Zielplatz und Auszeichnungen bestimmen deine Rennpunkte.','Race the selected number of laps. Finish position and awards determine your race points.'],
      cup:['Der Cup startet auf der Strecke in der Vorschau. Rennpunkte und Boni zählen über alle acht Strecken.','The Cup starts on the track shown in the preview. Race points and bonuses add up across all eight tracks.'],
      last:['Nach 20 Sekunden scheidet der Letzte aus, danach alle 8 Sekunden. Der letzte Fahrer oder das letzte Team gewinnt, alternativ der erste Zieleinlauf.','The last car drops out after 20 seconds, then every 8 seconds. Last car or team left wins, or finish first.']
    }
  },
  castle:{
    'select[data-key=mode] option':{
      0:['Verteidigt gemeinsam eine Burg gegen die angreifenden Wellen.','Defend a single castle together against the incoming waves.'],
      1:['Jeder verteidigt seine eigene Burg. Halte länger durch als deine Rivalen.','Defend your own castle and outlast your rivals.'],
      2:['Jedes Team verteidigt eine gemeinsame Burg. Haltet länger durch als die anderen Teams.','Each team shares a castle. Outlast the other teams.']
    }
  },
  dagebaem:{
    '.mode-options [data-mode]':{
      ffa:['Kämpfe allein gegen alle. Wer zuletzt im Ring steht, gewinnt.','Fight everyone on your own. Be the last fighter standing.'],
      ...Object.fromEntries([2,3,4].map(n=>[n,[
        'Ihr kämpft in '+n+'er-Teams. Gewonnen hat das letzte Team im Ring.',
        'Fight in teams of '+n+'. The last team standing wins.'
      ]]))
    }
  },
  jetpackjumble:{
    '#mode option':{
      classic:['Fliege ohne Items und Aufholhilfen so weit wie möglich.','Fly as far as you can without items or catch-up boosts.'],
      party:['Fliege am weitesten. Nutze Items und Aufholhilfen und reagiere auf wechselnde Ereignisse.','Fly the farthest using items and catch-up boosts. Watch for changing events.']
    }
  },
  jumpprix:{
    '#contest option':{
      mixed:['Erobere Gebiete in wechselnden Disziplinen und sammle Punkte, solange du sie hältst.','Capture stages in different challenges and earn points for holding them.'],
      speed:['Erobere ein Gebiet mit der besten Zeit. Wer schneller ist, nimmt es dir ab.','Claim a stage with the fastest time. A faster rival can take it from you.'],
      missions:['Alle haben dieselben Ziele. Wer ein Ziel zuerst erreicht, bekommt einen Punkt.','Everyone has the same goals. Be first to complete a goal to earn a point.']
    }
  },
  kart95:{
    '#mode option':{
      race:['Fahre ein einzelnes Rennen auf der gewählten Strecke.','Race once on the selected track.'],
      cup:['Fahre die Strecken eines Cups und sammle Punkte für die Gesamtwertung.','Race through a cup and earn points for the overall standings.'],
      series:['Legt eine eigene Rennserie fest. Wer insgesamt die meisten Punkte sammelt, gewinnt.','Set up a custom series. The highest total score wins.'],
      trial:['Fahre allein und versuche, deine Bestzeit zu schlagen.','Race alone and try to beat your best time.'],
      arena:['Triff andere Karts mit Items. Spielt auf Zeit oder mit drei Ballons.','Hit other karts with items in a timed or three-balloon battle.']
    },
    '#format option':{
      0:['Fahre für dich selbst und überquere als Erster die Ziellinie.','Race on your own and cross the finish line first.'],
      1:['Nach 20 Sekunden scheidet das letzte Kart aus, danach alle 15 Sekunden. Bleib bis zum Schluss im Rennen.','The last kart drops out after 20 seconds and every 15 seconds after that. Stay in the race to win.'],
      2:['Zwei Teams fahren gegeneinander. Jede Platzierung zählt für das Team.','Two teams race each other. Every finish counts towards the team result.'],
      3:['Drei Teams fahren gegeneinander. Jede Platzierung zählt für das Team.','Three teams race each other. Every finish counts towards the team result.']
    },
    '#balloons option':{
      false:['Lande in 90 Sekunden die meisten Treffer.','Score the most hits in 90 seconds.'],
      true:['Du hast drei Ballons. Bei jedem Treffer verlierst du einen.','You have three balloons. Each hit costs you one.']
    }
  },
  panic:{
    '#modes [data-mode]':{
      endless:['Halte den oberen Rand frei. Der Stapel steigt immer schneller.','Keep the top clear as the stack rises faster and faster.'],
      time:['Räume in zwei Minuten möglichst viele Steine in Ketten ab. Die meisten Punkte gewinnen.','Build chains for two minutes. The highest score wins.'],
      royale:['Schicke deinen Gegnern Störblöcke und bleib als Letzter im Spiel.','Send garbage blocks to your rivals and be the last player standing.'],
      training:['Übe Tauschen und Ketten ohne Zeitdruck. Du hebst den Stapel selbst an.','Practise swaps and chains at your own pace. Raise the stack yourself.']
    }
  },
  rohrkrepierer:{
    '#variant option':{
      0:['Zerstöre gegnerische Panzer. Wer die meisten Punkte hat, gewinnt.','Destroy enemy tanks. The highest score wins.'],
      1:['Du hast drei Leben. Bleib als letzter Panzer im Spiel.','You have three lives. Be the last tank standing.'],
      2:['Sammelt gemeinsam Punkte für euer Team. Die höchste Summe gewinnt.','Score points together. The team with the highest total wins.'],
      3:['Alle erhalten dieselbe Zufallswaffe. Erziele damit mehr Punkte als deine Gegner.','Everyone gets the same random weapon. Outscore your rivals with it.']
    }
  },
  rtminigolf:{
    '#scoreMode option':{
      strokes:['Versenke den Ball auf allen Bahnen mit möglichst wenigen Schlägen.','Complete all holes in the fewest strokes.'],
      time:['Loche so schnell wie möglich ein. Die Zeiten aller Bahnen zählen zusammen.','Finish each hole as fast as possible. The lowest total time wins.']
    }
  },
  thronewars:{
    '#warModes [data-layout]':{
      ffa:['Verteidige deine Burg allein und zerstöre die Burgen deiner Gegner.','Defend your castle alone and destroy your rivals’ castles.'],
      single:['Jeder im Team hat eine eigene Burg. Verteidigt euch gegenseitig und besiegt die anderen Teams.','Each teammate has their own castle. Protect each other and defeat the other teams.'],
      shared:['Dein Team teilt sich eine Burg. Verteidigt sie gemeinsam gegen die anderen Teams.','Your team shares a castle. Defend it together against the other teams.']
    }
  },
  triggerfriends:{
    '#mode option':{
      0:['Sammle Punkte durch Abschüsse. Bei Gleichstand gewinnt, wer seltener stirbt.','Score points for kills. Fewer deaths break a tie.'],
      1:['Nach dem letzten Leben scheidest du aus. Überlebe länger als deine Gegner.','You are out when you lose your last life. Outlast your opponents.'],
      2:['Wehrt gemeinsam Zombiewellen ab. Jeder hat nur ein Leben.','Fight off waves of zombies together. Each player has one life.'],
      3:['T platziert die Bombe bei A oder B. CT verteidigt die Ziele und entschärft die Bombe.','T plants the bomb at A or B. CT defends the sites and defuses the bomb.'],
      4:['CT bringt beide Geiseln zum Rettungspunkt. T versucht das bis zum Zeitablauf zu verhindern.','CT escorts both hostages to the rescue zone. T must stop them until time runs out.']
    },
    '#teams option':{
      0:['Du trittst allein gegen alle anderen Spieler an.','Compete on your own against all other players.'],
      1:['Blau und Orange treten als Teams gegeneinander an.','Blue and Orange compete as teams.']
    }
  }
}

export function describeModes(id,panel,t){
  if(!groups[id])return
  for(const [selector,entries] of Object.entries(groups[id])){
    for(const field of panel.querySelectorAll(selector)){
      const tip=entries[field.dataset.mode??field.dataset.layout??field.value]
      if(!tip)continue
      const text=t(...tip)
      if(field.dataset.tip!==text)field.dataset.tip=text
      if(field.getAttribute('aria-description')!==text)field.setAttribute('aria-description',text)
    }
  }
}
