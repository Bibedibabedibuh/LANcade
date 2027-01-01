// Offline LANcade signs. Address the baked atlas by track and logical slot,
// never by the order in which the player's GPU receives the pages.
const font={
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],
 D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
 G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[31,4,4,4,4,4,31],
 J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
 M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],
 P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],
 S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],
 V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,27,17],X:[17,17,10,4,10,17,17],
 Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],5:[31,16,16,30,1,1,30],
  9:[14,17,17,15,1,2,28],"'":[4,4,8,0,0,0,0]," ":[0,0,0,0,0,0,0],"&":[12,18,20,8,21,18,13]
}
const ink=0x291e22,cream=0xffedb5,gold=0xf9b137,red=0xb72d20,sea=0x126474
function painter(rgba,left,top,w,h,grain){
  const put=(x,y,c)=>{
    x=Math.round(x);y=Math.round(y)
    if(x<0||x>=w||y<0||y>=h)return
    const n=4*((top+y)*256+left+x)
    const dust=(Math.imul(x*73+y*131+x*y,0x45d9f3b)>>>24)/255-.5
    const light=grain*(dust+.21*Math.sin(x*.31+y*.12)+.15*Math.sin(y*2.7))
    for(let i=0;i<3;i++)rgba[n+i]=Math.min(255,Math.max(0,((c>>(16-i*8))&255)+light))
  }
  function rect(x,y,a,b,c){
    for(let j=0;j<b;j++)for(let i=0;i<a;i++)put(x+i,y+j,c)
  }
  function disk(x,y,r,c){
    for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(i*i+j*j<=r*r)put(x+i,y+j,c)
  }
  function stroke(x,y,u,v,r,c){
    const steps=Math.max(1,Math.abs(u-x),Math.abs(v-y))
    for(let j=0;j<=steps;j++)disk(x+(u-x)*j/steps,y+(v-y)*j/steps,r,c)
  }
  function text(word,x,y,width,height,color,shade=ink,slant=0){
    // Round *edges* so thin strokes survive on the smallest 64px signs.
    const cols=word.length*6-1
    const unit=Math.max(1,Math.floor(width/cols))
    const dx=i=>Math.round(x+i*width/cols)
    const dy=i=>Math.round(y+i*height/7)
    for(const offset of shade==null?[0]:[unit,0]){
      for(let j=0;j<7;j++)for(let i=0;i<cols;i++){
        if(font[word[Math.floor(i/6)]][j]&(16>>(i%6))){
          rect(dx(i)+offset+Math.round(slant*(3-j)/6),dy(j)+offset,
            Math.max(1,dx(i+1)-dx(i)),Math.max(1,dy(j+1)-dy(j)),offset?shade:color)
        }
      }
    }
  }
  function frame(bg,edge,rail=2){
    rect(0,0,w,h,bg)
    rect(rail,rail,w-2*rail,h-2*rail,edge)
    rect(rail+1,rail+1,w-2*rail-2,h-2*rail-2,bg)
  }
  function glow(){
    // Bake the spill inside the sign so it cannot bleed into a neighbouring tile.
    const row=256*4
    for(let k=0;k<3;k++){
      const channel=new Uint8Array(w*h)
      for(let y=0;y<h;y++)for(let x=0;x<w;x++)
        channel[x+w*y]=rgba[(top+y)*row+4*(left+x)+k]
      for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
        const i=x+y*w,n=(top+y)*row+4*(left+x)+k
        const spill=channel[i-1]+channel[i+1]+channel[i-w]+channel[i+w]
        rgba[n]=Math.min(255,channel[i]*(y%3===0?.81:.91)+spill*.052)
      }
    }
  }
  return {rect,disk,stroke,text,frame,glow}
}

