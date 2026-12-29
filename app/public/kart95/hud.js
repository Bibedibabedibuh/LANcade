import {blinkItem} from './item-input.js'
import {teamColors,items} from './item-catalog.js'
import {pixelText} from './pixel-type.js'
import {hudLabel} from './hud-language.js'
import {classicOrder,stolenIcon,displayTime,clockText} from './track-core.js'
import {artImage,drawGuest,hasDriverArt} from './view.js'
import {itemBadge,icon} from './icons.js'
import {defenseHint,paintItemSignals,paintDriftMarker,rankLayout,compactInfoY,kartNames,paintKartNumber,paintCutWarning} from './action-feedback.js'

// Upper and lower Match Race slots use distinct BG3 tiles. The existing
// pack atlas carries P1. These 16-bit rows are the P2 ink masks from the
// two supplied versions (lower viewport, x=152..167, y=121..130).
const portTwo={
  classic:[0x0ff0,0x1ff8,0x1e78,0x0078,0x03f8,0x0ff0,0x1f00,0x1e00,0x1ff8,0x1ff8],
  horizons:[0xfc3e,0xfe7f,0xee77,0xee77,0xee0f,0xfe1e,0xfc3c,0xe078,0xe07f,0xe07f]
}

const portBadges=new WeakMap()
function secondBadge(font,rows){
  if(portBadges.has(font))return portBadges.get(font)
  const badge=document.createElement('canvas')
  badge.width=16;badge.height=14
  const c=badge.getContext('2d')
  c.fillStyle='#000'
  c.fillRect(0,0,16,14)
  // Both digit masks share the course-specific BG3 ink at (110,10).
  for(let y=0;y<10;y++)for(let x=0;x<16;x++)
    if(rows[y]&(0x8000>>x))c.drawImage(font,110,10,1,1,x,y+2,1,1)
  portBadges.set(font,badge)
  return badge
}

// Zero coins alternate between the regular OBJ palette and a red digit
// with a white outline. Reuse the current pack's original glyph mask.
const zeroWarnings=new WeakMap()
function warningDigit(font){
  if(zeroWarnings.has(font))return zeroWarnings.get(font)
  const tile=document.createElement('canvas')
  tile.width=tile.height=8
  const c=tile.getContext('2d')
  c.drawImage(font,0,24,8,8,0,0,8,8)
  const pixels=c.getImageData(0,0,8,8),data=pixels.data
  for(let i=0;i<data.length;i+=4)if(data[i+3]){
    const red=data[i]
    data[i]=red===0||red===255?255:165
    data[i+1]=data[i+2]=red===0?255:0
  }
  c.putImageData(pixels,0,0)
  zeroWarnings.set(font,tile)
  return tile
}

// Match Race adds fixed colour to the lower OBJ digits. Keep the effect
// inside their alpha mask so it cannot wash out the road or the clock.
let coinTint
const boltPalette=['#940000','#949400','#009400','#009494','#000094','#940094']
function tintCoins(canvas,ctx,x,y,age,port){
  if(!(age>=(port?1:2)&&age<(port?64:65)))return
  if(!coinTint){
    coinTint=document.createElement('canvas')
    coinTint.width=32
    coinTint.height=8
  }
  const mask=coinTint.getContext('2d')
  mask.globalCompositeOperation='copy'
  mask.drawImage(canvas,x,y,32,8,0,0,32,8)
  mask.globalCompositeOperation='source-in'
  mask.fillStyle=boltPalette[Math.floor((age-(port?0:2))/2)%6]
  mask.fillRect(0,0,32,8)
  ctx.globalCompositeOperation='lighter'
  ctx.drawImage(coinTint,x,y)
  ctx.globalCompositeOperation='source-over'
}

