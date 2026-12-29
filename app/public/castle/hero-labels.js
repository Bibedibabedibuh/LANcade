// Keep the owner first and resolve ties by slot, independent of sprite depth.
// In particular, two heroes crossing one another must not swap label rows.
export function placeHeroLabels(tags,width,height,avoid=[],previous=new Map()){
 tags.sort((a,b)=>Number(b.mine)-Number(a.mine)||a.slot-b.slot)
 const placed=[],blockers=[...avoid,...tags.map(t=>t.body)]
 for(const tag of tags){
  const {w,h,x,y,foot}=tag
  const old=previous.get(tag.slot)
  tag.top=null
  if(!tag.mine&&avoid.some(b=>tag.body.left>=b.left&&tag.body.left+tag.body.w<=b.left+b.w&&y>=b.top&&foot<=b.top+b.h))continue
  let best=Infinity
  const center=Math.round(x-w/2),step=Math.ceil(w/2)+5
  const candidates=new Set()
  const add=left=>candidates.add(Math.max(2,Math.min(width-w-2,left)))
  add(center)
  if(old)add(center+old.dx)
  // Prefer one short vertical leader. Try either side before making a stack.
  for(const d of [step,-step,2*step,-2*step])add(center+d)
  for(const b of avoid){add(b.left-w-3);add(b.left+b.w+3)}
  add(2);add(width-w-2)
  for(const left of candidates){
   const lateral=Math.abs(left-center)*.62
   if(lateral>=best)continue
   for(const direction of [-1,1]){
    let top=direction<0?y-h-5:foot+5
    while(top>=2&&top+h<=height-2){
     const vertical=direction<0?y-top-h:top-foot+h*.65
     if(vertical+lateral>=best)break
     const hit=blockers.find(b=>left<b.left+b.w+2&&left+w+2>b.left&&top<b.top+b.h+2&&top+h+2>b.top)
     if(!hit){
      // A small hysteresis prevents rows toggling as two sprites cross.
      const change=old&&(direction!==old.direction||Math.abs(left-center-old.dx)>4)?12:0
      const cost=vertical+lateral+change
      if(cost<best){tag.left=left;tag.top=top;best=cost}
      break
     }
     top=direction<0?hit.top-h-3:hit.top+hit.h+3
    }
   }
  }
  if(tag.top!=null){placed.push(tag);blockers.push(tag)}
 }
 previous.clear()
 for(const t of placed)previous.set(t.slot,{dx:t.left-Math.round(t.x-t.w/2),direction:t.top<t.y?-1:1})
 return placed
}

export function heroLabel(c,a,name,tint,pose,mine){
 const m=c.getTransform(),k=m.a
 const x=Math.round(pose.x*k+m.e),foot=Math.round(pose.y*k+m.f)
 const y=Math.round((pose.y-pose.size-1)*k+m.f)
 if(x<0||x>c.canvas.width||foot<0||y>c.canvas.height)return
 const size=Math.max(15,Math.min(22,Math.round(k*16)))
 const font='700 '+size+'px Grenze,Georgia,serif'
 const text=name+' · '+a.level
 const previous=c.font
 c.font=font
 const w=Math.min(168,c.canvas.width-4,Math.ceil(c.measureText(text).width/2)*2+12)
 c.font=previous
 if(w<16)return
 const r=Math.ceil(15*k)
 return {slot:a.slot,mine,x,y,foot,font,text,tint,k,pose,w,h:size+3,
  body:{left:x-r,top:y-2,w:2*r,h:foot-y+4}}
}

export function drawHeroLabels(c,tags,avoid,previous){
 const placed=placeHeroLabels(tags,c.canvas.width,c.canvas.height,avoid,previous)
 if(!placed.length)return placed
 c.save();c.resetTransform();c.textAlign='center';c.textBaseline='middle'
 c.strokeStyle='#090a18';c.lineJoin='round';c.lineWidth=2
 for(const t of placed){
  const {x,y,top,h,foot,tint}=t
  const above=top<y,end=Math.max(t.left+7,Math.min(t.left+t.w-7,x))
  if(end!==x||top+h<y-6||top>foot+5){
   c.beginPath()
   c.moveTo(x+.5,(above?y-3:foot+3)+.5)
   c.lineTo(end+.5,above?top+h:top)
   c.strokeStyle='#090a18a8';c.lineWidth=3;c.stroke()
   c.strokeStyle=tint;c.lineWidth=1;c.stroke()
  }
  if(above&&end===x)t.pose.clearance=Math.max(t.pose.clearance,(y-top)/t.k)
 }
 c.strokeStyle='#090a18';c.lineWidth=2
 for(const {left,top,w,h,text,tint,font} of placed){
  c.fillStyle='#080916a8'
  c.fillRect(left,top+2,w,h-4)
  c.fillRect(left+2,top,w-4,2);c.fillRect(left+2,top+h-2,w-4,2)
  c.fillStyle=tint;c.fillRect(left+2,top+3,2,h-6)
  c.font=font
  c.strokeText(text,left+w/2+1,top+h/2,w-9)
  c.fillText(text,left+w/2+1,top+h/2,w-9)
 }
 c.restore()
 return placed
}
