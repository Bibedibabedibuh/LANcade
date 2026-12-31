import {dist,types} from './rules.js'

// Keep an independent short timeline for each client. The server repeats
// events in full frames so one skipped packet can't swallow a shot.
export function battle(sound,notify){
 let last=0,pingEnd=0
 const recent=new Map(),contacts=[]
 function reset(s){
  contacts.length=0;recent.clear();sound.silence()
  last=s.tick?Math.max(0,...s.fx.map(f=>f.id)):0
  pingEnd=Math.max(0,...s.pings.map(p=>p.end))
 }
 function receive(s,team,cam,seat){
  const now=s.tick
  for(let i=contacts.length-1;i>=0;i--)if(contacts[i].end<=now||contacts[i].key.startsWith('gate')&&!s.sites[+contacts[i].key.slice(4)]?.cap)contacts.splice(i,1)
  for(const [key,t] of recent)if(t<=now)recent.delete(key)
  function warn(key,label,p,priority,cue,delay){
   let c=contacts.find(v=>v.key===key)
   if(!c){c={key};contacts.push(c)}
   Object.assign(c,{x:p.x,y:p.y,label,priority,end:now+88})
   if(cue&&!recent.has(key)){sound.play(cue,.74);recent.set(key,now+delay)}
  }
  for(const e of s.fx){
   if(e.id<=last)continue
   last=e.id
   if(now-e.at>10)continue
   sound.spatial(e,cam)
   const site=s.sites[e.site??e.target],ours=e.side===team
   if(e.type==='fall'){
    notify(s.players[e.owner].name+(e.dnf?' hat aufgegeben':' verliert das Hauptquartier')+' · '+s.standings.filter(r=>r.active&&r.team!==team).length+' Gegner')
    if(!e.dnf)sound.play('collapse',.7)
   }else if(e.type==='claim'){
    const old=contacts.findIndex(v=>v.key==='attack'+site.id)
    if(old!==-1)contacts.splice(old,1)
    recent.delete('site'+site.id)
    notify(site.name+' · '+s.players[e.owner]?.name)
    if(ours||team===e.team)warn('site'+site.id,(ours?'Verloren · ':'Erobert · ')+site.name,site,ours?4:1,ours?'loss':'claim',40)
   }else if(e.type==='contest')warn('site'+site.id,site.name+' umkämpft',site,3,ours?'ping':null,100)
   else if(['built','lift','board'].includes(e.type)&&team===e.team){
    sound.play('built',.44)
    if(e.k===4)notify(types[e.k].name+' einsatzbereit')
   }else if(e.type==='destroy'&&ours){
    warn('loss'+(site?.id??'unit'),site?site.name+' zerstört':'Verband verloren',e,site?6:3,'loss',70)
   }else if(e.type==='hit'){
    if(site&&ours){
     const critical=site.hp<site.max*.3
     warn('attack'+site.id,site.name+(critical?' kritisch':' unter Beschuss'),site,site.kind==='hq'?6:4,'alarm',110)
    }else if(ours||team===-1){
     const zone=s.sites.reduce((a,b)=>dist(a,e)<dist(b,e)?a:b)
     warn('battle'+zone.id,'Gefecht · '+zone.name,e,2,'ping',160)
    }
   }
  }
  for(const a of s.sites)if(a.kind==='hq'&&a.team===team&&a.cap)warn('gate'+a.id,'Tor · '+s.players[a.owner].name,a,a.owner===seat?9:8,'alarm',75)
  for(const p of s.pings)if(p.end>pingEnd){
   pingEnd=p.end;warn('ping'+p.by,p.label+' · '+s.players.find(q=>q.id===p.by)?.name,p,5,'ping',18)
  }
  contacts.sort((a,b)=>b.priority-a.priority||b.end-a.end)
  return contacts
 }
 return {receive,reset}
}
