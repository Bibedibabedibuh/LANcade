// The first selector is the main choice. Values are game IDs, never translated labels.
export const modeGroups={
  chaosconquer:{
    '#battleMode option':{
      ffa:['Im Duell oder jeder gegen jeden gewinnst du mit dem letzten verbliebenen Werk.','In a duel or free-for-all, win by keeping the last base standing.'],
      teams:['Ab drei Spielern führt jeder sein eigenes Werk und ihr besiegt gemeinsam die gegnerischen Teams.','With three or more players, each commands a base and you defeat the opposing teams together.']
    }
  },
  aimgott:{
    '#modeChoices [data-mode]':{
      classic:["Triff pro Runde drei rote Scheiben.",
        "Hit three red targets per round."],
      arcade:["Spiele auf fünf Punkte mit hilfreichen Extras und besonderen Scheiben, aber ohne Sabotage.",
        "Play to five points with helpful power-ups and special targets but no sabotage."],
      chaos:["Spiele auf fünf Punkte und störe die anderen mit Sabotage.",
        "Race to five points while using sabotage against your rivals."],
      escalation:["Beim Spiel auf fünf Punkte erscheinen Extras doppelt so häufig.",
        "Power-ups appear twice as often in this five-point race."],
      custom:["Die Raumleitung legt Punktziel, Scheiben und Extras fest.",
        "The host sets the point target and chooses the targets and power-ups."]
    }
  },
  brickstorm:{
    '#rules button':{
      classic:["Baue auf deinem Feld ohne Angriffe oder Extras.",
        "Build on your own board without attacks or power-ups."],
      battle:["Räume 2, 3 oder 4 Reihen auf einmal ab, um bei einfacher Stärke 1, 2 oder 4 Störreihen zu schicken.",
        "Clear 2, 3 or 4 rows together to send 1, 2 or 4 garbage rows at normal strength."],
      storm:["Räume zusätzlich magische Kerne ab, um Extras für Angriff und Abwehr zu bekommen.",
        "Clear magic cores to get offensive and defensive power-ups."]
    },
    '#goal button':{
      last:['Halte länger durch als alle anderen Spieler.','Stay in the game longer than all other players.'],
      score:['Erziele die meisten Punkte, auch wenn du vorher ausscheidest.','Score the most points even if you are eliminated early.'],
      team:['Ihr gewinnt, wenn alle Spieler des anderen Teams ausgeschieden sind.','Win by being the last team with players still in the game.']
    }
  },
  bugbusters:{
    '#mode option':{
      sprint:["Entferne als Erster alle Viren.",
        "Be the first to clear all viruses."],
      short:["Räume dein Feld zuerst und wehre Störchips mit Ketten ab.",
        "Clear your board first and use chains to block incoming chips."],
      focus:["Entferne die drei nummerierten Viren, alle anderen sind freiwillig.",
        "Clear the three numbered viruses and ignore the rest if you like."],
      last:["Überlebe die Störwellen und die sinkende rote Grenze am längsten.",
        "Outlast the waves and the descending red ceiling."],
      rush:["Entferne bis zum Zeitlimit die meisten Viren, während alle sieben Sekunden zwei hinzukommen.",
        "Clear the most viruses before time runs out as two more arrive every seven seconds."],
      royale:["Bleib als Letzter im Spiel, obwohl jeder Ausfall Tempo und Angriffsstärke erhöht.",
        "Be the last one standing as each elimination speeds up play and strengthens attacks."],
      shared:["Entfernt zusammen alle Viren auf demselben Feld.",
        "Clear all viruses together on one shared board."],
      swap:["Bereinigt alle Felder und wechselt dabei alle 15 Sekunden zum nächsten Feld.",
        "Clean every board while switching to the next one every 15 seconds."],
      boss:["Besiegt den Boss in drei Phasen, indem ihr Viren entfernt und Ketten bildet.",
        "Defeat the boss in three phases by clearing viruses and building chains."]
    }
  },
  cableclash:{
    '#mode option':{
      length:["Das längste Kabel bei Zeitablauf gewinnt.",
        "The longest cable at the end wins."],
      collected:["Es zählt die gesamte Länge, die du im Lauf der Runde gesammelt hast.",
        "All the length you collect during the round counts."],
      combined:["Zu deiner gesammelten Länge kommt die dreifache Endlänge hinzu.",
        "Add three times your final length to everything you collected."]
    }
  },
  castle:{
    'select[data-key=mode] option':{
      0:["Ihr verteidigt zusammen eine einzige Burg gegen die Wellen.",
        "Defend a single castle together against the incoming waves."],
      1:["Verteidige deine eigene Burg länger als die anderen.",
        "Defend your own castle and outlast your rivals."],
      2:["Jedes Team teilt sich eine Burg und versucht, die anderen Teams zu überdauern.",
        "Share a castle with your team and outlast the other teams."]
    }
  },
  galaxy:{
    '#modeChoices button':{
      score:["Sammle mit Abschüssen und Boni die meisten Punkte.",
        "Score the most points from kills and bonuses."],
      survival:["Bleib mit drei Leben als letztes Schiff im Spiel oder überlebe solo möglichst lange.",
        "Use your three lives to be the last ship standing or survive as long as possible solo."],
      team:["Die Gesamtpunkte aller Piloten deines Geschwaders zählen zusammen.",
        "The scores of all pilots in your squadron count together."],
      boss:["Besiege die meisten Bosse, bei Gleichstand entscheiden die Punkte.",
        "Defeat the most bosses, with points breaking ties."],
      sabotage:["Deine Sabotage lädt doppelt so schnell und jeder Störangriff bringt 300 Punkte.",
        "Sabotage charges twice as fast and each attack earns 300 points."]
    }
  },
  jetpackjumble:{
    '#mode option':{
      party:["Nutze Gegenstände und Aufholhilfen und reagiere auf wechselnde Ereignisse.",
        "Use items and catch-up boosts while reacting to changing events."],
      classic:["Fliege ohne Gegenstände und Aufholhilfen so weit wie möglich.",
        "Fly as far as you can without items or catch-up boosts."]
    }
  },
  jumpprix:{
    '#contest option':{
      mixed:["Erobere mit Rekorden in wechselnden Disziplinen Gebiete und sammle Punkte, solange du sie hältst.",
        "Claim stages in different challenges and score points while you hold them."],
      speed:["Die schnellste Zeit sichert dir ein Gebiet, bis jemand schneller ist.",
        "The fastest time wins a stage until someone beats it."],
      missions:["Alle erhalten dieselben Aufgaben und wer eine zuerst erfüllt, bekommt einen Punkt.",
        "Everyone has the same objectives and the first to complete each one scores a point."]
    }
  },
  kart95:{
    '#mode option':{
      race:["Fahre ein einzelnes Rennen auf der gewählten Strecke.",
        "Race once on the selected track."],
      cup:["Sammle auf den Strecken eines Cups Punkte für die Gesamtwertung.",
        "Earn points across the tracks in a cup."],
      series:["Stellt die Strecken selbst zusammen und sammelt über alle Rennen möglichst viele Punkte.",
        "Choose your own tracks and score the most points across all races."],
      trial:["Fahre solo gegen deine persönliche Bestzeit.",
        "Race solo to beat your best time."],
      arena:["Lande in 90 Sekunden die meisten Treffer oder verteidige deine drei Ballons.",
        "Score the most hits in 90 seconds or protect your three balloons."]
    },
    '#format option':{
      0:['Fahre für dich selbst und überquere als Erster die Ziellinie.','Race on your own and cross the finish line first.'],
      1:['Nach 20 Sekunden scheidet das letzte Kart aus, danach alle 15 Sekunden.','The last kart drops out after 20 seconds and every 15 seconds after that.'],
      2:['Im Rennen zwischen zwei Teams zählt jede Platzierung für das Team.','Two teams compete and every finish counts towards the team result.'],
      3:['Im Rennen zwischen drei Teams zählt jede Platzierung für das Team.','Three teams compete and every finish counts towards the team result.']
    },
    '#balloons option':{
      false:['Lande in 90 Sekunden die meisten Treffer.','Score the most hits in 90 seconds.'],
      true:['Jeder Treffer kostet dich einen deiner drei Ballons.','Each hit costs you one of your three balloons.']
    }
  },
  kronenkrawall:{
    '#mode option':{
      crown:["Erobere Burgen und halte die Königsfestung, um Ruhm zu sammeln.",
        "Capture castles and hold the central fortress for glory."],
      hill:["Nur die Zeit mit der Krone zählt, im Finale sogar doppelt.",
        "Only time with the crown counts and it scores double in the finale."],
      gold:["Erbeute bei Überfällen auf fremde Gebäude möglichst viel Gold.",
        "Loot the most gold from enemy buildings."],
      last:["Halte deine Burg am längsten, denn ihre Zerstörung bedeutet das Aus.",
        "Keep your castle standing the longest to avoid elimination."],
      team:["Sammelt für Rot oder Blau gemeinsam mehr Ruhm als das andere Team.",
        "Earn more glory for Red or Blue than the opposing team."],
      wonder:["Erreiche Stufe V und beschütze dein Weltwunder am längsten.",
        "Reach age V and protect your wonder the longest."],
      siege:["Wer auf Platz eins startet, muss die Burg bis zum Zeitlimit gegen alle anderen verteidigen.",
        "The first player must hold the castle against everyone else until time runs out."],
      horde:["Übersteht gemeinsam elf Wellen, wobei mindestens eine Burg stehen bleiben muss.",
        "Survive eleven waves together with at least one castle still standing."]
    }
  },
  motocross:{
    '#raceMode option':{
      classic:["Überquere als Erster die Ziellinie.",
        "Cross the finish line first."],
      freestyle:["Sammle in 90 Sekunden die meisten Punkte mit Tricks und Auszeichnungen.",
        "Score the most points from tricks and awards in 90 seconds."],
      elimination:["Erreicht die Spitze eine markierte Flagge, scheidet das Schlusslicht aus.",
        "When the leader reaches a marked flag, the last rider drops out."],
      sudden:["Schaffe zehn Meter in sechs Sekunden und vermeide jeden Sturz, um als Erster anzukommen oder als Letzter übrig zu bleiben.",
        "Ride ten metres in six seconds and avoid crashing to finish first or be the last rider standing."]
    }
  },
  panic:{
    '#modes [data-mode]':{
      endless:["Halte den oberen Rand frei, während der Stapel immer schneller steigt.",
        "Keep the top clear as the stack rises faster and faster."],
      time:["Erziele in zwei Minuten die meisten Punkte.",
        "Score the most points in two minutes."],
      royale:["Schicke den anderen Störblöcke und bleib als Letzter im Spiel.",
        "Send garbage blocks to your rivals and be the last player standing."],
      training:["Übe ohne Zeitdruck und hebe den Stapel selbst an.",
        "Practise at your own pace and raise the stack yourself."]
    }
  },
  rohrkrepierer:{
    '#variant option':{
      0:["Sammle mit Abschüssen und Vorlagen die meisten Punkte.",
        "Score the most points from kills and assists."],
      1:["Bleib mit deinen drei Leben als letzter Panzer übrig.",
        "Use your three lives to be the last tank standing."],
      2:["Alle Punkte deines Teams zählen zusammen und die höhere Summe gewinnt.",
        "The team with the highest combined score wins."],
      3:["Alle erhalten dieselbe Zufallswaffe und kämpfen damit um die meisten Punkte.",
        "Outscore your rivals using the same random weapon as everyone else."]
    }
  },
  rtminigolf:{
    '#scoreMode option':{
      strokes:["Loche auf allen Bahnen mit insgesamt möglichst wenigen Schlägen ein.",
        "Complete all holes in the fewest strokes."],
      time:["Loche so schnell wie möglich ein, weil alle Bahnzeiten zusammengerechnet werden.",
        "Finish each hole quickly to get the lowest total time."]
    }
  },
  toyboxtnt:{
    '#mode option':{
      classic:["Überlebe als Letzter in der schrumpfenden Arena.",
        "Be the last survivor in the shrinking arena."],
      revenge:["Ab drei Spielern kann dich ein Geisterbombentreffer einmal zurückbringen, wenn ein sicherer Platz frei ist.",
        "With at least three players, a ghost bomb hit can bring you back once if there is a safe space."],
      team:["Sorge dafür, dass am Schluss nur noch deine Teamfarbe in der Arena steht.",
        "Win by keeping only your team colour in the arena."],
      hot:["Gib die Bombe weiter, denn wer sie nach neun Sekunden trägt, scheidet aus.",
        "Pass the bomb on because whoever carries it after nine seconds is out."]
    }
  },
  triggerfriends:{
    '#mode option':{
      0:["Erziele die meisten Abschüsse – bei Gleichstand gewinnt, wer seltener stirbt.",
        "Score the most kills, with fewer deaths breaking ties."],
      1:["Überlebe am längsten, denn mit dem letzten Leben verlierst du auch die Runde.",
        "Outlast your rivals before you lose your last life."],
      2:["Übersteht gemeinsam möglichst viele Zombiewellen mit nur einem Leben pro Person.",
        "Survive as many zombie waves as possible together with one life each."],
      3:["Die Angreifer legen eine Bombe bei A oder B, die Verteidiger verhindern das oder entschärfen sie.",
        "Attackers plant at A or B while defenders stop them or defuse the bomb."],
      4:["Die Rettungsmannschaft muss beide Geiseln zum Rettungspunkt bringen, bevor die Zeit abläuft.",
        "The rescue team must escort both hostages to safety before time runs out."]
    },
    '#teams option':{
      0:['Du trittst allein gegen alle anderen Spieler an.','Compete on your own against all other players.'],
      1:['Blau und Orange treten als Teams gegeneinander an.','Blue and Orange compete as teams.']
    }
  },
  funtracks:{
    '#raceMode option':{
      solo:["Zielplatz und Auszeichnungen bestimmen deine Punkte in einem Rennen.",
        "Your finishing place and awards determine your points for one race."],
      cup:["Sammle über alle acht Strecken die meisten Rennpunkte und Boni.",
        "Score the most points and bonuses across all eight tracks."],
      last:["Gewinne durch Zieleinlauf oder bleib als Letzter im Rennen, während regelmäßig das Schlusslicht ausscheidet.",
        "Finish first or outlast the other drivers as the last car drops out at intervals."],
      sprint:["Fahre bis zum Zeitlimit beliebig viele Runden, nur deine schnellste vollständige Runde zählt.",
        "Set the fastest complete lap within the time limit."]
    }
  },
  vectorfall:{
    '#mode option':{
      standard:["Nutze Schild und Fähigkeiten, um als letzter Pilot im Rennen zu bleiben.",
        "Use your shield and abilities to be the last pilot flying."],
      pure:["Überlebe mit einem Schild, aber ohne zusätzliche Fähigkeiten.",
        "Survive with a shield and no abilities."],
      hard:["Fliege schneller und ohne Schild, denn ein schwerer Fehler beendet deine Fahrt.",
        "Fly faster with no shield and avoid a fatal hit."],
      solo:["Versuche allein, deinen Distanzrekord zu schlagen.",
        "Try to beat your distance record on your own."]
    }
  },
  dagebaem:{
    '.mode-options [data-mode]':{
      ffa:['Gewinne als letzter Kämpfer im Ring.','Be the last fighter in the ring.'],
      ...Object.fromEntries([2,3,4].map(n=>[n,[
        'Kämpft in '+n+'er-Teams und bleibt als letztes Team im Ring.',
        'Fight in teams of '+n+' and be the last team in the ring.'
      ]]))
    }
  }
}

export const modeKey=field=>field.dataset.mode??field.dataset.layout??field.value

export function describeModes(id,panel,t){
  if(!modeGroups[id])return
  for(const [selector,entries] of Object.entries(modeGroups[id])){
    for(const field of panel.querySelectorAll(selector)){
      const tip=entries[modeKey(field)]
      if(!tip)continue
      const text=t(...tip)+(field.dataset.modeNote||'')
      if(field.dataset.tip!==text)field.dataset.tip=text
      if(field.getAttribute('aria-description')!==text)field.setAttribute('aria-description',text)
    }
  }
}
