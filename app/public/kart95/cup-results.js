import {pixelText} from './pixel-type.js'
import {artImage,drawGuest,hasDriverArt} from './view.js'
import {clockText,cupFor,packs,tracks} from './track-core.js'
import {drivers} from './drivers.js'

const clamp=x=>Math.max(0,Math.min(1,x))
const digits=n=>String(n).padStart(2,'0')

// Driver-point-e.asm: Result_move, Old_rank_disp, Set_UP_point,
// Rank_erase_set, NEW_rank_app and Kart_move. Only the host awards points.
export function cupRows(s,leaders){
  return s.cupBoard.map(({id,points,place},old)=>{
    const p=s.players.find(p=>p.id===id)
    const label=p.bot!=null?drivers[p.driver]||p.name:p.name
    return {p,label,old,place,points,delta:p.points-points,rank:leaders.findIndex(q=>q.id===id)}
  })
}

export function cupScreen(canvas,s,leaders,local,footer,reduced){
  const rows=cupRows(s,leaders),count=rows.length
  const results=rows.slice().sort((a,b)=>(a.place||99)-(b.place||99))
  const cup=cupFor(s.settings.track),pack=packs.find(p=>p.id===cup.pack)
  const track=tracks[s.settings.track],turns=artImage(track.turns)
  const wheels=track.wheelArt&&artImage(track.wheelArt)
  const series=s.settings.mode==='series'
  const heading=series?'RENNSERIE':cup.name
  const badge=artImage(s.badge||'./cups-'+pack.id+'.png'),gba=pack.id==='super-circuit'
  const idx=pack.cups.indexOf(cup),size=gba?32:16,cols=gba?5:4
  const step=Math.min(16,Math.floor(128/count))
  canvas.width=256;canvas.height=224
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  const rect=(x,y,w,h,ink)=>{c.fillStyle=ink;c.fillRect(x,y,w,h)}
  function text(str,x,y,ink,width=230){
    pixelText(c,str,x+1,y+1,'#080827',width)
    pixelText(c,str,x,y,ink,width)
  }
  const back=document.createElement('canvas')
  let side
  function backdrop(){
    // Extend the 4px checkerboard without stretching the 256x224 panel.
    const extra=Math.max(0,Math.round(112*canvas.clientWidth/(canvas.clientHeight||224)-128))
    if(side===extra)return
    side=extra
    canvas.width=256+2*side
    c.imageSmoothingEnabled=false
    c.translate(side,0)
    rect(-side,0,canvas.width,224,'#fff')
    const start=-8*Math.ceil(side/8)
    for(let y=0;y<224;y+=4)for(let x=start+y%8;x<256+side;x+=8)rect(x,y,4,4,'#c8d0f4')
    for(const dir of [-1,1])if(side){
      const x=dir<0?0:256
      const fade=c.createLinearGradient(x,0,x+dir*side,0)
      fade.addColorStop(0,'#05052200')
      fade.addColorStop(.55,'#050522ad')
      fade.addColorStop(1,'#050522')
      rect(dir<0?-side:256,0,side,224,fade)
    }
    rect(8,15,240,200,'#07052d')
    for(let x=8;x<248;x++){
      const y=Math.round(148-17*Math.abs(Math.sin(x*.044))**4-6*Math.cos(x*.092))
      rect(x,y,1,215-y,'#535581')
    }
    for(let i=0;i<32;i++)rect(10+(i*113%235),19+(i*71%112),1,1,'#8983bf')
    back.width=canvas.width;back.height=224
    back.getContext('2d').drawImage(canvas,0,0)
  }
  return ms=>{
    backdrop()
    const race=ms<2250,sorted=ms>=4320
    const t=reduced?0:ms*.06
    const accent=race?'#ed2439':'#007bff'
    c.drawImage(back,-side,0)
    c.save();c.beginPath();c.rect(0,0,256,224);c.clip()
    if(badge.naturalWidth)for(let i=0;i<6;i++)c.drawImage(badge,idx%cols*size,Math.floor(idx/cols)*size,size,size,
      23+(i%3)*16+(i>=3?162:0),23,16,16)
    const title=race?'RESULTS':'STANDINGS'
    c.save();c.scale(2,2)
    const x=64-3*title.length
    pixelText(c,title,x,13,accent);pixelText(c,title,x,12)
    c.restore()
    for(const y of [49,65]){
      rect(16,y,224,3,accent);rect(16,y+1,224,1,'#fff')
    }
    text([50,100,150,200][s.settings.cc]+'CC',20,55,'#fff')
    text(heading,128-3*heading.length,55,'#fff',128)
    text(series?(s.heat+1)+' / '+s.settings.seriesCount:'ROUND '+(s.heat+1),191,55,'#fff')
    // Drive the field behind the dotted leaders, as in the GP results scene.
    c.save()
    c.beginPath();c.rect(8,146,240,54);c.clip()
    const span=Math.max(280,count*36)
    for(const {p,rank} of rows){
      const x=reduced?Math.round(112+(rank-(count-1)/2)*34):
        Math.round(248-(rank*36+t*span/360)%span)
      if(x< -28||x>252)continue
      // Draw the left-facing profile at native resolution. Guest art
      // keeps the extra padding of its 40px catalog cell.
      if(hasDriverArt(p.driver,p.skin))drawGuest(c,p.driver,p.skin,15,x,157,32)
      else if(turns.naturalWidth&&p.driver<8){
        const sx=13*32,sy=p.driver*32
        c.drawImage(turns,sx,sy,32,32,x,157,32,32)
        if(wheels?.naturalWidth&&(Math.floor(t/5)&1))c.drawImage(wheels,sx,sy,32,32,x,157,32,32)
      }
    }
    c.restore()
    for(const [i,row] of (race?results:rows).entries()){
      const {p,label,rank,old,delta,points}=row
      const position=race?i:sorted?rank:old
      const enter=ms-(race?0:sorted?4320:2250)-position*21
      const leave=ms-(race?2020:4040)-position*10
      const slide=reduced?0:Math.round(235*(1-clamp(enter/175))**2-(sorted?0:235*clamp(leave/145)**2))
      const y=76+step*position
      const ink=race?['#a8cdff','#65ff78','#ffe35b'][i]||'#ff7878':'#c4edff'
      c.save();c.translate(slide,0)
      const lit=p.id===local&&(reduced||Math.floor(t/14)%2===0)
      if(y>140)rect(17,y-1,222,10,'#09092eb0')
      if(lit)rect(17,y-1,222,10,race?'#254599':'#12469b')
      const color=lit?'#fff':ink
      text(position+1,21,y,color)
      text(label,40,y,color,95)
      const gained=sorted?delta:Math.floor(delta*clamp((ms-3120)/800))
      const value=p.dnf?'DNF':race?p.finish==null?'--:--.--':clockText(p.finish):digits(points+gained)
      const vx=race?232-6*value.length:193
      for(let xx=Math.min(139,44+label.length*6);xx<vx-5;xx+=4)rect(xx,y+5,2,1,color)
      text(value,vx,y,color)
      if(!race&&delta>gained)text('+'+(delta-gained),215,y,'#ffe477')
      if(!race&&sorted&&p.bonus)text('B+'+p.bonus,210,y,'#ffe477')
      c.restore()
    }
    const note=sorted&&rows.some(r=>r.p.gpBonus)?'+1 BONUSVERSUCH':footer
    rect(8,200,240,15,'#15133e')
    text(note,128-Math.min(114,note.length*3),204,'#fff2a1')
    c.restore()
  }
}
