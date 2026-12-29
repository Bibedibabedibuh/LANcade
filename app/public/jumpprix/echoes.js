import {fps} from './machine.js'
import {place} from './goals.js'

// Half-open native pixel bounds inside the black overworld frame.
export const mapWindow={left:17,top:40,right:239,bottom:206}

// SMW raises the player's $96 anchor by one tile while riding Yoshi.
const footOffset=p=>p.scene==='map'?8:p.mounted?48:32
export const footY=p=>p.y+footOffset(p)

// Nameplates live on the 3x HUD, above the compositor's sprite protection.
// Leave two native pixels of clearance around visible actors and pickups.
export function labelCoversActor(visibility,center,top,width){
  if(!visibility)return false
  const left=Math.max(0,Math.floor((center-width/2)/3)-2)
  const right=Math.min(256,Math.ceil((center+width/2)/3)+2)
  const bottom=Math.min(224,Math.ceil((top+28)/3)+2)
  for(let y=Math.max(0,Math.floor(top/3)-2);y<bottom;y++){
    for(let i=y*256+left;i<y*256+right;i++){
      if((visibility[i]&7)===4)return true
    }
  }
  return false
}

// Local and streamed frames carry the same simulation sequence and remaining
// stun. Anchor the cue to the actual release even if a frame was skipped.
export function recoveryMark(){
  let release,level,room,last
  return (pose,seq,ram,calm)=>{
    if(pose.scene!=='level'||pose.level!==level||pose.room!==room||seq<last)release=null
    level=pose.level;room=pose.room;last=seq
    if(pose.scene!=='level')return 0
    if(pose.stun){
      release=seq+pose.stun
      return 0
    }
    if(release==null)return 0
    const ms=(seq-release)*1000/fps
    if(ms<0||ms>=130||ram[0x72]&&(ram[0x7d]&128)){
      release=null
      return 0
    }
    return calm||ms<=30?1:(130-ms)/100
  }
}

// The verifier normally sends one sample every four ticks. Draw the other
// seats on a continuous clock one packet behind. Never predict past a sample.
export function motion(){
  const tracks=new Map()
  let base,latest,round,shown
  function push(state,now){
    const t=state.t,stamp=now*fps/1000
    if(round!==state.round||latest==null||t<latest||t-latest>15||Math.abs(stamp-base-t)>15){
      tracks.clear()
      round=state.round;base=stamp-t;shown=t-5
    }else if(t>latest){
      base+=(stamp-t-base)*.1
    }
    latest=t
    const active=new Set()
    for(const p of state.players){
      if(!p.online||!['level','map'].includes(p.scene))continue
      active.add(p.id)
      const path=tracks.get(p.id)||[],last=path.at(-1)?.p
      if(last&&(p.epoch!==last.epoch||p.scene!==last.scene||p.map!==last.map||
        p.scene==='level'&&(p.level!==last.level||p.room!==last.room)||
        Math.abs(p.x-last.x)>64||Math.abs(footY(p)-footY(last))>64))path.length=0
      if(path.at(-1)?.t===t)path.pop()
      path.push({t,p})
      if(path.length>8)path.shift()
      tracks.set(p.id,path)
    }
    for(const id of tracks.keys())if(!active.has(id))tracks.delete(id)
  }
  function sample(p,now){
    const path=tracks.get(p.id)
    if(!path||path.length<2)return p
    shown=Math.max(shown,Math.min(latest,now*fps/1000-base-5))
    const i=path.findIndex(a=>a.t>=shown)
    if(i<=0)return i===0?path[0].p:p
    const a=path[i-1],b=path[i],u=(shown-a.t)/(b.t-a.t)
    // Interpolate at the feet so switching poses cannot add a vertical jump.
    const pose=u<.5?a.p:b.p
    const feet=footY(a.p)+(footY(b.p)-footY(a.p))*u
    return {...pose,x:a.p.x+(b.p.x-a.p.x)*u,y:feet-footOffset(pose)}
  }
  return {push,sample}
}

// Keep a consistent representative for nearby runners, preferring humans.
// The count includes the representative. Only group players in the same room.
export function groups(players,owner,me,track,now){
  const map=me.scene==='map',runners=[],pins=new Map()
  const others=players.filter(p=>p.online&&p.id!==owner.id)
  others.sort((a,b)=>Number(a.difficulty!=null)-Number(b.difficulty!=null))
  for(const player of others){
    if(map&&player.scene==='level'&&player.map===me.map&&Number.isFinite(player.mapX)&&Number.isFinite(player.mapY)){
      const pin=pins.get(player.level)
      if(pin)pin.count++
      else pins.set(player.level,{p:player,count:1})
      continue
    }
    if(player.scene!==me.scene||(map?player.map!==me.map:player.level!==me.level||player.room!==me.room))continue
    const p=track.sample(player,now)
    const group=runners.find(g=>Math.abs(g.p.x-p.x)<(map?12:26)&&Math.abs(footY(g.p)-footY(p))<(map?12:32))
    if(group)group.count++
    else runners.push({p,count:1})
  }
  return {runners,pins}
}

