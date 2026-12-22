import {classicOrder,stolenIcon,displayTime,clockText} from './track.js'
import {artImage,drawGuest,hasDriverArt} from './view.js'
import {itemBadge,icon} from './icons.js'

// Keep the console pixel grid independent of road resolution and zoom.
// The top strip is BG3. The lower digits use the OBJ palette. Place
// masks come from two HDMA window intervals per scanline.
export function raceHud(canvas,road,state,focus,shown,compact=false,rankLayer){
  if(rankLayer){
    if(rankLayer.width!==canvas.width)rankLayer.width=canvas.width
    if(rankLayer.height!==canvas.height)rankLayer.height=canvas.height
    rankLayer.getContext('2d').clearRect(0,0,canvas.width,canvas.height)
  }
  const ctx=canvas.getContext('2d')
  const art=road.art
  const font=art.hudArt&&artImage(art.hudArt)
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
  const ms=displayTime(tick,focus.duelTime??focus.finish)
  const str=clockText(ms).padStart(8,'0')
  for(let i=0;i<8;i++){
    const digit=str[i]===':'?10:str[i]==='.'?11:+str[i]
    stamp(8*digit,0,8,16,origin+32+8*i,7)
  }
  stamp(96,5,32,19,origin,4)
  if(shown&&mode!=='trial'&&state.settings.enabled){
    const x=origin+8
    ctx.fillStyle='#000'
    ctx.fillRect(x,7,16,14)
    const col=classicOrder.indexOf(shown)
    if(col>=0||shown===stolenIcon){
      const sheet=artImage(col<0?art.stolenArt:art.sprites)
      if(sheet.naturalWidth)ctx.drawImage(sheet,Math.max(0,col)*16,0,16,14,x,7,16,14)
    }else ctx.drawImage(itemBadge(shown)||icon(shown),x-2,5,20,20)
  }
  if(mode==='trial')return true
  const bottom=compact?h-38:h
  const rank=focus.hudRank??focus.rank
  const large=focus.rankLarge
  if(rank>0&&rank<=8&&rankLayer){
    const c=rankLayer.getContext('2d')
    const ink=focus.rankInk??0x0e0e0e
    const rgb=[16,8,0].map(shift=>Math.round((ink>>shift&31)*255/31))
    c.imageSmoothingEnabled=false
    if(large)c.drawImage(font,(rank-1)*48,32,48,64,w-64,bottom-71,48,64)
    else c.drawImage(font,128+(rank-1)*16,0,16,20,w-32,bottom-32,16,20)
    c.globalCompositeOperation='source-in'
    c.fillStyle='rgb('+rgb.join(',')+')'
    c.fillRect(0,0,w,h)
    c.globalCompositeOperation='source-over'
  }else if(rank>0)number(rank,w-(large?55:32),bottom-(large?60:32),large?2:1)
  const coins=Math.min(99,Math.max(0,focus.hudCoins??focus.coins??0))
  const y=bottom-20
  stamp(88,24,8,8,w-66,y)
  stamp(80,24,8,8,w-58,y)
  stamp(Math.floor(coins/10)*8,24,8,8,w-50,y)
  stamp(coins%10*8,24,8,8,w-42,y)
  // $84:EF5B excludes OBJ pixels from colour addition on a failed GP.
  if(rankLayer&&focus.gpOut){
    const c=rankLayer.getContext('2d')
    c.globalCompositeOperation='destination-out'
    c.drawImage(canvas,0,0)
    c.globalCompositeOperation='source-over'
  }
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
