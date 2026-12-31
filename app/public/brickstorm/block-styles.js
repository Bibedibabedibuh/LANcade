const ink='#090e26',white='#ffffff'
function mix(hex,to,k){
  let v='#'
  for(let i=1;i<7;i+=2){
   const a=parseInt(hex.slice(i,i+2),16),b=parseInt(to.slice(i,i+2),16)
   v+=Math.round(a+(b-a)*k).toString(16).padStart(2,'0')
  }
  return v
}
const motif=['','M54 14L25 52H44L37 79L72 37H52L62 14Z','M48 18L56 37L78 39L61 54L66 74L48 62L29 74L35 53L18 39L40 37Z','M48 17L72 48L48 77L24 48Z','M24 28H50L74 48L50 68H24L46 48Z','M48 16L57 34L75 42L62 54L66 72L48 62L30 72L34 54L21 42L39 34Z','M21 66Q16 22 75 20Q75 72 21 66L56 36Z','M48 75L23 51C4 27 35 10 48 32C61 10 92 27 73 51Z']
const expressions=['','M37 60Q48 72 59 60','M36 58H60Q59 72 48 72Q37 72 36 58Z','M39 64H57','M41 62Q48 55 55 62','M38 61Q48 69 60 57','M32 59Q39 69 48 59Q57 69 64 59','M44 61a5 6 0 1 0 10 0a5 6 0 1 0 -10 0']

