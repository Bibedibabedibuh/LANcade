import {W,H,CLEAR_MS} from './pieces.js'
import {palette,spritesFor} from './art.js'
import {tileDetail} from '../personal-preview.js'
import {clamp,glow,hash,line,shape,star} from './vfx-art.js'

// Map each surviving row back to its position before compaction. A cascade
// settles individual cells, so a whole-row translation would be misleading.
export function fallingRows(flash,age){
  if(age>=300||flash.chain||!flash.tiles)return
  const fall=clamp((age-188)/112)
  const rows=new Float32Array(H)
  let destination=H-1
  for(let y=H-1;y>=0;y--){
    if(flash.rows.includes(y))continue
    rows[destination]=y+(destination-y)*fall*fall
    destination--
  }
  return rows
}

function shine(g,s,y,age,color,strong){
  const width=W*s,cy=(y+.5)*s
  const intensity=clamp((310-age)/125)
  if(!intensity)return
  const halo=g.createLinearGradient(0,cy-s*.75,0,cy+s*.75)
  halo.addColorStop(0,color+'00')
  halo.addColorStop(.5,color+(strong?'e0':'a0'))
  halo.addColorStop(1,color+'00')
  g.globalAlpha=intensity
  g.fillStyle=halo
  g.fillRect(0,cy-s*.75,width,s*1.5)
  const sweep=clamp((age-48)/125)
  const radius=width*.5*sweep
  g.fillStyle='#fffef1'
  const h=Math.max(1,s*intensity*(strong ? .14 : .08))
  g.fillRect(width*.5-radius,cy-h/2,2*radius,h)
  if(radius<=0)return
  for(const sign of [-1,1]){
    const x=width*.5+sign*radius
    const tail=x-sign*Math.min(radius,s*2.7)
    const r=s*(strong ? .85 : .64)*intensity
    glow(g,x,cy,r*1.65,color)
    for(const d of [-1,1]){
      shape(g,color,tail,cy+d*r*.1,x,cy+d*r*.44,x,cy)
      line(g,'#ffffea',s*.038,tail,cy+d*r*.33,x,cy+d*r*.24)
    }
    star(g,x,cy,r,'#ffffff')
    if(sweep===1){
      const u=clamp((age-173)/135)
      for(const d of [-1,1]){
        const tip=cy+d*s*(.42+u*1.25)
        line(g,color,s*.09,x,cy,x-sign*.18*s,tip)
        star(g,x-sign*.18*s,tip,s*.27*intensity,'#fffce9')
      }
    }
  }
}

// Faceted fragments leave the two moving fronts. Derive every trajectory from
// its cell so clients can seek to the same point after a skipped snapshot.
function chips(g,s,x,y,t,id,color,strong){
  const side=x<W/2?-1:1
  for(let i=0;i<(strong?3:2);i++){
    const seed=x*17+y*23+i*7
    const dx=side*(.45+hash(seed)*1.6)*t
    const dy=(1.85+hash(seed+7)*3.4)*t-3.9*t*t
    const size=s*(i ? .076 : .14)*(1-t*.65)
    g.globalAlpha=1-t*t
    const px=(x+.5+dx)*s,py=(y+.5-dy)*s
    if(i===1&&seed%3===0){star(g,px,py,size*2.7,'#fff');continue}
    const a=seed+side*t*7,ux=size*Math.cos(a),uy=size*Math.sin(a)
    shape(g,i===0?'#'+palette[id]:i===1?'#ffffff':color,
      px+ux*1.5,py+uy*1.5,px-uy,py+ux,px-ux,py-uy,px+uy,py-ux)
    shape(g,'#ffffff97',px+ux*1.5,py+uy*1.5,px-uy,py+ux,px-ux,py-uy)
  }
}

export function drawClear(g,s,flash,age,motion,large,pref){
  const strong=flash.total>=4||flash.perfect
  const color=flash.magic?'#19eaff':strong?'#ffbf35':flash.total===3?'#ff61c8':flash.total===2?'#b698ff':'#66ffda'
  const tiles=motion&&flash.tiles?atob(flash.tiles):null
  const waves=[flash.rows,...(flash.cascades||[])]
  const spacing=waves.length>1?Math.min(160,220/(waves.length-1)):0
  const sprites=spritesFor(s,pref.blockStyle)
  let offset=0
  for(let i=0;i<waves.length;i++){
    // Fit follow-up pulses into the same server-side effect lifetime.
    const start=i*spacing
    if(motion&&age<start)break
    const ms=(age-start)*CLEAR_MS/(CLEAR_MS-start)
    for(const y of waves[i]){
      if(tiles){
        for(let x=0;x<W;x++){
          const id=tiles.charCodeAt(offset++)
          const delay=64+25*(Math.abs(x-(W-1)/2)-.5)
          const t=clamp((ms-delay)/76)
          if(t<1){
            const h=Math.max(1,Math.round(s*(1-t*t)))
            const top=Math.round((y+.5)*s-h/2)
            g.globalAlpha=1
            g.drawImage(sprites[id],x*s,top,s,h)
            if(h===s)tileDetail(g,pref,x*s,top,s,id)
            g.fillStyle='#ffffff'
            g.globalAlpha=.18+.5*clamp(ms/80)+.3*t
            g.fillRect(x*s+1,top,s-2,h)
            g.globalAlpha=1-t
            g.fillStyle=color
            g.fillRect(x*s,top,s,s*.07)
            g.fillRect(x*s,top+h-s*.07,s,s*.07)
          }
          if(large&&ms>delay)chips(g,s,x,y,(ms-delay)/(CLEAR_MS-delay),id,color,strong)
        }
        shine(g,s,y,ms,color,strong)
      }
      // Stationary edge marks also give feedback with reduced motion.
      g.globalAlpha=motion?clamp((CLEAR_MS-ms)/240):.92
      g.fillStyle=color
      for(const x of [0,(W-.16)*s])g.fillRect(x,(y+.08)*s,.16*s,.84*s)
      for(const d of [-1,1]){
        const x=d<0?s*W:0
        line(g,color,s*.06,x+d*s*.35,(y+.17)*s,x+d*s*.57,(y+.5)*s,x+d*s*.35,(y+.83)*s)
      }
      g.fillStyle='#fff'
      for(const x of [0,(W-.32)*s])g.fillRect(x,(y+.44)*s,.32*s,.12*s)
    }
  }
}
