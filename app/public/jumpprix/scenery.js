// The layer and its palette are a pair. Switch both at a course landmark.
// The number after the atlas panel is the vertical crop for a 218 px viewport.
const standard=[
 [0,0,196],[60,1,160],[120,11,190],[150,2,68],[210,1,192],
 [240,3,121],[300,4,126],[360,5,183],[390,6,127],[420,4,68],
 [450,7,190],[510,8,90],[540,7,206],[600,9,153],[630,11,170],
 [660,10,193],[720,9,170],[750,0,161]
]
// Layer 2 settings $05:D710/$05:D720 in jumpprix-sprites.cjs panel order.
// The twelve horizontal modes are all half speed. Vertical mode 3 shifts
// by five bits. Use the camera delta, not the runner's in-band motion.
const verticalDivisor=[2,1,1,32,2,1,1,1,2,2,2,1]
export function landscape(c,w,h,scroll,t,fx,sheet,metres=0,rise=0,course){
  const views=course?.views||standard
  if(!sheet.naturalWidth){c.fillStyle='#9ce6e6';c.fillRect(0,0,w,h);return}
  const index=views.findLastIndex(([m])=>m<=metres)
  function paint([,id,crop]){
    const size=Math.max(1,Math.ceil(h/432)),width=512*size
    const sy=Math.max(0,Math.min(432-h/size,Math.round(crop-(h/size-218)*.7)-(fx?Math.floor(rise/verticalDivisor[id]):0)))
    const panel=[3,5,6,8].indexOf(id)
    const phase=fx&&panel>=0?(Math.max(0,t)>>3)&3:0
    const start=((phase?panel:id)%2)*512
    const top=(phase?2848+((phase-1)*2+(panel>>1))*432:(id>>1)*432)+sy
    const dx=(fx?Math.floor(scroll/2):0)+id*67
    for(let x=Math.floor(dx/width)*width-dx;x<w;x+=width)
      c.drawImage(sheet,start,top,512,h/size,x,0,width,h)
  }
  const into=metres-views[index][0]
  if(index&&into<3&&fx){
    paint(views[index-1])
    c.save();c.globalAlpha=into/3;paint(views[index]);c.restore()
  }else paint(views[index])
  if(views===standard&&metres>=630&&metres<750&&fx){
    c.fillStyle='#eff7ff'
    for(let j=0;j<52;j++){
      const x=Math.floor((j*79-t*.65)%w+w)%w,y=(j*31+t*2)%h
      c.fillRect(x,y,1,2);c.fillRect(x-1,y+2,1,2)
    }
  }
}

export function tile(c,sheet,row,no,x,y,w=16,h=16){
  if(sheet.naturalWidth)c.drawImage(sheet,no*16,2592+16*row,w,h,x,y,w,h)
}

export function rowFor(i,course){
  if(course?.row!=null)return course.row
  return [0,0,6,6,10,1,1,6,2,2,3,3,9,8,3,4,4,5,4,4,6,10,7,7,6,0][i]
}
