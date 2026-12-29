let pings=new Set();
function drawFlights(render,at){
  for(const f of S.flights||[]){
    let t=at-f.start,i=Math.floor(t/30),u=t/30-i;
    if(i<0||i>=f.path.length)continue;
    const source=f.src===S.me;
    if(f.src!==f.dst&&source!==(i<f.path.length-11))continue;
    let a=f.path[i],b=f.path[i+1]||a;
    if(Math.abs(a[0]-b[0])>350)b=a;
    let x=a[0]+(b[0]-a[0])*u,y=a[1]+(b[1]-a[1])*u;
    render.push(c=>{
      c.save();
      flightSpark(f,t,x,y,source);
      if(f.hit!==-1&&source&&t>=f.hitAt&&t-f.hitAt<230){
        const [bx,by]=bumps[f.hit];
        c.drawImage(tex.bumperOn,bx-60,by-60);
        if(!pings.has(f.id)){if(pings.size>100)pings.clear();pings.add(f.id);tone(1260,.14)}
      }
      c.translate(x,y);glow(seatColor(f.src),12);c.rotate(t*.006);c.scale(1,1.3);
      c.drawImage(tex.coins[1],-20,-15,40,37);c.restore()
    })
  }
}
let deliveries=[],collecting=false;
function delivery(e,out){
  deliveries.push({out,n:e.n,who:pname(out?e.b:e.a),loan:e.type==='lent'});
  if(!collecting)collect()
}
function collectorSprite(){
  return sprite(76,92,()=>{
    const pattern=[
      '    nnnnnnn    ','   nbbbbbbbn   ','   nbbbbbbbn   ','   nyyyyyyyn   ',' nnnnnnnnnnnnn ',
      '   nsssssssn   ','   nknnnknkn   ','   nkkkskkkn   ','   nsssssssn   ','   nskkkkssn   ',
      '  nbbwwwbbbn   ',' nbbbwrrwbbbn  ',' nbbbwrrwbbbn  ','nsnbbwrrwbbnsn ',' nnbbbbbbbbnn  ',
      '   nbbbnbbbn   ','   nbbbnbbbn   ','  nnnnn nnnnn  '];
    const pal={n:'#100d20',k:'#22142e',b:'#554980',y:'#ffce40',s:'#ffb473',w:'#fff9f9',r:'#ff2763'};
    pattern.forEach((s,j)=>[...s].forEach((a,i)=>{if(a!==' '){g.fillStyle=pal[a];g.fillRect(i*5,j*5,5,5)}}))
  })
}
function collect(){
  let d=deliveries.shift();collecting=!!d;
  if(!d)return;
  const c=document.createElement('canvas'),s=collectorSprite();
  c.width=460;c.height=238;c.style.cssText='position:fixed;z-index:9;pointer-events:none;width:min(255px,70vw);bottom:8px;'+(d.out?'right':'left')+':7px';
  document.body.append(c);let start=performance.now();
  function run(t){
    let u=Math.min(1,(t-start)/(calm?1050:2120));if(u>=1){c.remove();collect();return}
    const old=g;g=c.getContext('2d');g.clearRect(0,0,460,238);
    g.globalAlpha=Math.min(1,(1-u)*7,u*14);
    rect(5,79,449,147,22,'#140c2bf4',d.out?'#ff579f':'#49ffbf',4);
    g.textAlign='center';g.fillStyle='#ffdd67';g.font='bold 25px Consolas, monospace';
    g.fillText((d.out?'−':'+')+d.n+(d.out?' an ':' von ')+d.who,230,206,425);
    let at=Math.min(1,u*2.7,(1-u)*2.7),man=calm?228:d.out?520-286*at:286*at-65;
    let stack=d.out?115:354;
    g.drawImage(s,man-56,32+(calm?0:Math.sin(t/56)*5),112,136);
    for(let i=0;i<Math.min(5,d.n);i++){
      let m=Math.min(1,Math.max(0,(u-.32-i*.036)*5));
      if(!d.out)m=1-m;
      let x=stack*(1-m)+m*(man+(d.out?-52:52)),y=126-i*9-Math.sin(pi*m)*65;
      if(tex.coins)g.drawImage(tex.coins[0],x-34,y-23,68,64)
    }
    g=old;requestAnimationFrame(run)
  }
  requestAnimationFrame(run)
}
