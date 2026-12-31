import {W,H,CLEAR_MS} from './pieces.js'
import {palette,spritesFor} from './art.js'
import {tileDetail} from '../personal-preview.js'

const clamp=n=>Math.min(1,Math.max(0,n))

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
  const radius=width*.5*clamp((age-48)/125)
  g.fillStyle='#fffef1'
  const h=Math.max(1,s*intensity*(strong ? .14 : .08))
  g.fillRect(width*.5-radius,cy-h/2,2*radius,h)
  if(radius>0&&radius<width*.5){
    for(const x of [width*.5-radius,width*.5+radius]){
      g.fillRect(x-s*.06,cy-s*.46,s*.12,s*.92)
      g.fillRect(x-s*.26,cy-s*.11,s*.52,s*.22)
    }
  }
}

// Pixel fragments leave the two moving fronts. Derive every trajectory from
// its cell so clients can seek to the same point after a skipped snapshot.
function chips(g,s,x,y,t,id,color,strong){
  const side=x<W/2?-1:1
  for(let i=0;i<(strong?3:2);i++){
    const seed=(x*17+y*23+i*7)%13
    const dx=side*(.35+seed*.12)*t
    const dy=(1.5+seed*.15)*t-3.1*t*t
    const size=Math.max(1,Math.round(s*(i ? .12 : .21)*(1-t*.65)))
    g.globalAlpha=1-t*t
    g.fillStyle=i===0?'#'+palette[id]:i===1?'#ffffff':color
    const left=Math.round((x+.5+dx)*s-size/2),top=Math.round((y+.5-dy)*s-size/2)
    g.fillRect(left,top,size,size)
    if(i===1&&seed%3===0){
      g.fillRect(left-size,top,3*size,size)
      g.fillRect(left,top-size,size,3*size)
    }
  }
}

export function drawClear(g,s,flash,age,motion,large,pref){
  const strong=flash.total>=4||flash.perfect
  const color=flash.magic?'#19eaff':strong?'#ffbf35':flash.total>=2?'#b698ff':'#66ffda'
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
          }
          if(large&&ms>delay)chips(g,s,x,y,(ms-delay)/(CLEAR_MS-delay),id,color,strong)
        }
        shine(g,s,y,ms,color,strong)
      }
      // Stationary edge marks also give feedback with reduced motion.
      g.globalAlpha=motion?clamp((CLEAR_MS-ms)/240):.92
      g.fillStyle=color
      for(const x of [0,(W-.16)*s])g.fillRect(x,(y+.08)*s,.16*s,.84*s)
      g.fillStyle='#fff'
      for(const x of [0,(W-.32)*s])g.fillRect(x,(y+.44)*s,.32*s,.12*s)
    }
  }
}