// Keep the console pixel grid independent of road resolution and zoom.
// The top strip is BG3. The lower digits use the OBJ palette. Place
// masks come from two HDMA window intervals per scanline.
import {itemEnabled} from './item-catalog.js'
function itemWindow(ctx,art,font,origin,focus,shown,enabled,dim=false){
  ctx.drawImage(font,96,5,32,19,origin,4,32,19)
  // The first icon replaces the initial placeholder tiles. Once used,
  // the empty slot stays black, including during roulette flashes.
  if(focus.hudPort===1&&!shown&&!focus.hudUsed){
    const rows=portTwo[art.key.split('/')[0]]
    if(rows)ctx.drawImage(secondBadge(font,rows),origin+8,7)
  }else if((shown||focus.hudUsed)&&enabled){
    ctx.fillStyle='#000'
    ctx.fillRect(origin+8,7,16,14)
  }
  if(shown&&enabled){
    if(dim){ctx.save();ctx.globalAlpha*=.25}
    const x=origin+8

    const triple=shown>=4&&shown<=7&&focus.item===shown&&focus.ammo>0
    const col=classicOrder.indexOf(triple?[2,3,17,1][shown-4]:shown)
    if(!triple&&itemBadge(shown))ctx.drawImage(itemBadge(shown),x-2,5,20,20)
    else if(col>=0||shown===stolenIcon){
      const sheet=artImage(col<0?art.stolenArt:art.sprites)
      if(sheet.naturalWidth)ctx.drawImage(sheet,Math.max(0,col)*16,0,16,14,x,7,16,14)
    }else ctx.drawImage(itemBadge(shown)||icon(shown),x-2,5,20,20)
    if(triple){
      ctx.fillStyle='#000';ctx.fillRect(x+7,12,10,9)
      ctx.drawImage(font,8*focus.ammo,24,8,8,x+9,13,8,8)
    }
    if(dim)ctx.restore()
  }
}

export function battleHud(canvas,art,focus,port){
  const ctx=canvas.getContext('2d')
  ctx.clearRect(0,0,canvas.width,canvas.height)
  const font=artImage(art.hudArt)
  if(!font?.naturalWidth)return
  ctx.imageSmoothingEnabled=false
  itemWindow(ctx,art,font,canvas.width-48,{hudUsed:focus.hudUsed,hudPort:port},focus.hudItem,true)
}

