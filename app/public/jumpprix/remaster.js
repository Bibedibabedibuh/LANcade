import {travelEffects} from './interludes.js'
import {diorama,contested} from './diorama.js'
import {reactions} from './reactions.js'
import {landscape,weatherSurface} from './landscapes.js'
import {climate,windField} from './climate.js'
import {environment,atmosphere,motes,liquids} from './atmosphere.js'
import {Surface,materials,land,actor,rgb,mix,noise,white,gold} from './pixels.js'
import {contacts} from './contacts.js'
import {castles,forts,houses,points,colors} from './territories.js'
import {footY} from './echoes.js'

export const profile=()=>['enhanced','ultra','original'][globalThis.lcPersonal?.remaster]||'enhanced'
export const reduced=()=>!!(globalThis.LANcadeMotion?.matches||globalThis.lcPersonal?.calm)
const paint=(p,players)=>{
  const hex=p?.profileColor||colors[players.indexOf(p)%colors.length]||'#fff'
  const n=parseInt(hex.slice(1).replace(/^(.)(.)(.)$/,'$1$1$2$2$3$3'),16)
  return rgb(n>>16,n>>8&255,n&255)
}

function mapDetails(s,f,state){
  const {pixels,kind}=s,{cx,cy,time,pose,calm,weather:w}=f
  const {players,match,t}=state
  // Attach details to the moving map, never to the paper or status bar.
  for(let y=42;y<204;y++)for(let x=19;x<237;x++){
    const i=y*256+x
    if(kind[i]!==land)continue
    const c=pixels[i],r=c&255,g=c>>8&255,b=c>>16&255
    if(g>r+42&&g>b+22){
      const u=x+cx,v=y+cy
      if(!f.ultra&&(u*37+v*113)%109===0){
        const dx=calm?0:Math.round(Math.sin(time*.084+u*.17+v*.08))
        s.dot(x,y,white,.24);s.dot(x+dx,y-1,white,.37)
      }
      if(!calm&&g>(pixels[i-256]>>8&255)+40){
        const wind=Math.sin(u*.13+time*(w.kind==='wind'?.113:.05)+v*.06)
        if(wind>.88)s.dot(x,y,gold,.34)
        // Bend the leafy fringe by a pixel inside continuous green areas.
        const neighbor=i+(wind>.45?1:-1),q=pixels[neighbor]
        if(Math.abs(wind)>.6&&kind[neighbor]===land&&(q>>8&255)>(q&255)+38)
          pixels[i]=mix(c,q,.52)
      }
    }
  }
  if(pose.map===4||pose.map===0){
    // Smoke rises from the volcanic peaks of the Valley and Chocolate Island.
    const [u,v]=pose.map===4?[376,59]:[408,329]
    for(let i=0;i<5;i++){
      const d=(time*.22+i*6)%30
      const x=u-cx+Math.sin(d*.25)*3+d*.16,y=v-cy-d
      for(let j=-1;j<3;j++)s.dot(x+j,y,white,.47*(1-d/30))
    }
  }
  if(f.ultra)diorama(s,f)
  if(!match.domination)return
  for(const id of match.ids){
    const [m,tx,ty]=points[id]
    if(m!==pose.map)continue
    const x=tx*16+8-cx,y=ty*16+8-cy
    if(x<17||x>=239||y<40||y>=206)continue
    const castle=castles.includes(id),house=houses.includes(id),large=castle||house||forts.includes(id)
    const radius=large?15:[46,57,62,66].includes(id)?12:9
    if(castle&&((time+id*57)%173)<17){
      const roof=id===49?48:id===50?25:id===52?16:17
      s.star(x+5,Math.max(42,y-roof-9),gold,1)
    }
    if(large&&w.night>.24){
      const h=y-(castle?10:4)
      for(const d of [-3,3]){
        s.glow(x+d,h,6,gold,w.night*.24)
        s.dot(x+d,h,gold,w.night);s.dot(x+d,h+1,white,w.night*.86)
      }
    }
    const site=match.sites[id],p=players.find(a=>a.id===site.owner)
    const attacking=p&&players.find(a=>a.online&&a.id!==p.id&&a.run?.id===id)
    const defended=p&&players.find(a=>a.id!==p.id&&a.missed?.id===id&&t-a.missed.t<44)
    const hot=match.event?.targets.includes(id)
    if(hot){
      const final=match.event.kind==='final',n=final?(f.ultra?9:5):2
      for(let j=0;j<n;j++){
        const a=time*(final?.066:.032)+j*2*Math.PI/n
        const u=x+Math.cos(a)*(radius+2),v=y+Math.sin(a)*(radius+1)
        if(final&&f.ultra){
          for(let d=-1;d<=1;d++){
            s.dot(u+d,v,gold);s.dot(u,v+d,gold)
          }
          s.dot(u,v,white)
          s.dot(u+Math.sin(a)*2,v-Math.cos(a)*2,gold,.78)
        }else s.star(u,v,gold,1,final?2:1)
      }
    }
    if(!p||calm)continue
    // A finish is verified while the player is still inside the level.
    // Start its local pulse when that entrance is actually visible again.
    const pending=f.captures.get(id)
    const change=pending?.since===site.since&&t-site.since<1200?pending:null
    if(change&&change.start==null&&pose.light===15)change.start=t
    const c=paint(p,players),age=t-(change?.start??site.since)
    if(age>=0&&age<42){
      const old=change?.old??match.history.find(a=>a.id===id)?.old
      const before=old&&players.find(a=>a.id===old)
      const d=age/42
      for(let j=0;j<52;j++){
        const a=j*2*Math.PI/52,u=Math.cos(a),v=Math.sin(a)
        s.dot(x+u*(radius+d*14),y+v*(radius+d*14),c,1-d)
        if(before&&j%3===0){
          const distance=radius+noise(j)*21*d
          s.dot(x+u*distance,y+v*distance-7*d,paint(before,players),1-d)
        }
      }
    }
    if(f.ultra){
      const old=age<28&&players.find(a=>a.id===(change?.old??match.history.find(e=>e.id===id)?.old))
      contested(s,f,x,y,radius,c,attacking&&paint(attacking,players),defended?t-defended.missed.t:null,age,old&&paint(old,players))
    }else if(attacking||defended||age<30){
      // Brighten only pixels of the existing ownership sprite. Its shape
      // follows the native house, entrance or stairs, even during a pulse.
      const pulse=.33+.24*Math.sin(time*.18)
      for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
        const i=(y+dy)*256+x+dx
        if(kind[i]!==actor||pixels[i]!==c)continue
        const beam=Math.cos(Math.atan2(dy,dx)-time*.21)>.74
        pixels[i]=mix(c,white,defended&&beam?.9:attacking?pulse:age<30?(1-age/30)*.66:0)
      }
    }
  }
}

