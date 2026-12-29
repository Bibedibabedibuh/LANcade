const colors=['#27edff','#ff3eb6','#a5fa32','#ff762b','#ab79ff','#ffd530','#12f49e','#ff4051','#418aff','#fc8fca','#12b6ad','#fff39b'];
const prizes=['Jetoni','Sir Glibber','Byte-Katze','Graf Zock','Dildo Deluxe'];
const values=[1,5,8,12,25];
const glyph={J:'vvvvvvv',A:'',C:'',K:'',P:'',O:'',T:'',E:'',N:'',M:''}
for(let [s,b] of Object.entries({J:[31,3,3,3,3,27,14],A:[14,27,27,31,27,27,27],C:[15,24,24,24,24,24,15],K:[27,27,30,28,30,27,27],P:[30,27,27,30,24,24,24],O:[14,27,27,27,27,27,14],T:[31,31,4,4,4,4,4],E:[31,24,24,30,24,24,31],N:[17,25,29,31,23,19,17],M:[17,27,31,31,27,27,27],7:[127,127,71,14,28,28,56,56]}))glyph[s]=b.map(n=>n.toString(2).padStart(s==='7'?7:5,'0'));
let g,theme,light,dark,tex={},now=0;
const pi=Math.PI;
function mix(color,k){
  const rgb=parseInt(color.slice(1),16);
  return '#'+[16,8,0].map(s=>Math.round(k>0?((rgb>>s)&255)*(1-k)+255*k:((rgb>>s)&255)*(1+k)).toString(16).padStart(2,'0')).join('')
}
function grad(x,y,u,v,...c){
  let a=g.createLinearGradient(x,y,u,v);
  c.forEach((v,i)=>a.addColorStop(i/(c.length-1),v));return a
}
const gy=(y,h,...c)=>grad(0,y,0,y+h,...c),gx=(x,w,...c)=>grad(x,0,x+w,0,...c);
function paint(f,s,l){if(f){g.fillStyle=f;g.fill()}if(s){g.lineWidth=l||1;g.strokeStyle=s;g.stroke()}}
function rect(x,y,w,h,r,f,s,l){g.beginPath();g.roundRect(x,y,w,h,r);paint(f,s,l)}
function oval(x,y,w,h,f,s,l){g.beginPath();g.ellipse(x,y,w,h,0,0,pi*2);paint(f,s,l)}
function poly(p,f,s,l){g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath();paint(f,s,l)}
function glow(c,r){g.shadowColor=c;g.shadowBlur=r}
function star(x,y,r,f,s,l=1,n=5,k=.55){
  let p=[];for(let i=0;i<2*n;i++){let a=pi*i/n,R=i%2?r*k:r;p.push(x+Math.sin(a)*R,y-Math.cos(a)*R)}poly(p,f,s,l)
}
function sprite(w,h,draw){
  const old=g,c=document.createElement('canvas');c.width=w;c.height=h;g=c.getContext('2d');draw();g=old;return c
}
function word(s,x,y,size,cs,edge='#8f152c',tilt=0){
  let width=s.split('').reduce((n,c)=>n+glyph[c][0].length+1,0)-1;
  g.save();g.translate(x-width*size/2,y);g.transform(1,0,-tilt,1,0,0);
  let fill=gy(0,size*7,...cs);
  for(let [d,w,f] of [[5,5,'#180b29'],[4,3,edge],[0,2,'#fff5b4'],[0,0,fill]]){
    let xx=0;
    for(let c of s){
      glyph[c].forEach((row,i)=>{for(let j=0;j<row.length;j++)if(row[j]==='1'){
        g.fillStyle=f;g.fillRect((xx+j)*size-w,i*size+d-w,size+w*2+.3,size+w*2+.3)
      }});xx+=glyph[c][0].length+1
    }
  }
  g.restore()
}
const chrome=['#171328','#78739a','#f7f6ff','#9393b0','#323050','#171437','#6f648e','#f3eeff','#504976'];
const brass=['#5e1e06','#ff9921','#fff495','#ffdc4c','#ca550a','#782203','#ffc02e','#fffbbe','#b75307'];
function bulb(x,y,r,on,c){
  oval(x,y+1,r+2,r+2,'#130d23','#ffffff44',1);
  if(on)glow(c,r*2);
  oval(x,y,r,r,on?c:'#875478');glow('transparent',0);
  oval(x,y-r*.16,r*.68,r*.66,on?'#ffffdd':'#b7898c');
  oval(x-r*.25,y-r*.44,r*.29,r*.22,'#fff9')
}
// The three dies have different relief angles, but share the same light source.
function metalCoin(i,stamp=0){
  const [amber,cream,gold,bronze]=[
    ['#ef8410','#fff6b8','#ffce46','#9d3c09'],
    ['#ffa726','#ffffdc','#ffe87c','#b05c12'],
    ['#e76a0e','#ffe79a','#ffb632','#902d0c']
  ][i];
  return sprite(124,116,()=>{
    g.translate(62,48);
    oval(1,18,59,42,'#210c2490');
    oval(0,14,56,40,gx(-55,110,bronze,amber,cream,amber,bronze,'#703017',gold,bronze),'#47162a',4);
    for(let j=1;j<24;j++){
      const t=pi*j/24,x=54*Math.cos(t),y=38*Math.sin(t);
      rect(x-1.6,y,3.2,12,0,'#5e190c99');
      rect(x+1.6,y,1.8,11,0,'#fff6b28a')
    }
    oval(0,0,55,39,grad(-42,-36,38,32,gold,cream,amber,bronze,gold,cream,amber),gold,2);
    oval(0,0,46,32,gy(-32,64,bronze,amber,cream),'#863000',2);
    oval(0,2,42,29,grad(-30,-25,19,30,amber,gold,gold,amber));
    g.save();g.scale(1,.72);
    if(stamp===2){
      poly([0,-31,28,0,0,35,-28,0],cream);
      poly([0,-35,28,-4,0,31,-28,-4],'#61220d')
    }else{
      if(!stamp)g.rotate([0,.31,-.23][i]);
      star(0,4,33,cream);
      star(0,-1,33,stamp?'#61220d':bronze);
      if(!stamp){
        // Alternating faces of a raised, five-pointed star.
        star(0,0,28,amber);
        for(let j=0;j<5;j++){
          poly([0,0,0,-28,9,-12],j<2?gold:cream);
          g.rotate(2*pi/5)
        }
      }
    }
    g.restore();
    g.beginPath();g.ellipse(0,0,51,36,0,3.54,4.75);g.strokeStyle='#fffde4';g.lineWidth=4;g.stroke()
  })
}
function figure(id){
 const rows=['','     y   y   y    /     yo yyy oy    /     yyyyyyyyy    /      ooooooo     /     gggggggg     /   ggwwgggggggg   /  ggwggggggggggg  /  gwggkkggggkkgg  / gggggkkggggkkggg / gggggkkggggkkggg / gggppgggkkgggppg /gGggggggggggggggGg/gGGggggggggggggGGg/ GGGGGGGGGGGGGGGG /  GGGG      GGGG  ',
 ' ww           ww  / wpw         wpw  / wppwwwwwwwwwppw  / wwwwwwwwwwwwwww  /wwkkkkkkkkkkkkkww /wkkkcckkkkkcckkkw /wkkckkckkkckkckkw /wkkkkkkkkkkkkkkkw / wwppwwkkkwwppww  /  wwwwwwwwwwwww  w/   bbbbyyybbbb  ww/  wwbbbyyybbbwwww /  wwbbbbbbbbbww   /   bbwwbbbwwbb    /    www   www     ',
 'rr            rr  / rr    rr    rr   / rrr  rrrr  rrr   / RrrrrrrrrrrrrR   /  rrrrrrrrrrrr    / rkkrrrrrrrrkkr   / ryykkrrrrkkyyr   / ryyyykkkkyyyyr   / RrrrkkkkkkrrrR   / RrrrkwkkwkrrrR   /  RRrrrrrrrrRR  r /r  RRRRyyRRRR  rrr/rrrRRRyyyyRRRrr r /  RRRRRRRRRRRRRR  /  RRRR    RRRR    ',
 '       pppp       /     ppwwpppp     /    ppwppppppP    /    pwpppppppP    /    pppppppppP    /    PPPPPPPPPP    /     pwpppppP     /     ppkkpkkP     /     ppkkpkkP     /     pppppppP     /     pppkkkpP     /     pppppppP     /     pppppppP     /  pppppppPpppppp  / ppwwpppPKppwwppP /ppwppppppKpwpppppP/ppppppppPKpppppppP/pppppppPPKppppppPP/ pppppPP  pppppPP /  PPPPP    PPPPP  '][id].split('/');
  const pal={k:'#210d31',g:'#92ff37',G:'#27ba50',w:'#ffffff',y:'#ffed46',o:'#ff8300',p:'#ff80ce',P:'#e82b8c',b:'#5475e6',c:'#14ffe5',r:'#ff4841',R:'#b80940'};
  return sprite(110,120,()=>{
    for(let z of [2,1,0])rows.forEach((s,j)=>[...s].forEach((c,i)=>{
      if(!pal[c])return;
      g.fillStyle=z===2?'#160a32':z===1?mix(pal[c],-.45):pal[c];
      let r=z===2?5:0;
      g.fillRect(10+i*5-r,101+(j-rows.length)*5-r+z*4,5+2*r,5+2*r)
    }))
  })
}