export function raceHud(canvas,road,state,focus,shown,compact=false,rankLayer){
  if(rankLayer){
    if(rankLayer.width!==canvas.width)rankLayer.width=canvas.width
    if(rankLayer.height!==canvas.height)rankLayer.height=canvas.height
    rankLayer.getContext('2d').clearRect(0,0,canvas.width,canvas.height)
  }
  const ctx=canvas.getContext('2d')
  const art=road.art
  const font=art.hudArt&&artImage(art.hudArt)
  if(state.settings.preset&&font?.naturalWidth&&!(focus.finishAge>=244)){
    lanHud(ctx,art,font,road,state,focus,shown,compact)
    return true
  }
  if(road.arena||!font?.naturalWidth||focus.finishAge>=244){
    ctx.clearRect(0,0,canvas.width,canvas.height)
    return false
  }
  const w=canvas.width,h=canvas.height
  const mode=state.settings.mode,tick=state.signalTick??state.tick
  ctx.clearRect(0,0,w,h)
  ctx.imageSmoothingEnabled=false
  const stamp=(sx,sy,width,height,x,y,scale=1)=>
    ctx.drawImage(font,sx,sy,width,height,x,y,width*scale,height*scale)
  const number=(n,x,y,size=1)=>{
    for(const k of String(n)){
      stamp(+k*8,0,8,16,x,y,size)
      x+=8*size
    }
  }
  const origin=w-112
  const ms=displayTime(focus.hudClockTick??tick,focus.duelClock??focus.duelTime??focus.finish,focus.hudPort)
  const str=clockText(ms).padStart(8,'0')
  for(let i=0;i<8;i++){
    const digit=str[i]===':'?10:str[i]==='.'?11:+str[i]
    stamp(8*digit,0,8,16,origin+32+8*i,7)
  }
  itemWindow(ctx,art,font,origin,focus,shown,mode!=='trial'&&state.settings.enabled)
  if(mode==='trial')return true
  const bottom=compact?h-38:h
  // The rank window latches its digit and blend before photo correction.
  const rank=focus.duelAge>=2&&focus.duelLead!=null?(focus.duelLead?1:2):focus.hudRank??focus.rank
  const large=focus.rankLarge
  function drawRank(digit){
    const c=rankLayer.getContext('2d')
    const ink=focus.rankInk??0x0e0e0e
    const rgb=[16,8,0].map(shift=>Math.round((ink>>shift&31)*255/31))
    c.imageSmoothingEnabled=false
    if(large)c.drawImage(font,(digit-1)*48,32,48,64,w-64,bottom-71,48,64)
    else c.drawImage(font,128+(digit-1)*16,0,16,20,w-32,bottom-32,16,20)
    c.globalCompositeOperation='source-in'
    c.fillStyle='rgb('+rgb.join(',')+')'
    c.fillRect(0,0,w,h)
    c.globalCompositeOperation='source-over'
  }
  const coins=Math.min(99,Math.max(0,focus.hudCoins??focus.coins??0))
  const y=bottom-20
  stamp(88,24,8,8,w-66,y)
  stamp(80,24,8,8,w-58,y)
  if(!coins&&(tick&8)){
    const zero=warningDigit(font)
    ctx.drawImage(zero,w-50,y)
    ctx.drawImage(zero,w-42,y)
  }else{
    stamp(Math.floor(coins/10)*8,24,8,8,w-50,y)
    stamp(coins%10*8,24,8,8,w-42,y)
  }
  if(focus.boltTick!=null)tintCoins(canvas,ctx,w-66,y,Math.floor(tick)-focus.boltTick,focus.hudPort)
  if(rank>0&&rank<=8&&rankLayer){
    const c=rankLayer.getContext('2d')
    const result=focus.duelAge>=2
    const blend=result&&(focus.duelWindow??focus.duelLead??(rank===1))
    // The SNES has already latched the window used for OBJ colour math
    // when Goalin_control swaps the two places. LAN may draw a corrected
    // digit, but that overlay must not change the underlying OBJ colours.
    const corrected=blend&&rank!==1
    if(corrected){
      drawRank(1)
      c.globalCompositeOperation='destination-in'
      c.drawImage(canvas,0,0)
      c.globalCompositeOperation='source-over'
      ctx.globalCompositeOperation='lighter'
      ctx.drawImage(rankLayer,0,0)
      ctx.globalCompositeOperation='source-over'
      c.clearRect(0,0,w,h)
    }
    drawRank(rank)
    // $84:EF5B excludes OBJ pixels from colour addition on a failed GP.
    if(focus.gpOut||result&&(!blend||corrected)){
      c.globalCompositeOperation='destination-out'
      c.drawImage(canvas,0,0)
      c.globalCompositeOperation='source-over'
    }
  }else if(rank>0)number(rank,w-(large?55:32),bottom-(large?60:32),large?2:1)
  if(mode==='cup'){
    // The four left-hand rows fill as the leaders finish. The full
    // twelve-seat result remains available in the LAN standings.
    for(const p of state.players){
      if(p.finish==null||p.dnf||p.rank<1||p.rank>4)continue
      const row=bottom-73+17*(p.rank-1)
      const flash=(tick&7)<4?0:(tick&7)<6?1:2
      stamp(256+32*flash+(p.rank-1)*8,16,8,16,8,row)
      const pose=((tick+2*(p.rank-1))&15)<8
      if(p.driver<8&&!p.skin)stamp((pose?0:256)+16*p.driver,pose?96:0,16,16,16,row)
      else{
        ctx.fillStyle='#002929'
        ctx.fillRect(16,row,14,16)
        if(hasDriverArt(p.driver,p.skin))drawGuest(ctx,p.driver,p.skin,10,16,row,16)
        else if(p.driver<8)stamp(256+16*p.driver,0,16,16,16,row)
      }
    }
  }
  return true
}

