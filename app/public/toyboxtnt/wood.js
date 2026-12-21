// The same carved pieces supply the board, scoreboard, touch controls and guide.
const sheet=new Image()
sheet.src='./hud.webp'
const cuts={
  base:[35,36,273,271],bend:[336,44,280,250],button:[643,31,273,284],pad:[943,28,282,290],
  cup:[29,333,281,278],cog:[333,325,284,286],flags:[625,349,304,246],group:[939,322,298,295],
  fuse:[38,612,248,316],flame:[334,626,270,301],shoe:[610,670,333,221],sand:[975,626,224,291],
  walnut:[54,965,230,218],maple:[361,966,224,216],teal:[662,967,232,218],brass:[950,939,266,273]
}
export const woodReady=sheet.decode().then(()=>{
  // Slice once so the buttons and planks can scale independently in CSS.
  for(const [name,rect] of Object.entries(cuts)){
    if(name==='base'||name==='bend')continue
    const tile=document.createElement('canvas')
    tile.width=rect[2];tile.height=rect[3]
    tile.getContext('2d').drawImage(sheet,...rect,0,0,tile.width,tile.height)
    document.body.style.setProperty('--wood-'+name,'url('+tile.toDataURL('image/webp',.94)+')')
  }
})
export function gate(c,g,t){
  c.drawImage(sheet,...cuts.base,-.51,-.51,1.02,1.02)
  c.save()
  c.translate(0,-.035)
  // Incoming east turns north. Quarter-turns preserve the exact server direction.
  c.rotate((g.d-1)*Math.PI/2)
  c.drawImage(sheet,...cuts.bend,-.373,-.328,.746,.656)
  c.restore()
  const left=Math.max(0,Math.min(1,(g.until-t)/90))
  if(left>0){
    c.fillStyle='#381806';c.beginPath();c.roundRect(-.38,.29,.76,.119,.047);c.fill()
    c.fillStyle='#ffaf21';c.fillRect(-.35,.312,.7*left,.074)
    c.fillStyle='#fff4a8';c.fillRect(-.35,.312,.7*left,.025)
  }
}
export function sampleGate(){
  const el=document.createElement('canvas')
  el.width=el.height=144
  const c=el.getContext('2d')
  c.translate(72,72);c.scale(142,142);gate(c,{d:1,until:62},0)
  return el
}
