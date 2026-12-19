// Original arcade lettering. Widths are in the same 464 x 82 design space.
function drawTitle(canvas){
  const c=canvas.getContext('2d');
  const letters=[
    [0,'M3 0H37V43L28 52H8L0 44V29H13V39H23V12H3Z'],
    [42,'M0 0H35V12H14V20H32V31H14V40H35V52H0Z'],
    [82,'M0 0H37V13H25V52H11V13H0Z'],
    [124,'M9 0H31L40 9V43L31 52H9L0 43V9ZM14 13V39H26V13Z'],
    [169,'M0 0H13L28 25V0H41V52H28L13 28V52H0Z'],
    [215,'M0 0H14V52H0Z'],
    [253,'M0 0H14V35L21 28V10H33V28L40 35V0H54V43L45 52H37L27 42L17 52H9L0 43Z'],
    [312,'M0 10L10 0H30L40 10V52H26V36H14V52H0ZM14 13V25H26V13Z'],
    [357,'M0 0H31L39 8V26L32 33L41 52H25L17 35H14V52H0ZM14 12V23H25V12Z'],
    [402,'M9 0H37V12H14V20H29L37 28V44L29 52H0V40H23V32H8L0 24V9Z']
  ];
  c.save();
  c.scale(canvas.width/464,canvas.height/82);
  c.transform(1,0,-.17,1,18,11);
  const gold=['#fffcd7','#ffe870','#ffd523','#ff8a08','#ffc120','#fff693'];
  const pink=['#fff0fb','#ffabe8','#ff72c8','#f31968','#ff358d','#ff9fc6'];
  const sheen=palette=>{
    const f=c.createLinearGradient(0,0,0,52);
    [0,.19,.49,.5,.82,1].forEach((stop,i)=>f.addColorStop(stop,palette[i]));
    return f
  };
  for(const [x,shape] of letters){
    c.save();c.translate(x,0);
    const hot=x>230,p=new Path2D(shape);
    c.lineJoin='round';
    for(const [y,w,col] of [[6,8,'#0e061e'],[5,3.8,hot?'#87064f':'#a32a0d'],[1,3.8,hot?'#d81d77':'#f3650c'],[0,2,hot?'#ffe5f7':'#fffad4']]){
      c.save();c.translate(0,y);c.lineWidth=w;c.fillStyle=c.strokeStyle=col;c.stroke(p);c.fill(p,'evenodd');c.restore()
    }
    c.fillStyle=sheen(hot?pink:gold);c.fill(p,'evenodd');
    c.restore()
  }
  c.save();c.translate(241,26);
  const bolt=new Path2D('M0 -29H14L3 -5H13L-11 30L-4 5H-14Z');
  c.lineWidth=4;c.strokeStyle='#130b2e';c.stroke(bolt);
  const ice=c.createLinearGradient(0,-29,0,30);
  ice.addColorStop(0,'#eaffff');ice.addColorStop(.58,'#24ffff');ice.addColorStop(1,'#319cff');
  c.fillStyle=ice;c.fill(bolt);c.restore();
  for(const [x,y,r] of [[18,1,10],[198,4,6],[389,0,9]]){
    c.save();c.translate(x,y);
    c.fillStyle='white';c.shadowColor='#ffedaf';c.shadowBlur=6;
    c.beginPath();c.moveTo(-r,0);c.lineTo(-2,-1.7);c.lineTo(0,-r);c.lineTo(2,-1.7);
    c.lineTo(r,0);c.lineTo(2,1.7);c.lineTo(0,r);c.lineTo(-2,1.7);c.fill();c.restore()
  }
  c.restore();
  document.querySelector('link[rel=icon]').href=sprite(64,64,()=>{
    rect(0,0,64,64,14,'#291340');
    g.drawImage(metalCoin(0),0,8,64,56);star(14,14,9,'white',null,0,4,.28)
  }).toDataURL()
}