function readyPulse(c,x,y,w,h,age){
  if(!(age>=0&&age<24))return
  c.save()
  c.globalAlpha=1-age/24
  c.fillStyle='#ffed60'
  for(const a of [0,1])for(const b of [0,1]){
    c.fillRect(x+a*(w-10),y+b*(h-2),10,2)
    c.fillRect(x+a*(w-2),y+b*(h-8),2,8)
    c.fillStyle='#fff9b4'
  }
  c.restore()
}
function edgeWarning(c,a,tick,reduced){
  const {width:w,height:h}=c.canvas
  const side=a.side||0
  const above=a.above??a.blue
  const pulse=reduced?0:Math.round(2*Math.sin(tick*(a.eta<16?.56:.32)))
  c.save()
  c.translate(side?(side<0?16:w-16):above?(w>>1)+48:w>>1,side?Math.round(h*.31):above?13:h-44)
  c.rotate(side?-side*Math.PI/2:above?Math.PI:0)
  c.translate(0,pulse)
  for(const y of [-7,0]){
    for(let i=-8;i<=8;i++){
      const v=y+6-Math.abs(i)
      c.fillStyle='#10142a';c.fillRect(i-1,v-2,3,8)
    }
    for(let i=-8;i<=8;i++){
      const v=y+6-Math.abs(i)
      c.fillStyle=a.blue?'#46c7ff':'#ff4635';c.fillRect(i,v,1,4)
      c.fillStyle='#fff';c.fillRect(i,v,1,1)
    }
  }
  c.restore()
}

