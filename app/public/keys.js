'use strict'
;(()=>{
  const directions = {
    up:['Nach oben','KeyW','ArrowUp'],left:['Nach links','KeyA','ArrowLeft'],
    down:['Nach unten','KeyS','ArrowDown'],right:['Nach rechts','KeyD','ArrowRight']
  }
  const games = {
    chaosconquer:{...directions,home:['Hauptquartier','KeyH'],all:['Meine Trupps','KeyG'],ping:['Team-Ping','KeyP'],assist:['Hilfe rufen','KeyF'],stop:['Halt','KeyX']},
    chaosconquerMenu:{start:['Runde starten','KeyS'],add:['Bot hinzufügen','KeyB']},
    kronenkrawall:{...directions,confirm:['Bestätigen','Space'],back:['Zurück','KeyQ'],map:['Weltkarte','KeyM'],home:['Heimat','KeyH'],next:['Nächstes Feld','KeyE'],previous:['Vorheriges Feld','KeyR']},
    kronenkrawallMenu:{start:['Runde starten','KeyS'],add:['Bot hinzufügen','KeyB']},
    kart95:{left:directions.left,right:directions.right,gas:['Gas','ShiftLeft','ArrowUp'],brake:['Bremse','KeyX','ArrowDown'],reverse:['Rückwärtsgang','KeyR'],forward:['Nach vorn zielen','KeyW'],down:['Nach hinten zielen','KeyS'],drift:['Sprung / Drift','Space'],fire:['Gegenstand','KeyE'],back:['Nach hinten einsetzen','KeyQ'],camera:['Kamera','KeyC']},
    kart95Watch:{left:directions.left,right:directions.right,camera:['Kamera','KeyC'],skipBots:['Rest des Rennens überspringen','Enter']},
    triggerfriends:{
      up:['Nach oben','KeyW'],left:['Nach links','KeyA'],down:['Nach unten','KeyS'],right:['Nach rechts','KeyD'],
      aimU:['Nach oben zielen','ArrowUp'],aimL:['Nach links zielen','ArrowLeft'],aimD:['Nach unten zielen','ArrowDown'],aimR:['Nach rechts zielen','ArrowRight'],
      fire:['Feuern','Mouse0','Space'],combo:['Interagieren / Arena-Kombi','Mouse2','KeyE'],swap:['Waffe wechseln','KeyQ'],slide:['Rutschen','ShiftLeft'],
      quiet:['Schleichen','KeyC'],bomb:['Ablegen / Arena-Granate','KeyG'],
      crouch:['Ducken','ControlLeft','ControlRight'],shop:['Kaufmenü','KeyB'],map:['Karte','KeyM'],throw:['Granate werfen','Digit4'],slot0:['Pistole','Digit1'],slot1:['Waffe 2','Digit2'],slot2:['Waffe 3','Digit3'],
      lock:['Zielrichtung feststellen','KeyF'],reload:['Nachladen','KeyR'],ranks:['Rangliste','Tab']},
    vectorfall:{left:directions.left,right:directions.right,jump:['Magnetic Lift','KeyW','ArrowUp'],lift:['Sprung','Space'],down:directions.down,use:['Fähigkeit einsetzen','KeyE'],cycle:['Fähigkeit wechseln','KeyQ']},
    vectorfallMenu:{start:['Runde starten','KeyS'],add:['Bot hinzufügen','KeyB']},
    funtracks:{gas:['Gas','KeyW','ArrowUp'],brake:['Bremse','KeyS','ArrowDown'],left:['Links','KeyA','ArrowLeft'],right:['Rechts','KeyD','ArrowRight'],turbo:['Turbo','Space','Mouse0'],rear:['Rückblick','KeyQ'],ranks:['Rangliste','Tab']},
    funtracksMenu:{start:['Runde starten','KeyS'],add:['Bot hinzufügen','KeyB']},
    funtracksReport:{next:['Weiter','Space'],stats:['Statistik','KeyX'],again:['Revanche','KeyR'],back:['Zurück','KeyB'],skip:['Plätze überspringen','KeyF'],end:['Endstand','KeyE']},
    motocross:{gas:['Gas','KeyW','ArrowUp'],brake:['Bremse','KeyS','ArrowDown'],back:['Zurücklehnen','KeyA','ArrowLeft'],forward:['Vorlehnen','KeyD','ArrowRight'],nitro:['Nitro','Space'],ranks:['Rangliste','Tab']},
    jetpackjumble:{thrust:['Schub halten','Space','ArrowUp'],ranks:['Rangliste','Tab']},
    motocrossMenu:{start:['Runde starten','KeyS'],add:['Bot hinzufügen','KeyB']},
    jetpackjumbleMenu:{start:['Runde starten','KeyS'],add:['Bot hinzufügen','KeyB']},
    motocrossWatch:{left:['Zurück','ArrowLeft','KeyA'],right:['Weiter','ArrowRight','KeyD']},
    jetpackjumbleWatch:{left:['Zurück','ArrowLeft','KeyA'],right:['Weiter','ArrowRight','KeyD'],ranks:['Rangliste','Tab']},
    motocrossReport:{next:['Weiter','Space'],stats:['Statistik','KeyX'],again:['Zur Spiellobby','KeyR'],back:['Zurück','KeyB'],skip:['Plätze überspringen','KeyF'],end:['Endstand','KeyE']},
    jetpackjumbleReport:{next:['Weiter','Space'],stats:['Statistik','KeyX'],again:['Revanche','KeyR']},
    rohrkrepierer:{left:['Fahren links','KeyA'],right:['Fahren rechts','KeyD'],aimL:['Rohr gegen Uhrzeigersinn','ArrowLeft'],aimR:['Rohr im Uhrzeigersinn','ArrowRight'],
      more:['Mehr Kraft','KeyW','ArrowUp'],less:['Weniger Kraft','KeyS','ArrowDown'],fire:['Laden und feuern','Mouse0','KeyJ'],shield:['Druckschild','Mouse2','KeyK'],
      prev:['Vorige Waffe','KeyQ'],next:['Nächste Waffe','KeyE'],mode:['Zünder / Anflug / Auslösen','KeyR'],ranks:['Rangliste','Tab'],
      home:['Panzer zentrieren','KeyC'],fit:['Ansicht wechseln','KeyF'],tanks:['Alle Panzer zeigen','Mouse1'],pass:['Zug beenden','KeyP'],
      ...Object.fromEntries(['Kesselbolzen','Maulwurf','Drilling','Pfuschfix','Zusatzwaffe'].map((name,i)=>['w'+i,[name,'Digit'+(i+1)]]))},
    rohrkrepiererMenu:{start:['Starten / Weiter','KeyS'],add:['Bot hinzufügen','KeyB'],stats:['Statistik','KeyX'],again:['Revanche','KeyR']},
    rohrkrepiererWatch:{left:directions.left,right:directions.right,ranks:['Rangliste','Tab'],home:['Panzer zentrieren','KeyC'],fit:['Ansicht wechseln','KeyF'],tanks:['Alle Panzer zeigen','Mouse1']},
    rtminigolf:{left:['Nach links drehen','KeyA','ArrowLeft'],right:['Nach rechts drehen','KeyD','ArrowRight'],
      place:['Ball versetzen (halten)','KeyF'],
      up:['Stärker','KeyW','ArrowUp'],down:['Schwächer','KeyS','ArrowDown'],fine:['Feinjustierung','ShiftLeft','ShiftRight'],
      shot:['Schlagen','Space'],cancel:['Abbrechen','KeyX'],ranks:['Rangliste','Tab']},
    tauziehen:{pull:['Ziehen','Space']},
    tauziehenMenu:{start:['Runde starten','KeyS']},
    tauziehenReport:{next:['Weiter','Space'],stats:['Statistik','KeyX'],again:['Zur Spiellobby','KeyR'],back:['Zurück','KeyB'],skip:['Plätze überspringen','KeyF'],end:['Endstand','KeyE']},
    jumpprixWorld:{...directions,jump:['Springen / Bestätigen','Space','KeyZ'],use:['Rennen / Greifen','KeyE','ShiftLeft'],spin:['Drehsprung','KeyX'],run:['Rennen / Feuer','KeyJ'],start:['Start / Pause','Enter'],select:['Select / Reserve','ShiftRight'],l:['Kamera links','KeyQ'],r:['Kamera rechts','KeyR'],ranks:['Rangliste','Tab'],retreat:['Level verlassen','Backspace']},
    jumpprixMenu:{start:['Runde starten','KeyS'],add:['Bot hinzufügen','KeyB']},
    jumpprixWatch:{left:directions.left,right:directions.right,ranks:['Rangliste','Tab']},
    jumpprixReport:{next:['Weiter','Space'],stats:['Statistik','KeyX'],again:['Revanche','KeyR']},
    cableclash:{...directions,ranks:['Rangliste','KeyR']},
    hoehenrausch:{jump:['Doppelsprung','Space'],action:['Aktion','KeyE'],left:directions.left,right:directions.right,ranks:['Rangliste','Tab']},
    hoehenrauschMenu:{start:['Runde starten','KeyS'],add:['Bot hinzufügen','KeyB']},
    hoehenrauschWatch:{left:['Zurück','ArrowLeft','KeyA'],right:['Weiter','ArrowRight','KeyD'],ranks:['Rangliste','Tab']},
    hoehenrauschReport:{next:['Weiter','Space'],stats:['Statistik','KeyX'],again:['Revanche','KeyR']},
    toyboxtnt:{...directions,bomb:['Bombe legen','Space'],use:['Extra einsetzen','KeyE'],ranks:['Rangliste','Tab']},
    castle:{KeyQ:['Erste Fähigkeit','KeyQ'],KeyW:['Zweite Fähigkeit','KeyW'],KeyR:['Ultimative Fähigkeit','KeyR'],
      KeyU:['Gebäude oder Schloss ausbauen','KeyU'],KeyV:['Gebäude verkaufen','KeyV'],
      KeyB:['Bauplan','KeyB'],KeyE:['Heldenaufstieg','KeyE'],KeyA:['Angriff bewegen','KeyA'],KeyS:['Stopp','KeyS'],
      KeyH:['Position halten','KeyH'],KeyM:['Bewegen','KeyM'],KeyP:['Patrouille','KeyP'],
      KeyG:['Letzte Meldung zeigen','KeyG'],Space:['Held zentrieren','Space'],
      F1:['Held auswählen','F1'],Tab:['Bilanz','Tab'],
      ...Object.fromEntries(['Up','Left','Down','Right'].map((dir,i)=>['Arrow'+dir,['Kamera '+['hoch','links','runter','rechts'][i],'Arrow'+dir]])),
      ...Object.fromEntries([1,2,3,4,5,6].map(i=>['Digit'+i,['Gegenstand '+i,'Digit'+i,'Numpad'+i]]))},
    bugbusters:{left:['Nach links','KeyA','ArrowLeft'],right:['Nach rechts','KeyD','ArrowRight'],
      down:['Schneller fallen','KeyS','ArrowDown'],cw:['Rechts drehen','KeyW'],ccw:['Links drehen','KeyE','KeyZ'],
      drop:['Sofort ablegen','ArrowUp','Space'],hold:['Chip zurückhalten / tauschen','ShiftLeft','ShiftRight'],
      watch:['Ansicht wechseln','KeyQ'],ranks:['Rangliste','Tab']},
    brickstorm:{...directions,up:['Rechts drehen','KeyW'],down:['Schneller fallen','KeyS','ArrowDown'],
      ccw:['Links drehen','KeyE','KeyZ'],drop:['Drop','ArrowUp'],hold:['Stein parken','Space'],
      target:['Ziel wechseln','KeyQ'],...Object.fromEntries([1,2,3].map(i=>['slot'+i,['Extra '+i,'Digit'+i,'Numpad'+i]]))},
    panic:{...directions,swap:['Steine tauschen','ControlLeft','ControlRight'],raise:['Reihe anheben','ShiftLeft','ShiftRight']},
    galaxy:{...directions,fire:['Feuer','ControlLeft','Mouse0'],special:['Spezialwaffe','ShiftLeft','Mouse2'],
      nova:['Superwaffe','Space'],upgrade:['Upgrade aktivieren','Enter'],sabotage:['Sabotage','Backspace'],target:['Ziel wechseln','KeyQ']},
    lobby:{left:['Nach links','KeyA','ArrowLeft'],right:['Nach rechts','KeyD','ArrowRight'],
      jump:['Springen','Space','ArrowUp'],punch:['Faustschlag','KeyJ'],push:['Schubsen','KeyK'],
      throw:['Aufheben / Werfen','KeyE'],burp:['Rülpsen','KeyB'],fart:['Furzen','KeyF'],beer:['Bier ausgeben / Pizza für alle','KeyG']},
    aimgott:{...directions,shoot:['Schießen','Space'],zoom:['AWP-Zoom','KeyZ']},
    galopp:{crop:['Gerte im Takt','Space'],left:['Jockey links','KeyA','ArrowLeft'],right:['Jockey rechts','KeyD','ArrowRight'],
      jump:['Über die Hürde','KeyW','ArrowUp'],turbo:['Ekstase-Turbo','KeyE']},
    galoppWatch:{left:['Vorheriger Reiter','KeyA','ArrowLeft'],right:['Nächster Reiter','KeyD','ArrowRight'],
      ranks:['Rangliste ein / aus','KeyR'],up:['Rangliste nach oben','ArrowUp'],down:['Rangliste nach unten','ArrowDown'],
      auto:['Regie ein / aus','KeyC'],pick:['Siegertipp','KeyT'],cheer:['Anfeuern','Digit1'],boo:['Ausbuhen','Digit2'],laugh:['Lachen','Digit3']},
    kickring:{...directions,play:['Schuss / Grätsche','Space'],shoot:['Nur schießen','KeyJ'],
      tackle:['Nur grätschen','KeyK'],sprint:['Sprint','ShiftLeft','ShiftRight'],
      ranks:['Rangliste','KeyR'],pause:['Pause (Host)','KeyP']},
    dagebaem:{...directions,jump:['Springen','Space'],crouch:['Ducken','ShiftLeft','ShiftRight'],
      normal:['Angriff','KeyJ'],area:['Flächenangriff','KeyK'],special:['Spezialangriff','KeyL']},
    jetoni:{left:['Bahn nach links','ArrowLeft'],right:['Bahn nach rechts','ArrowRight'],
      drop:['Einwerfen','ArrowDown','Space'],trayLeft:['Schale nach links','KeyA'],trayRight:['Schale nach rechts','KeyD'],
      ...Object.fromEntries([1,2,3,4,5].map(i=>['slot'+i,['Wurf auf Bahn '+i,'Digit'+i,'Numpad'+i]])),
      spin:['Glücksrad','Enter','NumpadEnter']}
  }
  const padDirections={
    up:['Nach oben','Pad12','Pad34'],left:['Nach links','Pad14','Pad32'],
    down:['Nach unten','Pad13','Pad35'],right:['Nach rechts','Pad15','Pad33']
  }
  const aimDirections={
    left:['Zielen nach links','Pad32','Pad36'],right:['Zielen nach rechts','Pad33','Pad37'],
    up:['Zielen nach oben','Pad34','Pad38'],down:['Zielen nach unten','Pad35','Pad39']
  }
  const menuNavigation={
    ...padDirections,confirm:['Bestätigen','Pad0'],back:['Zurück / Schließen','Pad1'],
    previous:['Vorheriges Feld','Pad4'],next:['Nächstes Feld','Pad5'],start:['Starten / Weiter','Pad9']
  }
  const padGames={
    chaosconquer:{...padDirections,select:['Auswahl','Pad0'],order:['Auftrag','Pad7'],zoomIn:['Näher','Pad10'],zoomOut:['Weiter','Pad11'],home:['Hauptquartier','Pad2'],all:['Meine Trupps','Pad3'],ping:['Team-Ping','Pad4'],assist:['Hilfe rufen','Pad5'],stop:['Halt','Pad1']},
    chaosconquerMenu:{...menuNavigation,add:['Bot hinzufügen','Pad3']},
    kronenkrawall:{...padDirections,confirm:['Bestätigen','Pad0'],back:['Zurück','Pad1'],map:['Weltkarte','Pad3'],home:['Heimat','Pad2'],previous:['Vorheriges Feld','Pad4'],next:['Nächstes Feld','Pad5']},
    kronenkrawallMenu:{...menuNavigation,add:['Bot hinzufügen','Pad3']},
    kart95:{left:padDirections.left,right:padDirections.right,gas:['Gas','Pad0','Pad7'],brake:['Bremse','Pad2','Pad6'],reverse:['Rückwärtsgang','Pad10'],forward:['Nach vorn zielen','Pad12'],down:['Nach hinten zielen','Pad11'],drift:['Sprung / Drift','Pad5'],fire:['Gegenstand','Pad4','Pad1'],back:['Nach hinten einsetzen','Pad13'],camera:['Kamera','Pad3','Pad8']},
    kart95Watch:{left:padDirections.left,right:padDirections.right,camera:['Kamera','Pad3','Pad8'],skipBots:['Rest des Rennens überspringen','Pad9']},
    kart95Menu:{...menuNavigation},
    triggerfriends:{...padDirections,aimL:['Nach links zielen','Pad36'],aimR:['Nach rechts zielen','Pad37'],aimU:['Nach oben zielen','Pad38'],aimD:['Nach unten zielen','Pad39'],
      fire:['Feuern','Pad7'],combo:['Wechseln / Rutschen','Pad5'],swap:['Waffe wechseln','Pad3'],slide:['Rutschen','Pad4'],
      quiet:['Schleichen','Pad10'],bomb:['Ablegen / Arena-Granate','Pad1'],quick:['Schnellkauf','Pad0'],throw:['Granate werfen','Pad11'],map:['Karte','Pad9'],
      lock:['Zielrichtung feststellen','Pad6'],reload:['Nachladen','Pad2'],ranks:['Rangliste','Pad8']},
    triggerfriendsMenu:{...menuNavigation,add:['Bot hinzufügen','Pad3'],stats:['Statistik','Pad2']},
    vectorfall:{left:['Links','Pad14','Pad32'],right:['Rechts','Pad15','Pad33'],jump:['Magnetic Lift','Pad0'],down:['Compression','Pad1'],use:['Fähigkeit einsetzen','Pad2'],cycle:['Fähigkeit wechseln','Pad3']},
    vectorfallMenu:{...menuNavigation,add:['Bot hinzufügen','Pad3']},
    funtracks:{gas:['Gas','Pad7','Pad0'],brake:['Bremse','Pad6','Pad2'],left:['Links','Pad14','Pad32'],right:['Rechts','Pad15','Pad33'],turbo:['Turbo','Pad1'],rear:['Rückblick','Pad4'],ranks:['Rangliste','Pad3']},
    funtracksMenu:{...menuNavigation,add:['Bot hinzufügen','Pad3']},
    funtracksReport:{next:['Weiter','Pad0'],stats:['Statistik','Pad2'],again:['Revanche','Pad9'],back:['Zurück','Pad1'],skip:['Plätze überspringen','Pad4'],end:['Endstand','Pad5']},
    motocross:{gas:['Gas','Pad7','Pad0'],brake:['Bremse','Pad6','Pad2'],back:['Zurücklehnen','Pad14','Pad32'],forward:['Vorlehnen','Pad15','Pad33'],nitro:['Nitro','Pad1','Pad5'],ranks:['Rangliste','Pad3']},
    jetpackjumble:{thrust:['Schub halten','Pad0','Pad7'],ranks:['Rangliste','Pad3']},
    motocrossMenu:{...menuNavigation,add:['Bot hinzufügen','Pad3']},
    jetpackjumbleMenu:{...menuNavigation,add:['Bot hinzufügen','Pad3']},
    motocrossWatch:{left:['Zurück','Pad14','Pad4'],right:['Weiter','Pad15','Pad5']},
    jetpackjumbleWatch:{left:['Zurück','Pad14','Pad4'],right:['Weiter','Pad15','Pad5'],ranks:['Rangliste','Pad3']},
    motocrossReport:{next:['Weiter','Pad0'],stats:['Statistik','Pad2'],again:['Zur Spiellobby','Pad9'],back:['Zurück','Pad1'],skip:['Plätze überspringen','Pad4'],end:['Endstand','Pad5']},
    jetpackjumbleReport:{next:['Weiter','Pad0'],stats:['Statistik','Pad2'],again:['Revanche','Pad9'],back:['Zurück','Pad1'],skip:['Plätze überspringen','Pad4'],end:['Endstand','Pad5']},
    rohrkrepierer:{left:['Fahren links','Pad32','Pad14'],right:['Fahren rechts','Pad33','Pad15'],
      aimL:['Rohr nach links','Pad36'],aimR:['Rohr nach rechts','Pad37'],aimU:['Rohr nach oben','Pad38'],aimD:['Rohr nach unten','Pad39'],
      raise:['Rohr anheben','Pad12'],lower:['Rohr senken','Pad13'],
      more:['Mehr Kraft','Pad34'],less:['Weniger Kraft','Pad35'],fire:['Laden und feuern','Pad7'],shield:['Druckschild','Pad2'],
      home:['Panzer zentrieren','Pad1'],fit:['Ansicht wechseln','Pad3'],pass:['Zug beenden','Pad9'],
      prev:['Vorige Waffe','Pad4'],next:['Nächste Waffe','Pad5'],mode:['Zünder / Anflug / Auslösen','Pad0'],ranks:['Rangliste','Pad8']},
    rohrkrepiererMenu:{...menuNavigation,add:['Bot hinzufügen','Pad3']},
    rohrkrepiererWatch:{left:padDirections.left,right:padDirections.right,ranks:['Rangliste','Pad8'],home:['Panzer zentrieren','Pad1'],fit:['Ansicht wechseln','Pad3']},
    rtminigolf:{...padDirections,shot:['Schlagen','Pad0'],cancel:['Abbrechen','Pad1'],
      place:['Ball versetzen (halten)','Pad3'],
      fine:['Feinjustierung','Pad6'],ranks:['Rangliste','Pad8'],options:['Optionen','Pad9']},
    rtminigolfMenu:menuNavigation,
    tauziehen:{pull:['Ziehen','Pad0']},
    tauziehenMenu:menuNavigation,
    tauziehenReport:{next:['Weiter','Pad0'],stats:['Statistik','Pad2'],again:['Zur Spiellobby','Pad9'],back:['Zurück','Pad1'],skip:['Plätze überspringen','Pad4'],end:['Endstand','Pad5']},
    jumpprixWorld:{...padDirections,jump:['Springen','Pad0'],spin:['Drehsprung','Pad1'],use:['Rennen / Greifen','Pad2'],run:['Rennen / Feuer','Pad3'],start:['Start / Pause','Pad9'],select:['Select / Reserve','Pad8'],l:['Kamera links','Pad4'],r:['Kamera rechts','Pad5'],ranks:['Rangliste','Pad10'],retreat:['Level verlassen','Pad11']},
    jumpprixMenu:{...menuNavigation,add:['Bot hinzufügen','Pad3']},
    jumpprixWatch:{left:['Zurück','Pad14','Pad4'],right:['Weiter','Pad15','Pad5'],ranks:['Rangliste','Pad3']},
    jumpprixReport:{next:['Weiter','Pad0'],stats:['Statistik','Pad2'],again:['Revanche','Pad9'],back:['Zurück','Pad1'],skip:['Plätze überspringen','Pad4'],end:['Endstand','Pad5']},
    cableclash:{...padDirections,ranks:['Rangliste','Pad3']},
    bugbustersMenu:menuNavigation,
    cableclashMenu:menuNavigation,
    hoehenrausch:{jump:['Doppelsprung','Pad0'],action:['Aktion','Pad2'],left:padDirections.left,right:padDirections.right,ranks:['Rangliste','Pad8']},
    hoehenrauschMenu:{...menuNavigation,add:['Bot hinzufügen','Pad3']},
    hoehenrauschWatch:{left:['Zurück','Pad14','Pad4'],right:['Weiter','Pad15','Pad5'],ranks:['Rangliste','Pad8']},
    hoehenrauschReport:{next:['Weiter','Pad0'],stats:['Statistik','Pad2'],again:['Revanche','Pad9'],back:['Zurück','Pad1'],skip:['Plätze überspringen','Pad4'],end:['Endstand','Pad5']},
    toyboxtnt:{...padDirections,bomb:['Bombe legen','Pad0'],use:['Extra einsetzen','Pad2'],ranks:['Rangliste','Pad8']},
    toyboxtntMenu:{...menuNavigation,add:['Bot hinzufügen','Pad3'],stats:['Statistik','Pad2']},
    castle:{
      cursorLeft:['Zeiger links','Pad32'],cursorRight:['Zeiger rechts','Pad33'],cursorUp:['Zeiger hoch','Pad34'],cursorDown:['Zeiger runter','Pad35'],
      panLeft:['Kamera links','Pad36'],panRight:['Kamera rechts','Pad37'],panUp:['Kamera hoch','Pad38'],panDown:['Kamera runter','Pad39'],
      select:['Auswählen / Platzieren','Pad0'],cancel:['Abbrechen','Pad1'],build:['Bauen','Pad2'],hero:['Held wählen und zentrieren','Pad3'],
      zoomOut:['Herauszoomen','Pad4'],zoomIn:['Hineinzoomen','Pad5'],fine:['Feinsteuerung halten','Pad6'],order:['Bewegen / Angreifen','Pad7'],
      help:['Spielhilfe','Pad8'],pause:['Pause','Pad9'],queue:['Aufträge anfügen (halten)','Pad10'],stop:['Stopp','Pad11'],
      ultimate:['Ultimative Fähigkeit','Pad12'],level:['Heldenentwicklung','Pad13'],first:['Erste Fähigkeit','Pad14'],second:['Zweite Fähigkeit','Pad15']
    },
    castleMenu:menuNavigation,galaxyMenu:menuNavigation,
    galaxy:{
      up:['Nach oben','Pad34'],left:['Nach links','Pad32'],down:['Nach unten','Pad35'],right:['Nach rechts','Pad33'],
      fire:['Feuer','Pad0'],special:['Spezialwaffe','Pad1'],nova:['Superwaffe','Pad2'],
      upgrade:['Upgrade aktivieren','Pad3'],target:['Ziel wechseln','Pad4'],sabotage:['Sabotage','Pad5']
    },
    aimgott:{
      ...aimDirections,shoot:['Schießen','Pad7','Pad0'],zoom:['AWP-Zoom','Pad6','Pad4'],
      slower:['Empfindlichkeit senken','Pad14'],faster:['Empfindlichkeit erhöhen','Pad15']
    },
    aimgottMenu:{
      left:['Team CT','Pad14'],right:['Team T','Pad15'],up:['Vorherige Bot-Stärke','Pad12'],down:['Nächste Bot-Stärke','Pad13'],
      teams:['Teammodus','Pad10'],addBot:['Bot hinzufügen','Pad2'],removeBot:['Bot entfernen','Pad3'],start:['Runde starten','Pad9'],
      slower:['Empfindlichkeit senken','Pad4'],faster:['Empfindlichkeit erhöhen','Pad5'],
      shoot:['Fadenkreuz zentrieren','Pad0','Pad7'],map:['Karte wechseln','Pad1'],mode:['Spielmodus wechseln','Pad6'],
      rules:['Eigene Regeln öffnen oder schließen','Pad11'],
      aimLeft:aimDirections.left,aimRight:aimDirections.right,aimUp:aimDirections.up,aimDown:aimDirections.down
    },
    aimgottReport:{
      nextAward:['Weiter / Endstand','Pad0'],details:['Statistik umschalten','Pad2'],
      reportBack:['Schließen / Zurück','Pad1'],again:['Neue Runde','Pad9']
    },
    galopp:{
      crop:['Gerte im Takt','Pad0'],jump:['Über die Hürde','Pad1','Pad12'],turbo:['Ekstase-Turbo','Pad2'],
      left:['Jockey links','Pad4','Pad14'],right:['Jockey rechts','Pad5','Pad15']
    },
    galoppMenu:{
      crop:['Taktprobe','Pad0'],jump:['Bot entfernen','Pad1'],addBot:['Bot hinzufügen','Pad3'],
      padTest:['Gamepad testen','Pad8'],training:['Sprungtraining','Pad2'],
      left:['Vorherige Bot-Stärke','Pad4','Pad14'],right:['Nächste Bot-Stärke','Pad5','Pad15'],start:['Runde starten','Pad9']
    },
    galoppWatch:{left:['Vorheriger Reiter','Pad4','Pad14'],right:['Nächster Reiter','Pad5','Pad15'],
      ranks:['Rangliste ein / aus','Pad3'],up:['Rangliste nach oben','Pad12','Pad34'],down:['Rangliste nach unten','Pad13','Pad35'],
      auto:['Regie ein / aus','Pad9'],pick:['Siegertipp','Pad8'],cheer:['Anfeuern','Pad0'],boo:['Ausbuhen','Pad1'],laugh:['Lachen','Pad2']},
    galoppReport:{
      crop:['Weiter / Endstand','Pad0'],jump:['Schließen / Zurück','Pad1','Pad12'],
      details:['Statistik umschalten','Pad2'],start:['Neues Rennen','Pad9']
    },
    bugbusters:{left:['Nach links','Pad14','Pad32'],right:['Nach rechts','Pad15','Pad33'],
      down:['Schneller fallen','Pad13','Pad35'],cw:['Rechts drehen','Pad0'],ccw:['Links drehen','Pad1'],
      drop:['Sofort ablegen','Pad12','Pad6'],hold:['Chip zurückhalten / tauschen','Pad2'],
      watch:['Ansicht wechseln','Pad3'],ranks:['Rangliste','Pad8']},
    brickstormMenu:{
      previous:['Nach oben','Pad12','Pad34'],down:padDirections.down,left:padDirections.left,right:padDirections.right,
      slot1:['Feld zurück','Pad4'],slot2:['Feld weiter','Pad5'],
      up:['Bestätigen','Pad0'],ccw:['Dialog schließen','Pad1'],start:['Runde starten','Pad9']
    },
    brickstormWatch:{
      up:['Ansicht wechseln','Pad0'],hold:['Bot-Vorlauf','Pad2'],start:['Regeln öffnen','Pad9'],
      left:['Vorheriges Spielfeld','Pad14','Pad32'],right:['Nächstes Spielfeld','Pad15','Pad33']
    },
    kickringWatch:{ranks:['Rangliste','Pad3']},
    dagebaemWatch:{
      help:['Hilfe öffnen','Pad2'],close:['Hilfe schließen','Pad1'],sound:['Ton umschalten','Pad3'],
      fullscreen:['Vollbild','Pad0'],leave:['Zur Lobby','Pad8']
    },
    panicMenu:{
      ...padDirections,a:['Bestätigen','Pad0'],b:['Schließen','Pad1','Pad8'],
      start:['Starten / Bestätigen','Pad9'],x:['Ergebnisstatistik','Pad2']
    },
    panicWatch:{
      practice:['Übung starten','Pad2'],
      left:['Vorheriges Spielfeld','Pad14','Pad32'],right:['Nächstes Spielfeld','Pad15','Pad33'],
      preview:['Vergrößern','Pad0'],fast:['Bot-Vorlauf','Pad3'],pause:['Pause / Weiter','Pad9'],back:['Abbruchdialog','Pad8']
    },
    jetoni:{
      left:['Bahn nach links','Pad14','Pad32'],right:['Bahn nach rechts','Pad15','Pad33'],
      drop:['Einwerfen','Pad0','Pad7'],auto:['Auto ein / aus','Pad3'],
      trayLeft:['Schale nach links','Pad36'],trayRight:['Schale nach rechts','Pad37'],
      shop:['Shop öffnen','Pad2'],bank:['Kasse öffnen','Pad12'],boss:['Don Jetoni','Pad1'],
      menu:['Spielmenü öffnen','Pad9'],help:['Spielregeln ansehen','Pad8'],
      stepLeft:['Einzelschritt links','Pad4'],stepRight:['Einzelschritt rechts','Pad5']
    },
    jetoniWheel:{spin:['Pechrad drehen','Pad0','Pad7']},
    jetoniMenu:{
      confirm:['Bestätigen / Kaufen','Pad0'],back:['Zurück','Pad1'],
      menuUp:['Nach oben','Pad12','Pad34'],menuDown:['Nach unten','Pad13','Pad35'],
      menuLeft:['Nach links / weniger','Pad14','Pad32'],menuRight:['Nach rechts / mehr','Pad15','Pad33'],
      scrollUp:['Hochscrollen','Pad38'],scrollDown:['Runterscrollen','Pad39'],
      shopLeft:['Shop · Bahn nach links','Pad4'],shopRight:['Shop · Bahn nach rechts','Pad5'],
      shopDrop:['Shop · Einwerfen','Pad7'],
      shopTrayLeft:['Shop · Schale nach links','Pad36'],shopTrayRight:['Shop · Schale nach rechts','Pad37']
    },
    dagebaemMenu:{
      left:['Vorheriger Fighter','Pad14','Pad32'],right:['Nächster Fighter','Pad15','Pad33'],
      up:['Mehr Kämpfer','Pad12','Pad34'],down:['Weniger Kämpfer','Pad13','Pad35'],
      prevMode:['Vorheriger Modus','Pad4'],nextMode:['Nächster Modus','Pad5'],
      prevSize:['Kleinere Arena','Pad6'],nextSize:['Größere Arena','Pad7'],
      preview:['Spezialvorschau','Pad3'],help:['Hilfe öffnen','Pad2'],
      close:['Hilfe schließen','Pad1'],start:['Runde starten','Pad9']
    },
    dagebaemReport:{
      nextAward:['Weiter / Endstand','Pad0'],details:['Statistik öffnen','Pad2'],
      reportBack:['Schließen / Zur Spiellobby','Pad1'],again:['Neue Runde','Pad9'],
      skipReport:['Plätze überspringen','Pad4'],finishReport:['Direkt zum Endstand','Pad5']
    },
    dagebaem:{
      ...padDirections,
      normal:['Angriff','Pad2'],area:['Flächenangriff','Pad1'],special:['Spezialangriff','Pad3'],
      jump:['Springen','Pad0'],crouch:['Ducken','Pad4','Pad6']
    },
    kickring:{
      ...padDirections,
      play:['Schuss / Grätsche','Pad0'],shoot:['Nur schießen','Pad2'],tackle:['Nur grätschen','Pad1'],
      sprint:['Sprint','Pad7','Pad5'],ranks:['Rangliste','Pad3'],pause:['Pause (Host)','Pad9']
    },
    kickringMenu:{
      up:['Vorherige Einstellung','Pad12','Pad34'],down:['Nächste Einstellung','Pad13','Pad35'],
      left:['Vorheriger Wert','Pad14','Pad32'],right:['Nächster Wert','Pad15','Pad33'],
      start:['Runde starten / Weiter (Host)','Pad9'],help:['Hilfe öffnen','Pad2'],close:['Hilfe schließen','Pad1'],
      ranks:['Rangliste in der Pause','Pad3'],back:['Pause · Runde abbrechen (Host)','Pad8']
    },
    kickringReport:{
      nextAward:['Weiter / Endstand','Pad0'],details:['Statistik öffnen','Pad2'],
      reportBack:['Schließen / Zur Spiellobby','Pad1'],again:['Neue Runde','Pad9'],
      skipReport:['Plätze überspringen','Pad4'],finishReport:['Direkt zum Endstand','Pad5']
    },
    brickstorm:{
      left:['Nach links','Pad14','Pad32'],right:['Nach rechts','Pad15','Pad33'],
      down:['Schneller fallen','Pad13','Pad35'],up:['Rechts drehen','Pad0'],ccw:['Links drehen','Pad1'],
      drop:['Drop','Pad12','Pad6'],hold:['Hold · Stein parken','Pad2'],target:['Ziel wechseln','Pad3'],
      slot1:['Extra 1','Pad4'],slot2:['Extra 2','Pad5'],slot3:['Extra 3','Pad7'],
      ranks:['Rangliste','Pad8'],start:['Regeln öffnen','Pad9']
    },
    panic:{
      ...padDirections,
      swap:['Steine tauschen','Pad0','Pad1'],raise:['Reihe anheben','Pad4','Pad5'],
      hint:['Trainingstipp','Pad2'],pause:['Pause / Weiter','Pad9'],
      fast:['Bots vorspulen','Pad3'],back:['Abbruchdialog','Pad8']
    }
  }
  const padNames=['A','B','X','Y','LB','RB','LT','RT','Zurück','Start','L3','R3','Kreuz ↑','Kreuz ↓','Kreuz ←','Kreuz →']
  // Codes 32..39 represent the negative and positive halves of each stick axis.
  const stickNames=['LS ←','LS →','LS ↑','LS ↓','RS ←','RS →','RS ↑','RS ↓']
  const padName=code=>padNames[Number(code.slice(3))]||stickNames[Number(code.slice(3))-32]||'Taste '+(Number(code.slice(3))+1)
  const validPad=code=>typeof code==='string'&&/^Pad([0-9]|[1-3][0-9])$/.test(code)
  const names={
    Tab:'Tab',F1:'F1',ControlLeft:'Strg L',ControlRight:'Strg R',Backspace:'⌫',Mouse0:'Maus L',Mouse1:'Maus M',Mouse2:'Maus R',
    ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',Space:'Leertaste',ShiftLeft:'Shift L',ShiftRight:'Shift R',
    Enter:'Enter',NumpadEnter:'Num ↵',NumpadAdd:'Num +',NumpadSubtract:'Num −',NumpadMultiply:'Num ×',
    NumpadDivide:'Num ÷',NumpadDecimal:'Num ,',Home:'Pos 1',End:'Ende',PageUp:'Bild ↑',PageDown:'Bild ↓',Insert:'Einfg',
    Minus:'ß',Equal:'´',BracketLeft:'Ü',BracketRight:'+',Backslash:'#',Semicolon:'Ö',Quote:'Ä',Backquote:'^',
    Comma:',',Period:'.',Slash:'−',IntlBackslash:'<'
  }
  const valid=code=>typeof code==='string'&&(/^(Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(code)||Object.hasOwn(names,code))
  const el=id=>document.getElementById(id)
  const dialog=el('keySettings'), rows=el('keyRows'), note=el('keyNote')
  const tabs=[...el('keyGames').children]
  let selected='kickring', owner=null, bindings={}, glyphs={}, capture=null
  let padMode=false, padBindings={}
  // The main phase keeps the original storage key. Only swap keys within a phase.
  const phaseNames={
    rohrkrepierer:{rohrkrepierer:'Spiel',rohrkrepiererMenu:'Menü & Siegerehrung',rohrkrepiererWatch:'Zuschauen'},
    rtminigolf:{rtminigolf:'Spiel',rtminigolfMenu:'Menü & Siegerehrung'},
    tauziehen:{tauziehen:'Spiel',tauziehenMenu:'Menü',tauziehenReport:'Siegerehrung'},
    jumpprix:{jumpprixWorld:'Gemeinsame Welt',jumpprixMenu:'Menü',jumpprixWatch:'Zuschauen',jumpprixReport:'Siegerehrung'},
    kart95:{kart95:'Rennen',kart95Menu:'Menü',kart95Watch:'Zuschauen'},
    cableclash:{cableclash:'Spiel',cableclashMenu:'Menü & Siegerehrung'},
    chaosconquer:{chaosconquer:'Stahlhafen',chaosconquerMenu:'Menü'},
    kronenkrawall:{kronenkrawall:'Königreich',kronenkrawallMenu:'Menü'},
    vectorfall:{vectorfall:'Rennen',vectorfallMenu:'Menü'},
    funtracks:{funtracks:'Rennen',funtracksMenu:'Menü',funtracksReport:'Siegerehrung'},
    motocross:{motocross:'Rennen',motocrossMenu:'Menü',motocrossWatch:'Zuschauen',motocrossReport:'Siegerehrung'},
    jetpackjumble:{jetpackjumble:'Rennen',jetpackjumbleMenu:'Menü',jetpackjumbleWatch:'Zuschauen',jetpackjumbleReport:'Siegerehrung'},
    hoehenrausch:{hoehenrausch:'Spiel',hoehenrauschMenu:'Menü',hoehenrauschWatch:'Zuschauen',hoehenrauschReport:'Siegerehrung'},
    triggerfriends:{triggerfriends:'Spiel',triggerfriendsMenu:'Menü & Siegerehrung'},
    toyboxtnt:{toyboxtnt:'Spiel',toyboxtntMenu:'Menü & Siegerehrung'},
    castle:{castle:'Spiel',castleMenu:'Menü'},
    galaxy:{galaxy:'Spiel',galaxyMenu:'Menü'},
    kickring:{kickring:'Spiel',kickringMenu:'Menü',kickringWatch:'Zuschauen',kickringReport:'Siegerehrung'},
    dagebaem:{dagebaem:'Kampf',dagebaemMenu:'Menü',dagebaemWatch:'Zuschauen',dagebaemReport:'Siegerehrung'},
    jetoni:{jetoni:'Spiel',jetoniMenu:'Menü & Shop',jetoniWheel:'Pechrad'},
    aimgott:{aimgott:'Spiel',aimgottMenu:'Menü',aimgottReport:'Siegerehrung'},
    galopp:{galopp:'Rennen',galoppMenu:'Menü',galoppWatch:'Zuschauen',galoppReport:'Siegerehrung'},
    bugbusters:{bugbusters:'Spiel',bugbustersMenu:'Menü & Siegerehrung'},
    brickstorm:{brickstorm:'Spiel',brickstormMenu:'Menü',brickstormWatch:'Zuschauen'},
    panic:{panic:'Spiel',panicMenu:'Menü & Ergebnis',panicWatch:'Zuschauen'}
  }
  const phases=el('keyPadPhase')
  let phase=selected
  const layout=()=>padMode?padBindings[phase]:bindings[phase]
  const commands=()=>padMode?padGames[phase]:games[phase]
  const profiles=new Map()
  let profileKey
  const storageKey=()=>profileKey?'lancade.keys.dashboard.'+profileKey:'lancade.keys.v1.'+owner.toLowerCase()
  function stored(key){
    if(profiles.has(key))return profiles.get(key)
    let data
    try{data=JSON.parse(localStorage.getItem(key))}catch{return}
    // Both guest and linked profiles can store a binding set per game phase.
    let migrated=false
    for(const table of [data?.bindings,data?.padBindings]){
      if(!table)continue
      for(const [previous,current] of [['kabelsalat','cableclash'],['duesenchaos','jetpackjumble'],['bombenstimmung','toyboxtnt']]){
        for(const phase of Object.keys(phaseNames[current])){
          const old=previous+phase.slice(current.length)
          if(!Object.hasOwn(table,old))continue
          table[phase]??=table[old]
          delete table[old]
          migrated=true
        }
      }
    }
    if(migrated){
      try{localStorage.setItem(key,JSON.stringify(data))}catch{}
    }
    return data
  }
  function defaults(game,table=games){
    return Object.fromEntries(Object.entries(table[game]).map(([id,[,a,b]])=>[id,[a,b||null]]))
  }
  function restore(game,saved,table=games){
    const base=defaults(game,table),seen=new Set()
    const allowed=table===padGames?validPad:valid
    if(!saved)return base
    // Migrate only the old default power bindings. Keep custom pairs reserved.
    if(table===padGames&&game==='rohrkrepierer'&&!saved.raise&&!saved.lower){
      saved={...saved}
      if(saved.more?.[0]==='Pad12'&&saved.more[1]===null)delete saved.more
      if(saved.less?.[0]==='Pad13'&&saved.less[1]===null)delete saved.less
    }
    for(const id of Object.keys(base)){
      const pair=saved?.[id]
      // New commands must not invalidate an older custom layout. Reserve
      // every previously assigned key, even if it is later in the list.
      if(table===padGames&&pair===undefined){
        const reserved=new Set(Object.values(saved).flat())
        const free=code=>code&&!reserved.has(code)&&!seen.has(code)
        const available=base[id].filter(free)
        const first=available[0]||padNames.map((_,i)=>'Pad'+i).find(free)
        if(!first)return defaults(game,table)
        base[id]=[first,available[1]||null]
        for(const code of base[id].filter(Boolean))seen.add(code)
        continue
      }
      if(table===games&&!pair&&['bugbusters','castle','kickring','galopp','galoppWatch','kart95Watch','toyboxtnt','rohrkrepierer','rohrkrepiererWatch'].includes(game)){
        const reserved=new Set(Object.values(saved).flat())
        const free=[...base[id],'KeyG','KeyT','KeyU','KeyV','KeyI','KeyP','KeyO','KeyM','KeyN','KeyJ','KeyL',
          ...Object.keys(names).filter(k=>!k.startsWith('Mouse'))].filter(k=>k&&!seen.has(k)&&!reserved.has(k))
        if(!free.length)return defaults(game)
        base[id]=[free[0],base[id][1]!==free[0]&&free.includes(base[id][1])?base[id][1]:null]
        for(const code of base[id].filter(Boolean))seen.add(code)
        continue
      }
      if(!Array.isArray(pair)||pair.length!==2||!allowed(pair[0])||!(pair[1]===null||allowed(pair[1])))return defaults(game,table)
      for(const code of pair.filter(Boolean)){
        if(seen.has(code))return defaults(game,table)
        seen.add(code)
      }
      base[id]=pair.slice()
    }
    return base
  }
  function notify(){
    window.dispatchEvent(new Event('lancade-keys'))
    const frame=document.querySelector('#game iframe')?.contentWindow
    if(frame)frame.dispatchEvent(new frame.Event('lancade-keys'))
  }
  function profile(name,key){
    if(name===owner&&key===profileKey)return
    const previous=owner&&!profileKey?stored(storageKey()):null
    owner=name
    profileKey=key
    let saved=stored(storageKey())
    if(key&&!saved){
      saved=stored('lancade.keys.v1.'+name.toLowerCase())||previous
      if(saved){
        profiles.set(storageKey(),saved)
        try{localStorage.setItem(storageKey(),JSON.stringify(saved))}catch{}
      }
    }
    bindings={}
    for(const game of Object.keys(games))bindings[game]=restore(game,saved?.bindings?.[game])
    padBindings={}
    for(const game of Object.keys(padGames))padBindings[game]=restore(game,saved?.padBindings?.[game],padGames)
    if(saved?.padBindings?.panic&&!saved.padBindings.panicWatch){
      const {fast,pause,back}=padBindings.panic
      padBindings.panicWatch=restore('panicWatch',{fast,pause,back},padGames)
    }
    // Older profiles saved the defaults even when only another game was edited.
    const mx=padBindings.motocross
    if(!saved?.motocrossRB&&mx.nitro[0]==='Pad1'&&mx.nitro[1]===null&&!Object.values(mx).flat().includes('Pad5'))
      mx.nitro[1]='Pad5'
    const kart=padBindings.kart95
    if(!saved?.kart95ShouldersV2&&kart.drift[0]==='Pad4'&&kart.drift[1]==='Pad5'&&
        kart.fire[0]==='Pad1'&&kart.fire[1]===null){
      const {drift,fire}=defaults('kart95',padGames)
      Object.assign(kart,{drift,fire})
    }
    const brick=bindings.brickstorm
    if(!saved?.brickstormDropV2&&brick.up[0]==='KeyW'&&brick.up[1]==='ArrowUp'&&
        brick.drop[0]==='Space'&&brick.drop[1]==='Enter'){
      const {up,drop}=defaults('brickstorm')
      Object.assign(brick,{up,drop})
    }
    if(!saved?.brickstormHoldV2&&brick.hold[0]==='KeyC'&&brick.hold[1]==='ShiftLeft'){
      const {drop,hold}=defaults('brickstorm')
      if(brick.drop[0]==='ArrowUp'&&brick.drop[1]==='Space')brick.drop=drop
      if(!action('brickstorm','Space'))brick.hold=hold
    }
    const panic=bindings.panic
    if(!saved?.panicSwapV2&&panic.swap[0]==='Space'&&panic.swap[1]==='Enter'){
      const {swap}=defaults('panic')
      if(swap.every(code=>!action('panic',code)))panic.swap=swap
    }
    glyphs={}
    for(const [code,char] of Object.entries(saved?.glyphs||{})){
      if(valid(code)&&typeof char==='string'&&/^[\p{L}\p{N}\p{P}\p{S}]$/u.test(char))glyphs[code]=char
    }
    if(dialog.open)render()
    notify()
  }
  function save(message){
    const data={bindings,padBindings,glyphs,brickstormDropV2:true,brickstormHoldV2:true,panicSwapV2:true,kart95ShouldersV2:true,motocrossRB:true}
    profiles.set(storageKey(),data)
    try{localStorage.setItem(storageKey(),JSON.stringify(data))}
    catch{message+=' Nur für diese Sitzung gespeichert.'}
    render(message)
    notify()
  }
  const keyName=code=>glyphs[code]||names[code]||code.replace(/^Key|^Digit/,'').replace(/^Numpad/,'Num ')
  const keyboardLayout=game=>games[game]?game:Object.keys(phaseNames[game]??{})[0]
  const codes=(game,id)=>(bindings[keyboardLayout(game)]?.[id]||[]).filter(Boolean)
  const label=(game,id)=>codes(game,id).map(keyName).join(' / ')
  const padLabel=(game,id)=>(padBindings[game]?.[id]||[]).filter(Boolean).map(padName).join(' / ')
  function padLayout(game){
    return Object.fromEntries(Object.entries(padBindings[game]||{}).map(([id,pair])=>
      [id,pair.filter(Boolean).map(code=>Number(code.slice(3)))]))
  }
  function action(game,code){
    if(!code)return null
    for(const [id,pair] of Object.entries(bindings[keyboardLayout(game)]||{}))if(pair.includes(code))return id
    return null
  }
  function hint(){
    if(padMode)return 'Feld wählen, dann Taste drücken, Stick bewegen oder aus der Liste wählen. LS und RS stehen für den linken und rechten Stick.'
    return 'Feld wählen und neue Taste drücken. Belegte Tasten tauschen die Plätze.'
  }
  function cancel(){
    if(capture){
      cancelAnimationFrame(capture.frame)
      const {button,previous}=capture
      button.textContent=previous
      button.classList.remove('waiting')
      capture=null
    }
    note.textContent=hint()
  }
  function listen(button,id,index){
    const again=capture?.button===button
    cancel()
    if(again)return
    capture={button,id,index,previous:button.textContent}
    button.classList.add('waiting')
    button.textContent='Drücken …'
    if(padMode)return listenPad()
    note.textContent='Esc bricht ab.'+(index&&layout()[id][1]?' Entf löscht die zweite Taste.':'')+' Du kannst auch eine bereits belegte Taste tauschen.'
  }
  function pressedButtons(){
    const down=new Set()
    try{
      for(const pad of navigator.getGamepads?.()||[]){
        if(!pad||pad.connected===false)continue
        pad.buttons.forEach((b,i)=>{if(i<32&&b.pressed)down.add('Pad'+i)})
        pad.axes?.slice(0,4).forEach((value,i)=>{
          if(Math.abs(value)>.55)down.add('Pad'+(32+2*i+Number(value>0)))
        })
      }
    }catch{/* The manual list also works without gamepad access. */}
    return down
  }
  function listenPad(){
    const active=capture
    const picker=document.createElement('select')
    picker.setAttribute('aria-label','Gamepad-Taste auswählen')
    picker.add(new Option('Taste wählen …',''))
    padNames.forEach((title,i)=>picker.add(new Option(title,'Pad'+i)))
    stickNames.forEach((title,i)=>picker.add(new Option(title,'Pad'+(32+i))))
    if(active.index&&layout()[active.id][1])picker.add(new Option('Zweittaste löschen','remove'))
    picker.onchange=()=>{
      if(capture===active&&picker.value)commit(picker.value,picker.value==='remove')
    }
    note.replaceChildren('Gamepad-Taste drücken oder auswählen. Esc bricht ab.',picker)
    let held=pressedButtons()
    function poll(){
      if(capture!==active||!dialog.open)return
      const down=pressedButtons()
      const code=[...down].find(c=>!held.has(c))
      held=down
      if(code&&document.hasFocus())commit(code,false)
      if(capture===active)active.frame=requestAnimationFrame(poll)
    }
    active.frame=requestAnimationFrame(poll)
  }
  function render(message){
    cancel()
    let available=0
    for(const button of phases.children){
      button.hidden=button.dataset.phaseFor!==selected||!(padMode?padGames:games)[button.dataset.layout]
      if(!button.hidden)available++
      button.setAttribute('aria-pressed',String(!button.hidden&&button.dataset.layout===phase))
    }
    phases.hidden=available<(padMode?1:2)
    el('keyReset').title=phases.hidden?'Belegung für dieses Gerät zurücksetzen':'Nur „'+phaseNames[selected][phase]+'“ zurücksetzen'
    el('keyDevice').hidden=!phaseNames[selected]
    el('keyKeyboard').setAttribute('aria-pressed',String(!padMode))
    el('keyGamepad').setAttribute('aria-pressed',String(padMode))
    el('keyOwner').textContent=owner+' · Gespeichert in diesem Browser'
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.bind===selected))
    const scroll=rows.scrollTop
    rows.replaceChildren()
    for(const [id,[title]] of Object.entries(commands())){
      const row=document.createElement('div'),text=document.createElement('span')
      row.dataset.action=id
      text.textContent=title
      row.append(text)
      layout()[id].forEach((code,index)=>{
        const btn=document.createElement('button')
        btn.dataset.slot=index
        const name=code?(padMode?padName(code):keyName(code)):''
        btn.textContent=name||'+'
        btn.classList.toggle('empty',!code)
        btn.setAttribute('aria-label',title+' · '+(index?'Zweittaste':'Taste')+' · '+(name||'Hinzufügen'))
        btn.onclick=()=>listen(btn,id,index)
        row.append(btn)
      })
      rows.append(row)
    }
    rows.scrollTop=scroll
    if(message)note.textContent=message
  }
  function select(game,pad=false,preferred=game){
    selected=game
    padMode=pad&&!!phaseNames[game]
    phase=padMode?(padGames[preferred]?preferred:Object.keys(phaseNames[game])[0])
      :(games[preferred]?preferred:keyboardLayout(game))
    render()
    rows.scrollTop=0
  }
  window.addEventListener('mousedown',e=>{
    if(padMode||!['galaxy','rohrkrepierer','triggerfriends'].includes(selected)||!capture||!dialog.open||e.button>2||!rows.contains(e.target))return
    e.preventDefault()
    assign(e,'Mouse'+e.button)
  },true)
  rows.addEventListener('contextmenu',e=>{if(['galaxy','rohrkrepierer','triggerfriends'].includes(selected))e.preventDefault()})
  window.addEventListener('keydown',e=>assign(e,e.code),true)
  function assign(e,code){
    if(!capture||!dialog.open)return
    if(padMode&&e.target.tagName==='SELECT'&&code!=='Escape')return
    // Let players restore Tab in layouts that use it, without resetting
    // unrelated bindings. Shift+Tab always keeps keyboard navigation.
    if(e.key==='Tab'&&(padMode||e.shiftKey||!Object.values(commands()).some(([,a,b])=>a==='Tab'||b==='Tab'))){
      cancel();return
    }
    e.preventDefault()
    e.stopImmediatePropagation()
    if(e.repeat||e.isComposing)return
    if(code==='Escape'){cancel();return}
    const {index}=capture
    const remove=index&&(code==='Delete'||code==='Backspace'&&selected!=='galaxy')
    if(padMode){
      if(remove)commit(code,true)
      return
    }
    const controlKey=code.startsWith('Control')
    if(!remove&&(!valid(code)||e.ctrlKey&&!controlKey||e.altKey||e.metaKey)){
      note.textContent='Bitte eine einzelne Spieltaste drücken. Esc bricht ab.'
      return
    }
    commit(code,remove,e.key)
  }
  function commit(code,remove,key){
    const {id,index}=capture,map=layout(),old=map[id][index]
    const other=remove?null:Object.keys(map).find(action=>map[action].includes(code))
    if(other===id&&old!==code){cancel();note.textContent='Schon für diese Aktion belegt.';return}
    let message=remove?'Zweittaste entfernt.':'Taste gespeichert.'
    if(other&&other!==id){
      const pair=map[other],slot=pair.indexOf(code)
      if(!old&&!pair[1]){
        cancel()
        note.textContent='Belegt für „'+commands()[other][0]+'“. Wähle eine freie Taste oder tausche über die erste Spalte.'
        return
      }
      pair[slot]=old
      if(!pair[0])pair.reverse()
      message='Zuordnung für „'+commands()[other][0]+'“ angepasst.'
    }
    if(!remove&&/^(Key|Digit)/.test(code)&&/^[\p{L}\p{N}]$/u.test(key))glyphs[code]=key.toUpperCase()
    map[id][index]=remove?null:code
    save(message)
    rows.querySelector('[data-action="'+id+'"] [data-slot="'+index+'"]').focus({preventScroll:true})
  }
  for(const tab of tabs)tab.onclick=()=>select(tab.dataset.bind)
  for(const [game,layouts] of Object.entries(phaseNames)){
    for(const [id,title] of Object.entries(layouts)){
      const button=document.createElement('button')
      button.dataset.phaseFor=game
      button.dataset.layout=id
      button.textContent=title
      button.onclick=()=>{
        phase=id
        render()
        rows.scrollTop=0
      }
      phases.append(button)
    }
  }
  el('keyKeyboard').onclick=()=>select(selected,false,phase)
  el('keyGamepad').onclick=()=>select(selected,true,phase)
  el('keyReset').onclick=()=>{
    if(padMode)padBindings[phase]=defaults(phase,padGames)
    else bindings[phase]=defaults(phase)
    if(!phases.hidden)return save('Standard für „'+phaseNames[selected][phase]+'“ wiederhergestellt.')
    save(padMode?'Gamepad-Standard für dieses Spiel wiederhergestellt.':'Standardtasten für dieses Spiel wiederhergestellt.')
  }
  el('keyDone').onclick=()=>dialog.close()
  dialog.addEventListener('close',cancel)
  profile('')
  window.LANcadeKeys={profile,action,label,codes,padLayout,padLabel,
    padGuide(game){
      return Object.entries(padGames[game]||{}).map(([id,[title]])=>[title,padLabel(game,id)]).filter(row=>row[1])
    },
    open(game,command){
    if(dialog.open)return
    const single=!!game&&game!=='lobby'
    dialog.classList.toggle('single-game',single)
    for(const tab of tabs)tab.hidden=single&&tab.dataset.bind!==game
    select(game||selected)
    dialog.showModal()
    const target=command&&rows.querySelector('[data-action="'+CSS.escape(command)+'"] button')
    if(target)target.focus()
    else tabs.find(tab=>tab.dataset.bind===selected).focus({preventScroll:true})
    notify()
  }}
})()
