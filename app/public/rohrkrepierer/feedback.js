// Order also determines the headline and sound when several feats coincide.
const badges={
  double:['DOUBLE KILL!','#ffce53',[523,784,1047,1319]],
  last:['LAST STAND!','#ff9468',[392,523,784,1047]],
  slide:['LANDSLIDE!','#ffb667',[660,494,330,247]],
  bank:['BANK SHOT!','#d7a1ff',[622,932,740,1245]],
  moving:['MOVING TARGET!','#72dfff',[587,880,1175]],
  long:['LONG SHOT!','#a4ff87',[494,740,988]],
  direct:['DIRECT HIT!','#72ffe1',[784,1175]],
  self:['TANK TANTRUM!','#ff827d',[440,370,294,220]]
}

export function feedback(node,field,sound,prefs){
  let until=0,last=-100,active=[],pulse
  function reset(){
    node.hidden=true
    active=[];last=-100;until=0
    pulse?.cancel()
  }
  function show(tags,t){
    const recent=t-last<30?active:[]
    active=Object.keys(badges).filter(key=>tags.includes(key)||recent.includes(key))
    if(!active.length)return
    const [title,color,notes]=badges[active[0]]
    const fresh=!recent.includes(active[0])
    node.firstElementChild.textContent=title
    node.lastElementChild.textContent=active.slice(1).map(k=>badges[k][0]).join('  ·  ')
    node.style.setProperty('--accent',color)
    node.hidden=false
    if(fresh){
      sound.chime(notes)
      if(!prefs.reduced){
        node.animate([{scale:'.84',opacity:.4},{scale:'1.06',offset:.65},{scale:'1',opacity:1}],{duration:190})
        pulse?.cancel()
        pulse=field.animate([{transform:'none'},{transform:'scale(1.007) translateY(.22%)'},
          {transform:'scale(1.005) translateY(-.1%)'},{transform:'none'}],{duration:185})
      }
    }
    last=t;until=t+100
  }
  return {reset,show,update(t){if(t>=until)node.hidden=true}}
}

const quips={
  nemesis:['NEMESIS',[330,277,220],[
    ['% hat ein Abo auf deinen Panzer.','% just subscribed to your tank.'],
    ['Dein Panzer hat jetzt eine Kundennummer bei %.','Your tank just got a loyalty card from %.'],
    ['% hat deinen Krater als Heimadresse gespeichert.','% saved your crater as Home.']]],
  revenge:['REVENGE',[392,523,659,784],[
    ['Paket für %! Rücksendung mit Wumms.','Return to sender, %! With extra boom.'],
    ['Das war die Quittung, %. In Großkaliber.','Here’s your receipt, %. Large caliber.'],
    ['%, dein Abschuss-Abo ist gekündigt.','%, your kill subscription just expired.']]],
  domination:['DOMINATION',[523,523,659,784],[
    ['Dritter Abschuss. % bekommt die nächste Delle gratis.','Three down. The next dent is free, %.'],
    ['% wohnt jetzt im Kreisverkehr zum Respawn.','% just took up residence on Respawn Road.'],
    ['Dreimal %! Das gibt einen Mengenrabatt.','Three times, %! That earns a bulk discount.']]],
  king:['KINGSLAYER',[784,659,523,262],[
    ['Die Krone von % hat jetzt ein Schiebedach.','The crown of % now has a sunroof.'],
    ['Thron frei! % sitzt jetzt eine Etage tiefer.','Throne vacant! % is one floor down.'],
    ['% wurde tiefergelegt. Mitsamt Thron.','% got a lowrider conversion. Throne included.']]],
  denied:['DENIED',[494,370,494],[
    ['Du bist hin. Der Lack von % auch.','You’re toast. So is the paint on %.'],
    ['Noch schnell bei % angeklopft. Mit der Kanone.','One last knock on the door, %. With a cannon.'],
    ['Abschiedsgruß an % zugestellt.','Parting gift delivered to %.']]]
}

export function rivalry(node,sound,prefs){
  const counts={}
  let queue=[],until=0
  function reset(){
    node.hidden=true;node.replaceChildren();queue=[];until=0
  }
  function add(e,players){
    const kind=e.kind==='bounty'?'king':e.kind
    const [title,notes,lines]=quips[kind]
    const i=counts[kind]??0
    counts[kind]=(i+1)%lines.length
    const line=lines[i][document.documentElement.lang==='en'?1:0]
    const bonus=e.kind==='bounty'?'  +2 ★':''
    queue.push({title:title+bonus,line:line.replace('%',()=>players[e.other].name),notes})
  }
  function update(t){
    if(t<until)return
    const item=queue.shift()
    if(!item){node.hidden=true;return}
    const b=document.createElement('b')
    b.textContent=item.title
    node.replaceChildren(b,prefs.say?item.line:'')
    node.hidden=false
    until=t+(queue.length?90:145)
    sound.chime(item.notes)
  }
  return {reset,add,update}
}
