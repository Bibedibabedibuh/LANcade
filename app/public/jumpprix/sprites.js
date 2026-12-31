import {customCape} from './characters.js'
import {mapWindow} from './echoes.js'
import {drawTerritories,territoryPixels} from './flags.js'

function sheet(file){
  const img=new Image()
  img.src='./'+file+'.png'
  return img
}

function surface(width,height){
  const c=document.createElement('canvas')
  c.width=width;c.height=height
  const ctx=c.getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingEnabled=false
  return ctx
}

// Build opaque poses on the same integer grid as the local character.
// The body, cape and mount share one opacity when we place this sprite.
function pose(sprites,sheets,p,map,tick){
  const {atlas,fire,items,moves,capes,flight,finale}=sheets
  const cell=(p.action||0)-1
  const drawY=p.mounted&&!map?-10:0
  if(p.record)sprites.filter='sepia(1) saturate(4) brightness(1.25)'
  const big=!map&&!!p.power,flame=big&&p.power===3&&fire.naturalWidth
  const stride=Math.min(p.step||0,big?2:1)
  const frame=map?0:p.mounted?p.tongue?20:18:p.air?p.falling?12:11:stride
  if(!map&&p.mounted&&items.naturalWidth)sprites.drawImage(items,(p.tongue?6:stride)*32,32,32,32,-16,-32,32,32)
  if(map&&p.action>=120&&p.action<186){
    // Same crop and wake phase as the other player's overworld sprite.
    const cut=(p.action-120)>>1,wideWake=p.action&1
    sprites.drawImage(atlas,0,p.skin*64,32,cut,-16,-cut-3,32,cut)
    sprites.fillStyle='#fff'
    sprites.fillRect(-7,-3,14,1)
    sprites.fillRect(-5,-2,10,1)
    sprites.fillRect(-7-wideWake,-1,2,1);sprites.fillRect(5+wideWake,-1,2,1)
    sprites.fillRect(-3,wideWake,6,1)
  }else if(map){
    const pose=cell===1?1:0,size=p.action>=200?p.action-200:32
    if(size)sprites.drawImage(atlas,pose*32,p.skin*64,32,32,-Math.ceil(size/2),-size-(p.skin===9&&pose?1:0),size,size)
  }else if(!map&&cell>=65&&cell<71&&flight.naturalWidth){
    sprites.drawImage(flight,(cell-65)*48,p.skin*48,48,48,-24,-40,48,48)
  }else if(!map&&cell<0&&p.power===2&&p.flight>=1&&p.flight<=6&&flight.naturalWidth){
    sprites.drawImage(flight,(p.flight-1)*48,p.skin*48,48,48,-24,-40,48,48)
  }else{
    if(!map&&p.power===2&&items.naturalWidth){
      sprites.save();sprites.scale(-1,1)
      const custom=customCape(p.skin)&&capes.naturalWidth
      sprites.drawImage(custom?capes:items,(p.air?7+(tick>>2)%4:0)*32,custom?p.skin*32:64,32,32,p.skin===12?-26:-24,drawY-(p.air?51:36),32,32)
      sprites.restore()
    }
    if(!map&&cell>=101&&cell<108&&finale.naturalWidth){
      sprites.drawImage(finale,(cell-101)*32,p.skin*32,32,32,-16,-32,32,32)
    }else if(!map&&cell>=0&&cell<42){
      sprites.drawImage(atlas,cell%21*32,(2*p.skin+Math.floor(cell/21))*32,32,32,-16,-32+drawY,32,32)
    }else if(!map&&cell>=42&&cell<65&&fire.naturalWidth){
      sprites.drawImage(fire,(cell-42)*32,p.skin*32,32,32,-16,-32+drawY,32,32)
    }else if(!map&&p.skin>=2&&cell>=71&&cell<95&&moves.naturalWidth){
      sprites.drawImage(moves,(cell-71)%8*32,(3*p.skin+Math.floor((cell-71)/8))*32,32,32,-16,-32+drawY,32,32)
    }else sprites.drawImage(flame?fire:atlas,frame*32,32*(flame?p.skin:2*p.skin+Number(big)),32,32,-16,-32+drawY,32,32)
  }

}