// Letterpress posters, painted depot walls and wooden roadside signs.
function country(t,id,tile){
  if(t===0){
    for(const [page,slot] of [[56,7],[80,6],[80,14]])if(id===page){
      const {disk,rect,stroke,text}=tile(slot)
      // A brass horseshoe and lightning bolt in the old lodge colours.
      if(id===80&&slot===14)rect(3,3,58,58,0x542a1b)
      disk(31,30,29,ink);disk(31,30,27,0xd18c35);disk(31,30,25,0x822726)
      disk(31,23,15,gold);disk(31,23,10,ink)
      rect(14,6,36,12,0x822726)
      for(const x of [17,44])rect(x-3,14,8,6,cream)
      stroke(34,8,28,21,2,cream);stroke(28,21,35,20,2,cream);stroke(35,20,28,31,2,cream)
      rect(3,34,58,22,ink);rect(5,35,54,19,0x184439)
      text('GALOPP',9,36,45,8,cream);text('BLITZ',13,45,37,8,gold)
    }
    if(id===56){
      const {rect,text}=tile(13)
      rect(9,1,44,33,ink);rect(11,2,40,30,0xc58b3d)
      text('CLAN',15,5,32,9,cream);text('WARS',15,17,32,9,cream)
    }
    if(id===64){
      const {rect,text}=tile(15)
      rect(2,7,60,15,0x5a321d);rect(3,8,58,12,0xb78040)
      text('JUMP PRIX',5,10,54,8,cream)
    }
    if(id===72||id===80){
      const {rect,text}=tile(id===72?12:13)
      const bg=id===72?0x193e73:0xcf8d25
      rect(3,7,58,46,bg)
      text('CABLE',8,14,47,11,cream,ink,3);text('CLASH',8,30,47,12,cream,ink,3)
    }
    if(id===72){
      const {rect,text}=tile(11)
      rect(0,1,62,60,0x6c3823);rect(0,7,61,2,gold);rect(0,53,61,2,gold)
      text('MINI',8,14,46,15,cream,ink,3);text('MOTOCROSS',4,35,54,11,gold)
    }
  }
  if(t===1){
    if(id===72){
      const {frame,text,stroke,disk,rect}=tile(0)
      frame(0x154354,0xe68c47)
      for(let i=0;i<8;i++)stroke(31,31,6+i*7,4,1,0x2d6871)
      disk(32,23,16,0xd86828);disk(32,23,13,cream);disk(32,23,9,red);disk(32,23,5,cream)
      stroke(32,24,51,7,1,ink);stroke(49,9,50,5,1,red)
      rect(4,38,56,20,0xa53020);text('AIM',7,34,23,13,cream,ink,2)
      text('GOTT',25,44,33,12,gold,ink,2)
    }
    if(id===72){
      const {frame,text,disk,rect,stroke}=tile(1)
      frame(0xd99f4f,ink)
      rect(3,3,58,20,red);text('TANK',8,7,46,13,cream)
      disk(33,33,12,cream)
      stroke(28,31,49,22,2,ink);rect(22,28,14,9,0x34423a)
      rect(13,34,34,6,ink);stroke(17,41,43,41,3,ink)
      for(const x of [18,26,34,42])disk(x,41,2,0xac8944)
      text('TANTRUM',6,48,51,10,ink,null)
    }
    if(id===72||id===56||id===57){
      const {frame,text,rect,disk,stroke}=tile(id===72?2:11)
      frame(0xdcbf83,0x5c3726)
      text('SUPER',10,7,43,10,0x982215,cream,3)
      for(let i=0;i<5;i++){
        rect(5+i*4,25+i%2*4,4,4,ink);rect(5+i*4,29-i%2*4,4,4,cream)
      }
      stroke(18,37,51,37,3,ink);rect(21,29,17,8,red);rect(40,32,12,5,red)
      disk(28,24,6,red);rect(28,23,7,3,ink)
      for(const x of [19,47]){disk(x,38,6,ink);disk(x,38,3,cream)}
      rect(3,45,58,15,ink);text("KART '95",7,47,50,10,cream,null,2)
    }
    if(id===56||id===57){
      for(const j of [9,10]){
        const {rect,text}=tile(j)
        rect(5,14,54,41,0xe5ca89)
        text('TOYBOX',8,17,47,10,ink,null)
        text('TNT',14,30,33,16,red,ink)
      }
      const {rect,text}=tile(14)
      rect(7,7,50,14,0x21314a);text('KICKRING',8,10,47,9,cream)
      const badge=tile(12)
      badge.disk(32,31,21,ink);badge.disk(32,31,19,0xbd4826)
      badge.text('POGO',14,21,35,9,cream);badge.text('RUSH',14,33,35,9,gold)
    }
    if(id===64||id===65){
      const {disk,text,rect}=tile(6)
      rect(5,0,59,48,0x522312)
      disk(40,23,21,ink);disk(40,23,19,0xcf6429);disk(40,23,16,gold)
      disk(40,23,13,0x904321);text('J',33,12,13,21,cream)
      rect(1,31,49,29,ink);rect(2,32,47,26,red)
      text('JETONI',5,35,41,9,cream);text('WARS',8,46,34,9,gold)
    }
    if(id===40||id===41){
      const {rect,text}=tile(9)
      rect(9,11,46,17,0x293d66);text('KICKRING',9,14,47,10,cream)
    }
    if(id===48){
      const {rect,text}=tile(5)
      rect(1,6,55,17,0x49271c);text('CLAN WARS',2,9,53,10,0xffcf84)
    }
  }
  if(t===5&&id===40){
    const {rect,text}=tile(14,128)
    rect(0,24,128,29,0x822b0c)
    rect(0,48,128,6,0x72240a)
    text('BRICK',7,27,54,22,0xe7bc84,0x512520)
    text('STORM',67,27,54,22,0xe7bc84,0x512520)
  }
}

