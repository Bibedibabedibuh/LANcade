import {paintSteel} from './prop-finish.js'
// Environment layers share the authoritative rectangles. All coordinates here
// are ground coordinates, except the painted floor layout in 56 x 28 design units.
export const sites={
  Bellavista:{sun:0xffe6bc,sky:0xe6e4fe,base:0xe7b08d,wall:3,ground:10,rim:0xe9c687},
  Mercato:{sun:0xffdca2,sky:0xc9f0ff,base:0xe1b999,wall:1,ground:10,rim:0xd9b690},
  Reactor:{sun:0xc1dcff,sky:0x9acfff,base:0x757b94,wall:4,ground:4,rim:0x738a99,metal:true},
  Warehouse:{sun:0xffd3a3,sky:0xc8dafa,base:0x897068,wall:15,ground:7,rim:0xd3a995,metal:true},
  Freight:{sun:0xffca94,sky:0xe2e1ff,base:0x947e79,wall:4,ground:7,rim:0xa0948c,metal:true},
  'Lost Temple':{sun:0xfff1bd,sky:0xc2ece4,base:0x99a467,wall:8,ground:8,rim:0x9aab78},
  Airlift:{sun:0xfff3e8,sky:0xc2e4ff,base:0x8c939a,wall:4,ground:7,rim:0x98a5b7,metal:true},
  Homestead:{sun:0xffcb98,sky:0xd2dbfa,base:0xb7b870,wall:15,ground:9,rim:0xc28b6a}
}

