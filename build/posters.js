// Compose both sizes from the same transparent portraits as the player picker.
async function kickringCover(canvas,portraits){
  const faces={}
  await Promise.all(Object.entries(portraits).map(async ([name,src])=>{
    const image=new Image()
    image.src=src
    await image.decode()
    faces[name]=image
  }))
  const c=canvas.getContext('2d')
  c.scale(canvas.width/960,canvas.height/494)
  const sky=c.createRadialGradient(480,343,15,480,343,588)
  sky.addColorStop(0,'#fffdd1')
  sky.addColorStop(.4,'#67efff')
  sky.addColorStop(.79,'#087df2')
  sky.addColorStop(1,'#0b268c')
  c.fillStyle=sky;c.fillRect(0,0,960,494)
  function burst(n,radius,color){
    c.save();c.translate(480,380)
    for(let i=0;i<n;i++){
      c.rotate(Math.PI*2/n)
      c.beginPath();c.moveTo(radius+((i*71)%130),0);c.lineTo(720,-6-i%9);c.lineTo(720,i%4)
      c.fillStyle=color;c.fill()
    }
    c.restore()
  }
  burst(105,65,'#ffffff90')
  function player(id,x,y,size,flip=false){
    c.save();c.translate(x,y)
    if(flip)c.scale(-1,1)
    c.shadowColor='#172b52b0';c.shadowBlur=6;c.shadowOffsetY=3
    c.drawImage(faces[id],-size/2,0,size,size)
    c.restore()
  }
  player('wakabayashi',540,3,176)
  player('ishizaki',409,3,171)
  player('matsuyama',283,10,161,true)
  player('schneider',677,8,164)
  player('diaz',146,18,167)
  player('santana',811,17,168)
  player('misugi',285,130,176)
  player('gentile',681,132,174)
  player('misaki',416,148,174,true)
  player('pierre',546,133,190)
  const blue=c.createLinearGradient(0,255,0,420)
  blue.addColorStop(0,'#023cc000');blue.addColorStop(.30,'#1246bf');blue.addColorStop(1,'#031443')
  c.fillStyle=blue;c.fillRect(0,255,960,239)
  c.save()
  c.beginPath();c.rect(0,305,960,189);c.clip()
  burst(66,123,'#72e5ff66')
  c.restore()
  player('ozora',103,137,374,true)
  player('hyuga',847,138,371)
  // An inked ball and two curved streaks frame the lower title area.
  c.save();c.translate(480,452);c.rotate(-.035)
  for(const [color,y] of [['#fffbbb',0],['#ffac24',20],['#fff',32]]){
    c.fillStyle=color;c.beginPath();c.moveTo(-575,y-65)
    c.quadraticCurveTo(-250,y+33,544,y-51)
    c.quadraticCurveTo(-178,y+85,-575,y-65);c.fill()
  }
  const r=146
  c.beginPath();c.arc(0,0,r,0,Math.PI*2)
  const leather=c.createRadialGradient(-54,-85,8,-54,-85,182)
  leather.addColorStop(0,'white');leather.addColorStop(.76,'#fffdf3')
  leather.addColorStop(.77,'#cadff9');leather.addColorStop(1,'#859fd1')
  c.fillStyle=leather;c.shadowColor='#fff';c.shadowBlur=38;c.fill();c.shadowBlur=0
  c.strokeStyle='#04142e';c.lineWidth=5;c.stroke();c.clip()
  c.rotate(-.38)
  c.fillStyle=c.strokeStyle='#0a1630'
  for(let i=0;i<5;i++){
    c.rotate(Math.PI*2/5)
    c.beginPath();c.moveTo(0,0);c.lineTo(103,0);c.stroke()
    c.beginPath();c.moveTo(95,0);c.lineTo(120,-42);c.lineTo(163,-29);c.lineTo(163,35);c.lineTo(120,42);c.fill()
  }
  c.beginPath()
  for(let j=0;j<5;j++)c.lineTo(59*Math.cos(2*Math.PI*j/5),59*Math.sin(2*Math.PI*j/5))
  c.fill();c.restore()
}

async function fightCover(fight,src){
  const sheet=new Image()
  sheet.src=src
  await sheet.decode()
    const c=fight.getContext('2d')
    const bg=c.createRadialGradient(510,186,12,510,186,550)
    ;['#ffef9c','#ff9b37','#dd3825','#620c33'].forEach((col,i)=>bg.addColorStop(i/3,col))
    c.fillStyle=bg;c.fillRect(0,0,960,494)
    for(let j=0;j<60;j++){
      c.save();c.translate(470,220);c.rotate(j*Math.PI/30)
      c.fillStyle=j%3?'#7c06225c':'#fff63756'
      c.beginPath();c.moveTo(110+j%4*36,0);c.lineTo(655,-26);c.lineTo(655,13);c.fill();c.restore()
    }
    for(let y=0;y<490;y+=12)for(let x=0;x<960;x+=12){
      c.fillStyle='#56082b44';c.beginPath();c.arc(x+(y%24?6:0),y,Math.abs(480-x)/122,0,Math.PI*2);c.fill()
    }
    c.shadowColor='#220a23';c.shadowBlur=6;c.shadowOffsetY=3
    c.save();c.translate(990,0);c.scale(-1,1)
    c.drawImage(sheet,858,0,518,420,0,30,596,487)
    c.restore()
    c.drawImage(sheet,0,0,465,337,-100,8,685,496)
}
