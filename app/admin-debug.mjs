import {randomUUID} from 'node:crypto'
import {applyItem} from './games/aimgott/extras.mjs'
import {equip} from './games/kart95/items.mjs'
import {pull} from './games/tauziehen/rules.mjs'
import {HZ as golfHz} from './public/rtminigolf/courses.js'
import {hues} from './public/bugbusters/rules.js'
import {ships,maxNova} from './public/galaxy/rules.js'

// Only these projections and fixed operations cross the party socket.
// Simulation objects (including private inputs, sockets and RNGs) stay here.
const action=(de,en,run)=>({de,en,run})
const seconds=t=>Math.max(0,Math.ceil(t/1000))
const living=p=>p.hp>0&&!p.dead
const board=p=>!p.board.out
const games={
  aimgott:{
    stats:p=>({Treffer:p.kills,Punkte:p.score,Schüsse:p.shots}),
    actions:[
      action('Adlerauge','Bigger targets',(p,s)=>applyItem(s,p,'eagle',Math.random)),
      action('Zielmagnet','Aim assist',(p,s)=>applyItem(s,p,'magnet',Math.random)),
      action('Vorschau der Ziele','Preview targets',(p,s)=>applyItem(s,p,'wall',Math.random))
    ]
  },
  brickstorm:{
    active:board,
    stats:p=>({Zeilen:p.board.lines,Punkte:p.board.score,Items:p.board.inventory.filter(v=>v!=null).length}),
    actions:[
      action('Inventar füllen','Fill inventory',p=>{
        const b=p.board
        if(!b.pool.length||!b.inventory.includes(null))return false
        for(let i=0;i<3;i++)b.reward()
      }),
      action('Rettungsanker','Safety anchor',p=>{p.board.anchor=true}),
      action('Angriff spiegeln','Reflect attack',p=>{p.board.reflect=true})
    ]
  },
  bugbusters:{
    active:p=>!p.finished,
    stats:p=>({Viren:p.board.left,Angriffe:p.board.inbox.length,Paare:p.board.used}),
    actions:[
      action('Gleichfarbiges Paar','Match both colours',p=>{
        const a=p.board.active
        if(!a)return false
        a.b=a.a
      }),
      action('Nächste Farbe','Cycle colour',p=>{
        const a=p.board.active,colors=hues(p.board.opt.four)
        if(!a)return false
        a.a=colors[(colors.indexOf(a.a)+1)%colors.length]
      }),
      action('Störchips entfernen','Clear incoming chips',p=>{p.board.inbox.length=0})
    ]
  },
  cableclash:{
    stats:(p,s)=>({Länge:p.body.length,Firewall:+p.firewall,'Ghost (s)':seconds(p.ghost-s.time)}),
    actions:[
      action('Firewall laden','Charge firewall',p=>{p.firewall=true}),
      action('Ghost · 10 s','Ghost · 10 s',(p,s)=>{p.ghost=s.time+10000}),
      action('Magnet · 10 s','Magnet · 10 s',(p,s)=>{p.magnet=s.time+10000})
    ]
  },
  castle:{
    players:s=>s.teams.flatMap(t=>t.heroes),
    stats:(p,s)=>({Gold:p.gold,HP:p.hp,Mana:p.mp,Tempo:s.tempo??1}),
    actions:[
      action('+1.000 Gold','+1,000 gold',p=>{p.gold+=1000}),
      action('Held heilen & Mana füllen','Restore health & mana',p=>{
        if(p.dead)return false
        p.hp=p.max;p.mp=p.cap
      }),
      action('Burg reparieren','Repair castle',(p,s)=>{const team=s.team(p.id);team.hp=team.maxHp}),
      ...[1,2,4,8,16,32].map(n=>action('Spieltempo für alle · '+n+'×','Game speed for all · '+n+'×',(_,s)=>{s.tempo=n}))
    ]
  },
  chaosconquer:{
    stats:(p,s)=>({Werk:s.sites[p.seat].hp,Sektoren:s.score[p.team],Abschüsse:p.kills}),
    actions:[
      action('Team-Anlagen reparieren','Repair team facilities',(p,s)=>{
        for(const site of s.sites)if(site.team===p.team&&site.hp)site.hp=site.max
      }),
      action('Team-Produktion beschleunigen','Fast-forward team production',(p,s)=>{
        for(const site of s.sites)if(site.team===p.team&&site.hp&&site.k!=null)site.progress+=600
      })
    ]
  },
  dagebaem:{
    active:living,
    stats:p=>({HP:p.hp,Energie:p.energy,KOs:p.kills}),
    actions:[
      action('Voll heilen','Full health',p=>{p.hp=p.maxHp}),
      action('Energie auffüllen','Refill energy',p=>{p.energy=100}),
      action('Auf 1 HP setzen','Set to 1 HP',p=>{p.hp=1})
    ]
  },
  funtracks:{
    players:s=>s.break?[]:s.players,
    stats:(p,s)=>({Runden:p.laps,Tempo:p.speed,'Limit (s)':seconds(s.end-s.elapsed)}),
    actions:[
      action('Vollgas · 5 s (Spieler)','Full throttle · 5 s (human)',(p,s)=>{
        if(p.bot!=null)return false
        p.debugGasUntil=s.elapsed+5000
      }),
      action('Rennlimit auf 5 s setzen','Set race limit to 5 s',(_,s)=>{s.end=s.elapsed+5000})
    ]
  },
  galaxy:{
    active:living,
    stats:p=>({HP:p.hp,Nova:p.nova,'Schutz (s)':p.safe}),
    actions:[
      action('Reparieren & 10 s Schutz','Repair & protect for 10 s',p=>{p.hp=ships[p.ship].hp;p.safe=10}),
      action('5 Novas','5 novas',p=>{p.nova=maxNova})
    ]
  },
  galopp:{
    stats:p=>({Meter:p.distance,Energie:p.energy,Combo:p.combo}),
    actions:[
      action('Energie auffüllen','Refill energy',p=>{p.energy=100}),
      action('Turbo · 5 s','Turbo · 5 s',(p,s)=>{p.turboUntil=Math.max(s.now,s.startAt)+5000}),
      action('Schutz · 10 s','Shield · 10 s',(p,s)=>{p.shieldUntil=Math.max(s.now,s.startAt)+10000})
    ]
  },
  hoehenrausch:{
    stats:p=>({Höhe:p.y,Uran:p.uranium,Sprünge:p.triple??0}),
    actions:[
      action('Dreifachladung','Triple charge',p=>{p.triple=3}),
      action('+10 Uran','+10 uranium',p=>{p.uranium+=10})
    ]
  },
  jetoni:{
    stats:p=>({Jetonis:p.cash,'Magnet (s)':seconds(p.magnet)}),
    actions:[action('+50 Jetonis','+50 tokens','cash'),action('Magnet · 6 s','Magnet · 6 s','magnet')]
  },
  jetpackjumble:{
    stats:p=>({Meter:p.x,Münzen:p.coins,Schild:+p.shield}),
    actions:[
      action('Schild laden','Charge shield',p=>{p.shield=true}),
      action('Münzmagnet','Coin magnet',(p,s)=>{p.magnet=Math.max(0,s.tick)+420})
    ]
  },
  jumpprix:{
    players:s=>s.state.players,
    stats:p=>({Punkte:p.points,Platz:p.rank,Gebiete:p.held??0}),
    actions:[
      action('Gebiet erobern / Mission erfüllen','Capture zone / complete mission',(p,s)=>s.debugMission(p)),
      action('+10 Punkte','+10 points',(p,s)=>s.debugBonus(p,10))
    ]
  },
  kart95:{
    active:p=>!p.eliminated&&p.duelAge==null,
    stats:p=>({Runde:p.lap,Münzen:p.coins,Platz:p.rank}),
    actions:[
      action('Stern ins Inventar','Give star',p=>equip(p,19)),
      action('10 Münzen','10 coins',p=>{p.coins=10})
    ]
  },
  kickring:{
    players:s=>s.teams,
    stats:p=>({Punkte:p.pts,Tore:p.goals,Combo:p.c}),
    actions:[
      action('Dreifache Torpunkte','Triple goal value',p=>{p.c=4}),
      action('Tackling bereit','Ready tackle',p=>{p.cd=0}),
      action('+1 Punkt','+1 point',p=>{p.pts++})
    ]
  },
  kronenkrawall:{
    stats:p=>({Gold:p.gold,Holz:p.wood,Nahrung:p.food,Mana:p.mana}),
    actions:[
      action('+500 je Rohstoff','+500 of each resource',p=>{p.gold+=500;p.wood+=500;p.food+=500}),
      action('Mana & Fähigkeiten bereit','Restore mana & abilities',p=>{p.mana=100;p.spell=p.skill=0})
    ]
  },
  motocross:{
    stats:p=>({Meter:p.x,Nitro:p.nitro,Stürze:p.crashes}),
    actions:[
      action('Nitro auffüllen','Refill nitro',p=>{p.nitro=100}),
      action('Boost · 3 s','Boost · 3 s',p=>{p.boost=3})
    ]
  },
  panic:{
    active:board,
    stats:p=>({Punkte:p.board.score,Kette:p.board.chain,'Stopp (s)':seconds(p.board.freeze)}),
    actions:[
      action('Anstieg stoppen · 6 s','Freeze rise · 6 s',p=>{p.board.freeze=6000}),
      action('Eingehenden Müll löschen','Clear incoming garbage',p=>{p.board.incoming.length=0}),
      action('+1.000 Punkte','+1,000 points',p=>{p.board.score+=1000})
    ]
  },
  rohrkrepierer:{
    active:living,
    stats:p=>({HP:p.hp,Schild:p.absorb,Schüsse:p.shots}),
    actions:[
      action('Panzer reparieren','Repair tank',p=>{p.hp=100}),
      action('Schild aktivieren','Enable shield',(p,s)=>{p.absorb=50;p.shield=Math.max(0,s.tick)+450})
    ]
  },
  rtminigolf:{
    active:p=>!p.done,
    stats:(p,s)=>({Schläge:p.shots,Bahn:s.index+1,'Rest (s)':(s.limit-s.tick)/golfHz}),
    actions:[
      action('Schläge dieser Bahn löschen','Clear strokes on this hole',p=>{p.shots=0}),
      action('Alle Bälle · 10 s kontaktfrei','All balls · 10 s no contact',(_,s)=>{
        for(const q of s.players)q.ghost=Math.max(0,s.tick)+10*golfHz
      })
    ]
  },
  tauziehen:{
    players:s=>s.state.players,
    stats:(p,s)=>({Züge:p.hits,Links:s.state.totals.left,Rechts:s.state.totals.right}),
    actions:[
      action('+5 Züge','+5 pulls',(p,s)=>{for(let i=0;i<5;i++)pull(s,p)}),
      action('Bis zum Anschlag ziehen','Pull to the post',(p,s)=>{for(let i=0;i<40&&Math.abs(s.target)<1;i++)pull(s,p)})
    ]
  },
  toyboxtnt:{
    active:p=>p.alive,
    stats:p=>({Bomben:p.cap,Reichweite:p.range,Kills:p.kills}),
    actions:[
      action('3 Bomben · Reichweite 4','3 bombs · range 4',p=>{p.cap=3;p.range=4}),
      action('Schutzanzug','Protective suit',(p,s)=>{p.shield=Math.max(0,s.t)+240}),
      action('Fernzünder','Remote detonator',p=>{p.remote=true})
    ]
  },
  triggerfriends:{
    active:p=>p.alive,
    stats:p=>({HP:p.hp,...(p.cash!=null?{Budget:p.cash,Rüstung:p.armor}:{Kills:p.kills})}),
    actions:[
      action('Voll heilen','Full health',p=>{p.hp=100}),
      action('Rüstung & Budget / Schutz im Arcade-Modus','Armour & funds / arcade shield',(p,s)=>{
        if(p.cash==null)p.shield=Math.max(0,s.t)+300
        else {p.armor=100;p.helmet=true;p.cash=16000}
      }),
      action('Auf 1 HP setzen','Set to 1 HP',p=>{p.hp=1})
    ]
  },
  vectorfall:{
    active:p=>p.exit==null,
    stats:p=>({Energie:p.energy,Schild:p.shield,Treffer:p.hits}),
    actions:[
      action('Energie auffüllen','Refill energy',p=>{p.energy=100}),
      action('Schild laden','Charge shield',p=>{p.shield=1})
    ]
  }
}