// Five-column capital letters on a whole-pixel grid. Keep arbitrary profile
// names readable with a text fallback when the alphabet has no glyph.
const letters={
  A:'7e0909097e',B:'7f49494936',C:'3e41414122',D:'7f4141221c',E:'7f49494941',F:'7f09090901',
  G:'3e4141497a',H:'7f0808087f',I:'41417f4141',J:'2040413f01',K:'7f08142241',L:'7f40404040',
  M:'7f020c027f',N:'7f0408107f',O:'3e4141413e',P:'7f09090906',Q:'3e4151215e',R:'7f09192946',
  S:'2649494932',T:'01017f0101',U:'3f4040403f',V:'1f2040201f',W:'7f2018207f',X:'6314081463',
  Y:'0304780403',Z:'6151494543',0:'3e4549513e',1:'00427f4000',2:'6251494946',3:'2241494936',
  4:'1814127f10',5:'2745454539',6:'3e49494932',7:'0161190503',8:'3649494936',9:'264949493e',
  '+':'08083e0808','-':'0808080808','#':'147f147f14','’':'0004030000',' ':'0000000000',
  '.':'0060600000','!':'00005f0000','×':'2214081422','_':'4040404040'
}
const caps=s=>s.toUpperCase().replaceAll("'",'’')
export const lineWidth=s=>caps(s).length*12+24
export function pixelLine(ctx,text,x,y,width,color){
  const chars=Array.from(caps(text))
  ctx.fillStyle=color
  if(chars.length*12>width-12||chars.some(c=>!Object.hasOwn(letters,c))){
    ctx.font='bold 17px monospace';ctx.textAlign='center'
    ctx.fillText(text,x,y+14,width-12)
    return
  }
  let left=Math.round(x)-chars.length*6
  for(const c of chars){
    for(let i=0;i<5;i++){
      const bits=parseInt(letters[c].slice(i*2,i*2+2),16)
      for(let j=0;j<7;j++)if(bits>>j&1)ctx.fillRect(left+i*2,y+2*j,3,2)
    }
    left+=12
  }
}
export function sign(ctx,x,y,w,h){
  const l=Math.round(x-w/2)
  for(const [d,c] of [[0,'#000'],[3,'#fff'],[6,'#080810']]){
    ctx.fillStyle=c
    ctx.fillRect(l+d+3,y+d,w-2*d-6,h-2*d)
    ctx.fillRect(l+d,y+d+3,w-2*d,h-2*d-6)
  }
}
// Coordinates below are in overlay pixels (three per SNES pixel).
export function drawPins(ctx,pins,me,placed){
  ctx.save()
  ctx.textAlign='center'
  const people=placed.slice()
  const l=mapWindow.left*3,r=mapWindow.right*3,t=mapWindow.top*3,b=mapWindow.bottom*3
  for(const {p,count} of pins.values()){
    const x=(p.mapX-me.cx)*3,y=(p.mapY-me.cy)*3
    if(x<l||x>=r||y<t||y>=b)continue
    const who=count>1&&p.difficulty!=null?count+' Bots':p.name+(count>1?' +'+(count-1):''),where=place(p)
    const width=Math.min(300,Math.max(lineWidth(who),lineWidth(where)))
    const left=Math.max(l+width/2+3,Math.min(r-width/2-3,x))
    // Choose the closest clear row. If there is no space, keep a small
    // marker at the entrance. The complete list is always under the star.
    const occupied=people.find(a=>Math.abs(a.left-x)<a.width/2+6&&y>=a.top-6&&y<=a.top+a.height+6)
    const above=Math.round(occupied?occupied.top-14:y-3),below=Math.round(occupied?occupied.top+occupied.height+14:y-3)
    const top=[above-100,below+40,above-165,below+105].find(row=>row>=t+3&&row<=b-61&&
      !placed.some(a=>Math.abs(a.left-left)<(width+a.width)/2+4&&row<a.top+a.height+4&&a.top<row+62))
    const tip=Math.max(t+9,Math.min(b-9,top>y?below:above))
    if(top===undefined&&occupied&&tip>=occupied.top&&tip<occupied.top+occupied.height)continue
    ctx.fillStyle='#000'
    ctx.fillRect(x-9,tip-9,18,18)
    ctx.fillStyle='#ffe840';ctx.fillRect(x-5,tip-5,10,10)
    if(top===undefined)continue
    placed.push({left,top,width,height:58})
    const edge=top<y?top+58:top
    ctx.fillStyle='#000';ctx.fillRect(x-5,edge,10,tip-edge)
    ctx.fillStyle='#ffe840';ctx.fillRect(x-2,edge,4,tip-edge)
    sign(ctx,left,top,width,58)
    pixelLine(ctx,who,left,top+11,width,'#ffe840')
    pixelLine(ctx,where,left,top+33,width,'#fff')
  }
  ctx.restore()
}
