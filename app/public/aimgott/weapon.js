// The model lives in camera space. Local +z runs along the slide, +y points down.
// A short pinhole projection keeps the barrel edges aimed at the vanishing point.
function gun(c,kick,locked,weapon) {
  const rifle=weapon!=='pistol'
  const distance=rifle?239:251, offset=rifle?130:122, height=rifle?105:74
  const pitch = kick * (rifle ? .061 : .155), roll = -.068 - kick*.026
  const cp=Math.cos(pitch), sp=Math.sin(pitch), cr=Math.cos(roll), sr=Math.sin(roll)
  const black='#080b10', seam='#0b1017', edge='#98a6ab'
  function point([x,y,z]) {
    const v=(y-28)*cp - z*sp + 28
    const scale=570/(distance+z*cp+(y-28)*sp-kick*12)
    return [(offset+cr*x-sr*v+kick*4)*scale, (height+sr*x+cr*v-kick*3)*scale]
  }
  function finish(fill,stroke,width) {
    if(fill){ c.closePath(); c.fillStyle=fill; c.fill() }
    if(stroke){ c.strokeStyle=stroke; c.lineWidth=width; c.stroke() }
  }
  function poly(points,fill,stroke,width=1) {
    c.beginPath()
    for(const p of points)c.lineTo(...point(p))
    finish(fill,stroke,width)
  }
  const line = (points,color,width=1) => poly(points,null,color,width)
  // Cubic sections for the glove. Each segment is a line end or two controls and an end.
  function curve(start,sections,fill,stroke,width=1) {
    c.beginPath(); c.moveTo(...point(start))
    for (const p of sections) {
      if (p.length===3) c.lineTo(...point(p))
      else c.bezierCurveTo(...point(p.slice(0,3)),...point(p.slice(3,6)),...point(p.slice(6)))
    }
    finish(fill,stroke,width)
  }
  function finishMetal(a,b,...stops) {
    const g=c.createLinearGradient(...point(a),...point(b))
    stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s))
    return g
  }
  function dot(p,r,fill,outline,width=1) {
    c.beginPath()
    c.arc(...point(p),r,0,Math.PI*2)
    finish(fill,outline,width)
  }
  const front=(z,points,...paint)=>poly(points.map(([x,y])=>[x,y,z]),...paint)
  const side=(x,points,...paint)=>poly(points.map(([z,y])=>[x,y,z]),...paint)
  const top=(y,points,...paint)=>poly(points.map(([x,z])=>[x,y,z]),...paint)
  c.lineJoin='round'
  c.lineCap='round'


  if (rifle) {
    const ak=weapon==='ak', scoped=weapon==='awp'
    // Cross sections perpendicular to the bore. Long components share one perspective.
    function tube(z,end,y,r,metal=true,r2=r) {
      const row=(v,a,size)=>[Math.cos(a)*size,y+Math.sin(a)*size,v]
      const tones=metal
        ?['#242c37','#59636a','#7f898d','#525d68','#303744','#232932','#151b22','#0a0c11']
        :['#191e24','#31383e','#424a4e','#373d43','#252931','#151a23','#0f1218','#090b0f']
      for(let i=0;i<8;i++){
        const a=-1.05-i*.42, b=a-.44
        poly([row(z,a,r),row(end,a,r2),row(end,b,r2),row(z,b,r)],tones[i],tones[i],.7)
      }
      const cap=[]
      for(let i=0;i<32;i++)cap.push(row(z,i*Math.PI/16,r))
      poly(cap,finishMetal([-r,y-r,z],[r,y+r,z],'#313841','#13181f','#0e1016'),black,1)
    }
    const sling='#5c6546', green='#343c2c'
    const blackSteel=finishMetal([-20,-17,60],[-20,18,60],'#535b61','#383e47','#192027','#282f36')
    const muzzle=scoped?685:ak?563:526
    tube(300,muzzle,0,scoped?11:8,true,scoped?9:7)
    tube(muzzle-49,muzzle,-1,scoped?14:11,false)
    for(const z of [muzzle-56,muzzle-47,muzzle-41])tube(z,z+5,0,12,true)
    for(let i=0;i<3;i++)line([[-10,-4,muzzle-31+i*10],[-10,4,muzzle-30+i*10]],'#738084',1.8)
    if (!scoped) {
      const b=ak?465:393
      tube(b-12,b+19,0,13,false)
      // Distinct post and triangle silhouettes for the two iron sights.
      if(ak){
        tube(263,b-66,-18,8,false)
        side(-7,[[b-103,-12],[b-81,-26],[b-52,-13],[b-47,5],[b-98,5]],'#222932',black)
        side(-9,[[b-17,-9],[b-5,-40],[b+11,-39],[b+19,5],[b-12,9]],blackSteel,black)
        dot([0,-40,b],10.7,black,'#34414a',3)
        dot([0,-40,b],6.9,'#677077',black,1.3)
      } else {
        side(-6,[[b-41,-6],[b-11,-38],[b+4,-38],[b+9,-4],[b,-5],[b-5,-31],[b-29,-6]],
          '#1f262f',black,1.6)
        side(-6,[[b-34,-4],[b-21,8],[b+7,7],[b+12,-4]],'#1b2029',black,1)
        line([[-6,-7,b-42],[-6,-38,b-11],[-6,-38,b+4]],'#727b7e',1)
        front(b-13,[[-10,-33],[-10,-47],[-6,-43],[-6,-36],[6,-36],[6,-43],[10,-47],[10,-33]],'#272f33',black)
      }
      line([[0,-31,b-15],[0,-43,b-15]],'#0c1118',3)
      dot([0,-42,b-15],1.2,'#ee9353')
    }
    // Fore-end and magazine.
    const tip=ak?338:scoped?398:356
    if(scoped){
      tube(307,410,19,10,false)
      for(let i=0;i<6;i++)tube(326+i*11,331+i*11,19,12,true)
      line([[-24,22,280],[-18,31,348],[-14,32,403]],black,6)
    }
    tube(151,tip,0,24,false)
    const timber=finishMetal([-23,-16,226],[-23,25,226],'#633721','#a56330','#b87840','#713419','#462218')
    const forePaint=ak?timber:scoped?sling:blackSteel
    side(-23,[[159,-7],[tip-12,-9],[tip,0],[tip-12,22],[167,25]],forePaint,black,1.4)
    poly([[-23,-7,159],[-23,-9,tip-12],[-12,-21,tip-17],[-12,-21,159]],
      ak?'#cc8743':scoped?'#727c56':'#656e72',black,.9)
    line([[-23,-7,170],[-23,-9,tip-13]],ak?'#ffbf6a':'#a1a8a1',1)
    if(ak){
      for(let i=0;i<6;i++){
        const y=i*4
        curve([-23,y,180],[[-23,y-5,215,-23,y+5,264,-23,y-1,319]],null,'#31180f52',1.25)
      }
      tube(179,329,-19,10,false)
      side(-15,[[184,-17],[185,-28],[315,-28],[326,-17]],timber,black)
      for(let i=0;i<5;i++){
        const z=196+i*23
        side(-21,[[z,-16],[z+13,-17],[z+12,-12],[z,-12]],black)
      }
    } else {
      for(let z=177;z<tip-34;z+=26) {
        side(-23,[[z,1],[z+17,1],[z+18,7],[z,7]],black,'#646b62',.8)
        if(!scoped)side(-23,[[z,11],[z+16,11],[z+16,17],[z,17]],black)
      }
    }
    side(-15,[[77,13],[156,13],[159,58],[ak?205:184,142],[ak?140:112,146],[92,91]],
      finishMetal([-15,10,106],[-15,100,158],'#121620','#2f353e','#161e27'),black,1.5)
    for(let i=0;i<4;i++){
      const z=92+i*14
      line([[-16,28,z],[-16,63,z+6],[-16,106,z+21]],'#13171d',3)
      line([[-16,28,z+2],[-16,63,z+8],[-16,106,z+23]],'#535962',.7)
    }
    // Supporting hand. Folded fabric between a padded wrist and the lower-left edge.
    const nylon=finishMetal([-39,28,241],[-33,78,194],'#535d60','#1c252e','#11161f','#323943')
    curve([-39,50,279],[
      [-54,53,257,-76,78,213,-142,115,91],[-124,180,52],[-23,144,135],
      [5,87,219,-4,45,272,-16,26,277]
    ],nylon,black,1.6)
    for (let i=0;i<5;i++) {
      const z=230-20*i
      poly([[-58-12*i,57+i*8,z],[-60-12*i,66+i*8,z-13],[-31-10*i,88+i*11,z-5],[-18-10*i,85+i*11,z+3]],'#0b0f1770')
      line([[-57-12*i,59+i*8,z],[-61-12*i,66+i*8,z-13],[-46-12*i,80+i*9,z-7]],'#515760',1)
    }
    curve([-43,46,247],[
      [-37,39,230,-23,34,217,-8,35,219],
      [-1,46,207,6,56,215,10,61,232],
      [-10,86,250,-26,89,255,-50,60,242]
    ],'#141921',black,1.7)
    curve([-48,53,243],[[-42,74,259,-17,82,243,-1,68,227]],null,'#626970',1.25)
    curve([-25,7,253],[
      [-37,22,252,-47,35,253,-45,50,247],
      [-43,58,242,-17,71,239,3,58,244],
      [21,38,258,23,26,284,18,18,298],[-16,18,292]
    ],finishMetal([-40,13,282],[-19,55,248],'#454f58','#262f38','#141922'),black,1.8)
    for(let i=0;i<4;i++){
      const z=281-i*18
      curve([-21,8,z+13],[
        [-31,10,z+10,-35,19,z+4,-31,31,z+3],
        [-27,36,z+2,-12,44,z,-1,40,z-4],
        [2,34,z-17,-21,27,z-15,-22,27,z-10],
        [-27,21,z-8,-21,12,z,-21,8,z+13]
      ],finishMetal([-30,11,z],[-30,36,z],'#495058','#232933','#0c1015'),black,1)
      line([[-28,17,z+5],[-30,23,z+3],[-27,28,z]],'#63686d',1.1)
    }
    curve([-29,36,207],[
      [-35,17,243,-35,7,281,-30,3,304],
      [-26,-3,331,-15,2,323,-20,9,298],
      [-23,13,277,-22,15,244,-20,22,237],
      [-20,28,232,-20,38,227,-25,40,217]
    ],finishMetal([-38,6,290],[-41,28,241],'#494e54','#222933','#0e1016'),black,1.55)
    curve([-31,23,232],[[-35,9,260,-30,7,294,-25,3,314]],null,'#727a81',1.4)
    line([[-40,25,241],[-40,38,239],[-30,52,241]],'#080c10',1.5)
    line([[-30,8,278],[-30,13,271],[-23,17,269]],'#10161e',1.8)
    line([[-32,11,275],[-32,15,265]],'#78818a',.9)
    line([[-26,4,311],[-23,4,316]],'#626970',1.25)
    curve([-26,57,232],[[-19,55,225,-12,52,224,-8,45,230]],null,'#343c46',2)


    // Receiver and stock.
    tube(-191,44,12,23,false)
    const paint=scoped?finishMetal([-21,-11,80],[-21,33,80],'#78825a',sling,green):blackSteel
    side(-22,[[-127,5],[-40,-6],[13,-4],[17,32],[-42,49],[-61,82],[-138,76]],paint,black)
    side(-21,[[-12,-11],[171,-12],[176,27],[106,43],[85,39],[22,27],[-13,26]],paint,black,1.3)
    side(-21,[[87,19],[153,17],[154,35],[96,41]],scoped?green:'#1a2128',black)
    line([[-22,27,-11],[-22,30,62],[-22,42,99],[-22,36,151]],'#6b7374',.9)
    for (const z of [4,35,83,151])dot([-22,16,z],3.7,'#11161b','#6d7274',.95)
    side(-25,[[27,14],[57,8],[66,11],[53,15],[31,19]],'#13171e',black,1.25)
    line([[-25,14,30],[-25,11,53]],'#6f7678',1)
    dot([-25,22,32],1.85,locked?'#ff8b38':'#9e462b')
    tube(-12,181,-5,20,true)
    if(ak){
      side(-15,[[89,-9],[113,-26],[160,-23],[175,-18],[168,1]],'#30353b',black)
      side(-22,[[-6,-9],[156,-11],[156,6],[-8,6]],finishMetal([-20,-11,34],[-20,6,36],'#424749','#252d34','#323840'),black)
      for(let z=25;z<=118;z+=27) {
        line([[-20,-3,z],[-18,-14,z],[-12,-21,z-1],[-4,-25,z],[8,-23,z]],'#111721',3.3)
        line([[-20,-5,z+2],[-18,-13,z+2],[-12,-21,z+2],[-4,-25,z+2]],'#778084',1)
      }
      top(-26,[[-12,116],[11,116],[10,189],[-11,189]],'#5a6369',black,1.4)
      front(116,[[-12,-26],[11,-26],[11,-20],[-12,-20]],'#313940',black)
      side(-12,[[114,-26],[143,-34],[187,-31],[188,-22],[115,-20]],'#2f3942',black)
      top(-34,[[-11,137],[-8,183],[8,183],[11,137]],'#666d70',black)
      line([[0,-34,139],[0,-34,178]],black,2)
      front(132,[[-13,-28],[-13,-36],[-3,-36],[0,-32],[3,-36],[13,-36],[13,-28]],'#232a30',black)
      top(-11,[[-18,-11],[-16,22],[10,22],[12,-12]],'#13181d')
      front(-12,[[-13,-18],[4,-23],[16,-15],[19,6],[9,9],[-18,9],[-20,-5]],'#1c222c',black,1.4)
      front(-13,[[-8,-14],[8,-14],[8,-4],[-8,-4]],'#454e58',black,1.5)
      for(let y=-13;y<-5;y+=3)line([[-6,y,-13],[6,y,-13]],black,1)
    } else {
      // Teeth on the top rail catch alternating highlights as the housing moves.
      const railEnd=scoped?163:348
      top(-26,[[-14,-17],[-14,railEnd],[14,railEnd],[14,-17]],'#171d24',black)
      front(-17,[[-14,-26],[14,-26],[17,-14],[-15,-14]],'#11151b',black)
      side(-14,[[-17,-25],[railEnd,-25],[railEnd,-15],[-17,-17]],'#1c2228',black)
      for(let z=railEnd-6;z>=-15;z-=13) {
        top(-28,[[-15,z],[-15,z+7],[15,z+7],[15,z]],'#616970',black,.85)
        front(z,[[-15,-28],[15,-28],[13,-24],[-14,-24]],'#222d35',black,.65)
        line([[-15,-28,z],[-15,-28,z+7]],'#aeb5b1',1)
      }
      if(!scoped){
        side(-21,[[-13,-14],[169,-14],[169,3],[-13,3]],'#292e36',black)
        line([[-21,-13,-12],[-21,-13,162]],'#7e868a',1)
        side(-23,[[86,-8],[138,-8],[141,-4],[86,-4]],'#11161b',black)
        // Raised rear aperture and ambidextrous latch.
        side(-14,[[-2,-28],[3,-34],[29,-39],[49,-32],[49,-28]],'#3a3f45',black)
        front(-3,[[-14,-27],[-12,-37],[-8,-41],[8,-41],[13,-35],[13,-27]],'#1a2129',black)
        dot([0,-41,1],11,'#181f25','#6a7278',1.8)
        dot([0,-41,1],4,'#59626b',black)
        for(const z of [9,20])dot([-16,-32,z],3,'#10151c','#666b70',.9)
        front(-12,[[-19,-10],[17,-10],[19,0],[11,9],[-16,9]],'#21272e',black)
        front(-17,[[-27,-16],[27,-16],[25,-9],[17,-6],[-18,-6],[-25,-8]],'#2c333b',black,1.5)
        line([[-26,-15,-17],[26,-15,-17]],'#858b8e',1.4)
        for(let i=0;i<5;i++)line([[-24+i*2,-13,-17],[-23+i*2,-9,-17]],black,1)
      } else {
        // Long, coated objective, chunky mounts and knurled elevation turret.
        const center=-60
        tube(174,280,center,31,false,33)
        tube(172,177,center,32,true)
        tube(109,178,center,17,true,31)
        tube(6,140,center,17,false)
        for(const z of [48,118]){
          side(-18,[[z,-27],[z+20,-27],[z+20,-62],[z,-62]],'#22282d',black)
          tube(z,z+21,center,21,true)
          side(-24,[[z,-65],[z+21,-65],[z+21,-55],[z,-55]],'#181e22',black)
          for(const d of [5,14])dot([-25,-60,z+d],3.4,black,'#71777d',1)
        }
        side(-18,[[70,-42],[106,-42],[106,-78],[70,-78]],'#23282f',black)
        side(-20,[[72,-78],[76,-97],[102,-97],[106,-78]],blackSteel,black)
        const crown=[]
        for(let i=0;i<32;i++){
          const a=i*Math.PI/16, x=20*Math.sin(a),z=87-20*Math.cos(a)
          crown.push([x,-97,z])
          if(i<10||i>21){
            line([[x,-97,z],[x,-78,z]],'#222830',7)
            line([[x,-96,z],[x,-88,z]],'#4d555b',1.4)
          }
        }
        top(-97,crown.map(([x,,z])=>[x,z]),'#555c63',black)
        line(crown.slice(25).concat(crown.slice(0,8)).map(([x,,z])=>[x,-85,z]),'#979e9a',1)
        line([[1,-85,66],[1,-80,66]],'#e8993f',2)
        dot([-29,-60,87],21,'#30353a',black,1.6)
        dot([-29,-60,87],14,'#1b2025','#59646b',1.2)
        tube(4,44,center,25,true,17)
        tube(-42,6,center,26,false)
        for(let i=0;i<16;i++){
          const a=-1.05-i*.19
          line([[26*Math.cos(a),center+26*Math.sin(a),-20],[26*Math.cos(a),center+26*Math.sin(a),1]],'#161b20',1.4)
        }
        for(const z of [233,268,277,2,-20,-25,-43]){
          const r=z>200?34:28
          tube(z,z+4,center,r,true)
        }
        const lens=point([0,center,-44])
        const r=Math.hypot(...point([25,center,-44]).map((v,i)=>v-lens[i]))
        const glass=c.createRadialGradient(lens[0]-r*.25,lens[1]-r*.4,0,...lens,r)
        ;['#576d6e','#253949','#13212e','#0f1219','#201c1a'].forEach((col,i)=>glass.addColorStop(i*.25,col))
        dot([0,center,-44],r,glass,'#07090e',4)
        dot([0,center,-44],r*.8,'#060d1750','#7e938c80',1.7)
        c.beginPath();c.arc(...lens,.84*r,3.54,4.96)
        c.strokeStyle='#b9ccae86'; c.lineWidth=2.3;c.stroke()
        c.beginPath();c.arc(...lens,.67*r,3.85,5.25)
        c.strokeStyle='#bcdbff29'; c.lineWidth=r*.11;c.stroke()
        const glint=point([-11,center-11,-44])
        const fade=c.createRadialGradient(...glint,0,...glint,r*.24)
        fade.addColorStop(0,'#aedfd4a8');fade.addColorStop(1,'#a1cece00')
        dot([-11,center-11,-44],r*.24,fade)
      }
    }
    // Stock cheek and smooth tangent into the receiver.
    side(-20,[[-117,-3],[-37,-5],[-10,4],[-1,13],[-21,31],[-76,38]],scoped?green:'#202932',black)
    top(3,[[-21,-86],[-16,-12],[10,-12],[23,-95]],scoped?'#626c4e':'#333940',black)
    line([[-21,4,-78],[-16,4,-14]],'#69747c',1)
    if(scoped){
      front(-13,[[-17,-14],[-11,-20],[14,-18],[19,-11],[17,0],[-13,4]],'#283039',black,1.3)
      dot([1,-7,-13],10,'#12171c','#535b60',2)
    }
    return point([0,0,muzzle])
  }

  // Palm behind the frame. The sleeve follows the lower arm out of the picture.
  curve([-23,50,53],[
    [-21,18,44, -15,20,7, -9,21,-4],
    [13,15,-11, 24,23,-12, 31,38,-21],
    [36,42,-25, 45,50,-37, 52,61,-56],
    [56,100,-108],[-20,116,-95],[-28,99,15],
    [-36,77,30,-32,65,58,-23,50,53]
  ],finishMetal([-17,23,2],[13,50,-34],'#535960','#171e26','#0a0c12','#1c252c'),black,1.8)

  // Matte polymer lower, with a swept trigger guard and rail shoes.
  side(6,[[17,8],[73,10],[76,43],[46,47],[25,71],[16,71]],'#121821',black)
  side(-9,[[34,16],[109,16],[104,42],[93,49],[52,50],[34,42]],'#080c10',black,1.5)
  side(-10,[[45,25],[99,26],[96,39],[90,44],[48,44]],'#273038')
  side(-10,[[50,27],[93,28],[90,40],[52,42]],'#101419')
  side(-12,[[24,12],[188,12],[179,25],[123,27],[103,36],[95,26],[62,21],[40,31],[17,90],[1,89],[1,51]],
    finishMetal([-13,10,40],[-13,39,40],'#0b0e13','#333a40','#171d24'),black,1.2)
  side(-14,[[3,12],[189,12],[186,21],[118,22],[102,28],[17,30],[2,24]],
    finishMetal([-14,14,100],[-14,29,100],'#313941','#161f28','#111419'),black)
  line([[-14,22,182],[-14,23,123],[-14,29,107]],'#56616a',1)
  for(let z=132;z<179;z+=13){
    side(-14,[[z,17],[z+5,17],[z+8,25],[z+3,25]],black)
    line([[-14,19,z],[-14,24,z+2]],'#546069',.85)
  }
  // Index finger and the curled lower fingers. Soft highlights stay above their seams.
  curve([-10,39,89],[
    [-16,36,95,-18,31,86,-16,29,71],
    [-12,25,66,-10,28,63,-7,31,64],[-6,41,71],[-10,39,89]
  ],finishMetal([-14,30,89],[-10,43,82],'#3e4850','#1b2029','#0d0f15'),black,1.1)
  for(let i=2;i>=0;i--){
    const y=49+i*14,z=50-i*6
    curve([-7,y,z+6],[
      [-21,y-6,z+8,-29,y-4,z,-29,y+2,z-9],
      [-30,y+8,z-13,-28,y+15,z-16,-19,y+16,z-10],
      [-10,y+18,z-7,-3,y+9,z+8,-7,y,z+6]
    ],finishMetal([-20,y-3,z],[-21,y+15,z],'#555e65','#202932','#131920','#070a0f'),black,1.5)
    line([[-23,y+2,z+2],[-26,y+4,z-4],[-26,y+5,z-8]],'#68727a',1.25)
    line([[-21,y+3,z+1],[-24,y+6,z-3],[-24,y+7,z-6]],'#151d25',1.3)
  }
  // Thumb along the left side, then the heel of the hand.
  curve([-23,58,33],[
    [-29,54,30,-28,46,26,-25,43,25],
    [-23,32,31,-22,27,51,-19,25,57],
    [-16,20,62,-12,20,58,-14,23,48],
    [-17,24,29,-17,24,24,-14,26,13],
    [-13,25,-2,2,23,-7,11,26,-11],
    [21,29,-13,28,38,-16,33,51,-28],
    [25,75,-43,-8,85,-21,-21,69,11],
    [-23,64,16,-24,61,24,-23,58,33]
  ],finishMetal([-12,24,12],[-20,61,3],'#424d55','#2a323c','#171f28','#090c10'),black,1.45)
  curve([-19,48,32],[
    [-18,34,41,-21,31,56,-17,24,56],
    [-14,22,55,-14,23,43,-17,26,30],
    [-22,30,25,-23,44,21,-19,48,32]
  ],finishMetal([-15,21,52],[-22,36,40],'#68727a','#2e353f','#171c23'))
  curve([-18,27,50],[[-21,30,42,-21,35,31,-21,44,24]],null,'#717a82',1.2)
  curve([-19,43,22],[[-16,35,19,-14,30,8,-11,30,-1]],null,black,1.5)
  curve([-20,52,21],[
    [-14,38,10,-10,33,8,-3,31,-6],
    [7,27,-10,21,33,-16,27,46,-22],
    [17,49,-29,5,50,-11,-4,57,-4],
    [-11,56,1,-17,56,12,-20,52,21]
  ],finishMetal([-12,30,2],[4,53,-21],'#394049','#1d2229','#12171d'),black,1.15)
  curve([-19,51,19],[[-15,45,13,-12,36,5,-4,32,-5]],null,'#59616a',1)
  for(let i=0;i<5;i++){
    line([[-8+i*4,34,-4-i*1.25],[-14+i*4,41,-i*1.25]],'#0a1018',1.55)
  }
  line([[15,33,-14],[21,37,-17],[25,43,-21]],'#49525b',1.1)
  // Elastic cuff, fastener and shooting jacket.
  curve([-22,72,8],[
    [-12,62,7,8,47,-22,33,42,-22],[38,54,-34],
    [13,57,-44,-10,75,-13,-18,86,0]
  ],finishMetal([2,50,-16],[4,67,-20],'#454952','#202831','#11151e'),black,1.6)
  curve([-17,72,2],[[0,62,-8,14,48,-17,32,46,-24]],null,'#616d75',1)
  curve([-24,87,-2],[
    [-19,73,3,-4,70,-20,13,56,-28],
    [24,51,-28,34,46,-27,43,48,-28],
    [83,70,-120],[25,105,-120],[-17,104,-55]
  ],finishMetal([-12,74,-4],[23,73,-59],'#424853','#202733','#141922','#30373d'),black,1.7)
  line([[19,57,-29],[39,51,-31],[49,59,-40]],'#5a656c',1)
  // Back strap, controls and scalloped thumb rest.
  side(-15,[[-4,13],[27,12],[50,15],[53,20],[27,23],[5,26],[-7,21]],'#171b23',black)
  front(-7,[[-14,13],[14,13],[11,22],[5,26],[-7,25],[-14,21]],
    finishMetal([-16,20,-7],[12,20,-7],'#444a54','#0f1219','#20252c'),black,1.3)
  line([[-11,22,-7],[-5,24,-7],[4,24,-7],[8,22,-7]],'#424c54',1.25)
  for(const z of [21,70,102]) {
    dot([-14,18,z],z===21?4:3,'#151921','#54616b',.85)
    dot([-14,18,z],1.2,black)
  }
  side(-17,[[28,16],[57,16],[57,19],[38,20],[34,23],[24,22]],'#33383e',black,1.2)
  line([[-17,17,28],[-17,17,54]],'#81888f',1.35)
  poly([[-15,13,12],[12,12,16],[15,11,-3],[13,16,-7],[-12,16,-7]],'#10151b',black)
  // Recoiling slide. Canted front and rear serrations run over the bevel.
  const s=-kick*20
  const sideShade=finishMetal([-15,-10,66],[-15,12,65],'#555e66','#383f47','#222933','#303842')
  side(-15,[[s,-9],[s+181,-9],[s+192,-4],[s+192,7],[s+180,12],[s,12]],sideShade,black,1.4)
  line([[-15,11,s],[-15,11,s+178]],'#677078',1.1)
  line([[-15,8,s],[-15,8,s+179]],'#151d25',.8)
  for (const [z,n] of [[s+3,8],[s+132,6]]){
    for(let i=0;i<n;i++){
      const v=z+i*5.7
      side(-15,[[v,8],[v+7,-9],[v+10,-9],[v+3,8]],'#161d25')
      line([[-15,7,v+3],[-15,-9,v+10]],'#828a90',.9)
    }
  }
  poly([[-15,-9,s],[-15,-9,s+181],[-12,-11,s+192],[-9,-16,s+184],[-9,-16,s]],
    finishMetal([-15,-8,s],[-15,-8,s+186],'#64727e','#949fa6','#485763','#8d999e'),black,.9)
  top(-16,[[-9,s],[-9,s+184],[-7,s+192],[7,s+192],[10,s+182],[10,s]],
    finishMetal([0,-16,s],[0,-16,s+187],'#2d3742','#68737b','#3d4651','#727c80'),black)
  line([[-9,-16,s],[-9,-16,s+181]],'#abb6bb',1.2)
  line([[10,-16,s],[10,-16,s+181]],'#4e5e67',1)
  top(-16,[[-4,s+13],[-4,s+175],[4,s+175],[4,s+13]],'#272f38')
  line([[0,-16,s+16],[0,-16,s+173]],'#48535e',1)
  top(-16,[[-5,s+62],[-5,s+102],[10,s+102],[10,s+62]],seam)
  top(-16,[[-4,s+64],[-4,s+100],[9,s+100],[9,s+64]],
    finishMetal([-6,-16,82],[10,-16,82],'#4a5056','#c3c4bd','#7a8283','#43454b'))
  // Front sight and rear plate.
  side(-2,[[s+171,-16],[s+172,-23],[s+182,-23],[s+187,-16]],'#343c45',black)
  front(s+171,[[-2,-16],[-2,-23],[2,-23],[2,-16]],black)
  dot([0,-20,s+171],1.95,'#ff8b38')
  front(s,[[-15,-9],[-9,-16],[10,-16],[15,-9],[15,9],[12,12],[-15,12]],
    finishMetal([-15,-11,s],[10,12,s],'#444f5a','#262c35','#13191e'),black,1.5)
  front(s-1,[[-9,-8],[-7,-11],[7,-11],[10,-8],[10,8],[-9,8]],seam,edge,.7)
  front(s-1,[[-7,-8],[6,-8],[8,-6],[8,7],[-7,7]],'#252d37')
  for(let i=0;i<5;i++)line([[-6,i*2.7-5,s-2],[7,i*2.7-5,s-2]],black,1.7)
  dot([12,5,s-1],2.35,locked?'#ef5f23':'#121720','#606975',1)
  side(-12,[[s+4,-22],[s+15,-23],[s+25,-16],[s+4,-15]],'#272f34',black)
  side(4,[[s+4,-22],[s+15,-23],[s+25,-16],[s+4,-15]],'#272f34',black)
  const sight=[[-13,-15],[-12,-22],[-10,-24],[-4,-24],[-3,-18],[3,-18],[4,-24],[10,-24],[12,-22],[13,-15]]
  top(-24,[[-10,s+4],[-10,s+17],[-4,s+17],[-4,s+4]],'#788189',black)
  top(-24,[[4,s+4],[4,s+17],[10,s+17],[10,s+4]],'#788189',black)
  front(s+4,sight,'#13181d',black,1.5)
  for(const sign of [-1,1]) dot([7.5*sign,-20.4,s+3],2.3,'#dedeca')
  return point([0,0,s+190])
}