// A seat handle belongs to a simulation object, not a name or list position.
// Delayed clicks cannot hit a replacement player or a rematch.
export function createAdminDebug(game,room){
  if(!Object.hasOwn(games,game)||!room.debugState)return null
  const spec=games[game],keys=new WeakMap(),id=randomUUID()
  const labels=spec.actions.map(({de,en})=>({de,en}))
  let enabled=false,uses=0
  function key(p,s){
    if(game==='jetoni')return id+'/'+s.round+'/'+p.id
    const seat=game==='brickstorm'?p.board:p
    if(!keys.has(seat))keys.set(seat,randomUUID())
    return keys.get(seat)
  }
  function roster(s){
    if(!s||s.done||s.finished||s.phase==='break'||s.phase==='finished')return []
    const players=spec.players?spec.players(s):s.players
    return players.filter(p=>!p.dnf&&!p.quit&&!p.withdrawn&&!p.retired&&!p.balance&&p.finish==null&&
      p.finishAt==null&&p.outAt==null&&p.out==null&&(!spec.active||spec.active(p,s)))
  }
  async function request(msg){
    const overview=()=>({id,enabled,uses,actions:labels,players:[]})
    if(msg.op==='enable'&&msg.id===id)enabled=true
    const apply=msg.op==='apply'
    const status=room.status()
    const running=status.phase==='running'||game==='jetoni'&&status.training
    if(!enabled||!running||(apply&&msg.id!==id))
      return {...overview(),applied:apply?false:undefined}
    const action=apply&&Number.isInteger(msg.index)&&spec.actions[msg.index]
    let s,applied
    if(game==='jetoni'){
      const [token,round,target]=typeof msg.target==='string'?msg.target.split('/'):[]
      const input=action&&token===id&&Number.isSafeInteger(+round)&&Number.isSafeInteger(+target)
        ?{cmd:action.run,round:+round,target:+target}:undefined
      s=await room.debugState(input)
      if(!s)return {failed:true}
      if(apply)applied=!!s?.applied
    }else{
      s=room.debugState()
      if(apply){
        const p=roster(s).find(p=>key(p,s)===msg.target)
        applied=!!(p&&action&&action.run(p,s)!==false)
      }
    }
    if(applied)uses++
    const players=roster(s).map(p=>({
      key:key(p,s),name:p.name,stats:Object.fromEntries(Object.entries(spec.stats(p,s))
        .filter(([,n])=>Number.isFinite(n)).map(([k,n])=>[k,Math.round(n*10)/10]))
    }))
    return {...overview(),players,applied}
  }
  return {request,get enabled(){return enabled}}
}
