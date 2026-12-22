// Shared by the wooden animal games. Directions are north, east, south, west.
function load(src){
  const image=new Image()
  image.src=new URL(src,import.meta.url)
  return image
}
const front=load('./animals.webp'),side=load('./animals-side.webp'),back=load('./animals-back.webp')
export const animalsReady=Promise.all([front.decode(),side.decode(),back.decode()])

// Keep the feet on the same baseline when turning. The spread bat wings
// extend into the margins of the beaver and chick on two sheets.
const feet=[347,344,342,343,678,676,682,679,1042,1039,1035,1042]
const sideFeet=[351,350,350,350,691,684,688,686,1047,1047,1046,1047]
const backFeet=[347,346,346,345,685,684,684,685,1049,1046,1041,1049]
export function animal(c,i,x,y,size,heading=2){
  const image=heading===0?back:heading===1||heading===3?side:front
  const row=Math.floor(i/4)*362,col=i%4*362
  let left=col,right=col+362
  if(i>=9&&image!==side){
    const wing=image===back?675:705,tip=image===back?1107:1099
    if(i===9)right=wing
    if(i===10){left=wing;right=tip}
    if(i===11)left=tip
  }
  const scale=size/362*(image===side ? .94 : image===back ? .96 : 1)
  const bottom=image===side?sideFeet[i]:image===back?backFeet[i]:feet[i]
  const baseline=y+size*((feet[i]-row)/362-.5)
  const center=i===10?(left+right)/2:col+181
  c.save()
  c.translate(x,baseline)
  if(heading===3)c.scale(-1,1)
  c.drawImage(image,left,row,right-left,362,(left-center)*scale,(row-bottom)*scale,(right-left)*scale,362*scale)
  c.restore()
}
