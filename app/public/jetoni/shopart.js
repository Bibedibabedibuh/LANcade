// Jetoni Wars shop: 32 x 32 original pixel artwork, drawn at integer scale.
// Each frame is built once. Callers advance the four frames in their own loop.
function shopSprite(id, frame=0){
  const f=frame&3,key=id+':'+f,cache=shopSprite.cache||(shopSprite.cache=new Map());
  if(cache.has(key))return cache.get(key);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d'),cells=Array(1024).fill(null),rise=[0,1,2,1][f];
  const ink='#170d30',plum='#4a2051',white='#ffffff',pearl='#fff6d5',gold='#ffcc19',
    sun='#fff660',orange='#ff8611',amber='#be4217',wine='#731434',red='#ff2542',
    pink='#ff52ac',violet='#7d77bf',blue='#2664d6',navy='#142866',ice='#d8faff',
    cyan='#38edff',steel='#7799d4',silver='#a7c7ff';
  function dot(x,y,c){if(x>=0&&x<32&&y>=0&&y<32)cells[x+32*y]=c}
  function row(x,y,w,c){for(let i=0;i<w;i++)dot(x+i,y,c)}
  function box(x,y,w,h,c,cut=0){
    for(let i=0;i<h;i++){
      const gap=Math.max(0,cut-Math.min(i,h-i-1));
      row(x+gap,y+i,w-2*gap,c)
    }
  }
  function stamp(x,y,rows,pal){
    rows.split('/').forEach((s,j)=>{for(let i=0;i<s.length;i++)if(pal[s[i]])dot(x+i,y+j,pal[s[i]])})
  }
  function flash(x,y,c,size=2){
    row(x-size,y,size*2+1,c);box(x,y-size,1,size*2+1,c);dot(x,y,white)
  }
  function handle(x,y){
    box(x,y,9,13,ink,2);box(x+1,y+1,8,11,steel,2);
    box(x+1,y+1,7,9,ice,1);box(x+1,y+3,5,7,ink,1);
    box(x+1,y+4,4,5,null,1);row(x+2,y+1,5,white);
    row(x+3,y+11,3,silver);box(x+7,y+3,1,3,white)
  }
  if(id==='beer'){
    handle(20,10);
    box(4,8,18,21,violet,2);box(4,8,18,19,ice,1);
    box(5,9,16,16,amber,1);box(5,9,15,15,orange,1);
    box(6,10,12,14,gold,1);
    for(const x of [6,11,16]){
      box(x,11,4,13,amber,1);box(x,11,3,12,orange,1);
      box(x,11,2,11,gold);box(x,11,1,10,sun);
      box(x,12,1,4,pearl);dot(x,19,white)
    }
    box(4,13,1,10,white);box(21,12,1,12,silver);
    row(6,25,14,silver);row(7,26,10,white);row(9,27,10,steel);
    for(let i=0;i<4;i++){
      const x=8+(i*3)%11,y=22-(i*5+2*f)%10;
      dot(x,y,white);if(i%2===0)dot(x+1,y,pearl)
    }
    const foam=[[3,7,20,5],[4,5,7,7],[8,3,9,8],[14,5,7,6],[18,6,6,6]];
    for(let [x,y,w,h] of foam)box(x,y,w,h,'#faac36',2);
    for(let [x,y,w,h] of foam)box(x,y,w,h-1,pearl,2);
    box(6,6,6,3,white,1);box(10,4,5,4,white,1);
    box(16,6,3,2,white,1);row(19,8,3,white);
    box(7,9,3,5+rise,'#ffecb3',1);box(7,9,2,4+rise,white,1);
    box(16,9,3,4,pearl,1);dot(17,11,white);
    box(24,5-rise,2,2,sun);dot(27,8-rise,white);
    if(f===1)flash(4,10,white);if(f===3)flash(19,24,white)
  }else if(id==='whiskey'){
    // Heavy-bottomed rocks glass with a tilted ice cube on each side.
    for(let y=6;y<29;y++){
      const e=y<8?5:y<14?3:y<21?4:y<27?5:y===27?6:8;
      row(e,y,32-2*e,y<24?steel:violet);
      if(y<26){row(e,y,2,ice);row(30-e,y,2,silver)}
    }
    box(3,5,26,6,ice,2);box(4,6,24,5,navy,2);
    box(5,7,22,6,'#744358',1);row(8,5,13,white);
    box(5,11,22,5,gold,1);box(6,13,20,8,orange);
    box(7,18,18,6,amber,1);row(9,23,14,wine);
    const facets={w:white,c:ice,b:silver,v:steel,d:violet,a:'#ffdd78',o:orange,h:'#fff9ad'};
    stamp(7,8+rise%2,'   wwccc / wwcccbbw/wccbbvvbw/cbbvvvvbd/ bbvvaaad/ bbhaaaad/  haaaoo /  aaoo   ',facets);
    stamp(16,7+Math.floor(f/2),' wwccc   /wccbbccw /cbbvvbbcw/cbvvvbbbw/dvvvaaab /dhaahha  / aaaoo   ',facets);
    row(5,10,2,white);row(25,10,2,white);
    row(7,15,7,sun);row(17,15+f%2,7,sun);dot(15,14,pearl);
    box(8,17,2,4,gold);box(10,19,2,3,orange);
    box(18,16,3,4,'#ffad17',1);box(22,16,2,6,'#e95d12',1);
    row(8,24,16,silver);row(8,25,8,white);row(18,25,6,ice);
    row(9,26,13,steel);row(11,27,11,silver);
    box(4,8,1,6,white);box(5,14,1,4,white);
    flash([24,25,23,22][f],8+rise,white,1+f%2);
    if(f===0||f===2)flash(8,23,pearl,1)
  }else if(id==='coffee'){
    // Porcelain demitasse, saucer, crema and a tiny red heart.
    for(let i=0;i<3;i++){
      const x=8+i*5,y=3+i%2;
      for(let j=0;j<6;j++){
        const q=[0,-1,-1,0,1,1,0,0][(j+2*f+i*3)%8];
        row(x+q,y+j,j===2||j===3?2:1,j<3?silver:ice)
      }
    }
    box(2,23,28,5,steel,2);box(3,23,26,4,ice,1);
    row(7,27,18,silver);row(8,28,16,violet);row(11,25,12,steel);
    handle(21,11);
    for(let y=12;y<=24;y++){
      const e=y<18?0:y<21?1:y<23?2:4;
      row(4+e,y,20-2*e,ink);row(5+e,y,18-2*e,silver);
      row(5+e,y,15-2*e,white);row(6+e,y,12-2*e,pearl)
    }
    row(10,24,8,steel);
    stamp(10,16,' rr rr /rwrprrr/prrrrrr/ prrrp /  prp  /   p   ',{r:red,p:'#c2184b',w:'#ff9092'});
    box(3,10,22,6,ice,2);box(4,11,20,4,'#682235',1);
    row(6,12,16,'#a84822');row(7,13,14,'#713029');
    row(10,12,7,'#ef9542');row(13,13,6,'#d5722b');row(7,15,10,white);
    if(f===1)flash(23,11,white,1)
  }else if(id==='energy'){
    box(8,3,16,26,steel,2);box(7,6,18,20,navy,1);
    box(8,5,16,21,blue,1);box(9,5,13,21,'#00abd6',1);
    box(10,6,9,19,cyan);box(10,7,2,17,'#bdfaff');
    box(8,3,16,3,silver,1);row(9,3,14,ice);row(14,4,6,navy);
    row(9,5,14,white);row(9,26,14,ice);row(10,27,12,silver);
    for(let y=0;y<10;y++){
      const x=8+Math.max(0,14-y*3);
      row(x,9+y,24-x,navy)
    }
    for(let y=0;y<3;y++)row(8,19+y,12-y*3,navy);
    const bolt=['       yyy','      yyy ','     yyy  ','    yyyy  ','   yyyy   ','  yyyy    ',' yyyyyyyyy','yyyyyyyyy ','    yyyy  ','   yyyy   ','   yyy    ','  yyy     ','  yy      ',' y        '];
    for(const b of [1,0])bolt.forEach((s,j)=>{for(let i=0;i<s.length;i++)if(s[i]==='y')box(11+i-b,9+j-b,1+2*b,1+2*b,b?ink:j<7?sun:gold)});
    row(13,15,6,white);box(22,7,1,4,ice);
    flash(26,7+rise*2,cyan,1+f%2);flash(4,22-rise,cyan,2-f%2);
    if(f===2)flash(9,6,white);
    if(f===3)flash(21,24,white,2)
  }else if(id==='shield'){
    // Concentric stepped bevels on a steel tournament escutcheon.
    for(let y=3;y<=29;y++){
      const e=[14,11,8,5,4,4,4,4,4,4,4,4,4,5,5,5,6,6,7,8,9,10,11,12,13,14,15][y-3];
      row(e,y,32-2*e,y<15?white:silver);
      row(16,y,16-e,y<15?silver:violet);
      if(y<6||y>26)continue;
      const cap=Math.max(e+3,y===6?14:y===7?11:y===8?8:7);
      if(cap>=16)continue;
      row(cap,y,32-2*cap,navy);
      const q=cap+1;
      row(q,y,16-q,y<16?'#2292ff':blue);
      row(16,y,16-q,y<16?blue:'#253594');
      if(q<15)dot(q,y,cyan);
      if(q<14)dot(15,y,blue)
    }
    stamp(10,9,'     yy     /     ww     /    wwww    /    wwww    /yyyywwwwyyyy/ ywwwwwwwwy /  ywwwwwwy  /   wwwwww   /  ywwyywwy  /  wyy  yyw  / yy      yy ',{w:sun,y:gold});
    row(14,13,4,white);row(15,12,2,white);
    for(const x of [5,26])dot(x,9,navy);
    flash([8,12,19,24][f],[6,5,5,6][f],white,2);
    if(f===1||f===2)flash(24,19,cyan,1)
  }else if(id==='magnet'){
    // Horseshoe magnet, chrome pole pieces and a jumping electric arc.
    for(let y=6;y<=28;y++){
      const d=Math.max(0,y-21),e=4+[0,0,1,1,2,3,5,7][d];
      row(e,y,32-2*e,wine);
      if(y<27)row(e+1,y,29-2*e,red);
      if(y<21){
        row(11,y,10,ink);row(12,y,8,null);
        dot(10,y,wine);dot(20,y,wine)
      }else if(y<23){
        row(12+(y-21),y,8-2*(y-21),wine);row(13+(y-21),y,6-2*(y-21),ink);
        if(y===21)row(14,y,4,null)
      }
      if(y<25){dot(e+2,y,'#ff9b96');dot(28-e,y,'#ff5491')}
    }
    row(9,25,5,'#ff9783');
    for(const x of [4,20]){
      box(x,5,8,7,ink,1);box(x,5,8,6,steel,1);
      box(x,5,6,5,silver,1);box(x+2,5,2,5,white);row(x+1,5,6,ice);
      row(x+1,9,5,ice)
    }
    const zap=['    x   /   xx   /  xxx   /xxxx xxxx/   xx   /   x    ','  x     /  xx    /xxxxx   /   xxxxx/    x   /        ','      x /     xx /   xxx  /xxxxxxxx/  xx    / xx     ','    x   /   xx   /  xxxx  /xxxx xxx/  xx    /  x     '];
    stamp(12,4,zap[f],{x:cyan});row(14+f%2,7,3,white);
    flash(f%2?27:4,6+rise,white,1+f%2);flash(16,14+rise,cyan,1+f%2)
  }else if(id==='lady'){
    // Hollywood waves, a ruby evening gown, pearl choker and a wink.
    const hair='#a54124',shade='#692031',light='#ffbe30',skin='#ffad81',blush='#ec6771';
    box(5,3,19,23,shade,5);box(3,11,9,15,hair,2);
    box(5,6,12,14,gold,3);box(5,4,16,13,light,4);
    box(17,6,7,17,orange,3);box(20,11,5,14,hair,2);
    box(8,21,6,5,shade,1);box(20,19,6,6,shade,1);
    // Neck, shoulders, neckline.
    box(12,16,7,9,'#cc5852',1);box(14,20,5,5,skin,1);
    box(6,23,19,6,skin,2);row(11,22,9,skin);
    box(6,26,19,3,wine);box(7,25,17,3,red,1);
    row(7,25,3,'#ff8692');row(19,25,3,'#ff8692');
    row(13,25,4,skin);row(14,26,2,skin);
    for(const x of [9,20])box(x,23,2,4,red);
    row(12,21,7,wine);row(13,21,5,pearl);dot(15,22,gold);
    // Face, lit from the left.
    box(9,6,13,12,'#dc6861',3);box(10,7,11,12,skin,2);
    row(12,18,7,skin);row(13,19,5,skin);box(10,9,6,6,'#ffc397');
    row(11,10,3,hair);row(17,10,3,hair);
    row(10,12,4,ink);row(17,12,4,ink);dot(9,11,ink);dot(21,11,ink);
    for(const x of [11,17]){
      if(x===17&&f===1){row(17,12,4,skin);row(17,13,4,ink);dot(21,12,ink);continue}
      row(x,13,3,white);dot(x+1,13,navy);dot(x+1,14,blue)
    }
    row(10,15,2,blush);row(19,15,2,blush);dot(15,14,'#d66655');
    row(14,16,4,wine);row(15,17,2,red);dot(17,16,red);
    box(8,15,2,4,gold,1);box(21,15,2,4,gold,1);dot(8,16,white);dot(22,16,white);
    // Swept fringe, highlights and curling ends.
    stamp(4,3,'      oooooooo  /    ooyyyyyyyyo /   oyywwwwyyyyyo/  oywwyyyyoohhyo/ oywyyyoohh   ho/ oyyyooh      ho/ yyooh          /yyooh           /yyoh            /yoh             ',{o:orange,y:gold,h:hair,w:pearl});
    box(5,11,3,9,gold);box(4,14,2,5,light);box(5,17,1,4,pearl);
    row(5,20,4,gold);row(6,21,4,orange);box(8,19,2,2,hair);
    row(4,22,4,hair);row(4,23,3,gold);row(5,24,3,orange);
    box(22,8,1,6,light);box(23,12,1,6,gold);
    row(22,19,3,gold);row(22,20,2,orange);dot(21,19,pearl);
    const heart=f===0?' p p /pwppp/ ppp /  r  ':' pp pp /pwwpppp/ppppppp/ prrrp /  rrr  /   r   ';
    stamp(f===0?25:24,7-[0,1,3,4][f],heart,{w:white,p:'#ff54aa',r:'#fa2061'});
    if(f===2)flash(5,11,white,1)
  }
  // A single, continuous dark outline keeps silhouettes legible on neon panels.
  for(let i=0;i<1024;i++)if(cells[i]){
    const x=(i%32)*3,y=(i>>5)*3;
    ctx.fillStyle=ink;ctx.fillRect(x-3,y-2,9,10)
  }
  for(let i=0;i<1024;i++)if(cells[i]){
    ctx.fillStyle=cells[i];ctx.fillRect((i%32)*3,(i>>5)*3,3,3)
  }
  cache.set(key,canvas);
  return canvas
}