// The LAN canvas uses twice the console grid. Clock and standings keep
// their native 1x tiles while the item slot stays at its former size.
function lanHud(c,art,font,road,state,focus,shown,compact){
  const {width:w,height:h}=c.canvas,mid=Math.floor(w/2),tick=state.signalTick
  const enhanced=state.graphics&&state.graphics!=='classic'
  const s=state.settings,trial=s.mode==='trial',reserveX=mid-50
  c.clearRect(0,0,w,h);c.imageSmoothingEnabled=false
  const tile=(sx,sy,dx,dy,a=8,b=16,scale=1)=>c.drawImage(font,sx,sy,a,b,dx,dy,a*scale,b*scale)
  const digits=(text,x,y,scale=1)=>{
    for(const ch of text){
      tile((ch===':'?10:ch==='.'?11:Number(ch))*8,0,x,y,8,16,scale)
      x+=8*scale
    }
  }
  if(!road.arena){
    const time=displayTime(focus.hudClockTick??tick,focus.duelClock??focus.duelTime??focus.finish,focus.hudPort)
    digits(clockText(time).padStart(8,'0'),w-75,10)
  }else{
    const label=hudLabel(focus.hits+' TREFFER')
    pixelText(c,label,w-78,12)
    pixelText(c,state.battleTime,w-78,22,'#ffec68')
  }
  if(!trial&&s.enabled&&focus.duelAge==null){
    const slide=s.doubleItems&&shown?Math.max(0,Math.min(1,1-(tick-(focus.promoted??-20))/12)):0
    c.save();c.translate(mid-32,s.doubleItems?6:0);c.scale(2,2)
    itemWindow(c,art,font,0,focus,slide?0:shown,true,blinkItem(tick,focus.rouletteAt,state.reduced))
    c.restore()
    if(enhanced&&focus.item)readyPulse(c,mid-33,s.doubleItems?13:7,66,40,tick-focus.itemReady)
    // Both frames have transparent side padding. Overlap the visible corners by five pixels.
    if(s.doubleItems){
      let backup=focus.reserve||0
      if(focus.reserveRoll){
        const enabled=Array.from({length:items.length-1},(_,i)=>i+1).filter(k=>itemEnabled(s.enabled,k))
        backup=enabled[Math.floor(tick/4)%enabled.length]
      }
      itemWindow(c,art,font,reserveX,{hudUsed:true},backup,true,blinkItem(tick,focus.reserveRouletteAt,state.reduced))
      if(enhanced&&focus.reserve)readyPulse(c,reserveX-1,3,34,21,tick-focus.reserveReady)
    }
    if(slide){
      // Move only the incoming badge, keeping both inventory frames fixed.
      const size=slide>.55?1:2
      c.save();c.translate(mid-Math.round((mid-reserveX-16)*slide)-16*size,33-Math.round(19*slide)-14*size)
      c.scale(size,size)
      c.beginPath();c.rect(6,5,20,19);c.clip()
      itemWindow(c,art,font,0,focus,shown,true)
      c.restore()
    }
    const power=focus.pow?25:focus.cloud?26:focus.mega?23:0
    if(power){
      const time=focus.pow||focus.cloud||focus.mega
      const label=power===25?(time<16?hudLabel('SPRUNG!'):String(Math.ceil(time/(focus.deluxeItems?60:30)))):Math.ceil(time/60)+'S'
      c.fillStyle='#061d24';c.fillRect(mid+34,8,27+6*label.length,22)
      c.drawImage(icon(power),mid+35,9)
      pixelText(c,label,mid+56,15,power===25?'#ff8250':'#ffea5e')
    }else if(focus.expiry||focus.item===14){
      const seconds=Math.max(0,Math.ceil((focus.expiry-tick)/60))
      const label=focus.item===9?'×'+focus.ammo+' · '+seconds+'S':focus.item===11?seconds+'S':'×'+focus.ammo
      c.fillStyle='#061d24';c.fillRect(mid+34,19,label.length*6+5,14)
      pixelText(c,label,mid+37,22,'#ffea5e')
    }
  }
  if(!trial&&!road.arena){
    const coins=Math.max(0,focus.hudCoins??focus.coins??0)
    const value=String(coins).padStart(2,'0')
    // Keep the right edge clear of the active item and reserve slot.
    const right=s.doubleItems?reserveX-8:mid-42
    const scale=16*(value.length+2)<=right-4?2:1
    const size=8*scale,width=size*(value.length+2),x=right-width,y=27-size/2
    c.fillStyle='#002929';c.fillRect(x-2,17,width+4,20)
    tile(88,24,x,y,8,8,scale);tile(80,24,x+size,y,8,8,scale)
    for(let i=0;i<value.length;i++){
      const left=x+size*(i+2)
      if(!coins&&(tick&8))c.drawImage(warningDigit(font),left,y,size,size)
      else tile(8*Number(value[i]),24,left,y,8,8,scale)
    }
    const age=tick-focus.coinChanged
    if(enhanced&&age>=0&&age<48&&focus.coinDelta){
      const label=(focus.coinDelta>0?'+':'')+focus.coinDelta
      const y=39+(state.reduced?0:Math.round(4*Math.max(0,1-age/12)))
      c.fillStyle='#061524';c.fillRect(right-16-label.length*3,y,label.length*6+5,11)
      pixelText(c,label,right-13-label.length*3,y+2,focus.coinDelta>0?'#ffe75c':'#ff7365')
    }
  }
  if(trial)return
  const mine=state.own||focus
  let label='',color='#fff468',dangerFrom=Infinity
  if(state.cutAt&&tick>=0&&!(tick<58&&focus.startLevel)){
    const time=Math.max(0,Math.ceil((state.cutAt-tick)/60))
    const cut=state.cut
    label=(cut?.count===2?'LETZTE 2 KARTS RAUS IN ':'LETZTES KART RAUS IN ')+time+' S'
    if(mine.eliminated&&tick-mine.eliminated<100)label='AUSGESCHIEDEN · '+mine.rank+'. PLATZ'
    else if(cut&&time>=14&&state.players.filter(p=>p.eliminated===state.cutAt-900).length===2)
      label='2 AUS · NOCH '+cut.active+' KARTS'
    if(time<=5){
      color='#ff8661'
      if(cut&&cut.active>1)dangerFrom=cut.active-cut.count+1
    }
  }else if(mine.finishTick!=null&&tick-mine.finishTick<150){
    const rival=state.players.find(q=>q!==mine&&q.finish!=null&&Math.abs(q.finish-mine.finish)<=100)
    label=(rival?'FOTOFINISH':mine.rank===1?'SIEG!':'ZIEL')+' · '+mine.rank+'. PLATZ'
  }else if(s.startTurbo&&tick>=-92&&tick< -71)label='GAS!'
  else if(tick>=0&&tick<58&&focus.startLevel){
    label=['','GUTER START','SUPERSTART','PERFEKTER START'][focus.startLevel]
    color=['','#54ddff','#ffa33d','#ff80d9'][focus.startLevel]
  }else if(s.laps>1&&tick-focus.finalAt<90)label='LETZTE RUNDE!'
  if(label){
    label=hudLabel(label)
    const x=mid-label.length*3,y=Math.max((state.watchBottom||0)+8,state.alerts?.length?84:60)
    c.fillStyle='#061524';c.fillRect(x-7,y-4,label.length*6+14,16)
    c.fillStyle=color;c.fillRect(x-7,y-4,2,16);c.fillRect(x+5+label.length*6,y-4,2,16)
    pixelText(c,label,x,y,color)
  }
  if(!state.spectating){
    if(!label||state.alerts?.length)feedback(c,art,state,focus,road,mid,tick)
    if(s.enabled&&focus.duelAge==null&&focus.finish==null&&!focus.eliminated)paintItemSignals(c,state,state.confirmed??focus,mid)
  }
  const ranks=[...state.players].sort((a,b)=>Number(!!a.dnf)-Number(!!b.dnf)||(a.rank||99)-(b.rank||99)||a.n-b.n)
  const names=state.names??kartNames(state.players)
  const board=state.rankBoard??rankLayout(names,w,h,compact,state.display)
  const {scale,textX}=board,width=board.width/scale
  c.save();c.translate(board.x,board.y);c.scale(scale,scale)
  const place=String(focus.rank||focus.n)
  c.fillStyle='#002929';c.fillRect(width-50,0,50,24)
  digits(place,width-22-place.length*12,0,1.5)
  pixelText(c,'/'+ranks.length,width-20,13,'#ffdf31',18)
  for(const [i,p] of ranks.entries()){
    const dy=26+i*17
    const changing=tick-p.swapAt<30&&!p.eliminated
    const danger=!p.eliminated&&!p.dnf&&p.rank>=dangerFrom
    c.fillStyle=p.eliminated?'#293240':danger?'#992133':changing?p.gained>0?'#128251':'#953339':p.id===focus.id?'#ffd334':'#002929';c.fillRect(0,dy,width,16)
    c.fillStyle='#002929';c.fillRect(0,dy,32,16)
    if(p.dnf)pixelText(c,'-',6,dy+5,'#869a9a')
    else{
      const n=String(p.rank||i+1)
      digits(n,16-8*n.length,dy)
    }
    if(p.driver<8&&!p.skin)tile(256+p.driver*16,0,16,dy,16,16)
    else if(hasDriverArt(p.driver,p.skin))drawGuest(c,p.driver,p.skin,10,16,dy,16)
    else if(p.driver<8)tile(256+p.driver*16,0,16,dy,16,16)
    if(p.team||changing){
      c.fillStyle=p.team?teamColors[p.team]:p.gained>0?'#76ffab':'#ff7162'
      c.fillRect(-4,dy,4,16)
    }
    if(enhanced&&changing&&p.gained){
      const up=p.gained>0,label=(up?'+':'')+p.gained
      const shift=danger?Math.ceil(15/scale):0
      const x=-16-label.length*6-shift
      c.fillStyle='#071823';c.fillRect(x-2,dy+1,-x-3-shift,14)
      c.fillStyle=up?'#72ffac':'#ff8073'
      for(let j=0;j<4;j++)c.fillRect(x+3-j,dy+(up?4+j:11-j),1+j*2,1)
      c.fillRect(x+2,dy+6,3,4)
      pixelText(c,label,x+9,dy+5,c.fillStyle)
    }
    if(danger){
      c.fillStyle='#ff5942';c.fillRect(-4,dy,4,16)
      if(p.rank===dangerFrom){c.fillStyle='#ffda65';c.fillRect(-4,dy-1,width+4,2)}
    }
    if(p.eliminated){c.fillStyle='#040a1099';c.fillRect(0,dy,width,16)}
    const {name,number}=names.get(p),center=Math.round((dy+8)*scale)
    c.save();c.scale(1/scale,1/scale)
    if(danger)paintCutWarning(c,center)
    pixelText(c,name,textX,center-3,p.eliminated?'#899199':danger&&p.id===focus.id?'#fff468':p.id===focus.id&&!changing?'#111522':p.dnf?'#869a9a':'white',30)
    paintKartNumber(c,number,board.width-17,center-5)
    c.restore()
  }
  c.restore()
}

