import {pairAvailable} from './board.js'
import {popAt,revealAt,LAND_MS} from './rules.js'

// A simultaneous clear and a later cascade are independent signals. A
// four-panel landing on link three therefore earns both "4" and "×3".
export function matchBadges(m){
  const badges=[]
  if(m.count>=4)badges.push(String(m.count))
  if(m.chain>1)badges.push('×'+m.chain)
  return badges
}

// One onset per group and one short pitch sweep per disappearing panel.
// Snapshots can repeat or skip a frame. Never replay a backlog on reconnect.
export function popSounds(played,motions,age,note,impact){
  if(impact&&played.get('land')!==impact.id){
    if(LAND_MS-impact.left+age<80){
      if(impact.heavy)note(155,0,.13,.09,54)
      else note(255,0,.055,.035,158)
    }
    played.set('land',impact.id)
  }
  for(const m of motions){
    if(m.kind!=='pop')continue
    const elapsed=m.duration-m.left+age
    const combo=m.count>=4,chain=m.chain>1
    if(!played.has(m.serial)&&elapsed<120){
      if(combo)note(240+Math.min(12,m.count)*28,0,.16,.075,210)
      if(chain){
        const pitch=520+Math.min(10,m.chain)*68
        note(pitch,0,.21,.08,pitch*1.6)
        note(pitch/2,0,.15,.07,pitch)
      }
      if(m.shock)note(1380,0,.14,.06,310)
    }
    let n=played.get(m.serial)??0
    while(n<m.count){
      const delay=popAt(m,n+1)-elapsed
      if(delay>50)break
      if(delay>=-45){
        const at=Math.max(0,delay)/1000,last=n===m.count-1
        const pitch=(m.shock?640:390)+Math.min(9,m.chain-1)*95+Math.min(n,14)*68
        note(pitch,at,last ? .19 : .115,.12,pitch*1.65)
        if(last&&(chain||combo))note(pitch/2,at,.23,.09,pitch*.75)
      }
      n++
    }
    // The sweep includes intact upper layers. Its final click is scheduled
    // before the snapshot in which the pop disappears.
    while(n>=m.count&&n<m.indices?.length){
      const delay=revealAt(m,n-m.count)-elapsed
      if(delay>50)break
      if(delay>=-45){
        const pitch=310+((n-m.count)%6)*48
        note(pitch,Math.max(0,delay)/1000,.085,.065,n===m.indices.length-1?920:165)
      }
      n++
    }
    played.set(m.serial,n)
  }
  for(const id of played.keys())if(id==='land'?!impact:!motions.some(m=>m.serial===id))played.delete(id)
}

// Only the local player has pending requests. Never infer a successful
// exchange from a score change, a later snapshot or a timeout.
export class SwapFeedback{
  constructor(){
    this.serial=0
    this.pending=new Set()
  }
  reset(){
    this.pending.clear()
    this.mark=null
  }
  request({x,y,rowSeq},now){
    const swapId=++this.serial
    this.pending.add(swapId)
    this.mark={swapId,index:y*6+Math.max(0,Math.min(4,x)),rowSeq,status:'pending',start:now}
    return swapId
  }
  result({swapId,status,index,rowSeq,at},now){
    if(!this.pending.delete(swapId))return false
    // An earlier answer may arrive after the next key press. It may
    // confirm a sound, but must not move the marker back to the old pair.
    if(this.mark?.swapId===swapId){
      this.mark=status==='replaced'?null:{
        swapId,index:index??this.mark.index,rowSeq,status,at,start:now,duration:status==='swapped'?140:180
      }
    }
    return status==='swapped'
  }
  current(now,board,elapsed){
    const m=this.mark
    if(!m)return null
    // The receipt can precede the update that shows the new row.
    const lifts=m.rowSeq===undefined?0:(board?.rowSeq??m.rowSeq)-m.rowSeq
    const index=m.index-6*lifts
    const age=Math.max(0,now-m.start)
    if(index<0||(m.duration&&age>=m.duration)||
      (m.status==='blocked'&&elapsed>m.at&&pairAvailable(board,index))){
      this.mark=null
      return null
    }
    return index>=72?null:{...m,index,age}
  }
}

export function roomForCaption(p){
  return p.y>=3&&!/[1-9]/.test(p.cells.slice(0,18))
}

export function rescueAtClock(p,age){
  if(p.out||!p.online||p.danger||!p.rescue?.close||p.rescue.left<=age||
    !p.warnings?.length||roomForCaption(p))return ''
  const {bonus}=p.rescue
  return 'Gerettet!'+(bonus>0?' +'+String(bonus/1000).replace('.',',')+' s':'')
}
