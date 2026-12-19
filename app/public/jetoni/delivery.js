// A transient layer over the marquee and pinboard. It never covers the tray or controls.
const shopDelivery=(()=>{
  const items={
    gift:    ['Jetonis','#ffe567',[659,880,1175]],
    beer:    ['Bier',   '#ffce47',[392,523,659]],
    whiskey: ['Whiskey','#ff9946',[294,370,494]],
    lady:    ['Lady',   '#ff68b1',[659,784,988,1175]],
    coffee:  ['Kaffee', '#ffc089',[440,554,659]],
    energy:  ['Energy', '#c4ff47',[494,740,988]],
    shield:  ['Schild', '#52f7ff',[330,494,659]],
    magnet:  ['Magnet', '#ab93ff',[523,698,880]]
  };
  const tau=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>1-(1-clamp(x))**3;
  const heart=new Path2D('M-3 -3h2v1h2v-1h2v1h1v3h-1v1h-1v1h-1v1h-2v-1h-1v-1h-1v-1h-1v-3h1Z');
  const bolt=new Path2D('M0 -5H4L1 -1H4L-3 6L-1 1H-4Z');
  const hex=new Path2D('M0 -5L4.33 -2.5V2.5L0 5L-4.33 2.5V-2.5Z');
  const gleam=new Path2D('M0 -6L1 -1L5 0L1 1L0 6L-1 1L-5 0L-1 -1Z');
  let layer,raf,expiry,soundAfter=0;
  const giftArt=[];
  function remove(){
    cancelAnimationFrame(raf);clearTimeout(expiry);layer?.remove();layer=null
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)remove()});
  function icon(c,id,frame,x,y,size,tilt){
    c.save();c.translate(x,y);c.rotate(tilt);c.imageSmoothingEnabled=false;
    c.shadowColor='#170c36';c.shadowBlur=10;c.shadowOffsetY=5;
    const art=id==='gift'?(giftArt[frame]??=metalCoin(frame%3)):shopSprite(id,frame);
    c.drawImage(art,-size/2,-size/2,size,size);c.restore()
  }
  function motes(c,id,accent,x,y,t){
    const steam=id==='coffee',pull=id==='magnet',foam=id==='beer';
    for(let i=0;i<14;i++){
      const a=i*2.4,p=(i*.382+t/(750+52*(i%6)))%1;
      const r=pull?238-205*p:44+158*p;
      c.save();c.globalAlpha*=Math.sin(p*Math.PI);
      if(steam||foam||id==='lady'){
        c.translate(x+(74+60*p)*Math.sin(a+p),y+90-220*p);
      }else c.translate(x+Math.cos(a)*r,y+Math.sin(a)*r*.66);
      const size=1.2+i%4*.53;
      c.scale(size,size);
      c.fillStyle=i%3?accent:'#fff9d8';c.strokeStyle='#fff9e6';c.lineWidth=.85;
      if(foam){
        c.beginPath();c.arc(0,0,4,0,tau);c.stroke();c.fillRect(-2,-2,1.8,1.8)
      }else if(steam){
        c.lineWidth=1.6;c.beginPath();c.moveTo(0,7);c.bezierCurveTo(-8,1,7,-1,0,-9);c.stroke()
      }else if(pull){
        c.rotate(p*6);c.fillStyle='#ffae18';c.beginPath();c.ellipse(0,0,5,3.8,0,0,tau);
        c.fill();c.stroke();c.fillStyle='#fffbd2';c.fillRect(-.8,-2,1.6,4)
      }else if(id==='lady'){
        c.rotate(.3*Math.sin(a+p));c.fill(heart);c.stroke(heart)
      }else if(id==='shield'){
        c.rotate(p);c.strokeStyle=i%3?accent:'#fff';c.stroke(hex)
      }else if(id==='whiskey'&&i%2){
        c.rotate(a+p*3);c.fillStyle='#affaff99';c.fillRect(-4,-4,8,8);
        c.strokeRect(-4,-4,8,8);c.fillStyle='white';c.fillRect(-3,-3,3,1)
      }else c.fill(id==='energy'&&i%2?bolt:gleam);
      c.restore()
    }
  }
  function plate(c,color,title,sub){
    c.save();c.translate(450,100);
    c.font='900 34px Consolas, monospace';c.textAlign='center';
    const w=Math.min(620,Math.max(340,c.measureText(title).width+80,sub.length*18+72)),h=sub?102:74;
    c.fillStyle='#140c2bf7';c.lineWidth=4;c.strokeStyle=color;
    c.beginPath();c.roundRect(-w/2,-h/2,w,h,16);c.fill();c.stroke();
    c.fillStyle='#fff';c.fillText(title,0,sub?-5:11,w-42);
    if(sub){c.fillStyle=color;c.font='900 30px Consolas, monospace';c.fillText(sub,0,33,w-38)}
    c.restore()
  }
  return function shopDelivery(id,fromPlayerId,toPlayerId,blocked=false,amount=0){
    if(document.hidden||!S?.players||!Object.hasOwn(items,id))return;
    const outgoing=S.me===fromPlayerId,incoming=S.me===toPlayerId;
    if(!outgoing&&!incoming)return;
    const [name,color,notes]=items[id],accent=blocked?items.shield[1]:color;
    const label=id==='gift'?amount+(amount===1?' Jetoni':' Jetonis'):name;
    const lady=id==='lady'&&incoming&&!blocked,send=outgoing&&!incoming&&!blocked;
    const title=incoming&&outgoing?label+' aktiviert':incoming?label+' von '+pname(fromPlayerId):label+' für '+pname(toPlayerId);
    const sub=blocked?'VOM SCHILD ABGEWEHRT':lady?'4 s KEIN EINWURF':'';
    const start=performance.now(),round=S.round,ms=lady?2400:blocked?1800:send?1240:1620;
    remove();
    layer=document.createElement('canvas');layer.width=900;layer.height=488;
    layer.style.cssText='position:absolute;left:0;top:0;width:100%;height:auto;pointer-events:none';
    layer.setAttribute('role','status');layer.setAttribute('aria-label',title+' '+sub);
    $('stage').insertBefore(layer,$('banner'));
    const c=layer.getContext('2d');
    let last=-100,hit=false;
    if(start>=soundAfter){
      soundAfter=start+350;
      (blocked?[440,330]:send?notes.slice(0,2):notes).forEach((f,i)=>tone(f,.14,.017,i*.084))
    }
    function draw(now){
      const age=now-start;
      if(age>=ms||document.hidden||S?.round!==round||!S?.players){remove();return}
      if(calm)expiry=setTimeout(remove,ms-age);
      else raf=requestAnimationFrame(draw);
      if(age-last<33)return;
      last=age;
      const t=calm?620:age,frame=calm?0:Math.floor(t/202)%4;
      c.clearRect(0,0,900,488);c.save();
      c.globalAlpha=calm?1:clamp(age/90)*clamp((ms-age)/210);
      plate(c,accent,title,sub);
      const u=clamp(t/500),travel=clamp(t/1150),bounce=clamp((t-420)/700);
      let x=send?70+760*travel:34+416*ease(u),y=send?392-155*Math.sin(Math.PI*travel):352-66*Math.sin(u*Math.PI);
      let tilt=send?travel*.8-.4:(u-1)*.52+.05*Math.sin(t/104);
      if(blocked){
        const approach=clamp(t/420);
        x=55+354*approach-410*bounce;y=355-45*Math.sin(approach*Math.PI)-84*Math.sin(bounce*Math.PI);
        tilt=-.45*approach-bounce*3.1;
        if(calm){x=357;y=338;tilt=-.25}
        icon(c,'shield',frame,518,346,180,0);
        if(approach===1){
          if(!hit){hit=true;tone(1568,.145,.019);tone(784,.18,.018,.052)}
          motes(c,'shield',accent,463,342,t-420)
        }
      }else{
        if(lady){
          c.save();c.translate(x,y);
          for(const d of [-1,1]){
            const aim=d*(175+Math.sin(t/240)*50),light=c.createLinearGradient(aim,-188,0,97);
            light.addColorStop(0,'#ffb9fb99');light.addColorStop(1,'#ff47a626');
            c.fillStyle=light;c.beginPath();c.moveTo(aim,-188);c.lineTo(-93,91);c.lineTo(93,91);c.fill()
          }
          c.fillStyle='#ff439c9c';c.strokeStyle='#ffd2ee';c.lineWidth=3;
          c.beginPath();c.ellipse(0,84,116,14,0,0,tau);c.fill();c.stroke();c.restore()
        }
        if(!calm)motes(c,id,accent,x-(send?76:0),y,t)
      }
      const size=blocked?122:lady?190:send?129:152;
      icon(c,id,frame,x,y,size*(calm?1:.73+.27*ease(u)+.093*Math.sin(Math.PI*u)),tilt);
      c.restore()
    }
    draw(start)
  }
})();
