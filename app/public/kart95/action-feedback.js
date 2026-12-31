import {shortLabel} from '../bot-label.js'
import {BACK,FIRE,classicItems} from './track-core.js'
import {canPressItem,canTrail,itemLocked} from './item-input.js'
import {turboColors} from './item-catalog.js'
import {pixelText} from './pixel-type.js'

const button=FIRE|BACK

// Keep left/right modifiers and stick directions distinct on the HUD.
const shortKeys={'Leertaste':'LEER','Shift L':'LSHFT','Shift R':'RSHFT','Strg L':'STRGL','Strg R':'STRGR',
  'Zurück':'BACK','Bild ↑':'PG ↑','Bild ↓':'PG ↓','Num −':'NUM -','−':'-'}
export function defenseKeyName(name){
  return (shortKeys[name]??name.replace(/^Kreuz /,'D ').replace(/^Taste /,'T')).toUpperCase()
}

// 38 CSS pixels for LANcade's chat tab. The inventory, cut countdown
// and coin line occupy native HUD rows 0–71 on a compact display.
export const compactInfoY=76
export const rankInset=display=>Math.max(19,Math.ceil(40/display))

// Compare the actual five display cells across the entire field, including
// the camera kart and off-screen rivals. n is the seat, never the live rank.
const numberSpace=17
export function kartNames(players){
  const names=new Map(),first=new Map()
  for(const [i,p] of players.entries()){
    let raw=p.name||'CPU'
    if(p.bot!=null)raw=/^bot [0-9]{2}$/i.test(raw)?raw.replace(' ',''):shortLabel(raw,true,5)
    let name=Array.from(raw.normalize('NFC')).slice(0,5).join('').trimEnd()
    // Some characters expand on the pixel font's uppercase pass (ß → SS).
    const cells=Array.from(name.toUpperCase())
    if(cells.length>5)name=cells.slice(0,5).join('').trimEnd()
    const key=cells.length>5?name:cells.join('')
    const label={name,width:Math.min(5,cells.length)*6,seat:p.n??i+1}
    const other=first.get(key)
    if(other){
      other.number=other.seat
      label.number=label.seat
    }else first.set(key,label)
    names.set(p,label)
  }
  return names
}

// Native pixels keep the warning legible when the portraits shrink.
export function paintCutWarning(c,center){
  c.fillStyle='#061524'
  c.fillRect(-15,center-5,11,11)
  c.fillRect(-14,center-6,9,13)
  c.fillStyle='#fff468'
  c.fillRect(-14,center-4,9,9)
  c.fillRect(-13,center-5,7,11)
  c.fillStyle='#101322'
  c.fillRect(-11,center-4,3,5)
  c.fillRect(-11,center+2,3,2)
}

// Only the portraits and ranks need to shrink on short displays. Keep
// the 5x7 text and badges on whole pixels even with twelve entries.
export function rankLayout(names,w,h,compact,display){
  const top=compact?43:31,below=compact?63:6
  const scale=Math.min(1,(h-top-below)/(names.size*17+26))
  const height=(names.size*17+26)*scale
  const y=Math.floor(Math.max(top,Math.min(h-below-height,(h-height)/2)))
  const textX=Math.ceil(32*scale)+3
  const width=textX+34+([...names.values()].some(label=>label.number)?numberSpace:0)
  return {x:w-rankInset(display||(compact?1:2))-width,y,width,height,scale,textX}
}

export function paintKartNumber(c,number,x,y){
  if(!number)return
  c.fillStyle='#73f7e1'
  c.fillRect(x+1,y,13,11)
  c.fillRect(x,y+1,15,9)
  pixelText(c,String(number),x+(number<10?5:2),y+2,'#06212b')
}

// Projection records are transient. Reserve space near-to-far, then let
// the normal painter's order occlude plates behind closer karts.
export function placeKartLabels(list,focus,w,h,names,board){
  const taken=[],karts=list.filter(entry=>entry.kind==='kart')
  names??=kartNames(karts.map(entry=>entry.o))
  for(let i=karts.length-1;i>=0;i--){
    const entry=karts[i],{o,z,u,v,scale}=entry
    delete entry.plate
    if(o===focus||o.rollAge!=null||z>=46||!o.name)continue
    const {name,number,width:textWidth}=names.get(o)
    const width=textWidth+6+(number?numberSpace:0)
    const x=Math.round(u-width/2),y=Math.round(v-2.5*scale)-12
    if(x<0||x+width>w||y<0||y+11>h)continue
    if(board&&x+width>board.left&&y+11>board.top&&y<board.bottom)continue
    if(taken.some(b=>Math.abs(y-b.y)<13&&x<b.x+b.width+2&&x+width+2>b.x))continue
    // Keep the centre of other drivers' silhouettes clear, even when
    // their own nameplate is hidden or they are further down the road.
    if(karts.some(k=>k!==entry&&y+11>k.v-2.5*k.scale&&y<k.v+.5*k.scale&&
       x<k.u+1.25*k.scale&&x+width>k.u-1.25*k.scale))continue
    entry.plate={name,number,x,y,width}
    taken.push(entry.plate)
  }
}