// Overlay memory is the renderer's RGBA output before its lighting pass.
// Do not touch the verified frame. Only visit the visible part of a pose.
export function stamp(out,src,x,y,alpha,map){
  const left=Math.max(map?mapWindow.left:0,x),right=Math.min(map?mapWindow.right:256,x+64)
  const bottom=Math.min(map?mapWindow.bottom:224,y+80)
  for(let j=Math.max(mapWindow.top,y);j<bottom;j++){
    let i=j*256+left,k=(j-y)*64+left-x
    for(let u=left;u<right;u++,i++,k++){
      const c=src[k]
      if(!c)continue
      const a=Math.round((c>>>24)*alpha)
      if(!a)continue
      const old=out[i],b=Math.round((old>>>24)*(255-a)/255)
      if(!b){out[i]=(c&0xffffff)|(a<<24);continue}
      const sum=a+b
      let result=sum<<24
      for(let shift=0;shift<24;shift+=8){
        result|=Math.round(((c>>shift&255)*a+(old>>shift&255)*b)/sum)<<shift
      }
      out[i]=result
    }
  }
}

export function spriteLayer(){
  const cell=surface(64,80),base=new Uint32Array(256*224)
  const cache=new Map()
  const sheets={atlas:sheet('native'),fire:sheet('fire'),items:sheet('items'),moves:sheet('moves'),
    capes:sheet('capes'),flight:sheet('flight'),finale:sheet('ending')}
  // Images may finish loading after the first snapshot.
  for(const image of Object.values(sheets))image.addEventListener('load',()=>cache.clear())
  let marks,signature,out,used,lastMatch,revision
  function begin(rgba){
    if(!rgba){out=null;lastMatch=null}
    else if(out?.buffer!==rgba.buffer)out=new Uint32Array(rgba.buffer,rgba.byteOffset,256*224)
    used=false
  }
  function territories(ctx,state,me,placed){
    // Only the wide canvas draws overlays without sprite coverage.
    if(!out)return drawTerritories(ctx,state,me,placed)
    const {players,match}=state
    // Each network snapshot is immutable between local animation frames.
    if(lastMatch!==state){
      lastMatch=state
      revision=[state.round,match.event?.targets,
        match.ids.map(id=>id+'='+match.sites[id].owner).join(','),
        players.map(p=>[p.id,p.profileColor,p.online&&p.run?.id].join('/')).join(',')].join('|')
    }
    const standing=me.x%16===8&&me.y%16===8
    const key=[me.map,me.cx,me.cy,standing&&me.x,standing&&me.y,revision].join('|')
    if(signature!==key){
      marks=[]
      base.fill(0)
      const palette=new Map()
      territoryPixels(state,me,marks,true,(x,y,color)=>{
        if(!palette.has(color)){
          const rgb=parseInt(color.length===4?color.slice(1).replace(/./g,c=>c+c):color.slice(1),16)
          palette.set(color,0xff000000|((rgb&255)<<16)|(rgb&65280)|(rgb>>16))
        }
        base[y*256+x]=palette.get(color)
      })
      signature=key
    }
    placed.push(...marks)
    out.set(base)
    used=true
  }
  function actor(ctx,p,map,tick,x,y,opacity){
    if(!sheets.atlas.naturalWidth)return
    if(!out){
      ctx.save()
      ctx.translate(Math.round(x)*3,Math.round(y)*3)
      ctx.scale(p.right?-3:3,3)
      ctx.globalAlpha=opacity
      pose(ctx,sheets,p,map,tick)
      ctx.restore()
      return
    }
    const key=[map,p.skin,p.action,p.right,p.record,p.power,p.mounted,!!p.tongue,
      p.step,p.air,p.falling,p.flight,p.power===2&&p.air?(tick>>2)%4:0].join('/')
    let pixels=cache.get(key)
    if(!pixels){
      cell.clearRect(0,0,64,80)
      cell.save()
      cell.translate(32,64)
      if(p.right)cell.scale(-1,1)
      pose(cell,sheets,p,map,tick)
      cell.restore()
      pixels=new Uint32Array(cell.getImageData(0,0,64,80).data.buffer)
      if(cache.size>=128)cache.delete(cache.keys().next().value)
      cache.set(key,pixels)
    }
    if(!used)out.fill(0)
    used=true
    stamp(out,pixels,Math.round(x)-32,Math.round(y)-64,opacity,map)
  }
  return {begin,actor,territories,active:()=>used}
}
