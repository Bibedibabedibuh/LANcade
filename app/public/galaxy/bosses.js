// Draw on a fixed grid. Only the intact parts are cached. Their positions,
// destruction and weapon origins are synchronized by the simulation.
import {cruiser} from './hulls.js'
const tau=2*Math.PI
export const bossFrames=32
const round=Math.round
const steel='#92949b',iron='#484858',black='#14121d',gold='#e69135',bone='#ebddbf'
const highlights=['#9ed0e0','#e18845','#5ec8be','#fab750','#afdaff','#bacb46','#ff9127','#de5978','#e0a75c','#b282fc']
export function drawBoss(c,s,type,{ellipse,rect,bevel,engine,panel,tint},frame=0){
  const turn=frame*tau/bossFrames,swing=Math.sin(turn),pulse=round(3*swing)
  const disc=(x,y,a,b,k)=>ellipse(c,x,y,a,b,k)
  const plate=(x,y,w,h,k)=>bevel(c,x,y,w,h,k)
  const bar=(x,y,w,h,k)=>rect(c,x,y,w,h,k)
  const part=(points,k)=>panel(c,points,k)
  const accent=highlights[s]
  function mirror(fn){
    for(const d of [1,-1]){c.save();c.scale(d,1);fn(d);c.restore()}
  }
  function dome(x,y,a,b,k){
    x=round(x);y=round(y);a=round(a);b=round(b)
    disc(x,y,a+1,b+1,black)
    const steps=Math.min(15,Math.max(a,b)+1)
    for(let i=0;i<steps;i++){
      const n=i/steps
      disc(x+a*.34*n,y-b*.42*n,round(a*(1-n)),Math.max(1,round(b*(1-n))),
        tint(k,.27+.89*Math.sqrt(n)+.33*n**7))
    }
  }
  function eye(x,y,r,k){
    dome(x,y,r+1,r+1,iron)
    dome(x,y,r-1,r-1,k)
    const scan=round(Math.cos(turn)*r*.23)
    disc(x+scan,y,Math.ceil(r*.34),Math.ceil(r*.63),black)
    bar(x+scan,y-1,1,3,k)
    bar(x+1,y-r*.6,2,1,'#fffada')
    bar(x+2,y-r*.6+1,1,1,'#fffada')
  }
  // Pixel-aligned struts, hydraulic rams and inlaid lines. Rounding happens
  // before scan conversion so both halves share the same hinge points.
  function line(x,y,u,v,k,w=1){
    const count=Math.max(1,Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v))))
    for(let i=0;i<=count;i++)bar(x+(u-x)*i/count,y+(v-y)*i/count,w,w,k)
  }
  function ram(x,y,u,v,k=steel){
    line(x-3,y-2,u-3,v-2,black,6)
    line(x-2,y-2,u-2,v-2,iron,4)
    line(x-1,y-2,u-1,v-2,k,3)
    line(x,y-2,u,v-2,bone)
    for(const t of [.18,.29,.69,.8]){
      const a=round(x+(u-x)*t),b=round(y+(v-y)*t)
      bar(a-1,b-3,3,6,black);bar(a,b-3,2,5,k);bar(a,b-3,2,1,bone)
    }
  }
  function panelBox(x,y,w,h,k){
    const a=round(x),b=round(y),u=a+w-1,v=b+h-1
    const cut=Math.min(4,Math.floor(Math.min(w,h)/3))
    for(let j=0;j<h;j++){
      const dx=Math.max(0,cut-Math.min(j,h-1-j))
      const edge=Math.min(j,h-1-j)
      bar(a+dx-1,b+j,w+2-2*dx,2,black)
      bar(a+dx,b+j,w-2*dx,1,tint(k,j===0?1.46:edge===0?.42:.72+.44*Math.sin(j/h*3.1)))
      bar(a+dx,b+j,1,1,tint(k,.57));bar(u-dx,b+j,1,1,tint(k,1.31))
    }
    if(w>9&&h>8)for(const i of [a+2,u-2])for(const j of [b+2,v-2]){
      bar(i,j,1,2,black);bar(i,j,1,1,bone)
    }
  }
  function vent(x,y,w,n,k=steel){
    bar(x-1,y-1,w+2,n*2+2,black)
    for(let i=0;i<n;i++)bar(x,y+i*2,w,1,tint(k,.53+i*.085))
    bar(x+w,y,1,n*2,iron)
  }
  function hub(x,y,r,k,phase=turn){
    dome(x,y,r,r,'#bab7b1')
    disc(x,y,r-1,r-1,'#36323c')
    const n=r>8?12:6
    for(let i=0;i<n;i++){
      const a=tau*i/n+phase
      const dx=Math.cos(a),dy=Math.sin(a)
      line(x+dx*(r-3),y+dy*(r-3),x+dx*(r-1),y+dy*(r-1),i%3?steel:bone)
    }
    const aperture=Math.max(2,r-4)
    dome(x,y,aperture,aperture,k)
    const focus=Math.max(1,round(aperture*(.34+.1*Math.cos(turn*2))))
    disc(x,y,focus,focus,tint(k,1.56))
    bar(x,y-1,1+Number(r>=8),2,'#ffffcd')
  }
  function blade(x,y,u,v,w,k){
    const d=Math.max(1,Math.hypot(u-x,v-y)),a=(y-v)*w/d,b=(u-x)*w/d
    part([[x-a,y-b],[u,v],[x+a,y+b]].map(p=>p.map(Math.round)),k)
    part([[x,y],[u,v],[x+a,y+b]].map(p=>p.map(Math.round)),tint(k,.55))
    if(w>=5){
      line(x-a,y-b,u,v,tint(k,.5))
      line(x,y,u,v,tint(k,1.36))
      line(x+a*.53,y+b*.53,u*.64+x*.36,v*.64+y*.36,tint(k,.31))
      if(w>7)line(x-a*.71,y-b*.71,x-a*.71+(u-x)*.18,y-b*.71+(v-y)*.18,tint(k,1.18))
    }
  }
  function crown(n,r,len,w,k,offset=0){
    for(let i=0;i<n;i++){
      const a=i*tau/n+offset,dx=Math.cos(a),dy=Math.sin(a)
      blade(Math.round(dx*r),Math.round(dy*r),Math.round(dx*len),Math.round(dy*len),w,k)
    }
  }
  function cannon(x,y,k){
    const travel=round(Math.sin(turn+x*.08)*3)
    for(const d of [-1,1]){
      const u=x+2*d,v=y+13+travel
      bar(u-2,y,4,v-y+1,black);bar(u-1,y,2,v-y,steel)
      bar(u,y,1,v-y-2,bone);bar(u-1,v-3,3,1,iron)
    }
    dome(x,y,7,7,k)
    hub(x,y,6,accent)
  }
  if(type==='guard'){
    // Each escort borrows a mechanism from its mothership.
    const shell=['#898c98','#bd6e35','#34818b','#b0a697','#8db1d0',
      '#779739','#c55621','#a74760','#928b83','#775da3'][s]
    mirror(()=>{
      ram(3,0,20,pulse,shell)
      switch(s){
        case 0:
          panelBox(8,-11,21,21,shell)
          engine(c,19,-16,6,14,steel)
          cannon(19,3,steel)
          vent(25,-7,4,4)
          break
        case 1:
          for(let j=0;j<3;j++){
            const y=-11+j*8+round(3*Math.sin(turn+j))
            ram(6,y,21,y-3,shell)
            blade(21,y-3,30-j*2,y+7,5,gold)
          }
          blade(15,4,9+pulse,21,5,bone)
          break
        case 2:
          for(let i=0;i<5;i++)blade(5,2,31-i*3,-17+7*i+pulse,6,shell)
          dome(14,1,7,10,shell);eye(14,2,5,gold)
          blade(13,9,7+pulse,20,4,bone)
          break
        case 3:
          c.translate(18,0);c.rotate(turn/6)
          crown(6,7,14,5,steel);hub(0,0,10,gold)
          break
        case 4:
          for(let i=0;i<4;i++)blade(4,3,31-i*4,-18+i*9+pulse,7,i%2?shell:bone)
          blade(8,3,17,-22,5,'#caefff')
          break
        case 5:
          for(let i=0;i<3;i++)dome(18+round(4*Math.sin(turn+i)),i*9-10,7,8,shell)
          blade(20,6,11+pulse,20,5,'#dcd785')
          eye(17,0,6,'#ef6b2b')
          break
        case 6:
          for(let i=0;i<6;i++)blade(7,2,31-3*i,-16+6*i+2*pulse,5,i%2?gold:shell)
          blade(7,-3,13,-21,5,gold)
          break
        case 7:
          for(let j=0;j<4;j++){
            dome(16+pulse,7*j-12,9-j,5,shell)
            blade(21+pulse,7*j-12,29-j,7*j-5,4,bone)
          }
          break
        case 8:
          panelBox(9,-15,17,31,steel)
          vent(12,-11,11,4);engine(c,17,-1,4,19,iron)
          for(let i=0;i<4;i++)bar(21,3*i,2,1,((frame>>2)+i)%4?gold:bone)
          break
        case 9:
          blade(12,6,27+pulse,-21,9,shell)
          blade(12,-3,29-pulse,15,7,'#a788e2')
          hub(16,0,10,accent,-turn)
      }
    })
    if(s===2||s===5||s===7){
      dome(0,0,12,16,shell)
      for(let j=0;j<3;j++)dome(0,-12+4*j,7+2*j,4,shell)
      mirror(()=>blade(7,6,6-pulse,18,4,bone))
      eye(0,2,7,accent)
    }else if(s===3||s===9){
      crown(s===3?8:5,9,19,6,shell,turn/(s===3?8:5))
      hub(0,0,12,accent)
    }else if(s===4||s===6){
      mirror(()=>blade(8,9,10+pulse,-17,7,shell))
      dome(0,-3,10,12,shell)
      blade(0,2,0,20,7,bone)
      hub(0,0,7,accent)
    }else{
      panelBox(-10,-13,21,27,iron)
      blade(0,7,0,20,7,shell)
      panelBox(-8,-16,17,16,shell)
      vent(-5,-12,11,3)
      hub(0,1,9,accent)
    }
    return
  }
  if(type==='pod'){
    switch(s){
      case 0:
        panelBox(-14,-14,29,25,steel)
        mirror(()=>{
          engine(c,10,-16,3,28,iron)
          bar(8,-7,5,2,gold)
          bar(8,4,5,1,steel)
        })
        vent(-6,-12,13,3)
        cannon(0,0,steel)
        break
      case 1:
        dome(0,-5,13,11,'#aa582c')
        part([[-12,-5],[-5,2],[-7-pulse,12],[-3-pulse,18],[-13,11],[-16,2]],gold)
        part([[6,-7],[16,-6],[18,10],[4+pulse,21],[9+pulse,9]],'#cd6033')
        blade(-12,-4,-7-pulse,12,4,'#ffe294')
        blade(12,-5,13,10,5,'#ffb955')
        ram(-8,-5,9,-4,iron)
        hub(0,-2,8,gold)
        break
      case 2:
        for(let j=0;j<5;j++)blade(-9,0,17-pulse,j*8-16+pulse*2,6,'#61a9a9')
        dome(-1,0,10,13,'#376575');eye(-1,1,6,'#ffb159')
        break
      case 3:
        crown(8,8,17,5,steel,turn/8)
        hub(0,0,12,gold,-turn)
        break
      case 4:
        crown(5,5,20,7,'#78cfe3',.35+turn/5);dome(0,0,7,8,'#2c5786')
        blade(0,-8,0,11,6,'#d3fcff');hub(0,0,7,'#5be7ff');break
      case 5:
        crown(9,9,17+pulse,4,'#a2a937',turn/9)
        dome(0,0,12,12,'#677932');eye(0,0,8,'#f49328');break
      case 6:
        for(let i=0;i<5;i++)blade(-9+i*4,7,-4+i*5,-17+(i%2)*7+pulse,5,i%2?gold:'#d23b18')
        hub(0,3,10,'#ff9b23');break
      case 7:
        for(let i=0;i<4;i++)dome(i*2-4,i*6-10,9+pulse,7,'#c64460')
        eye(0,2,6,'#89e588');break
      case 8:
        panelBox(-14,-16,29,30,steel);panelBox(-10,-13,21,19,iron)
        for(let j=-1;j<2;j++)engine(c,j*7,round(3*Math.sin(turn+j*2)),2,16,'#aeada5')
        vent(-7,-10,15,4)
        for(const d of [-1,1])bar(11*d,-6,1,13,gold)
        hub(0,1,7,accent)
        break
      case 9:
        crown(3,6,22,9,'#8861c9',.44-turn/3);dome(0,0,11,11,'#7353ac')
        hub(0,0,9,'#db98ff',-turn)
    }
    return
  }
  switch(s){
    case 0:
      cruiser(c)
      mirror(()=>{
        panelBox(19,-22,19,23,iron)
        for(let j=0;j<3;j++){
          const x=22+5*j
          engine(c,x,-25,2,12,steel)
          bar(x-1,-23,3,1,gold)
        }
        panelBox(38,-13,9,24,steel)
        vent(40,-8,5,6)
        panelBox(19,2,18,18,steel)
        cannon(27,12,iron)
        for(let i=0;i<4;i++)bar(21+i*4,-9,2,6+i%2,tint(steel,.55+.4*Math.sin(turn+i)))
        for(let i=0;i<3;i++)bar(15,9+i*4,2,2,(frame>>2)%3===i?bone:gold)
      })
      hub(0,2,12,'#ff5923')
      vent(-6,19,13,4)
      break
    case 1:{
      // Bronze scorpion. The raised stinger curls back over the shell.
      const oxide='#ac5729'
      for(let j=0;j<=13;j++){
        const a=j*(Math.PI+.38*swing)/13
        dome(-16+17*Math.cos(a),-24-24*Math.sin(a),6,6,j%2?oxide:iron)
      }
      blade(-16-17*Math.cos(.38*swing),-24+24*Math.sin(.38*swing),-17+pulse,-12+pulse*3,8,gold)
      mirror(()=>{
        for(let j=0;j<4;j++){
          const y=-18+j*10+Math.round(4*Math.sin(turn+j*1.6))
          const joint=36+round(4*Math.sin(turn+j*1.6))
          ram(13,y,joint,y-10,steel)
          blade(12,y-1,joint,y-11,6,oxide)
          blade(joint,y-10,joint+10,y+3,5,steel)
          dome(joint,y-10,5,5,gold)
          disc(joint,y-10,2,2,iron)
        }
        part([[9,9],[39,3],[57,17],[53,25],[28,14],[12,21]],iron)
        ram(24,7,46,16,oxide)
        hub(29,9,7,'#fc842c')
        blade(9,17,15-pulse,34,6,bone)
      })
      for(let j=0;j<5;j++){
        const y=j*8-18
        dome(0,y,14+j*2,8,oxide)
        panelBox(-8,y-3,17,6,iron)
        for(let k=-2;k<=2;k++)bar(k*3-1,y-2,2,3,((frame>>2)+j)%5===0?gold:black)
        mirror(()=>{bar(10+j,y,2,2,bone);bar(11+j,y+1,1,1,iron)})
      }
      hub(0,-2,9,'#ff8b21')
      mirror(()=>eye(11,14,5,'#ffb629'))
      break
    }
    case 2:{
      // Abyssal jaw with interleaved teeth, lateral fins and a lure.
      mirror(()=>{
        for(let i=0;i<5;i++)blade(19,-4,45+i*3-pulse,-30+i*12+pulse*2,9,'#317679')
        for(let i=0;i<4;i++)blade(14,0,5+i*6,-37+i*3,5,'#54a39f')
      })
      dome(0,0,39,26,'#397581')
      for(let j=0;j<3;j++)dome(0,-22+5*j,12+j*4,5,'#529292')
      vent(-6,-22,13,3,'#7ecbba')
      mirror(()=>{
        for(let i=0;i<3;i++){
          const x=28+i*3
          line(x,-10+i,x+1,10-i,'#0e252d',2)
          line(x+1,-9+i,x+3,6-i,'#66999c')
        }
        blade(13,-9,35,-22+pulse,6,'#82b5ab')
        eye(18,-11,8,'#fbca56')
        hub(31,9,6,'#79dab5')
      })
      const jaw=4+pulse*2
      disc(0,12,27,14+jaw,'#a04c3d')
      disc(0,12,26,12+jaw,'#130f1b')
      for(let j=0;j<3;j++)disc(0,10+j,19-4*j,7-j,j%2?'#140e1b':'#3e1828')
      disc(0,16+jaw,16,6,'#8e3243')
      for(let j=-5;j<=5;j++){
        const x=j*4
        blade(x,1-jaw+Math.abs(j),x,11-jaw+Math.abs(j%2)*5,2,bone)
        blade(x,23+jaw-Math.abs(j),x,16+jaw-Math.abs(j%2)*3,2,'#c3d1c8')
      }
      for(let j=0;j<41;j++)bar(Math.sin(j*.1)*5+j*pulse*.07,-4+j,2,2,'#679594')
      dome(-3+pulse*3,37,5,5,'#a9ee68');break
    }
    case 3:{
      // Annular reactor with eight coils surrounding the hot centre.
      dome(0,0,38,38,steel);disc(0,0,35,35,black)
      crown(24,36,26,3,'#b87a4c',-turn/6)
      for(let i=0;i<8;i++){
        c.save();c.rotate(i*tau/8+turn/8)
        const lift=round(2*Math.cos(turn*2))
        panelBox(-9,18+lift,19,23,'#878791')
        vent(-6,22+lift,13,5,'#dc9f62')
        for(const d of [-1,1])bar(7*d,23+lift,1,9,steel)
        bar(-5,35+lift,11,3,black)
        bar(-4,36+lift,9,1,gold)
        c.restore()
      }
      hub(0,0,19,'#ff6921',-turn)
      crown(12,14,9+pulse,3,iron,-turn/3)
      dome(0,0,7,7,'#ffb72a');disc(0,0,4,4,'#fffacf')
      break
    }
    case 4:{
      // Split ice wings, a horned skull and an armoured snout.
      mirror(()=>{
        for(let i=0;i<6;i++){
          const fold=round(7*Math.sin(turn-i*.42))
          blade(10,9,57-i*5+fold,-32+i*12-fold,10,i%2?'#91bfe0':'#b0e9fa')
          blade(8,3,39-i*3,-16+i*7-fold,5,'#5484a5')
        }
        blade(5,5,28,-43,10,'#b1daef')
        blade(15,9,9,35,6,bone)
        blade(2,7,31,-19,8,'#3f7ca6')
      })
      dome(0,-3,17,17,'#5683b1')
      mirror(()=>{
        panelBox(14,-10,13,22,'#758da9')
        vent(17,-7,7,4)
        blade(21,3,23+pulse,20,5,'#b0e9fa')
        eye(10,4,6,'#ff743e')
        blade(5,0,22,-11,5,'#dbedfe')
        blade(5,1,8,26,6,'#76adbc')
      })
      blade(0,-26,0,16,8,'#dff6ff')
      for(let j=0;j<4;j++)blade(0,-15+j*6,0,-6+j*6,5,'#6389ac')
      panelBox(-7,15,15,11,'#516586')
      bar(-4,19,3,3,black);bar(2,19,3,3,black)
      break
    }
    case 5:{
      for(let i=0;i<9;i++){
        const a=i*tau/9+swing*.15
        c.save();c.rotate(a)
        const lift=round(4*Math.sin(turn+i*tau/9*2))
        blade(0,12,7,46+lift,13,'#4e823a')
        dome(0,24+lift,9,16,i%2?'#86ad36':'#6e9635')
        for(let j=0;j<4;j++){
          const y=19+lift+j*4
          for(const d of [-1,1])line(0,y,d*(7-j),y+5,'#384a24')
        }
        blade(0,9,1,37+lift,4,'#c0c941')
        dome(0,24+lift,4,5,'#bd6632')
        bar(0,22+lift,2,2,bone)
        c.restore()
      }
      dome(0,0,22,22,'#8e4835')
      for(let j=0;j<18;j++){
        const a=tau*j/18-turn/9
        dome(19*Math.cos(a),19*Math.sin(a),3,3,j%2?'#a44737':gold)
      }
      disc(0,0,16,16,'#351522')
      crown(13,16,9+pulse,3,bone,turn/13)
      eye(0,0,8,'#f0d452');break
    }
    case 6:{
      // Ablative feather plates on a swept-back solar glider.
      mirror(()=>{
        for(let i=0;i<8;i++){
          const lift=Math.sin(turn-i*.18)
          blade(9,5,63-i*5+5*lift,-33+i*9-16*lift,8,i%2?'#fe7421':'#c9431d')
          blade(7,3,49-i*4+3*lift,-24+i*7-10*lift,5,i%2?'#ffd24a':'#ff9b23')
          blade(9,6,36-i*2,-17+i*5-5*lift,4,i%2?'#7b3b28':'#ae6231')
        }
        ram(8,-7,24,-4+pulse,'#b16e41')
        hub(21,-5+pulse,8,gold)
        blade(8,7,17,-45,6,'#eb6719')
      })
      blade(0,12,0,-52,9,gold);dome(0,0,12,20,'#e2531e')
      for(let j=0;j<4;j++)blade(0,-19+j*6,0,-7+j*6,8,j%2?gold:'#c76629')
      mirror(()=>{eye(7,10,5,'#fff3a6');blade(3,6,27,-11,5,'#ffe85e')})
      blade(0,9,0,32,8,'#fff3ac');hub(0,-3,8,gold);break
    }
    case 7:{
      // Asymmetric ventricles, return vessels and ivory rib cage.
      for(let i=0;i<5;i++){
        for(let j=0;j<14;j++){
          const x=(i-2)*9+Math.sin(j*.28+i+turn)*6
          disc(x,-38+2*j,5,4,j%3?'#723646':'#b96364')
          bar(x+1,-39+2*j,2,2,j%3?'#d37569':'#ffb68f')
          if(!j)dome(x,-39,5,4,iron)
        }
      }
      dome(-10,-5,22+pulse,24+pulse,'#ad334b');dome(12,-7,21-pulse,21-pulse,'#c04b58')
      for(let j=0;j<19;j++)dome(4-j*.57,6+j*1.6,23-j,9,'#aa384b')
      mirror(()=>{
        for(let j=0;j<6;j++){
          const y=j*7-20,x=38+pulse-Math.max(j-2,0)*5
          blade(x,y,9,y+8+round(2*Math.sin(turn*2+j)),5,'#e3b59b')
          dome(x,y,5,4,'#9b6161')
          bar(x-1,y-1,3,2,'#491d36')
        }
      })
      for(let i=0;i<20;i++)disc(4*Math.sin(i*.42),-17+i*2,3,3,'#773346')
      for(let i=0;i<7;i++){
        const y=i*6-18
        dome(4*Math.sin(i*1.25),y,5,4,iron)
        bar(4*Math.sin(i*1.25)-1,y-1,3,2,(frame>>2)===i?bone:'#ed6566')
      }
      eye(1,2,9,'#c2ffb7');break
    }
    case 8:{
      // Offset island, runway markings and stern thrusters.
      part([[-35,-37],[21,-37],[42,-14],[42,30],[28,40],[-24,40],[-42,12],[-42,-26]],steel)
      for(const d of [-1,1]){
        engine(c,d*20,-41,7,15,steel)
        bar(d*20-5,-41,11,2,'#99dbff')
        panelBox(d*35-6,-23,13,47,iron)
        for(let j=0;j<3;j++)vent(d*35-4,-19+13*j,9,5)
      }
      for(const x of [-27,10]){
        plate(x,-36,23,73,iron)
        bar(x+3,-34,17,68,'#272935')
        for(let y=-32;y<33;y+=7)bar(x+11,y,1,4,bone)
        for(let j=0;j<4;j++)bar(x+4+j*4,26,2,6,gold)
        bar(x+3,-27,17,2,steel)
        for(let i=0;i<9;i++){
          const lit=(i*4-frame+32)%32<6
          for(const u of [x+2,x+19])bar(u,-31+i*7,2,2,lit?'#fff5b3':'#a66a35')
        }
        const launch=((frame+(x<0?bossFrames/2:0))%bossFrames)*64/bossFrames-30
        blade(x+11,launch-4,x+11,launch+7,6,steel)
        bar(x+10,launch-5,3,9,'#b3c3cf')
        bar(x+10,launch-6,3,2,gold)
      }
      plate(-5,-33,17,60,'#767683')
      for(let y=-27;y<20;y+=8)plate(-1,y,9,5,iron)
      panelBox(-14,-15,28,21,steel);panelBox(-11,-12,22,14,iron)
      vent(-8,-10,17,2)
      dome(1,-23,7,7,steel)
      line(1-9*Math.cos(turn),-23-4*swing,1+9*Math.cos(turn),-23+4*swing,black,2)
      line(1-9*Math.cos(turn),-24-4*swing,1+9*Math.cos(turn),-24+4*swing,bone)
      for(let j=0;j<6;j++)bar(-9+j*3,-4,2,2,'#ffe88b')
      cannon(-34,-13,iron);cannon(35,12,iron);cannon(1,20,iron)
      break
    }
    case 9:{
      // Four crescent blades framing a gravitational lens.
      for(let i=0;i<4;i++){
        c.save();c.rotate(i*tau/4-turn/4)
        part([[11,11],[24,-14],[16,-38],[-10,-48],[19,-48],[37,-27],[40,9],[30,25]],'#7750a0')
        part([[24,-14],[16,-38],[33,-21],[34,7]],'#d5ade5')
        blade(25,-12,10,-44,7,'#a987c4')
        ram(28,-20,32,10,'#816196')
        for(let j=0;j<4;j++){
          const x=34-j*j,y=4-j*10
          dome(x,y,4,4,'#775088')
          disc(x,y,2,2,j===(frame>>3)?bone:'#cc6df0')
        }
        hub(25,11,7,accent)
        c.restore()
      }
      hub(0,0,26,accent,turn)
      disc(0,0,20,20,'#160d26')
      crown(16,19,14,3,'#7138a8',turn/4)
      disc(0,0,16,7+pulse,'#edc0ff');eye(0,0,7,'#943db8')
      break
    }
  }
}