// Draw each material once per colour in a 96-unit coordinate system.
// Extra shapes reuse a motif but retain their own BRICKSTORM colour.
export function styledTile(g,style,type,base){
  const id=(type-1)%7+1
  g.scale(g.canvas.width/96,g.canvas.height/96)
  const light=k=>mix(base,white,k),dark=k=>mix(base,ink,k)
  const gradient=(x,y,X,Y,...stops)=>{
    const m=g.createLinearGradient(x,y,X,Y)
    stops.forEach((v,i)=>Array.isArray(v)?m.addColorStop(v[0],v[1]):m.addColorStop(i/(stops.length-1),v))
    return m
  }
  const ramp=(...a)=>gradient(0,0,0,96,...a)
  function path(s,col,outline,w=2){
   const p=new Path2D(s)
   if(col){g.fillStyle=col;g.fill(p)}
   if(outline){g.strokeStyle=outline;g.lineWidth=w;g.stroke(p)}
   return p
  }
  function box(x,y,w,h,r,col,outline,sw=2){
   g.beginPath();g.roundRect(x,y,w,h,r)
   if(col){g.fillStyle=col;g.fill()}
   if(outline){g.strokeStyle=outline;g.lineWidth=sw;g.stroke()}
  }
  function dot(x,y,r,col,ry=r){
   g.fillStyle=col;g.beginPath();g.ellipse(x,y,r,ry,0,0,Math.PI*2);g.fill()
  }
  const poly=(a,col,line,w)=>path('M'+a.join(' ')+'Z',col,line,w)
  const shine=(x,y,r)=>{
    g.save();g.translate(x,y);g.scale(r,r)
    path('M0 -1Q.1 -.1 1 0Q.1 .1 0 1Q-.1 .1 -1 0Q-.1 -.1 0 -1',white)
    g.restore()
  }
  const oct=(a,b)=>[a+b,a,96-a-b,a,96-a,a+b,96-a,96-a-b,96-a-b,96-a,a+b,96-a,a,96-a-b,a,a+b]
  g.lineCap='round';g.lineJoin='round'

  // Prisma
  if(style===1){
    const rim=oct(3,19),table=oct(24,12)
    const planes=[light(.88),light(.42),dark(.14),dark(.52),dark(.30),dark(.58),base,light(.64)]
    poly(rim,dark(.5),dark(.76),4)
    for(let i=0;i<16;i+=2){
      const n=(i+2)%16
      const a=[rim[i],rim[i+1]],b=[rim[n],rim[n+1]],d=[table[i],table[i+1]],e=[table[n],table[n+1]]
      poly([...a,...b,...e,...d],planes[i/2])
      poly([...a,...d,...e],i%4?'#ffffff65':'#17004636')
    }
    poly(table,gradient(25,24,61,73,light(.74),base,dark(.19)),light(.72),1.8)
    poly([25,36,36,24,61,24,25,57],'#ffffff3c')
    poly(rim,null,light(.58),2)
    shine(22,16,13);shine(71,73,7)
  }

  // Patchwork
  if(style===2){
    box(3,4,91,90,15,dark(.55))
    box(4,3,87,86,14,gradient(7,6,79,80,light(.26),base,dark(.13)),dark(.35),2)
    for(let i=9;i<=87;i+=4){
      path('M'+i+' 11v70',null,'#2c124725',1.8)
      path('M10 '+i+'h74',null,'#fffada33',1.5)
    }
    g.setLineDash([6,6])
    box(11,10,73,71,9,null,'#fff4d8',3)
    g.setLineDash([])
    for(const [x,y] of [[28,27],[66,27],[28,65],[66,65]]){
      dot(x,y,7,dark(.52));dot(x,y,4,dark(.8))
    }
    for(const thread of ['M28 27Q44 51 66 65','M66 27Q50 42 28 65']){
      path(thread,null,dark(.38),12)
      path(thread,null,'#f9dabb',9)
      path(thread,null,'#fff5de',5)
      g.setLineDash([1,6]);path(thread,null,'#ae725560',7);g.setLineDash([])
    }
  }

  // Kobolde
  if(style===3){
    box(2,3,92,91,19,dark(.55))
    box(4,2,88,84,18,ramp(light(.37),base,dark(.08)),dark(.55),2.7)
    path('M12 21Q12 10 26 10',null,'#ffffff9e',4)
    for(const x of [30,66]){
      dot(x,43,13,white,15)
      if(id===5&&x===66||id===2)path('M'+(x-8)+' 46q8 -13 16 0',null,ink,5)
      else{
        const u=x+(id===3?-4:id===7?4:x<45?2:-2)
        dot(u,44,7.8,ink,10);dot(u-2,40,2.7,white)
      }
      if(id===4)path(x===30?'M16 28L43 35':'M53 35L80 28',null,ink,6)
      if(id===6||id===1||id===5)dot(x<45?18:78,60,7,'#ff738aae',4)
    }
    path(expressions[id],[2,7].includes(id)?ink:null,ink,4.2)
    if(id===2)dot(48,68,6,'#ff7c91',3)
  }

  // Fruchtgummi
  if(style===4){
    box(2,3,92,91,28,ramp(light(.67),base,dark(.57)),dark(.4),2)
    box(6,5,84,82,24,ramp(light(.62),base,dark(.12),light(.4)),light(.45),2)
    const glow=g.createRadialGradient(49,70,0,49,60,44)
    glow.addColorStop(0,light(.76));glow.addColorStop(.8,base+'44');glow.addColorStop(1,base+'00')
    box(9,8,78,79,22,glow)
    path('M12 34Q12 10 34 10H61Q81 10 82 30Q46 25 23 43Q12 50 12 34',ramp('#ffffffd9','#ffffff00','#ffffff00'))
    path('M15 30Q17 15 34 15',null,'#ffffffed',6)
    dot(43,15,3,white);dot(66,62,7,'#ffffff6b');dot(64,60,2,white);dot(57,72,3,'#ffffffb5')
    path('M81 57Q83 77 63 81',null,'#ffffff8e',3)
  }

  // Pop-Art
  if(style===5){
    box(3,3,90,90,9,base,'#090927',6)
    path('M7 64L89 23V80Q89 89 80 89H7Z',dark(.18))
    for(let y=15;y<90;y+=10)for(let x=10+(y%20?4:0);x<90;x+=11)if(x+y>86)dot(x,y,2.7,'#17073573')
    path('M11 41V11H58',null,light(.65),5)
    g.save();g.translate(4,5);path(motif[id],ink,ink,6);g.restore()
    path(motif[id],light(.82),ink,5)
  }
}
