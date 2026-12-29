// Rebuild with node build/galaxy-terrain.cjs. Only the baked maps ship to clients.
const {createCanvas}=require('@napi-rs/canvas')
const {writeFileSync}=require('node:fs')
const path=require('node:path')
const {airfields,crossings,docks,shipRun,bases,layout,mapHeight,stations,fleet}=require('../app/public/galaxy/sites.js')
const W=464,TAU=Math.PI*2
let H
const sat=v=>Math.max(0,Math.min(1,v))
function hash(x,y){
  let n=Math.imul(x,13193)^Math.imul(y,135977)
  n=Math.imul(n^(n>>>13),1274126177)
  return ((n^(n>>>16))>>>0)/4294967296
}
// Landmarks are built into the map once, so no geometry or lighting work
// for the installations is needed during a match.
function landmarks(c,s,{rect,cast,roof,dome,depot,pipe,heights}){
  const round=Math.round
  function line(x,y,u,v,col,w=1){
    const steps=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)))
    for(let i=0;i<=steps;i++)rect(round(x+(u-x)*i/steps),round(y+(v-y)*i/steps),w,w,col)
  }
  function disk(x,y,r,col){
    for(let j=-r;j<=r;j++){
      const n=round(Math.sqrt(r*r-j*j))
      rect(x-n,y+j,n*2+1,1,col)
    }
  }
  function runway(x,y,w,h){
    roof(x,y,w,h,'#353640')
    for(let i=1;i<h-1;i+=17)rect(x+1,y+i,w-2,1,'#0e11194d')
    for(const d of [-1,1])for(let i=0;i<190;i++){
      const a=round(hash(i,y)*h*.72)+13
      rect(x+w/2+d*6+round(hash(i,31)*3),y+a,1,3+i%9,'#100d1617')
    }
    for(const a of [x+4,x+w-5]){
      rect(a,y+3,1,h-7,'#a39476')
      for(let j=8;j<h-5;j+=14)rect(a-1,y+j,3,2,'#d7b26f')
    }
    for(let j=17;j<h-16;j+=14)rect(x+w/2-1,y+j,2,7,'#888884')
    for(let i=8;i<w-6;i+=4)for(const j of [4,h-12])rect(x+i,y+j,2,7,'#aea898')
    for(const dir of [-1,1]){
      for(let j=0;j<4;j++)rect(x+w/2+dir*(5+j*3)-1,y+18,2,10,'#c7beb0')
      for(let j=0;j<6;j++)rect(x+w/2+dir*(3+j),y+h-26+j,2,2,'#d7c89e')
      for(let j=0;j<16;j++)rect(x+w/2+dir*(3+j%3),y+h-63+j*2,1,7,'#1711164a')
    }
  }
  function frigate(x,y,scale){
    const w=scale*12,h=scale*43
    for(let j=-h;j<=h;j++){
      const n=round(w*Math.min(1,.15+(j+h)/h*1.6,.47+(h-j)/h*1.6))
      rect(x-n,y+j,n*2+1,1,'#242630')
      rect(x-n+2,y+j,n*2-2,1,j%12?'#525967':'#313947')
      rect(x+n,y+j,1,1,'#848d96')
    }
    roof(x-w+3,y-h/2|0,w*2-6,h,'#636977')
    for(let i=0;i<scale;i++){
      const a=x-w+6+i*12
      roof(a-3,y-17,8,36,'#333844')
      for(let j=-12;j<=12;j+=5)rect(a-2,y+j,6,2,'#777a84')
    }
    for(const dir of [-1,1]){
      const a=x+dir*round(w*.7)
      pipe(a-3,y,6,h)
      for(let i=0;i<scale;i++)rect(a-2,y+h+i*2,5,2,'#76a3b7')
      dome(x,y+dir*round(h*.61),4+scale,[132,139,145])
      rect(x-1,y+dir*round(h*.61)-7,2,8,'#30343c')
    }
    roof(x-6,y-5,13,11,'#767a85')
    rect(x-5,y-3,11,3,'#292833')
    for(let i=0;i<4;i++)rect(x-5+i*3,y-2,1,1,'#efac54')
  }
  if(s===0||s===8){
    for(const [x,y] of s===0?[[68,401],[245,832]]:stations){
      pipe(x-135,y,270,6)
      for(const d of [-1,1]){
        const a=x+d*104
        for(let i=0;i<4;i++){
          const b=y-58+i*30
          roof(a-27,b,54,27,'#1f2940')
          for(let k=0;k<8;k++)for(let j=0;j<4;j++){
            const u=a-25+k*6,v=b+2+6*j
            const shine=Math.exp(-(((u+v*.54-x-y*.54-d*104)/13)**2))
            const n=round(26+31*shine+hash(u,v)*8)
            rect(u,v,5,5,'rgb('+n+','+(n+12)+','+(n+33)+')')
            rect(u,v,5,1,'#8daed652')
          }
          for(const j of [0,24])rect(a-26,b+j,52,2,'#8d8174')
        }
        pipe(a-3,y-68,6,136)
        roof(x+d*48-11,y-22,22,44,'#545966')
        dome(x+d*48,y,9,[156,151,154])
      }
      frigate(x,y,2)
    }
    if(s===8)for(const [x,y,z] of fleet){
      frigate(x,y,z)
      if(z===3)runway(x-13,y-52,26,132)
    }
  }
  if(s===1){
    for(const [x,y] of airfields){
      rect(x-15,y-4,102,241,'#493531')
      for(const a of [-12,82]){
        rect(x+a,y,2,231,'#281d22')
        for(let k=0;k<230;k+=5)rect(x+a,y+k,1,3,'#9b795e')
      }
      runway(x,y,40,232)
      for(let j=0;j<4;j++){
        const b=y+12+j*52
        rect(x+44,b-2,37,46,'#554944')
        for(let i=1;i<45;i+=11)rect(x+44,b-2+i,37,1,'#322b304e')
        rect(x+31,b+37,40,9,'#35353a')
        for(let i=0;i<30;i+=6)rect(x+33+i,b+41,4,1,'#9e8456')
        for(const a of [46,78]){
          rect(x+a-2,b+42,3,3,'#2a252a')
          rect(x+a,b+42,1,1,'#ffb761')
        }
      }
    }
    for(const y of crossings){
      for(const x of [0,W-32]){
        cast(x,y,32,24,8);roof(x,y,32,24,'#474348')
        rect(x+7,y+12,12,1,'#c7ab79')
      }
    }
  }
  if(s===2){
    for(const [x,y] of docks){
      // A dredged basin is visible between the piers after a ship sinks.
      for(let b=-42;b<112;b++)for(let a=-126-shipRun;a<-12;a++){
        const d=Math.min(a+shipRun+114,b+34,102-b)+Math.sin(a*.12+b*.21)*5+hash(a,b)*6
        if(d<0)continue
        const water=['#0d3744','#0a3443','#0e3946','#113c46'][Math.floor(hash(a,b)*4)]
        rect(x+a,y+b,1,1,d<3?'#437583':d<8?'#245566':water)
      }
      cast(x-16,y-38,99,148,6)
      roof(x-16,y-38,99,148,'#464853')
      for(let j=0;j<7;j++)for(let i=0;i<5;i++){
        const a=x-15+19*i,b=y-36+j*20
        rect(a,b,18,19,hash(a,b)>.6?'#cec2ab17':'#11142220')
        rect(a,b,18,1,'#19172160')
        rect(a,b,1,19,'#14152165')
      }
      for(const a of [-14,76]){
        rect(x+a,y-36,4,140,'#27232d')
        for(let j=-35;j<104;j+=6)rect(x+a+1,y+j,2,4,'#a79167')
      }
      for(let j=0;j<8;j++){
        rect(x-6+j*10,y+47,5,1,'#c7b285')
        rect(x-5+j*10,y+49,3,1,'#1f222945')
      }
      for(let j=0;j<3;j++){
        const b=y-24+j*52
        cast(x-96,b,84,12,4);roof(x-96,b,84,12,'#665c54')
        for(let k=0;k<9;k++){
          const a=x-93+k*9
          rect(a,b+2,2,8,'#37313a')
          rect(a+2,b+2,1,8,'#9a8876')
          if(k%2===0)for(const dy of [-1,9]){
            disk(a,b+dy,2,'#26262b')
            rect(a,b+dy-1,2,2,'#be9c62')
          }
        }
        rect(x-93,b+5,78,2,'#392c27')
        rect(x-93,b+5,78,1,'#99785e')
      }
      depot(x-4,y-15)
      for(let j=0;j<12;j++){
        const a=x-6+j%6*13,b=y+61+Math.floor(j/6)*21
        cast(a,b,11,17,4)
        roof(a,b,11,17,['#974a39','#465d70','#907458','#756862'][Math.floor(hash(a,b)*4)])
        for(let u=2;u<10;u+=2)rect(a+u,b+2,1,12,'#190f1d55')
        rect(a+2,b+13,3,1,'#d4c393')
      }
    }
    for(let j=0;j<7200;j++){
      const x=round(hash(j,10)*463),y=round(hash(j,14)*(H-1))
      if(heights[y*W+x]<.52)rect(x,y,2+j%5,1,'#70bcc11e')
    }
  }
  if(s===3){
    // Recessed service trenches. Carry the pipes between decks, then
    // bridge them with short sections of slotted walkway.
    for(let y=0;y<H;y+=48){
      for(let x=0;x<W;x+=56){
        const k=hash(x,y+47)
        if(k<.34){
          rect(x+7,y+6,44,35,'#171a20')
          rect(x+8,y+7,42,33,'#393b42')
          rect(x+9,y+8,40,31,'#282b32')
          for(let j=0;j<3;j++){
            rect(x+14+j*11,y+11,8,2,'#12151c')
            rect(x+14+j*11,y+13,8,1,'#515359')
          }
          if(k<.18)for(let j=0;j<4;j++)rect(x+13+j*4,y+34,2,2,j===1?'#8f865a':'#55534c')
        }
        if(k>.82)for(let j=0;j<4;j++){
          rect(x+5,y+29+j*3,15,2,'#141921')
          rect(x+5,y+31+j*3,15,1,'#454752')
        }
      }
      for(const x of [63,342]){
        rect(x-6,y,16,48,'#11131a')
        for(let j=0;j<3;j++){
          rect(x-5+j*5,y,4,48,j===1?'#614238':'#353945')
          rect(x-3+j*5,y,1,48,j===1?'#90654d':'#5c6872')
        }
        for(const v of [4,36]){
          rect(x-9,y+v,22,6,'#151921')
          rect(x-8,y+v,20,3,'#454753')
          rect(x-8,y+v,20,1,'#73767c')
        }
      }
      if(y%192===48){
        rect(0,y+7,W,29,'#10121abd')
        rect(0,y+5,W,24,'#484850')
        for(let j=0;j<W;j+=5){
          rect(j,y+8,4,17,'#171b22')
          rect(j,y+8,1,17,'#5e646c')
          if(j%55<25)rect(j,y+26,4,2,'#996e39')
        }
      }
    }
    for(let i=0;i<9;i++){
      const y=360+i*360
      for(const x of [38,411]){
        for(let j=0;j<5;j++)pipe(x+j*7-14,y-126,6,205)
        roof(x-32,y-34,64,69,'#514f50')
        disk(x,y,29,'#1a1920')
        for(let j=0;j<18;j++){
          const a=j*TAU/18
          line(x+8*Math.cos(a+.46),y+8*Math.sin(a+.46),x+25*Math.cos(a),y+25*Math.sin(a),'#777678',2)
        }
        dome(x,y,10,[175,159,129])
      }
      if(i%2===0)runway(164,y-113,44,190)
    }
  }
  if(s===4){
    for(let i=0;i<64;i++){
      let x=round(hash(i,76)*W),y=round(hash(i,88)*H)
      for(let j=0;j<7;j++){
        const u=x+round(33*hash(i,j))-9,v=y+round(hash(j,i)*44)-18
        if(heights[y*W+x]>.44){
          line(x,y+2,u,v+2,'#acc4cc',2)
          line(x,y,u,v,'#324f65',2)
          line(x,y,u,v,'#507386')
          if(j%2)line(u,v,u+7,v-14,'#536c84')
        }
        x=u;y=v
      }
    }
    for(let i=0;i<1400;i++){
      const x=round(hash(i,34)*463),y=round(hash(i,52)*H)
      if(heights[y*W+x]<.37)for(let k=0;k<4;k++)disk(x+k*2,y+(i*k)%5,1+i%4,k?'#7b9ba8':'#597884')
    }
  }
  if(s===5){
    for(const [x,y] of [[100,385],[280,781],[166,1387],[359,2054],[96,2323],[245,2985]]){
      cast(x-52,y-52,105,105,17)
      for(let j=52;j>4;j-=9){
        roof(x-j,y-j,2*j,2*j,'#595d4b')
        for(let k=0;k<j;k+=8)rect(x+k,y+j-7,1,6,'#303733')
      }
      disk(x,y,12,'#25272a');disk(x,y,7,'#78803d')
      for(let k=0;k<20;k++)rect(x-10,y+13+3*k,21,2,'#737361')
      for(let j=0;j<90;j++){
        const a=j*2.4,r=48+j%29
        const u=x+round(Math.cos(a)*r),v=y+round(Math.sin(a)*r),size=3+j%7
        cast(u-size+2,v-size+2,size*2-3,size*2-3,5)
        dome(u,v,size,[37,63,29])
        for(let k=0;k<8;k++){
          const angle=k*2.4+j,d=size*Math.sqrt(k/9)
          dome(u+round(Math.cos(angle)*d),v+round(Math.sin(angle)*d),2+size%3,[47+k*3,78+j%23+k*3,34])
        }
      }
    }
  }
  if(s===6){
    for(let i=0;i<185;i++){
      const x=round(hash(i,68)*W),y=round(hash(i,11)*H),r=5+round(hash(i,53)**4*42)
      for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){
        const grit=noise(x+k,y+j,300)-.5
        const d=Math.hypot(j,k)/r+grit*.16+Math.sin(7*Math.atan2(j,k)+i)*.032
        if(d>1)continue
        const light=(k-j)/(r*1.41),ridge=Math.exp(-(((d-.72)/.18)**2))
        const lip=ridge*(.5+light*Math.tanh((d-.72)*13)*1.3+grit*.52)
        const heat=i%3?0:sat((.56-d)*6)
        const tone=[46,23,25].map((n,b)=>round(n+[96,57,38][b]*lip+[168,57,0][b]*heat+grit*15))
        rect(x+k,y+j,1,1,'rgb('+tone.join(',')+')')
      }
    }
    for(const {x,y,type} of layout(s))if(type==='depot'){
      depot(x-39,y-25)
      pipe(x+29,y+23,6,25)
    }
  }
  if(s===7){
    for(let k=0;k<5;k++){
      for(let y=0;y<H;y+=2){
        const x=round(k*104+57*Math.sin(y*.014+k)+Math.sin(y*.05)*9)
        const r=4+round(2*Math.sin(y*.043+k))
        disk(x-2,y+2,r+2,'#2c1420');disk(x,y,r,'#632339');disk(x+2,y,r-2,'#943346')
        if(y%92===0)for(let v=0;v<8;v++)dome(x+round(15*Math.sin(v*2)),y+round(11*Math.cos(v*2)),4+v,[157,58+v*4,88])
      }
    }
  }
  if(s===9){
    for(let i=0;i<610;i++){
      const x=round(hash(i,17)*W),y=round(hash(i,104)*H),r=round(2+hash(i,78)**5*17)
      if(Math.hypot(x-232,y-177)<110)continue
      dome(x,y,r,[68,57,90])
      disk(x,y+round(r*.3),round(r*.4),'#20192d')
    }
    for(let i=0;i<6;i++)for(let j=0;j<42;j++){
      if(hash(j,i)<.34)continue
      const a=j*TAU/42
      c.save();c.translate(220+133*Math.cos(a),655+i*467+133*Math.sin(a));c.rotate(a)
      roof(-10,-9,20,18,'#483959');rect(-9,-7,3,13,'#84569c')
      rect(2,-7,3,12,'#242234');c.restore()
    }
  }
}
function noise(x,y,period){
  const px=x*period/1440,py=y*period/1440
  const i=Math.floor(px),j=Math.floor(py)
  const a=px-i,b=py-j,y2=j+1
  return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,y2)*(1-a)+hash(i+1,y2)*a)*b
}
// Orthographic globe with a low sun. Compress longitude near the limb,
// project clouds above the surface and scatter blue light along the tangent.
function planet(x,y,edge){
  const nx=(x+470)/813,ny=(y-1050)/813,nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny))
  const sun=-.38*nx-.36*ny+.852*nz
  const daylight=sat((sun+.10)*5),diffuse=Math.sqrt(sat(sun*1.65))
  const u=Math.atan2(nx,nz)*650,v=Math.asin(ny)*700
  const h=noise(u,v,6)*.5+noise(u,v,18)*.24+noise(u,v,55)*.14+noise(u,v,168)*.08+noise(u,v,450)*.04
  const sea=h<.49
  const ground=sea?[10,55,99]:h<.505?[104,111,85]:h<.58?[62,89,61]:[108,99,77]
  const cloud=(a,b)=>{
    const bend=noise(a,b,13)*57
    const mass=noise(a,b+bend,16)*.47+noise(a,b*1.6+bend,38)*.25+
      noise(a,b+bend,93)*.18+noise(a,b,270)*.10
    return sat((mass-.501)*4)
  }
  const mist=cloud(u,v),shade=cloud(u-10,v-7)
  const air=Math.exp(edge/37),rim=Math.exp(edge/3)
  const shine=sea?Math.pow(sat(.56*nx-.07*ny+.825*nz),52)*67:0
  const shelf=sea?sat(1-(.49-h)*30):0
  const ridge=noise(u+35,v,270)-.5
  const city=!sea&&h<.535&&hash(x,y)>.93&&noise(u,v,58)>.58?(1-daylight)*(1-mist):0
  return ground.map((k,b)=>{
    const land=(k*(.75+h*.36+ridge*(sea?.06:.34))+shine+[9,47,31][b]*shelf)*(1-.56*shade)
    const surface=land*(1-mist*.92)+mist*(187+b*9+ridge*55-42*shade)
    return surface*(.055+.12*daylight+.85*diffuse)+[3,9,24][b]+[221,135,49][b]*city+
      ([14,65,136][b]*air+[106,165,166][b]*rim)*(.47+.53*daylight)
  })
}
function landscape(c,s){
  const out=c.createImageData(W,H),elev=new Float32Array(W*H)
  const seed=953*s
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const u=x+seed
    const h=noise(u,y,8)*.45+noise(u,y,20)*.25+noise(u,y,45)*.15+
      noise(u,y,110)*.09+noise(u,y,280)*.04+noise(u,y,600)*.02
    const river=Math.abs(x-226-103*Math.sin(TAU*y/1440*3)-43*Math.cos(TAU*y/1440*6)-32*(noise(x,y,21)-.5))
    elev[y*W+x]=s===1?h*.36+Math.min(1,river/(110+25*Math.sin(y*.027)))*.46:s===2?h*.69+x/W*.21:h
  }
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x,h=elev[i],f=noise(x+seed,y,180)
    const v=hash(x,y)-.5
    const slope=26*(elev[(i+W)%elev.length]-elev[y*W+Math.min(W-1,x+1)])
    const sand=(h-.48)*.7+v*.17+(f-.5)*.11
    // Two scales of relief. Cast light from the upper right, in the same
    // direction as the ships, with ambient occlusion below the ridgelines.
    const near=elev[Math.min(H-1,y+3)*W+Math.max(0,x-3)]-elev[Math.max(0,y-3)*W+Math.min(W-1,x+3)]
    const far=elev[Math.min(H-1,y+11)*W+Math.max(0,x-11)]-elev[Math.max(0,y-11)*W+Math.min(W-1,x+11)]
    const relief=.66+.52*sat(.5+near*4)+.16*sat(.5+far*2)
    let l=1+sand,col
    if(s===0||s===8||s===9){
      const edge=Math.hypot(x+470,y-1050)-813
      const nebula=[s===8?47:26,26,s===9?78:55]
      col=nebula;l=.16+Math.pow(h,3)*2.1
      const dust=Math.max(0,1-Math.abs(h-.62+f*.08)*10)**2
      const filament=noise(x+f*10,y+65*h,72)
      col=col.map((k,b)=>k+(s===8?[53,21,34]:[23,32,63])[b]*dust*filament)
      if(s===0&&edge<0){
        col=planet(x,y,edge)
        l=1
      }else if(s===0){
        col=col.map((k,b)=>k*l+[89,153,220][b]*Math.exp(-edge/3)+[7,29,77][b]*Math.exp(-edge/15))
        l=1
      }
      if(s===9){
        const dx=x-232,dy=y-177
        const d=Math.hypot(dx,dy)
        const angle=Math.atan2(dy,dx)
        const arcs=Math.sin(6*angle+d*.14+noise(x,y,48)*6)
        const ring=Math.exp(-Math.abs(d-82)*.15)*(1.08+arcs*.32)
        l=d<80?.09:l+ring*3+Math.exp(-Math.abs(dy+dx*.32)/12)*h*3+Math.exp(-d/240)*(1+arcs*.7)
      }
    }else if(s===1||s===2||s===4||s===5){
      const sea=[0,.284,.529,0,.39,.33][s],ridge=sea+(s===1?.208:.113)
      const delta=h-ridge
      if(h<sea){
        // Broad submerged shelves, then a narrow belt of broken surf.
        const depth=sea-h,ripple=noise(x+seed,y*4+9*f,120)
        const shelf=Math.round(sat(1-depth*8)*7)/7
        const foam=sat(1-Math.abs(depth-.005-.006*f)*105)*sat(2*ripple-.42)
        col=s===4?[23,55,77]:[5,58,77]
        col=col.map((k,b)=>k+[18,57,55][b]*shelf+[75,79,73][b]*foam)
        l=.81+v*.12+f*.065+ripple*.13+sat((hash(x+42,y)-.967)*28)*.36
        const crest=noise(x+12*f,y*5+13*f,165)
        l+=sat((crest-.68)*6)*(.08+.17*shelf)+foam*.12
      }else{
        col=s===4?[129,148,160]:s===5?[57,70,34]:s===2?[109,73,61]:[122,70,59]
        const scrub=noise(x,y,32)*.68+f*.21+v*.29
        if(s!==4&&scrub>.676)col=s===5?[69,85,40]:[66,63,32]
        // Flute the rock faces along the local downhill vector. The grooves
        // broaden near the foot of the escarpment and die out on the plateau.
        const band=delta+(f-.5)*.021
        const wall=Math.exp(-((band/.044)**2)),lip=Math.exp(-(((band-.045)/.019)**2))
        const bank=Math.exp((sea-h)*54),light=sat(.5+near*7+slope*.29)
        const grooves=noise(x+seed+band*51,y+band*68,250)
        l=(.91+v*.135+f*.08+sat(delta*6)*.09)*(.5+.5*relief)
        l*=1+wall*(-.57+light*.54+.87*(grooves-.5))+lip*(.06+.21*light)
        l*=1+bank*(light*.65-.36)
        // Erosion terraces break up smooth gradients on exposed slopes.
        const step=(h*57+grooves*.6)%1
        l*=1+(wall+.55*lip)*(step<.22?-.23:step>.79?.17:0)+near*(s===4?.42:.76)
        if(s!==4)col=col.map((k,b)=>k+[17,14,12][b]*lip*(.4+grooves))
      }
    }else if(s===3){
      col=[45,47,54];l=.8+sand
      if(x%56<2||y%48<2)l*=.5
      if(x%56===2||y%48===2)l*=1.24
      const u=x%56,vv=y%48,k=hash(x/56|0,y/48|0)
      l*=.87+.28*k
      if(u===54||vv===46)l*=.62
      if(u===4&&vv>9&&vv<40)l*=1.33
      if((u===5||u===52)&&(vv===5||vv===44))l*=1.9
      if(k<.24&&u>9&&u<48&&vv>7&&vv<41)l*=vv%4===0?.34:vv%4===1?1.4:.75
      if(k>.76&&u>30&&u<51&&vv>6&&vv<13)l*=u%5<3?.52:1.55
    }else{
      const vein=Math.abs(h-.48)
      col=s===6?[93,37,21]:[85,31,46]
      l=.55+sand+sat(.5+slope)*.32
      l*=relief
      if(s===6&&vein>.055)l*=.78+.4*sat((f-.25)*2)
      if(s===7)l*=.89+.15*Math.sin(h*82+f*3)
      if(vein<.04){
        const a=sat(1-vein*25)
        col=col.map((k,b)=>k+(s===6?[105,64,23]:[53,30,39])[b]*a)
        l+=a*(s===6?.21:.38)
      }
    }
    for(let b=0;b<3;b++)out.data[i*4+b]=Math.round(col[b]*l/3)*3
    out.data[i*4+3]=255
  }
  c.putImageData(out,0,0)
  return elev
}
function infrastructure(c,s,heights){
  const rect=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(x,y,w,h)}
  function cast(x,y,w,h,d){
    c.fillStyle='#0807126e'
    c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y+h);c.lineTo(x+w-d,y+h+d)
    c.lineTo(x-d,y+h+d);c.lineTo(x-d,y+d);c.fill()
  }
  function roof(x,y,w,h,col){
    rect(x-1,y-1,w+2,h+2,'#191a23')
    rect(x,y,w,h,'#343541')
    rect(x+1,y,w-1,h-2,col)
    if(w>=12&&h>=12){
      for(let i=1;i<w-1;i++){
        const t=i/w
        rect(x+i,y+1,1,h-3,t<.32?'rgba(4,5,13,'+(.35-t)+')':
          'rgba(255,244,227,'+(.14*Math.exp(-(((t-.73)/.18)**2)))+')')
      }
      for(let j=4;j<h-3;j+=13){
        rect(x+1,y+j,w-2,1,'#09081449')
        rect(x+2,y+j+1,w-3,1,'#fff3d924')
      }
      for(const i of [2,w-3])for(const j of [2,h-4]){
        rect(x+i,y+j,1,2,'#15141c')
        rect(x+i,y+j,1,1,'#bdbdc2')
      }
    }
    rect(x+1,y,w-1,1,'#a1a1a6')
    rect(x+w-1,y,1,h-1,'#878992')
    rect(x,y+h-2,w-1,1,'#47454b')
  }
  function dome(x,y,a,tone){
    for(let j=-a;j<=a;j++)for(let i=-a;i<=a;i++){
      const d=(i*i+j*j)/(a*a)
      if(d>1)continue
      const spec=(i*.47-j*.44)/a+.74*Math.sqrt(1-d)
      const value=d>.93?.16:.26+.65*sat(spec)+.23*Math.pow(sat(spec),32)
      const surface=a<7?value*(.71+.56*hash(x+i,y+j)):value
      rect(x+i,y+j,1,1,'rgb('+tone.map(n=>Math.round(surface*n)).join(',')+')')
    }
  }
  function reservoir(x,y,r,banded){
    // Tanks sit above the service deck, with a cast shadow and access ladder.
    for(let d=0;d<=r;d++)for(let j=-r;j<=r;j++){
      const a=Math.round(Math.sqrt(r*r-j*j))
      rect(x-d-a,y+d+j,a*2+1,1,'#1c1c24')
    }
    dome(x,y,r,[177,175,169])
    for(let i=0;i<64;i++){
      const a=i*TAU/64
      const u=Math.round(Math.cos(a)*(r-1)),v=Math.round(Math.sin(a)*(r-1))
      rect(x+u,y+v,1,1,banded&&i%8<3?'#bd8031':v>u?'#302e31':'#a7a5a1')
    }
    for(let i=0;i<r-1;i++){
      const u=x-i,v=y+Math.round(.65*i)
      rect(u,v,1,3,'#363037')
      if(i%2)rect(u,v+1,1,1,'#ada79c')
    }
    roof(x-2,y-2,5,5,'#827f7b')
    rect(x+3,y-4,2,2,'#aaa59e')
  }
  function depot(x,y){
    x=Math.round(x);y=Math.round(y)
    const pad=['','#62463a','#494953','#414044','#768794','#565747','#503732'][s]
    rect(x,y,78,50,pad)
    for(let j=0;j<3;j++)for(let i=0;i<5;i++){
      const a=x+2+15*i,b=y+1+j*16
      rect(a,b,14,15,hash(a,b)>.53?'#dfd7af12':'#1a131f19')
      rect(a,b,14,1,'#14121738')
      rect(a,b+1,1,14,'#110e1828')
    }
    for(const a of [x+1,x+76]){
      rect(a-1,y,2,50,'#18121880')
      for(let k=0;k<50;k+=5)rect(a,y+k,1,2,'#cfb79395')
    }
    for(let i=0;i<5;i++)rect(x+5+15*i,y+48,7,1,'#ac8447')
  }
  function pipe(x,y,w,h){
    const upright=w<h
    cast(x,y,w,h,4)
    for(let i=0;i<6;i++)rect(x+(upright?i:0),y+(upright?0:5-i),upright?1:w,upright?h:1,
      ['#292a30','#45444a','#66656b','#848489','#a3a0a1','#53535c'][i])
    for(let i=1;i<Math.max(w,h)-4;i+=19)rect(x+(upright?0:i),y+(upright?i:0),upright?6:2,upright?2:6,'#303038')
  }
  if([1,2,4,5].includes(s)){
    // Stone outcrops break the shoreline. A flat reflection surrounds the
    // waterline, while dry rocks cast a short shadow down and to the left.
    const sea=[0,.284,.529,0,.39,.33][s]
    for(let i=0;i<450;i++){
      const u=Math.floor(hash(i,79)*W),v=24+Math.floor(hash(i,303)*(H-48))
      const delta=heights[v*W+u]-sea
      if(delta<-.052||delta>.07&&i%6)continue
      for(let j=0;j<6;j++){
        const x=u+Math.round((hash(i,j)-.5)*34),y=v+Math.round((hash(j,i)-.5)*29)
        if(x<0||x>=W)continue
        const wet=heights[y*W+x]<sea
        const r=Math.round(1+(1-j/6)*(1+5*hash(i,94)))
        const squash=1+hash(i,j)*.56,lean=hash(j,i)*.7-.35
        for(let b=-r-1;b<=r+2;b++)for(let a=-r-2;a<=r+1;a++){
          const dx=(a+b*lean)/r,dy=b/r*squash
          const z=1-dx*dx-dy*dy+.36*(hash(x+a,y+b)-.5)
          if(z<0){
            if(wet&&z>-.81&&b>=0)rect(x+a,y+b,1,1,'#a6dbde5e')
            if(!wet&&(dx+.37)**2+(dy-.42)**2<1)rect(x+a,y+b,1,1,'#1e101875')
            continue
          }
          const shine=sat(.71*Math.sqrt(z)+.43*dx-.52*dy)
          const tone=s===4?[149,169,185]:[145,95,79]
          const l=.27+.71*shine+.39*shine**15+.32*(hash(x+a,y+b)-.5)
          rect(x+a,y+b,1,1,'rgb('+tone.map(n=>Math.round(n*l)).join(',')+')')
        }
      }
    }
    for(let i=0;i<(s===5?560:300);i++){
      const u=Math.floor(hash(i,43)*W),v=38+Math.floor(hash(i,68)*(H-76))
      for(let j=0;j<15;j++){
        const x=u+Math.round((hash(i,j)-.5)*55),y=v+Math.round((hash(j,i)-.5)*59)
        if(x<0||x>=W||heights[y*W+x]<[0,.566,.54,0,.54,.445][s])continue
        const a=2+j%4
        if(s!==5&&j>7)continue
        cast(x-a+1,y-a+1,a*2-2,a*2-2,3)
        dome(x,y,a,s===4?[117,131,144]:j%5&&s!==2?[19,60,28]:[101,73,54])
        if(a>3&&s!==4)for(let k=0;k<4;k++){
          const shade=j%5&&s!==2?[28,75,38]:[133,91,65]
          dome(x+k%2*3-2,y+Math.floor(k/2)*3-2,k===1?3:2,shade)
        }
      }
    }
  }
  landmarks(c,s,{rect,cast,roof,dome,depot,pipe,heights})
  if(![1,3,4,5].includes(s))return
  const positions=bases(s)
  for(const [i,[x,y]] of positions.entries()){
    if(i%3!==1)pipe(x+29,y-55,6,60)
    if((i%2&&s===1)||s===3){
      pipe(0,y+23,W,6)
      const opposite=i%2?339:29
      depot(opposite,y-17)
      if(s===3&&i%2===0){
        roof(143,y-42,147,124,'#44444b')
        for(let j=0;j<4;j++)pipe(162+j*35,y-37,6,109)
        for(let j=0;j<4;j++)for(let k=2;k>=0;k--){
          const a=150+j*35,b=y-36+k*37
          reservoir(a+14,b+15,13,j%2===0)
          rect(a+27,b+25,3,2,'#e1a450')
        }
      }
    }
    if(i%3!==1)depot(x,y)
    else{
      cast(x-4,y-15,68,77,9)
      roof(x-4,y-15,68,77,'#53525b')
      for(let j=0;j<2;j++)pipe(x+11+j*32,y-17,6,76)
      for(let j=3;j>=0;j--)reservoir(x+13+j%2*32,Math.round(y+2+Math.floor(j/2)*34),14,true)
    }
  }
}
for(let s=0;s<10;s++){
  H=mapHeight(s)
  const canvas=createCanvas(W,H),c=canvas.getContext('2d')
  infrastructure(c,s,landscape(c,s))
  for(const site of layout(s)){
    if(site.type!=='tank'||s===1||s===3)continue
    const {x,y,patrol}=site
    c.fillStyle=s===4?'#5c6872':s===5?'#594f39':'#482b24'
    c.fillRect(x-18,y-patrol-20,36,patrol*2+40)
    for(const d of [-1,1]){
      c.fillStyle='#15152077'
      c.fillRect(x+d*10-2,y-patrol-18,5,patrol*2+36)
    }
  }
  const img=c.getImageData(0,0,W,H)
  for(let i=0;i<W*H;i++){
    const grain=(hash(i,252)-.5)*9
    for(let j=0;j<3;j++)img.data[4*i+j]+=grain
  }
  c.putImageData(img,0,0)
  writeFileSync(path.join(__dirname,'../app/public/galaxy/sector'+s+'.webp'),canvas.toBuffer('image/webp',94))
}
