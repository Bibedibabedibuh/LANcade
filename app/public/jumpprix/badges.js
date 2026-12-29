// 11-pixel glyphs in the same grid as the ownership badges. A canvas is
// used for both DOM and retro output so no installed symbol font is needed.
const glyphs={
  capture:'..wwwwwwww./..wrrrrrrw./..wryyyyrw./..wrryyrrw./..wrrrrrrw./..wwwwwwww./..w......../..w......../..w......../.www.......',
  speed:'...wwwww.../.....w...../...ooooo.../..owwwwwo../.owwwwwww.o./.owwwwoowo./.owwwo.ww.o./.owwwwwww.o./..owwwwwo../...ooooo...',
  coins:'....yyy..../..yywwwyy../.yywyoyyyo./.ywyyoyyyo./.yyyyo.yyyo./.yywyo.yyyo./.yywyo.yyyo./.oyyyoyyyo./..oyyyyyo../....ooo....',
  dragons:'....yyy..../...ywwwy.../..yygggyy../..ygwgwgy../..ygggggy../..yggwwyy../..yygggyy../..oyyyyy.o../...oyyyo.../....ooo....',
  score:'.....y...../....ywy..../....yyy..../yyyyyyyyyyy/.oyyyyyyyo./..oyyyyyo../...yyyyy.../..yyyo.yyy../..yyo.oyy../.oo.....oo.',
  combo:'.....w...../..r..y..r../...yyyyy.../.y.yywy.y.y./..yywwwyy../ryywwwwwyyr/..yywwwyy../.o.yywy.y.o./...yyyyy.../..r..y..r../.....o.....',
  tape:'ww.......ww/cc.......cc/ww.......ww/cc.......cc/wwyyyyyyyww/cc.......cc/ww.......ww/cc.......cc/ww.......ww/cc.......cc',
  ride:'...wwwww.../..wwgggww../.wwgggggww./.wgggggggw./.wwwgggwww./wwwwwwwwwww/wggwwwwwggw/ggggwwwgggg/wggwwwwwggw/.wwwwwwwww./...wwwww...',
  boss:'..w.....w../.wwrrrrrww./.wrrrorrrw./.rrwwrwwrr./.rr.ww.rrr./.rrrrrrrrr./..ryyyyy.r../..oy...yo../...ooooo...',
  siege:'yy..yyy..yy/yyyyyyyyyyy/.oooo.ooooo./.y.y.y.y.y./.yyyyyyyyy./.ryyyyyyyr./.rry...yrr./.rry...yrr./rrry...yrrr',
  haunt:'...wwwww.../..wwwwwww../.ww.ww.www./wwwwwwwwwww/wwrwrrrwrww/wwrrrrrrrww/wwwwwwwwwww/.wwwwwwwwww/..www.ww.ww/....w..w..w',
  bounty:'...rrrrr.../..r..w..r../.r...w...r./r....w....r/r....y....r/rwwwyyywwwr/r....y....r/r....w....r/.r...w...r./..r..w..r../...rrrrr...',
  border:'ww.......ww/.ww.....ww./..ww...ww../...ww.ww.../....www..../.....w...../..y.ww.w.y../...yy.yy.../..o.y.y.o../.o.......o./y.........y',
  stars:'.....w...../....wyw..../....yyy..../wyyyyyyyyyw/.oyyyyyyyo./..oyyyyyo../...yyyyy.../..yyyoyyy../..yo...oy../.o...w...o./....w.w....',
  final:'.....y...../....yyy..../y...yyy...y/yy.yyyyy.yy/ywyyyyyyywy/.yyyroryyy./.yyyroryyy./.oyyyyyyyo./.ooooooooo./.yyyyyyyyy.'
}
const colors={w:'#fff7ef',y:'#ffdf42',o:'#ef8c00',g:'#62df32',r:'#ff5242',c:'#6bd6ff'}
export function badge(key){
  const icon=document.createElement('canvas')
  icon.className='challenge-icon'
  icon.width=icon.height=11
  icon.setAttribute('aria-hidden','true')
  const ctx=icon.getContext('2d')
  const rows=glyphs[key==='rush'?'coins':key]||glyphs.score
  rows.split('/').forEach((row,y)=>[...row].forEach((c,x)=>{
    if(colors[c]){ctx.fillStyle=colors[c];ctx.fillRect(x,y,1,1)}
  }))
  return icon
}

// Read the previous visual order before replacing the list, but leave the
// authoritative order, numbers and keyboard targets on the new snapshot.
export function reorder(box,rows,active){
  const old=active?new Map([...box.children].map(node=>[node.dataset.seat,node.offsetTop])):null
  box.replaceChildren(...rows)
  if(!old?.size)return
  const offsets=rows.map(node=>(old.get(node.dataset.seat)??node.offsetTop)-node.offsetTop)
  for(const [i,dy] of offsets.entries())if(dy){
    rows[i].animate([{transform:'translateY('+dy+'px)'},{transform:'translateY(0px)'}],
      {duration:255,easing:'ease-out'})
  }
}
// A live rank change must not switch the camera target under the keyboard.
export function scoreRows(box,players,watching,view,render){
  const old=new Map([...box.children].map(row=>[row.dataset.seat,row]))
  const focus=box.contains(document.activeElement)?document.activeElement:null
  for(const [i,p] of players.entries()){
    const key=String(p.id),row=old.get(key)||document.createElement('button')
    old.delete(key)
    row.dataset.seat=key
    render(row,p)
    const selectable=watching&&p.online
    row.setAttribute('aria-disabled',String(!selectable))
    row.onclick=selectable?()=>view(p.id):null
    if(box.children[i]!==row)box.insertBefore(row,box.children[i]||null)
  }
  for(const row of old.values())row.remove()
  if(focus&&box.contains(focus)&&document.activeElement!==focus)focus.focus({preventScroll:true})
}
export function scoreCounter(button){
  let target,raf
  return (value,animate)=>{
    const label=button.firstElementChild
    if(animate&&target===value)return
    cancelAnimationFrame(raf)
    const from=Number(label.textContent),start=performance.now()
    target=value
    if(!animate||value<=from){label.textContent=value;return}
    const update=now=>{
      const fraction=Math.min(1,(now-start)/340)
      label.textContent=String(Math.round(from+(value-from)*(1-(1-fraction)**3)))
      if(fraction<1)raf=requestAnimationFrame(update)
    }
    button.classList.add('gain')
    clearTimeout(button.flash)
    button.flash=setTimeout(()=>button.classList.remove('gain'),570)
    raf=requestAnimationFrame(update)
  }
}