function island(id,tile){
  // Keep the outline and posts of the red fish. Its top edge is curved.
  if(id===24||id===25){
    const {rect,text}=tile(0)
    rect(5,15,43,20,0xa72922)
    text('POGO',10,16,34,8,cream);text('RUSH',10,26,34,8,gold)
  }
  if(id===32||id===33){
    const {rect,text,stroke,disk}=tile(2)
    rect(1,1,62,62,0xd3eadd);disk(12,18,6,gold)
    stroke(5,21,59,21,2,sea);stroke(4,4,4,22,1,ink)
    for(let i=0;i<14;i++)rect(6,5+i,1+i,1,i<6?red:0xff8334)
    rect(3,25,58,35,0x126b7b)
    text('MINIGOLF',6,29,51,10,cream,ink,2);text('MAYHEM',7,43,49,12,gold,ink,2)
  }
  if(id===80||id===81){
    const {disk,text,stroke,rect}=tile(1)
    rect(0,0,64,64,0xdac6a0)
    disk(32,32,29,ink);disk(32,32,26,red)
    stroke(32,10,28,21,3,gold);stroke(28,21,36,19,3,gold)
    stroke(36,19,31,26,2,gold)
    text('GALOPP',9,29,45,9,cream);text('BLITZ',15,41,33,9,gold)
    const star=tile(12)
    star.rect(0,0,64,64,0x0b525f)
    for(let i=0;i<8;i++)star.rect(i*8,0,2,64,0x135e68)
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4
      star.stroke(32,18,Math.round(32+14*Math.sin(a)),Math.round(18-14*Math.cos(a)),2,gold)
    }
    star.disk(32,17,7,cream)
    star.text('GALAXY',7,34,49,11,gold);star.text('BRAWL',11,48,41,10,cream)
  }
  if(id===88||id===89){
    const hotel=tile(2)
    hotel.rect(1,21,62,29,0xe2d6c6);hotel.rect(3,43,58,2,red)
    hotel.text('KICKRING',4,26,55,14,0x102e42,null)
    const {rect,disk,text,stroke}=tile(3)
    rect(0,0,64,64,0x9f252d);disk(43,18,13,0xff963a)
    stroke(4,27,60,27,1,gold)
    for(let j=0;j<3;j++)stroke(19+j*6,7,14+j*6,23,1,cream)
    text('JETPACK',6,32,51,10,cream,ink,3);text('JUMBLE',8,45,47,11,gold,ink,3)
  }
}