export function defenseHint(p,alert,settings,keys=p.held,alerts=[]){
  const danger=alert.blue?'STACHI':'PANZER'
  if(p.trailing&&!alert.blue&&!itemLocked(p))return 'SCHUTZ'
  if(!canPressItem(p))return danger
  const cover=!alert.blue&&canTrail(p.item)&&(settings.enabled!==classicItems||
    settings.preset&&settings.preset!=='snes')
  const horn=p.item===15
  if(!cover&&!horn)return danger
  // While a new press is in flight, don't tell the driver to drop a shell.
  if(keys&button)return p.held&keys&button?'LOSLASSEN':danger
  if(!horn)return 'HALTEN'
  if(alert.horn)return 'HUPE!'
  // Never advise waiting beside an immediate horn counter.
  return alerts.some(a=>a.horn)?danger:'WARTEN'
}

function age(s,at){
  return at==null||at<=s.feedbackFloor||at>s.signalTick?Infinity:s.signalTick-at
}

// Native HUD pixels. Group adjacent pixels of the same colour once.
const hitPalette={'#':'#000000',r:'#f82418',o:'#ff8a08',y:'#ffdf00',w:'#ffffff'}
const hitBurst=[
  '......................#............',
  '......#.......#......#r#.....#.....',
  '.....#r#.....#r#....#rr#...##r#....',
  '.....#rr##...#rr#..#ryr####rr#.....',
  '...####ryr###rrrr##ryyrrrryr####...',
  '..#rrrrr####################rrrr#..',
  '...#ryyy#ww#ww#www#wwwww#ww#rrr#...',
  '....#ryy#ww#ww#www#wwwww#ww#yrr##..',
  '.....#ry#ww#ww##ww##ww###ww#yyyrr#.',
  '...###ry#wwwww##ww##ww#y#ww#yyr##..',
  '.##rrryy#yy#yy##yy##yy#y#yy#yrr#...',
  '#rryyyyy#yy#yy#yyy##yy######yrr###.',
  '.####rry#oo#oo#ooo##oo###oo#yyyyrr#',
  '.....#ry####################rrrr##.',
  '....#ryyrrooooooooooooooorryyr##...',
  '...#ryrrrrrroorrrooorroorr##ryr#...',
  '..#rr######ror###ror##ror#..#rr#...',
  '...##.....#rr#...#r#..#r#....##....',
  '..........#r#.....#....#...........',
  '...........#.......................'
].flatMap((row,y)=>Array.from(row.matchAll(/([#royw])\1*/g),run=>
  [run.index,y,run[0].length,hitPalette[run[1]]]))

// Pixel symbols use the gutter beside the slot. Neither the warning lane
// nor Last Kart Driving's countdown can replace a confirmed result.
export function paintItemSignals(c,s,p,mid){
  const parry=age(s,p.parryTick),strike=age(s,p.strike)
  const y=s.settings.doubleItems?13:7
  c.save()
  const blocked=p.item===15&&!canPressItem(p)
  if(blocked){
    c.fillStyle='#061524';c.fillRect(mid-9,y+29,18,6)
    c.fillStyle='#ff936a';c.fillRect(mid-7,y+31,14,2)
  }
  let x=mid+37
  const top=35
  if(parry<30){
    c.globalAlpha=s.reduced||parry<5?1:(30-parry)/25
    c.fillStyle='#061524';c.fillRect(x,top,15,13)
    c.fillStyle='#61ffff'
    if(!s.reduced&&parry<5){
      c.fillRect(x,top,15,1);c.fillRect(x,top+12,15,1)
    }
    for(let i=0;i<4;i++)c.fillRect(x+2+i,top+5+i,2,2)
    for(let i=0;i<7;i++)c.fillRect(x+5+i,top+8-i,2,2)
    if(!s.reduced&&parry<12)for(let i=-1;i<=1;i++)c.fillRect(x+7+i*(4+(parry>>2)),top-2-(parry>>2)+Math.abs(i),2,2)
    x+=17
  }
  if(strike<15){
    const y=top-(s.reduced?1:Math.min(2,Math.floor(strike/3)))
    c.globalAlpha=s.reduced||strike<7?1:(15-strike)/8
    for(const [dx,dy,w,ink] of hitBurst){
      c.fillStyle=ink
      c.fillRect(x+dx,y+dy,w,1)
    }
  }
  c.restore()
}

export function driftMarker(s,p){
  const elapsed=age(s,p.driftBurst)
  if(s.spectating||!p.turbo||!p.turboLevel||elapsed>=12||p.finish!=null||p.eliminated||itemLocked(p))return
  return {level:p.turboLevel,alpha:s.reduced||elapsed<3?1:(12-elapsed)/9}
}

export function paintDriftMarker(c,marker,x,y){
  if(!marker)return
  c.save()
  c.globalAlpha=marker.alpha
  c.fillStyle='#001214';c.fillRect(x,y,18,14)
  c.fillStyle=turboColors[marker.level]
  for(let i=0;i<marker.level;i++)c.fillRect(x+2+i*5,y+5-i,3,6+i)
  c.restore()
}
