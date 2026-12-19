function covers(){
  const kick=$('#kickArt'),fight=$('#fightArt')
  const im=new Image()
  im.onload=()=>{
    const c=kick.getContext('2d')
    c.drawImage(im,14,668,733,348,0,0,960,494)
    c.fillStyle='#192e4c';c.beginPath();c.moveTo(0,0);c.lineTo(402,0);c.lineTo(0,48);c.fill()
    for(let x=0;x<270;x+=22){c.fillStyle='#2388ad';c.fillRect(x,0,12,2)}
  };im.src='/kickring/art.jpg'
  const sheet=new Image()
  sheet.onload=()=>{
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
  };sheet.src='/dagebaem/assets/fighters-attacks.png'
}