// Effects have no access to the controller, verifier or score callbacks.
// All scratch buffers and history belong to a single view.
export function remaster(){
  const s=new Surface(),motion=contacts(),hits=reactions(),travel=travelEffects(),overlay=new Uint8Array(256*224)
  const captures=new Map()
  let lastRoom,previous,round,seen,hasOverlay=false
  function remember(state){
    const {match,t}=state
    if(!match.domination)return
    const latest=match.history[0]?.n||0
    if(round!==state.round||latest<seen){
      round=state.round;seen=latest;captures.clear()
    }
    if(latest===seen)return
    for(const entry of match.history){
      if(entry.n<=seen)break
      const site=match.sites[entry.id]
      if(entry.old===entry.player||entry.player!==site.owner||site.since>t)continue
      if(captures.get(entry.id)?.since!==site.since)
        captures.set(entry.id,{since:site.since,old:entry.old})
    }
    seen=latest
  }
  function mark(rgba,used){
    // The next non-empty plane overwrites every entry, including transparent pixels.
    hasOverlay=!!used
    if(!hasOverlay)return
    for(let i=0;i<overlay.length;i++)overlay[i]=rgba[4*i+3]
  }
  function draw(data,pose,seq,state,game,setting=profile(),calm=reduced()){
    if(setting==='original')return data
    remember(state)
    if(!pose.light)return data
    // Keep the same palette through the final lit frame of a room. Mode
    // $0B can fade either a level or a map, depending on the departure.
    const mode=pose.mode
    const transition=pose.scene==='other'||pose.mode===15
    if(transition){
      if(pose.mode===13||pose.mode===19)pose={...pose,scene:pose.mode===13?'map':'level'}
      else if([11,15,16].includes(pose.mode)&&previous?.round===state.round)pose={...previous,light:pose.light}
      else return data
    }else previous={...pose,round:state.round}
    const map=pose.scene==='map'
    const key=[state.round,pose.scene,pose.map,pose.room,pose.level,setting].join('/')
    if(key!==lastRoom){motion.reset();hits.reset();lastRoom=key}
    const r=game.ram(),cx=pose.cx,cy=pose.cy
    // Special boss arenas use transformed graphics and reuse Map16 RAM.
    // Tile-based relighting there painted false lava over the tilting raft.
    if(!map&&(r[0x1925]===14||r[0x1925]===15||r[0x1931]>=0xfe))return data
    s.rgba.set(data)
    materials(s,game.visibility(),r,map,cx,cy)
    if(hasOverlay){
      for(let i=0;i<overlay.length;i++)if(overlay[i]&&s.kind[i])s.kind[i]=actor
    }
    // Effects work at nominal brightness. Reapply the game's light to
    // affected pixels only. Paper, status text and window cuts stay exact.
    const light=pose.light/15
    if(light<1){
      for(let i=0;i<s.kind.length;i++)if(s.kind[i])
        for(let j=i*4;j<i*4+3;j++)s.rgba[j]/=light
    }
    const time=calm?0:seq
    const env=environment(r,pose),weather=climate(state,calm)
    const f={r,base:game.video(),captures,cx,cy,x:pose.x+8-cx,y:footY(pose)-cy,map,pose,env,weather,time,calm,seq,ultra:setting==='ultra'}
    if(f.ultra)f.weather=windField(weather,state.t,time,calm)
    atmosphere(s,f)
    if(f.ultra&&!map)landscape(s,f)
    liquids(s,f)
    if(f.ultra)weatherSurface(s,f)
    if(map)mapDetails(s,f,state)
    else if(!transition){
      motion.draw(s,f)
      if(f.ultra)hits.draw(s,f)
    }
    motes(s,f)
    if(f.ultra){
      if(map)travel.draw(s,f,mode)
      else travel.reset()
    }
    if(light<1){
      for(let i=0;i<s.kind.length;i++)if(s.kind[i])
        for(let j=i*4;j<i*4+3;j++)s.rgba[j]*=light
    }
    return s.rgba
  }
  return {draw,mark}
}
