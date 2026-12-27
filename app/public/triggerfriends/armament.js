// Top view, in hundredths of a world unit. The grip is registered to the
// operator's gloves. Positive local Y points towards the crosshair.
const classic=[0,3,2,23,24,20,25,26,5,27]
export function heldItem(p,t){
  if(p.thrown?.until>t)return p.thrown.k
  return p.weapon??classic[p.k]
}
// Tip, receiver width, furniture, barrel, attachment.
export const models={
  0:[97,13,'#58636e',7,'can'],1:[92,17,'#c9cdd0',13,'slide'],
  2:[111,14,'#53636b',8,'ring'],3:[137,15,'#c88842',10,'pump'],
  4:[137,15,'#242c37',8,'rail'],5:[148,13,'#b28254',6,'optic'],
  11:[81,12,'#858b92',9,'slide'],12:[104,23,'#b4a779',8,'rail'],
  13:[95,17,'#5c6872',10,'can'],14:[133,15,'#b76730',8,'wood'],
  15:[120,16,'#728491',8,'handle'],16:[129,18,'#8e9b55',8,'optic'],
  17:[159,17,'#89995a',9,'optic'],18:[139,15,'#87949d',12,'pump'],
  19:[145,20,'#848b62',9,'belt'],23:[117,17,'#31bee1',12,'rail'],
  24:[109,22,'#ac994d',19,'tube'],25:[127,17,'#bf482c',10,'flame'],
  27:[114,21,'#ad72ce',15,'tube']
}
export const utility={8:'#89974d',9:'#89bad4',10:'#ede2b8',21:'#ef6931',26:'#aaa377'}
// Visual scale only. Pistols, utility and melee keep their compact silhouette.
export function weaponScale(k){return models[k]&&k!==0&&k!==1&&k!==11?1.22:1}
export function muzzle(k){return (models[k]?.[0]??0)*weaponScale(k)/100}
export function arm(c,k,p,t){
  const age=t-p.fired,attack=age>=0&&age<10?Math.sin(Math.PI*age/10):0
  c.save();c.scale(.01,-.01)
  const scale=weaponScale(k)
  c.scale(1.13*scale,scale)
  c.translate(1,43)
  c.rotate(p.loading>t||p.reloading?-.68+.14*Math.sin(t*.16):k===20?attack*.84:0)
  c.translate(0,-43+(k===20?21:-7)*attack)
  const ink='#0f1218',edge='#a5b1b8'
  function block(x,y,w,h,color,outlined=true){
    if(outlined){c.fillStyle=ink;c.fillRect(x-w/2-1.6,y-1.5,w+3.2,h+3)}
    c.fillStyle=color;c.fillRect(x-w/2,y,w,h)
    if(outlined){c.fillStyle='#ffffff45';c.fillRect(x-w/2,y,1.8,h)}
  }
  if(k===20){
    block(0,35,10,26,'#7f633b');block(0,59,25,4,edge)
    c.beginPath();c.moveTo(-7,62);c.lineTo(-7,88);c.lineTo(5,107);c.lineTo(7,62);c.closePath()
    c.strokeStyle=ink;c.lineWidth=4;c.stroke();c.fillStyle='#ecf8ff';c.fill()
    c.fillStyle='#7390a0';c.beginPath();c.moveTo(0,63);c.lineTo(5,102);c.lineTo(7,63);c.fill()
  }else if(utility[k]){
    c.translate(0,54+(p.thrown?Math.sin((p.thrown.until-t)*.24)*10:0))
    c.beginPath();c.arc(0,0,k===26?20:14,0,Math.PI*2);c.fillStyle=utility[k];c.fill()
    c.lineWidth=3;c.strokeStyle=ink;c.stroke()
    block(0,-2,9,16,edge);block(0,6,16,4,'#e79036')
  }else if(models[k]){
    const [tip,width,tint,bore,style]=models[k],short=tip<100
    const front=short?65:tip-(style==='optic'?42:26)
    block(0,51,bore,tip-51,'#4c565d')
    block(0,tip-7,bore+3,7,ink)
    block(0,33,width,front-33,tint)
    block(0,37,width-5,short?22:29,'#303844')
    if(style==='slide'){
      block(0,52,width-2,tip-53,tint)
      block(0,tip-9,width-4,2,ink,false)
      for(let i=0;i<3;i++)block(0,55+i*3,width-2,1.1,'#363637',false)
    }
    if(style==='can')block(0,tip-25,12,25,'#232a30')
    if(style==='belt'){
      block(-14,50,18,29,'#677240')
      for(let j=0;j<5;j++)block(-16,53+j*5,12,3,'#e2af4d',false)
      for(const s of [-1,1])block(s*9,85,3,39,edge)
    }
    if(style==='pump'||style==='wood'){
      block(0,71,width+2,29,tint)
      for(let j=0;j<5;j++)block(0,73+j*5,width,1.7,'#442714',false)
      if(style==='wood')block(0,tip-16,13,4,ink)
    }
    if(style==='rail'||style==='tube'||style==='ring'){
      for(let i=68;i<front-2;i+=5)block(0,i,width-2,2,ink,false)
      block(0,front-2,width+2,4,edge)
      if(k===12)block(0,48,13,27,'#cea868')
    }
    if(style==='handle')block(0,44,9,45,'#2e3640')
    if(style==='optic'){
      block(0,40,11,45,'#212b30');block(0,73,k===17?21:17,14,'#283038')
      block(0,84,14,3,'#5ad2e8',false);block(0,42,16,9,edge)
      if(k===17)block(0,tip-14,15,12,'#273338')
    }
    if(style==='flame'){
      block(-9,55,9,64,'#ad4127');block(0,113,18,12,'#f69942')
    }
    block(0,58,4,4,'#f5cb6b',false)
    if(age>=0&&age<4){
      c.translate(0,tip);c.fillStyle='#ffd057';c.beginPath()
      for(let j=0;j<10;j++){const a=j*Math.PI/5,r=j%2?7:22;c.lineTo(Math.cos(a)*r,Math.sin(a)*r)}
      c.fill();block(0,-4,9,10,'#fff9db',false)
    }
  }
  c.restore()
}