function flash(c,x,y,kick) {
  const size=54+kick*53
  c.save()
  c.translate(x,y)
  c.globalAlpha*=Math.min(1,(kick-.48)*2.65)
  const heat = c.createRadialGradient(0,0,0,0,0,size)
  heat.addColorStop(0,'#fffcdd')
  heat.addColorStop(.24,'#ffbd3ae0')
  heat.addColorStop(.56,'#ff77163a')
  heat.addColorStop(1,'#ff5e0000')
  c.fillStyle=heat
  c.fillRect(-size,-size,size*2,size*2)
  // The incandescent core fades first, then a few short-lived sparks
  // move away from the muzzle. Both are sampled from the recoil clock.
  const age=1-Math.sqrt(kick)
  c.rotate(kick*.8)
  for(let i=0;i<9;i++){
    c.rotate(2.4)
    const length=(19+(i*29%39))*kick
    c.fillStyle=i%2?'#fffbd9f5':'#ffd877be'
    c.beginPath()
    c.moveTo(-2,-9);c.quadraticCurveTo(13,-3,length,2);c.lineTo(13,5);c.lineTo(0,12)
    c.fill()
    c.fillStyle='#ffda8f'
    c.fillRect(22+i*23%37+age*141,0,2+i%5,1.3)
  }
  c.restore()
}

