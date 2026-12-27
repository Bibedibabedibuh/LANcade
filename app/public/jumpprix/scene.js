// Match renderer.c's 5-bit light calculation, including the rounding at
// each fade step. CSS brightness() would leave a different shade at the seam.
const shades=Array.from({length:16},(_,light)=>{
  const color=(...channels)=>'#'+channels.map(c=>{
    const v=Math.floor((c*light+7)/15)
    return ((v<<3)|(v>>2)).toString(16).padStart(2,'0')
  }).join('')
  return {paper:color(27,25,21),pattern:color(31,31,31),shade:color(15,13,9),
    midShade:color(20,18,14),edgeShade:color(23,21,17),caption:light<9?'#fff':'#000'}
})

// One texture for the retro renderer. Keep the DOM as the source of layout,
// text, player colors, clipping and input, including in the enlarged preview.
export function scene(pane){
  const canvas=()=>document.createElement('canvas')
  const frame=canvas(),base=canvas(),zoom=canvas(),tile=canvas()
  tile.width=96;tile.height=80
  const pattern=tile.getContext('2d')
  let colors=shades[15]
  function setLight(level){
    const next=shades[level]
    if(!next||next===colors)return
    colors=next
    for(const [key,value] of Object.entries(colors))pane.style.setProperty('--'+key,value)
    invalidate()
  }
  frame.id='scene'
  frame.setAttribute('aria-hidden','true')
  pane.after(frame)
  const get=id=>document.getElementById(id)
  const picture=get('picture'),snes=get('snes'),echoes=get('echoes')
  const meter=pane.querySelector('header progress')
  const out=frame.getContext('2d',{alpha:false}),ui=base.getContext('2d',{alpha:false})
  const images={}
  let moving=false,dirty=true,hover,view,bar,origin
  const invalidate=()=>{dirty=true}
  for(const name of ['map-paper.svg','racers.png','objects.png','items.png']){
    const img=images[name]=new Image()
    img.onload=invalidate
    img.src='./'+name
  }
  document.fonts.addEventListener('loadingdone',invalidate)
  const changes=new MutationObserver(records=>{
    if(records.some(r=>r.target!==meter&&r.target!==snes&&r.target!==echoes))invalidate()
  })
  changes.observe(pane,{subtree:true,attributes:true,childList:true,characterData:true})
  for(const event of ['scroll','pointerover','pointerout','focusin','focusout'])pane.addEventListener(event,invalidate,true)
  frame.releaseFrame=()=>{hover=null;invalidate()}
  // The lens moves controls as well as artwork. Hit-test in undistorted
  // coordinates without replacing keyboard activation or synthetic clicks.
  frame.curvedInput=(event,x,y)=>{
    if(!event.isTrusted||event.type==='click'&&!event.detail)return
    const target=document.elementFromPoint(x,y)
    if(!pane.contains(event.target)&&!pane.contains(target))return
    const button=target?.closest('button')
    if(event.type==='pointermove'&&button!==hover){hover=button;invalidate()}
    if(event.type==='click'&&button!==event.target.closest('button')){
      event.preventDefault();event.stopImmediatePropagation()
      button?.click()
    }
    if(event.type==='wheel'){
      const scroller=target?.closest('#destinations,#brief>section,.rail,#scores')
      if(scroller&&scroller.scrollHeight>scroller.clientHeight&&!scroller.contains(event.target)){
        event.preventDefault()
        scroller.scrollTop+=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?scroller.clientHeight:1)
      }
    }
  }
  const box=el=>el.getBoundingClientRect()
  function fill(c,color,x,y,w,h){
    c.fillStyle=color;c.fillRect(x,y,w,h)
  }
  function outline(c,color,x,y,w,h,b){
    c.strokeStyle=color;c.lineWidth=b;c.strokeRect(x+b/2,y+b/2,w-b,h-b)
  }
  function progress(c,rect,el){
    const {x,y,width:w,height:h}=rect
    fill(c,'#41415a',x,y,w,h)
    fill(c,el===meter?'#ffdf42':'#73e7c7',x,y,w*el.position,h)
    if(el===meter&&pane.classList.contains('animated')){
      const left=w*(Number(pane.dataset.phase)*.05-.05)
      if(left>=0&&left<w*el.position)fill(c,'#fffada',x+left,y,Math.min(w*.05,w*el.position-left),h)
    }
    if(el===meter)for(let i=12;i<w;i+=14)fill(c,'#000',x+i,y,2,h)
  }
  const range=document.createRange()
  function text(c,node,css,bounds){
    if(!node.data.trim())return
    range.selectNodeContents(node)
    const fragments=range.getClientRects()
    if(!fragments.length)return
    c.font=css.fontWeight+' '+css.fontSize+' '+css.fontFamily
    c.textBaseline='middle'
    c.letterSpacing=css.letterSpacing==='normal'?'0px':css.letterSpacing
    c.fillStyle=css.color
    function line(str,rect){
      if(css.textTransform==='uppercase')str=str.toUpperCase()
      const width=bounds.right-rect.left
      if(css.textOverflow==='ellipsis'&&c.measureText(str).width>width){
        while(str&&c.measureText(str+'…').width>width)str=str.slice(0,-1)
        str+='…'
      }
      c.fillText(str,rect.left,rect.top+rect.height/2)
    }
    if(fragments.length===1)return line(node.data.trim(),fragments[0])
    // Let the browser determine line breaks in tips and long player names.
    let start=0,rect=fragments[0]
    for(let i=1;i<node.length;i++){
      range.setStart(node,i);range.setEnd(node,i+1)
      const next=range.getBoundingClientRect()
      if(!next.height||Math.abs(next.top-rect.top)<2)continue
      line(node.data.slice(start,i).trim(),rect)
      start=i;rect=next
    }
    line(node.data.slice(start).trim(),rect)
  }
  function paint(c,el,clip){
    const rect=box(el),{x,y,width:w,height:h}=rect
    if(!w||!h||y>=clip.bottom||rect.bottom<=clip.top)return
    const css=getComputedStyle(el)
    if(el.tagName==='CANVAS'){c.drawImage(el,x,y,w,h);return}
    if(el.tagName==='PROGRESS')return progress(c,rect,el)
    const rail=el.matches('.wing>.rail,#boot'),header=el.tagName==='HEADER'
    const b=parseFloat(css.borderTopWidth)
    c.save()
    if(rail)shadow(c,rect,b)
    fill(c,css.backgroundColor,x,y,w,h)
    if(header||rail){
      outline(c,header&&pane.classList.contains('rush')?'#ffdf42':'#fff',x+b,y+b,w-2*b,h-2*b,2)
    }else{
      if(b)fill(c,css.borderTopColor,x,y,w,b)
      if(parseFloat(css.borderBottomWidth))fill(c,css.borderBottomColor,x,y+h-parseFloat(css.borderBottomWidth),w,parseFloat(css.borderBottomWidth))
      if(parseFloat(css.borderLeftWidth))fill(c,css.borderLeftColor,x,y,parseFloat(css.borderLeftWidth),h)
      if(b&&css.borderRightWidth!=='0px')fill(c,css.borderRightColor,x+w-b,y,b,h)
    }
    if(el.matches('#destinations .mine'))fill(c,'#ffdf42',x,y,3,h)
    if(el===hover&&el.matches('button:enabled'))fill(c,'#fff2',x,y,w,h)
    if(el.matches('button:focus-visible'))outline(c,'#ffdf42',x,y,w,h,2)
    if(el.id==='worldSound'){
      const on=el.ariaPressed==='true'
      fill(c,on?'#8cefff':'#fff',x+b,y+b,w-2*b,3)
      fill(c,on?'#005ac6':'#737373',x+b,y+h-b-3,w-2*b,3)
    }
    if(css.overflowY!=='visible'||css.overflowX!=='visible'){
      c.beginPath();c.rect(x+b,y+b,el.clientWidth,el.clientHeight);c.clip()
      clip={top:Math.max(y,clip.top),bottom:Math.min(rect.bottom,clip.bottom)}
    }
    if(el.classList.contains('head')){
      const sheet=images['racers.png'],unit=sheet.naturalWidth/8
      if(unit)c.drawImage(sheet,0,-parseFloat(css.backgroundPositionY)*unit/32,unit,unit,x,y,w,h)
    }
    if(el.matches('#points,.cap,#boot')){
      const left=el.parentElement.id==='leftWing',icon=images[left?'items.png':'objects.png']
      const size=getComputedStyle(el,'::before').transform==='none'?32:24
      const scale=icon.naturalWidth/(left?1024:icon.naturalWidth)
      if(icon.naturalWidth)c.drawImage(icon,(left?16:0)*scale,(left?32:278)*scale,32*scale,32*scale,
        x+parseFloat(css.paddingLeft)+(32-size)/2,y+(h-size)/2,size,size)
    }
    const sticky=el.id==='scores'?el.firstElementChild:null
    for(const child of el.childNodes){
      if(child===sticky)continue
      if(child.nodeType===3)text(c,child,css,rect)
      else if(child.nodeType===1)paint(c,child,clip)
    }
    if(sticky)paint(c,sticky,clip)
    if(el.id==='worldSound'&&el.ariaPressed==='false')fill(c,'#000',x+8,y+h/2,w-16,2)
    if(el.matches('[data-bonus]:enabled')){
      c.font='12px JumpPixel';c.fillStyle='#ffdf42';c.fillText('▶',rect.right-18,y+h/2)
    }
    c.restore()
    if(css.overflowY==='auto'&&el.scrollHeight>el.clientHeight){
      const ratio=el.clientHeight/el.scrollHeight
      fill(c,'#decead',rect.right-b-7,y+b+el.scrollTop*ratio,5,el.clientHeight*ratio)
    }
  }
  function shadow(c,{x,y,width,height},unit){
    for(const [d,color] of [[8,colors.edgeShade],[7,colors.midShade],[6,colors.shade]])
      fill(c,color,x+unit*d,y+unit*d,width,height)
  }
  function refresh(w,h){
    origin=box(pane);view=box(picture);bar=box(meter)
    const unit=Math.max(2,Math.min(6,(h-pane.querySelector('header').offsetHeight)/224))
    ui.setTransform(base.width/w,0,0,base.height/h,0,0)
    ui.translate(-origin.x,-origin.y)
    ui.imageSmoothingEnabled=false
    fill(ui,colors.paper,origin.x,origin.y,w,h)
    const paper=images['map-paper.svg'],tw=view.height*96/224,th=view.height*80/224
    if(paper.naturalWidth&&tw>0){
      pattern.clearRect(0,0,96,80)
      pattern.drawImage(paper,0,0)
      pattern.globalCompositeOperation='source-in'
      fill(pattern,colors.pattern,0,0,96,80)
      pattern.globalCompositeOperation='source-over'
      ui.globalAlpha=pane.classList.contains('animated')?Number(pane.style.getPropertyValue('--paperAlpha')||1):1
      for(let y=0;y<h;y+=th)for(let x=(w/2-tw/2)%tw-tw;x<w;x+=tw)
        ui.drawImage(tile,origin.x+x,origin.y+y,tw,th)
      ui.globalAlpha=1
    }
    if(get('boot').hidden&&pane.classList.contains('inLevel')){
      shadow(ui,view,unit)
      outline(ui,'#000',view.x-unit,view.y-unit,view.width+2*unit,view.height+2*unit,unit)
    }
    for(const el of pane.querySelectorAll('header,.wing'))paint(ui,el,origin)
    dirty=false
  }
  function drawVideo(settings,scale){
    // Integer nearest enlargement before the final bilinear scale retains
    // the original SNES pixel edges in the Sharp profile.
    const factor=Math.max(1,Math.floor(view.width*scale/snes.width))
    let video=snes
    if(settings.smooth>0&&settings.smooth<100&&factor>1){
      const k=Math.round(settings.smooth<50?factor*50/settings.smooth:1+(factor-1)*(100-settings.smooth)/50)
      const z=Math.min(k,Math.ceil(view.width*scale/snes.width))
      if(zoom.width!==snes.width*z){zoom.width=snes.width*z;zoom.height=snes.height*z}
      const ctx=zoom.getContext('2d')
      ctx.imageSmoothingEnabled=false
      ctx.drawImage(snes,0,0,zoom.width,zoom.height)
      video=zoom
    }
    out.imageSmoothingEnabled=settings.smooth>0
    out.drawImage(video,view.x,view.y,view.width,view.height)
    out.imageSmoothingEnabled=false
    out.drawImage(echoes,view.x,view.y,view.width,view.height)
  }
  frame.composeFrame=settings=>{
    const w=frame.clientWidth,h=frame.clientHeight
    if(!w||!h)return
    const scale=Math.min(devicePixelRatio,Math.sqrt(2304000/(w*h)),4096/Math.max(w,h))
    const width=Math.round(w*scale),height=Math.round(h*scale)
    if(frame.width!==width||frame.height!==height||origin?.width!==w||origin?.height!==h){
      frame.width=base.width=width;frame.height=base.height=height
      dirty=true
    }
    // Include intermediate ranking positions in the single filtered image.
    if(dirty||moving){
      moving=pane.querySelector('#board').getAnimations({subtree:true}).length>0
      refresh(w,h)
    }
    out.resetTransform();out.drawImage(base,0,0)
    out.setTransform(width/w,0,0,height/h,0,0)
    out.translate(-origin.x,-origin.y)
    progress(out,bar,meter)
    if(get('boot').hidden)drawVideo(settings,scale)
    for(const id of ['boot','earned','scores']){
      const el=get(id)
      if(!el.hidden)paint(out,el,origin)
    }
  }
  return setLight
}