export function statusStrip(canvas,speed,info,ink,compact,marker){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height
  function strip(label,y,color){
    if(!label)return
    label=hudLabel(label)
    const width=Math.min(w*.59,label.length*6+8)|0,x=(w-width)>>1
    c.fillStyle='#001214';c.fillRect(x,y,width,14)
    c.fillStyle='#326369';c.fillRect(x+1,y,width-2,1)
    pixelText(c,label,x+4,y+4,color,width-8)
    return x
  }
  const base=h-(compact?70:19)
  const left=strip(speed,base,'#fff')
  if(left!=null)paintDriftMarker(c,marker,left-19,base)
  strip(info,compact?compactInfoY:base-16,ink||'#ffe041')
}

// Draw at native HUD resolution, below the inventory. Keep simultaneous
// threats distinct, without covering the road with a full-width message.
function feedback(c,art,state,p,road,mid,tick){
  const red=state.alerts?.find(a=>!a.blue),blue=state.alerts?.find(a=>a.blue)
  const alerts=[red,blue].filter(Boolean)
  for(const [i,a] of alerts.entries()){
    const x=mid-55+(alerts.length===2?i*114-57:0),y=56
    const color=a.blue?'#50ccff':'#ff5741'
    c.fillStyle='#061524';c.fillRect(x,y,110,22)
    c.fillStyle=color;c.fillRect(x,y+19,Math.max(2,Math.round(110*(1-a.eta/52))),3)
    if(a.blue)c.drawImage(itemBadge(12)||icon(12),x+1,y,18,18)
    else {
      const sheet=artImage(art.sprites)
      if(sheet.naturalWidth)c.drawImage(sheet,classicOrder.indexOf(17)*16,0,16,14,x+3,y+2,16,14)
    }
    const hint=defenseHint(state.confirmed??p,a,state.settings,state.keys,alerts)
    const key=(hint==='HUPE!'||hint==='HALTEN'||hint==='LOSLASSEN')&&state.defenseKey
    const label=hudLabel(key&&hint==='LOSLASSEN'?'LÖSEN':hint)
    const cap=key?Math.min(70-label.length*6,Math.max(15,key.length*6+5)):0
    let left=x+57-Math.floor((label.length*6+(cap?cap+4:0))/2)
    if(cap){
      c.fillStyle='#bb7d18';c.fillRect(left,y+4,cap,13)
      c.fillStyle='#ffeb52';c.fillRect(left,y+2,cap,13)
      pixelText(c,key,left+Math.max(2,Math.ceil((cap-key.length*6)/2)),y+5,'#081328',cap-4)
      left+=cap+4
    }
    pixelText(c,label,left,y+6,hint==='SCHUTZ'?'#61ffff':'#fff')
    // Arrow points toward the threat, matching the edge chevrons.
    c.save()
    c.translate(x+101,y+9)
    c.rotate(a.side?-a.side*Math.PI/2:(a.above??a.blue)?Math.PI:0)
    c.fillStyle='#fff';c.fillRect(-1,-5,3,6)
    for(let j=0;j<6;j++)c.fillRect(j-5,j,11-j*2,1)
    c.restore()
  }
  if(state.graphics&&state.graphics!=='classic'){
    for(const a of alerts)edgeWarning(c,a,tick,state.reduced)
  }
  if(alerts.length)return
  const gap=state.line&&state.line.s+p.lap*road.length-p.s
  const prize=tick>=p.linePrize&&tick-p.linePrize<55
  if(prize||state.line&&gap<68&&gap>-14){
    const count=p.lineLap===p.lap?[1,2,4].filter(bit=>p.lineMask&bit).length:0
    const label=hudLabel(prize?p.driftTurbo&&!p.lineCoinsOnly?'LINIEN-TURBO':'3 MUENZEN':
      (state.line.side<0?'LINKS ':'RECHTS ')+count+'/3')
    c.fillStyle='#061524';c.fillRect(mid-43,56,86,15)
    pixelText(c,label,mid-label.length*3,60,'#61ffff')
  }
}