function tokyo(id,tile){
  // Preserve Japanese place names, small kana sublines and road directions.
  // Align each lightbox to its window bay. Some posts only use 16px of a tile.
  const neon=[
    [0x880e23,0xffdd89],[0x092150,0x83dcff],[0x063e2e,0xbdf820],
    [0xf8b422,0x251324],[0x100e23,0xff3852],[0x481540,0xffa0ea]
  ]
  function light(slot,x,y,w,h,title,palette){
    const {rect,text,frame,glow}=tile(slot,w,x,y,h)
    const [bg,fg]=neon[palette]
    if(palette===4||palette===2)rect(0,0,w,h,bg)
    else frame(bg,fg,1)
    const words=title.split('/')
    const step=(h-4)/words.length
    for(const [j,word] of words.entries()){
      const a=Math.round(2+j*step),b=Math.round(2+(j+1)*step)
      text(word,4,a+2,w-8,b-a-4,fg,null)
    }
    // A row of tube joins breaks up the flatter, larger panels.
    if(h>30)for(let k=5;k<w-2;k+=8)rect(k,h-2,2,1,bg)
    glow()
  }
  function stack(slot,w,title,palette,x=1){
    const {text,frame,glow}=tile(slot,w,x,2,60)
    const [bg,fg]=neon[palette]
    frame(bg,fg,1)
    const dy=53/title.length
    for(let j=0;j<title.length;j++)text(title[j],3,Math.round(4+j*dy),w-6,Math.floor(dy)-1,fg,null)
    glow()
  }
  if(id===16||id===24){
    const k=id===16?11:6
    light(k,2,3,60,19,'PIXEL',0)
    light(k,2,22,60,15,'PLAGUE',4)
    light(k,2,38,60,23,'KICKRING',3)
    if(id===16){
      light(12,2,8,60,26,'PANEL',2);light(12,2,35,60,22,'PANIC',1)
      light(13,1,9,62,22,'JETONI',3);light(13,1,32,62,25,'WARS',0)
    }else{
      light(7,2,41,60,21,'JUMP PRIX',0)
      stack(8,15,'POGO',1);stack(9,18,'RUSH',3)
      stack(11,19,'JETONI',0,2);stack(14,29,'TNT',3,2)
    }
  }
  if(id===32)stack(0,31,'AIM',3,1)
  if(id===48)for(const slot of [10,11]){
    const {rect,text,disk}=tile(slot)
    rect(9,12,48,40,0x881329);rect(10,13,46,2,gold)
    disk(32,43,7,gold);disk(32,43,4,0x4ea2cc)
    text('TOYBOX',12,17,40,8,cream,null);text('TNT',16,27,32,9,gold)
  }
  if(id===64||id===65)light(14,2,1,60,22,'KICKRING',3)
  if(id===72){
    light(8,2,3,60,20,'VECTOR',0);light(8,2,23,60,37,'FALL',3)
    light(9,2,2,60,18,'BRICKSTORM',2)
  }
  if(id===80){
    light(2,7,18,51,23,'CABLE',1);light(3,1,20,61,23,'CLASH',4)
    light(4,2,1,60,19,'AIM GOTT',3);light(5,1,21,61,22,'JETONI',4)
    light(12,2,18,60,20,'CLAN WARS',0)
    stack(13,16,'JUMP',1,21);stack(15,16,'PRIX',2,45)
  }
  if(id===88){
    light(9,2,18,60,20,'PIXEL',0);light(9,2,39,60,22,'PLAGUE',3)
  }
  if(id===96){
    light(1,2,2,60,21,'DAGESTAN',3);light(2,2,10,60,22,'OCTAGON',2)
    stack(3,24,'TNT',3,24)
    light(12,1,9,62,20,'AIM GOTT',2)
    light(13,1,28,62,33,'JUMP PRIX',3)
    light(14,1,5,62,23,'VECTOR',1)
    light(15,1,2,62,59,'TRIGGER/SQUAD',0)
  }
  if(id===104){
    light(0,4,46,56,16,'JUMP PRIX',4)
    light(5,2,3,60,22,'AIM GOTT',3);light(6,2,6,60,38,'GALAXY/BRAWL',4)
    light(7,1,2,62,21,'JETONI',1)
    light(8,1,2,62,25,'CHAOS &',0);light(8,2,27,60,31,'CONQUER',3)
    light(14,2,3,60,21,'CLAN WARS',0)
    light(15,1,10,62,25,'GIB IHM',2);light(15,1,36,62,22,'TAUZIEHEN',0)
  }
  if(id===112||id===113){
    light(0,2,3,60,20,'AIM GOTT',0);light(1,11,2,30,59,'POGO/RUSH',3)
    light(2,2,3,60,20,'AIM GOTT',0);light(3,1,2,62,22,'KICKRING',3)
    light(4,1,5,62,22,'JUMP PRIX',2)
  }
}

export function paintSigns(track,id,rgba){
  function tile(slot,width=64,x=0,y=0,height=64){
    return painter(rgba,(slot%4)*64+x,(slot>>2)*64+y,width,height,
      track===6?14:track===2?24:40)
  }
  if(track===2)island(id,tile)
  else if(track===6)tokyo(id,tile)
  else country(track,id,tile)
}