// Preserve the full projection during a kick. At rest only the sway changes,
// so a single device-resolution layer can move with the mouse.
let still
function idle(c,locked,weapon) {
  const scale=Math.max(.65,Math.min(2.5,c.getTransform().a*1.35))
  if (!still || still.scale!==scale || still.weapon!==weapon || still.locked!==locked) {
    const layer=still?.layer ?? document.createElement('canvas')
    layer.width=Math.ceil(630*scale)
    layer.height=Math.ceil(330*scale)
    const brush=layer.getContext('2d')
    brush.scale(scale,scale)
    brush.translate(10,10)
    gun(brush,0,locked,weapon)
    still={layer,scale,weapon,locked}
  }
  const {layer}=still
  c.drawImage(layer,-10,-10,layer.width/scale,layer.height/scale)
}

export function drawWeapon(c,w,h,t,recoil=0,swayX=0,swayY=0,locked=false,weapon='pistol') {
  const scale=Math.min(h/610,w/700)
  c.save()
  c.translate(w*.5,h-scale*305)
  c.scale(scale,scale)
  c.translate(Math.sin(t*1.6)*1.3-swayX*9,6+Math.cos(t*2.9)*1.1-swayY*6)
  if (recoil>0) {
    const [x,y]=gun(c,recoil,locked,weapon)
    if (!globalThis.LANcadeMotion?.matches&&recoil>.48)flash(c,x,y,recoil)
  } else idle(c,locked,weapon)
  c.restore()
}