export function paintSite(m,c,tile,pool){
  const a=m.W/56,b=m.H/28
  const area=(id,x,y,w,d,k=3)=>tile(id,x*a,y*b,w*a,d*b,k)
  c.save()
  function rect(color,x,y,w,d){c.fillStyle=color;c.fillRect(x*a,y*b,w*a,d*b)}
  function stencil(text,x,y,size,color='#ffebaecc'){
    c.fillStyle=color;c.textAlign='center';c.font='900 '+size+'px Arial';c.fillText(text,x*a,y*b)
  }
  function stripe(x,y,w,d){
    rect('#efb74ac7',x,y,w,d)
    for(let i=0;i<w-.18;i+=.38)rect('#192734',x+i,y,.17,d)
  }
  function stream(x,y,w,h){
    tile(9,x*a,y*b,w*a,h*b,3,true)
    rect('#0d6369dd',x,y,w,h)
    const bank=c.createLinearGradient(x*a,0,(x+w)*a,0)
    for(const [offset,color] of [[0,'#051324d9'],[.16,'#052a4688'],[.6,'#39d8be33'],[.9,'#0c354949'],[1,'#0b1720df']])
      bank.addColorStop(offset,color)
    rect(bank,x,y,w,h)
    for(let j=0;j<h*15;j++)rect('#87e8de45',x+(j*.653%1)*(w-.51),y+j/15,.12+(j%8)*.055,.029)
    for(let i=0;i<h*7;i++){
      const u=x+.12+(i*.728%1)*(w-.57)
      rect('#7cb4a43c',u,i/7,.2+(i%4)*.06,.08)
    }
    for(const s of [0,w-.12])rect('#c6e8dfb0',x+s,y,.12,h)
  }
  function deck(x,y,w,d){
    area(13,x,y,w,d)
    for(let j=0;j<w-.15;j+=.245){
      rect('#382516',x+j,y,.032,d)
      rect('#fce4b840',x+j+.035,y,.036,d)
      for(const v of [y+.12,y+d-.17])rect('#a68a62',x+j+.105,v,.058,.068)
    }
  }
  switch(m.name){
    case 'Bellavista':
      area(1,38,1,16,7,3);area(1,39,18,14,8,2.4)
      for(const y of [10,17])rect('#edc28480',0,y,56,.19)
      for(const x of [18,31,43])pool(x*a,13*b,6,'#edc16e79')
      stencil('VINO',15,15.9,.85,'#713610bb')
      break
    case 'Mercato':
      stream(26,0,3,28)
      for(const y of [4,13,22])deck(25.9,y,3.2,3.4)
      for(const x of [6,33,45])area(1,x,11,7,6)
      stencil('MERCATO',20,16.9,.9,'#64311aee')
      break
    case 'Reactor':
      area(5,9,12.5,30,3,2.1)
      for(const x of [22,36])area(5,x,0,2.7,28,2.1)
      rect('#0e203c55',0,0,56,28)
      for(const y of [2.4,11.9,15.9,25.3])stripe(5,y,45,.21)
      for(const y of [7,21]){
        const site=m.targets?.[y===7?0:1]
        pool(site?.x??43*a,site?.y??y*b,7,'#5cf5ff88')
        stencil('CORE 0'+(y===7?1:2),28,y+1.6,.79)
      }
      break
    case 'Freight':
      for(const y of [5,10,15,20,25]){
        rect('#241e1ec2',0,y-1.11,56,2.22)
        for(let x=0;x<56;x+=.49)rect('#896146',x,y-.97,.21,1.94)
        for(const s of [-1,1]){
          rect('#191919',0,y+s*.61,56,.16)
          rect('#bcb7ae',0,y+s*.61,56,.076)
          rect('#edb948aa',0,y+s*1.41,56,.06)
        }
        stencil('0'+y/5,3,y-1.52,1.04)
      }
      break
    case 'Warehouse':
      area(4,22,2,28,24,4)
      rect('#261c193b',22,2,28,24)
      for(const y of [5,12,16,23])stripe(23,y,26,.17)
      for(const y of [6,14,22]){
        stencil('DOCK '+(y+2)/8,13,y,.96)
        pool(29*a,y*b,5,'#ffb547ad')
        pool(43*a,y*b,6,'#74cefb9c')
      }
      break
    case 'Airlift':
      for(const y of [6,22]){
        rect('#eeb53f',0,y,56,.09)
        for(let j=0;j<56;j+=2)rect('#fff8eacc',j,y+.31,1,.15)
        stencil(y===6?'GATE 03':'GATE 04',26,y-1,1.1)
      }
      for(const s of [-1,1]){
        c.fillStyle='#cee0e6';c.beginPath()
        for(const [x,y] of [[36,4],[32,13],[35,13],[42,4]])c.lineTo(x*a,(14+y*s)*b)
        c.fill();rect('#e67537',32,14+s*13,3,.32)
      }
      area(14,23,8,28,12)
      area(12,24,9,26,10)
      rect('#53647dda',23,13,28,2)
      for(const y of [13,15])rect('#d7ebff',24,y,26,.061)
      for(const x of [26,31,36,41,46]){
        stencil('›',x,14.24,.95,'#cbf3ff')
        for(const y of [12.93,15.07])for(let t=0;t<4;t++)rect('#a9eaff',x+t*.87,y,.16,.069)
      }
      stencil('EXIT',33.5,9.78,.74,'#b4ffbd')
      stencil('EXIT',38.5,18.85,.74,'#b4ffbd')
      break
    case 'Lost Temple':
      for(const x of [18.5,35]){
        stream(x,0,2.5,28)
        for(const y of [3,8.5,13,18,23])deck(x-.15,y,2.8,2.4)
      }
      for(const y of [6,22]){
        area(10,42,y-3,6,6)
        pool(45*a,y*b,5,'#c9dd5894')
      }
      break
    case 'Homestead':
      area(2,0,12,34,4,4);area(2,26,4,7,20)
      area(13,33,4,18,21)
      for(const y of [6,18]){
        area(1,36,y,13,4)
        pool(42*a,y*b,7,'#ffba5391')
      }
      for(const y of [6.9,18.4]){
        rect('#6b231acc',42,y,6,2.4)
        for(const t of [.09,.29,1.99,2.23])rect('#f4bf66ba',42.12,y+t,5.75,.058)
        for(let x=42.4;x<47.9;x+=.52)rect('#efb35477',x,y+1,.2,.29)
      }
      for(const x of [33.3,34.4,35.5])rect('#fcdd8c75',x,5,.078,19)
      break
  }
  // Scuffs concentrate near the foot of walls, clear of the main paths.
  for(const [x,y,w,d] of m.beams){
    for(let i=0;i<36;i++){
      c.fillStyle=i%3?'#1a13132e':'#f1d8a443'
      c.fillRect(x+Math.sin(i*7.7)*w*.51,y+d/2+Math.cos(i*44)*.37,.045+i%4*.048,.045)
    }
  }
  c.restore()
}

export function buildSite(m,kit){
  const {box,cyl,line,decal,vehicle,plant,light,tileRoof,hoop}=kit
  const a=m.W/56,b=m.H/28,theme=sites[m.name]
  const coal=0x202c38,rust=0xb45531,steel=0x8294a0,cream=0xfff1d0,amber=0xffb539
  const sides=[-1,1],blues=[0x3f849b,0x53885f,0xbd5038,0xe29b38]
  function lamp(x,y,z,color=0xaff3ff){
    box(x,y,z,1.45,.17,.13,coal)
    box(x,y+.06,z+.075,1.29,.13,.09,color,-3)
    decal(x,y+.55,z+1,3.21,1.3,-5,color)
  }
  function tree(x,y,z,italian=false){
    cyl(x,y,z,.27,.27,2.2,0xa27d4c,13)
    if(italian){
      for(let j=0;j<7;j++){
        const w=1.27-j*.143
        cyl(x,y,z+.7+j*.52,w,w,.67,j%2?0x395b24:0x476d37,9)
      }
    }else{
      decal(x,y,z+2,3.15,3.15,18)
      decal(x+.12,y-.1,z+2.35,2.49,2.35,18,0xc3eb85)
      for(let j=0;j<8;j++)cyl(x+.67*Math.cos(j),y+.63*Math.sin(j),z+2.45,.13,.13,.16,j%3?0xc74e23:amber)
    }
  }
  function grille(x,y,z,w,d){
    box(x,y,z,w,d,.38,steel,4)
    box(x,y,z+.386,w*.88,d*.89,.043,0x829198,'shutter')
    for(const s of sides)box(x+s*w*.46,y,z+.388,.038,d*.94,.061,coal)
  }
  function cottage(x,y,w,d,i){
    const h=2.1+(i%3)*.51,Y=y+d/2,shutter=blues[i%4]
    const tint=[0xffd2a3,0xeaa994,0xf5ebca,0xecbf76][i%4]
    box(x,y,0,w,d,h,tint,3)
    box(x,y,0,w+.09,d+.09,.38,cream,10)
    for(let j=.98;j<w-.47;j+=2.34){
      const X=x-w/2+j
      box(X,Y,h-1.85,.89,.08,1.32,coal)
      for(const s of sides)box(X+s*.58,Y+.045,h-1.86,.31,.14,1.37,shutter,'shutter')
      box(X,Y+.09,h-1.91,1.51,.23,.11,cream)
      if(j<2&&w>2)plant(X,Y+.14,h-1.86)
    }
    // Ridge caps and two overlapping slopes of terracotta tiles.
    const n=Math.max(2,Math.ceil(d/.58))
    for(let j=0;j<n;j++){
      const dz=Math.min(j,n-1-j)*.16
      box(x,y-d/2+(j+.5)*d/n,h,w+.23,d/n+.035,dz+.13,(i+j)%3?0xe5a888:0xd08b67,tileRoof)
      box(x,y-d/2+(j+1)*d/n,h+dz+.08,w+.24,.055,.06,0x98442b)
    }
    const ridge=h+.16*Math.floor((n-1)/2)+.13
    box(x,y,ridge,w+.22,.19,.15,0xe49d73)
    for(let edge=.42;edge<w;edge+=.6)box(x+edge-w/2,y,ridge,.043,.205,.157,0x964626)
    if(w>3&&d>2){
      for(const s of sides){
        box(x+s*(w/2-.14),Y,.02,.26,.21,h,cream,10)
        box(x+s*(w/2-.14),Y,.05,.33,.31,.23,cream,10)
      }
      const stack=x+w*.28
      box(stack,y,h,.57,.53,ridge-h+.78,cream,15)
      box(stack,y,ridge+.78,.73,.68,.13,rust,'sheet')
      for(const s of sides){
        cyl(stack+s*.16,y,ridge+.91,.26,.26,.21,0xbb6a43)
        cyl(stack+s*.16,y,ridge+1.12,.17,.17,.012,coal)
      }
    }
  }
  function stall(x,y,w,d,i){
    const bands=Math.ceil(w/.46),h=1.88
    box(x,y,0,w,d,.83,cream,13)
    for(const s of sides)for(const t of sides)box(x+s*(w/2-.08),y+t*(d/2-.08),0,.13,.13,h,coal)
    for(let j=0;j<bands;j++){
      const X=x-w/2+w*(j+.5)/bands,color=j%2?cream:[0xec4223,0x299e76,0xe6af37][i%3]
      box(X,y-.23,h,w/bands,d-.4,.13,color,'weave')
      box(X,y+d/2-.47,h-.19,w/bands,.09,.26,color,'weave')
      box(X,y+d/2-.47,h-.21,w/bands,.098,.034,0xe6c095)
      for(let t=0;t<2;t++)cyl(X+t*.21-.1,y+d/2-.18,.85,.2,.2,.16,[0xff531e,0x8fbd33,amber][j%3],'citrus')
    }
  }
  function container(x,y,w,d,i){
    const h=1.75+(i%3)*.37,color=blues[i%4]
    box(x,y,0,w,d,h,color,4)
    for(let j=.11;j<w;j+=.31){
      box(x-w/2+j,y,.12,.064,d+.044,h-.15,color,'sheet')
      box(x-w/2+j,y,h,.07,d-.13,.041,color,'sheet')
    }
    for(const s of sides){
      box(x+s*(w/2-.08),y,0,.15,d+.09,h+.08,coal)
      for(const t of sides)box(x+s*w/2,y+t*d*.26,.15,.07,.07,h-.23,steel)
    }
    box(x+w*.28,y+d/2+.03,h*.5,.62,.03,.35,cream,'freight')
    box(x,y,h+.046,Math.min(1.46,w*.7),.76,.024,cream,'freight')
    box(x,y,.03,w+.08,d+.08,.13,coal)
  }
  function train(x,y,w,d,i){
    if(w<d)return container(x,y,w,d,i)
    const tank=i%3===1
    box(x,y,.28,w,d,.39,coal,5)
    for(const s of sides){
      for(let j=0;j<4;j++)box(x+s*(w*.5-.38),y+d*.5,.34+j*.32,.54,.11,.061,steel)
      box(x+s*(w*.5-.73),y+d*.5,.23,.069,.13,1.68,amber)
    }
    for(const s of sides)for(const t of sides){
      box(x+s*(w/2-.62),y+t*d*.45,.04,1.22,.29,.45,coal)
      box(x+s*(w/2-.13),y+t*d*.27,.8,.15,.15,1.55,amber)
    }
    if(tank){
      const r=Math.min(d*.45,1.28),z=.64+r
      line(x-w*.47,y,z,x+w*.47,y,z,2*r,0xdedbc8,paintSteel)
      for(const f of [-.38,-.22,.22,.38])line(x+w*f,y,z,x+w*f+.12,y,z,2*r+.1,coal,'sheet')
      box(x,y,z+r-.07,1.55,1.42,.155,steel,5)
      cyl(x,y,z+r+.09,.88,.88,.18,rust,'sheet')
      hoop(x,y,z+r+.28,.72,cream)
      box(x,y,z+r+.29,.45,.095,.075,coal)
      for(const s of sides){
        line(x-.75,y+s*.68,z+r+.32,x+.75,y+s*.68,z+r+.32,.049,amber)
        for(const t of sides)cyl(x+t*.71,y+s*.68,z+r+.09,.056,.056,.23,amber)
      }
      for(let j=0;j<6;j++)box(x,y+d/2,.67+j*.25,.57,.19,.056,amber)
    }else{
      box(x,y,.65,w-.44,d-.11,1.63,i%2?0xb65338:0x578297,'sheet')
      for(let j=.29;j<w-.1;j+=.63)box(x-w/2+j,y,.66,.085,d,1.7,coal)
      box(x,y,2.31,w-.29,d,.12,0xb6b9b8,4)
      for(const s of sides)grille(x+s*w*.24,y,2.44,1,.73)
    }
  }

  function reactor(x,y,w,d,i){
    if(w>=3&&d>=3){
      const size=Math.min(w,d)*.89,h=2.1+(i%2)*.72
      box(x,y,0,w,d,.38,steel,5)
      cyl(x,y,.38,size,size,h,0xaec4c7,4)
      for(const z of [.53,h-.16,h+.31])cyl(x,y,z,size+.1,size+.1,.125,coal)
      cyl(x,y,h+.45,size*.94,size*.94,.14,0x445462,5)
      cyl(x,y,h+.59,size*.84,size*.84,.034,0x68def8,-3)
      cyl(x,y,h+.624,size*.79,size*.79,.078,0x78838a,'fan')
      for(let j=0;j<12;j++){
        const angle=(j+.5)*Math.PI/6
        const u=x+Math.cos(angle)*size*.443,v=y+Math.sin(angle)*size*.443
        box(u,v,h+.594,size*.035,size*.146,.065,j%3?steel:amber,'sheet',-angle)
      }
      for(let j=0;j<9;j++){
        const t=j*Math.PI*2/9
        const u=x+Math.cos(t)*size*.23,v=y+Math.sin(t)*size*.23
        box(u,v,h+.71,size*.32,size*.089,.05,0xb0bec3,'sheet',-t+.38)
        box(u,v,h+.763,size*.31,size*.018,.015,0xc0d8dd,-1,-t+.46)
      }
      cyl(x,y,h+.784,size*.24,size*.24,.046,amber,'sheet')
      cyl(x,y,h+.83,size*.173,size*.173,.06,coal)
      cyl(x,y,h+.89,size*.12,size*.12,.07,0x8eabb7,4)
      // Thin guard hoops above the impeller, sharing the metal batch.
      for(const diameter of [.45,.718])hoop(x,y,h+.97,size*diameter,coal)
      for(const side of sides)box(x,y,h+.98,size*.83,.059,.054,coal,-1,side*.785)
    }else{
      box(x,y,0,w,d,1.94,0x9ca8af,4)
      box(x,y,.25,w+.07,d+.07,.28,i%2?amber:0x227ca0)
      box(x,y,1.96,w+.06,d+.06,.13,0x596573,5)
      for(const s of sides){
        if(w>d)line(x-w/2,y+s*.23,2.24,x+w/2,y+s*.23,2.24,.27,s>0?rust:steel)
        else line(x+s*.23,y-d/2,2.24,x+s*.23,y+d/2,2.24,.27,s>0?rust:steel)
      }
      lamp(x,y+d/2,1.58)
    }
  }
  function ruin(x,y,w,d,i){
    const high=i%4===0
    for(let n=0;n<5;n++){
      const W=w*(1-.09*n),D=d*(1-.09*n)
      box(x,y,n*.38,W,D,.37,0xe5e5bb,8)
      box(x,y,n*.38+.31,W+.05,D+.05,.062,0x677141,8)
    }
    for(const s of sides){
      const X=x+s*w*.25,Y=y+s*d*.24
      box(X,Y,1.9,.75,.75,high?1.31:.56,cream,8)
      box(X,Y,high?3.21:2.46,.92,.92,.17,0xe1e7a4,8)
      decal(X,Y,high?3.4:2.66,1.19,1.3,18)
    }
    if(i%3===0)plant(x,y,1.91,true)
    else{
      cyl(x,y,1.91,.73,.73,.47,0xb26133,'carving')
      cyl(x,y,2.39,.84,.84,.085,0xbc8a44,'sheet')
      cyl(x,y,2.48,.61,.61,.04,0xff8529,-3)
      for(let j=0;j<3;j++)cyl(x+.13*Math.cos(j*2.51),y+.13*Math.sin(j*2.51),2.52,.17,.17,.073+j*.066,0xffcf5a,-3)
      decal(x,y,2.67,2.3,2.3,-5,0xff9023)
    }
    for(let j=0;j<w;j+=.73)decal(x-w/2+j,y+d/2-.14,.54,.88,.92,18)
  }
  function jet(x,y,w,d,i){
    if(i<5){
      if(i===2)return vehicle(x,y,w,d)
      box(x,y,0,w,d,2.3,0x9aafbf,4)
      box(x,y+d/2,.7,w,.09,1.27,0x335774)
      for(let j=.1;j<w;j+=1.3)box(x-w/2+j,y+d/2,.69,.085,.12,1.42,cream)
      box(x,y,2.3,w+.19,d+.2,.19,0xe5edf2,4)
      grille(x,y,2.5,w*.42,d*.29)
    }else if(i<=10){
      box(x,y,0,w,d,1.64,0xe3eef6,14)
      box(x,y,.48,w+.03,d+.03,.27,0x245880)
      box(x,y,1.64,w+.06,d+.05,.13,0xeff4f4,'sheet')
      for(let j=.46;j<w;j+=.86){
        box(x-w/2+j,y+d/2,.85,.39,.07,.63,0x2d4566)
        box(x-w/2+j,y+d/2+.039,1.31,.31,.05,.14,0x86bfdd)
      }
    }else if(i<=20){
      const n=Math.max(2,Math.round(d/.94))
      for(let j=0;j<n;j++){
        const Y=y-d/2+d*(j+.5)/n
        box(x+w*.09,Y,.52,w*.52,d/n-.16,.083,0x658ac1,'hide')
        box(x+w*.03,Y,.61,.056,d/n-.19,.032,coal)
        box(x+w*.03,Y,.65,.14,.12,.026,steel)
        box(x,Y,.05,w,d/n-.075,.47,0x1e3657)
        box(x-w*.37,Y,.49,w*.22,d/n-.06,1.09,0x507baa,'weave')
        box(x-w*.37,Y,1.59,w*.24,d/n-.23,.095,cream,'weave')
        for(const s of sides){
          box(x-w*.33,Y+s*d/n*.35,1.19,w*.27,.137,.37,0x29466a)
          box(x+w*.2,Y+s*d/n*.29,.59,w*.35,.063,.065,0x355173)
        }
        for(const s of sides)box(x,Y+s*(d/n*.46),.54,w*.82,.067,.24,steel)
      }
    }else{
      const R=d*.43
      box(x,y,0,w,d,.53,steel)
      line(x-w*.45,y,R+.41,x+w*.45,y,R+.41,R*2,0xe1e9ea,'sheet')
      line(x-w*.51,y,R+.41,x-w*.45,y,R+.41,R*1.73,coal)
      line(x+w*.43,y,R+.41,x+w*.47,y,R+.41,R*2+.03,0x3b72a4)
    }
  }
  function hangar(x,y,w,d,i){
    if(i===0||i===2)return container(x,y,w,d,i)
    if(i===1)return vehicle(x,y,w,d)
    if(i===3||i===4||i===11||i===12){
      const levels=3
      for(let j=0;j<levels;j++){
        box(x,y,j*.72,w,d,.13,0xf08532,'sheet')
        const cols=Math.max(1,Math.round(w/.94))
        for(let col=0;col<cols;col++){
          const count=j===2?Math.max(1,Math.round(d/(col%3===0?1.64:1.19))):1
          for(let k=0;k<count;k++){
            const batch=(col*5+k*3+i)%7
            const u=x+w*((col+.5)/cols-.5),v=y+d*((k+.5)/count-.5)
            const tall=j===2&&batch%3===0
            box(u,v,j*.72+.14,w/cols-.047,d/count-.071,tall?.61:.51,
              [0xfff7df,0xe3ccbe,0xbfa990,0xe5e7cc][batch%4],batch===2?'slats':'carton',batch%2?Math.PI:0)
          }
        }
      }
      for(const edge of sides){
        box(x+edge*(w/2-.07),y,2.18,.106,d,.087,steel,'sheet')
        box(x,y+edge*(d/2-.06),2.18,w-.23,.108,.087,amber,'sheet')
      }
      for(const s of sides)for(const t of sides)box(x+s*(w/2-.05),y+t*(d/2-.06),0,.12,.13,2.24,0x355675)
    }else{
      box(x,y,0,w,d,2.37,0xe9b495,15)
      box(x,y,.08,w+.07,d+.07,.45,steel,4)
      // Ribbed roof sheets with flashed seams, perimeter rails and vents.
      box(x,y,2.37,w+.08,d+.08,.16,0x9ca5ad,6)
      const n=Math.max(1,Math.round(w/2.54))
      for(let j=1;j<n;j++)box(x+w*(j/n-.5),y,2.53,.047,d,.048,steel)
      for(const s of sides)box(x,y+s*(d/2-.055),2.52,w,.15,.105,coal)
      if(w>2.62&&d>1.8)for(const side of sides)grille(x+w*.28*side,y,2.54,Math.min(w*.24,1.57),Math.min(d*.47,1.26))
      for(let j=.1;j<w;j+=2.9)box(x-w/2+j,y,.46,.13,d+.097,1.97,steel)
      lamp(x,y+d/2,1.89,i%2?0xffbe61:0xc2eeff)
    }
  }
  function house(x,y,w,d,i){
    if(x<33*a){
      if(i===0||i===1||i===6||i===8||i===9)return cottage(x,y,w,d,i)
      box(x,y,0,w,d,1.03,0x859d64,9)
      for(let j=-1;j<2;j++)tree(x+j*w*.32,y+j*d*.32,1)
    }else{
      box(x,y,0,w,d,1.79,0xffe6bb,13)
      box(x,y,1.79,w+.04,d+.04,.14,0xa78165,13)
      for(const s of sides){
        box(x+s*(w/2-.06),y,1.94,.09,d,.09,0x4e2d22)
        box(x,y+s*(d/2-.06),1.94,w,.09,.09,0x4e2d22)
      }
      if(w>2.3&&d>2.2){
        box(x,y,1.94,Math.min(w,d)*.75,Math.min(w,d)*.75,.026,0xf1dfbc,'slats')
        box(x,y,1.98,.7,.88,.09,0xffffff,'binding',-.31)
        box(x+.47,y-.21,1.976,.44,.65,.02,cream,'invoice',.15)
        plant(x-w*.33,y,2.04)
      }
      for(const s of sides)box(x+s*(w/2-.08),y,.08,.19,d+.06,1.85,0xb7874c,13)
      if(w>2.3){
        lamp(x,y+d/2,1.38,0xffaf4f)
        if(w<6)plant(x+.67,y,1.96)
      }
    }
  }
  if(m.name==='Bellavista'){
    for(const [x,y] of [[45,8],[42,18]]){
      for(let j=0;j<5;j++){
        box(x*a,y*b-j*.24,0,2*a,.24,.065*(j+1),cream,10)
        box(x*a,y*b-j*.24+.117,.065*j,2*a,.02,.032,0x634536)
      }
    }
  }
  if(m.name==='Airlift'){
    for(const x of [28,41,47])for(const y of [9.18,18.85]){
      lamp(x*a,y*b,1.32)
      decal(x*a,y*b,1.4,3.8,2.6,-5,0x72c8ff)
    }
  }
  for(const [i,[x,y,w,d]] of m.beams.slice(0,-m.features.length).entries()){
    if(i>=m.wallCount){
      for(const s of sides){
        const X=x+s*(w/2-.075)
        box(X,y,0,.15,d,1.32,0xc0ad8e,10)
        for(const t of sides)box(X,y+t*(d/2-.19),0,.37,.38,1.76,cream,10)
      }
      continue
    }
    switch(m.name){
      case 'Mercato':
        if([1,3,7,8,14,15].includes(i))stall(x,y,w,d,i)
        else cottage(x,y,w,d,i)
        break
      case 'Bellavista':
        if(i===9){
          box(x,y,0,w,d,.62,cream,10)
          decal(x,y,.65,w,d,19)
          cyl(x,y,.66,.54,.54,1.2,cream,10)
          cyl(x,y,1.87,1.42,1.42,.19,cream,10)
          cyl(x,y,2.065,1.19,1.19,.02,0xffffff,'basin')
          hoop(x,y,2.09,1.31,0xc59a64)
          cyl(x,y,2.09,.29,.29,.16,0x927c52,'sheet')
          cyl(x,y,2.25,.148,.148,.09,0xc4f3fa)
        }else if([2,4,10,14,16].includes(i)){
          box(x,y,0,w,d,.86,0xdcc1a3,10)
          for(const s of sides)tree(x+w*.25*s,y+d*.22*s,.85,true)
        }else cottage(x,y,w,d,i)
        break
      case 'Reactor':reactor(x,y,w,d,i);break
      case 'Freight':train(x,y,w,d,i);break
      case 'Lost Temple':ruin(x,y,w,d,i);break
      case 'Airlift':jet(x,y,w,d,i);break
      case 'Warehouse':hangar(x,y,w,d,i);break
      case 'Homestead':house(x,y,w,d,i);break
    }
  }
  for(const s of sides){
    const x=s<0?-.3:m.W+.3,y=s<0?-.3:m.H+.3
    box(x,m.H/2,0,.6,m.H,1.39,theme.rim,theme.wall)
    box(m.W/2,y,0,m.W+1,.6,1.39,theme.rim,theme.wall)
    for(let j=0;j<m.H+6;j+=7)for(const offset of [4,11]){
      if(theme.metal){
        if(m.name==='Airlift')vehicle(x+s*offset,j,2.9,5.45)
        else container(x+s*offset,j,5.6,6,j%4)
      }else if(m.name==='Lost Temple'||m.name==='Homestead'){
        tree(x+s*offset,j,.12)
        decal(x+s*offset,j+2.9,1.3,6,6,17)
      }else cottage(x+s*offset,j,5.8,5.9,j)
    }
    for(let j=2;j<m.W;j+=6){
      if(theme.metal)container(j,y+s*3,5.8,3,j%3)
      else tree(j,y+s*2,0,m.name==='Bellavista')
    }
  }
  if(m.name==='Warehouse'||m.name==='Reactor'||m.name==='Homestead'){
    for(const y of [6,21])for(const x of [30,45])light(x*a,y*b,m.name==='Reactor'?0x67dcff:0xffa452)
  }
}
