import {tile,noise,shape,line,circle,fade} from './vector.js'

// Soil colours run from the deepest rock up to the riding surface.
// Water colours run from the riverbed to the brightest sky reflection.
export const landscapes={
  alpine:{
    water:['#103c68','#116cb4','#23bcf0','#91f5ff'],
    sky:['#21436a','#6395ba','#b1d5e8','#ffe6c4'],glow:'#fff5cdcc',sun:'#fff8df',radius:34,
    soil:['#1b2b45','#263d5a','#345273','#4e7592','#5686ae','#94d4f4','#d3f4ff','#fffdfa'],
    rim:'#d8fbff',particle:'#f5fcffa6',spray:['#ffffffde','#a7edffca']
  },
  canyon:{
    water:['#162d59','#115c85','#18b3c2','#a5ffed'],
    paint:canyon,sky:['#583d77','#e47773','#ffb16b','#ffe39b'],glow:'#ffbb55dd',sun:'#ffefac',radius:59,
    soil:['#421f32','#692838','#963937','#c45134','#862c2b','#e56535','#ff9949','#ffb562'],
    rim:'#ffe6ad',particle:'#ffd69389',spray:['#ffd093df','#d96036ef']
  },
  forest:{
    water:['#113646','#10616b','#23aea0','#a2ffde'],
    paint:forest,sky:['#4b8693','#98c4b1','#fff1b1','#bcded1'],glow:'#fffccde0',sun:'#fffde5',radius:31,
    soil:['#241e27','#422e2e','#5c3c2e','#875336','#38372a','#457127','#83b737','#b8d85a'],
    rim:'#effc99',particle:'#fdfdb477',spray:['#bd7f41','#633421']
  },
  city:{
    water:['#20134a','#4333a1','#139de5','#72fbff'],
    paint:city,sky:['#100f37','#302278','#a74696','#ff9097'],glow:'#77b1ffb8',sun:'#c4faff',radius:41,
    soil:['#0d1128','#211e42','#443776','#af50ad','#482c69','#fc419a','#2e4371','#657aa1'],
    rim:'#82faff',particle:'#99ceff83',spray:['#bbebffbc','#599ee8bc']
  },
  desert:{
    water:['#18445a','#007b89','#21d6c1','#bcffeb'],
    paint:desert,sky:['#147cb6','#5acbe0','#ffefc0','#ffdda3'],glow:'#fff6b8eb',sun:'#ffffe5',radius:44,
    soil:['#834123','#a55426','#c5742a','#e5923a','#b5692a','#f7a940','#ffcd64','#ffe497'],
    rim:'#fff7db',particle:'#fff2bd99',spray:['#fff1c6e8','#e9a23ee6']
  }
}

// Offscreen tiles wrap on both sides, including objects straddling a seam.
function repeat(count,draw,reach=550){
  const overlap=Math.ceil(count*reach/tile)
  for(let i=-overlap;i<count+overlap;i++)draw(i*tile/count,(i+count)%count)
}
function haze(g,y,h,colour){
  g.fillStyle=fade(g,y,y+h,colour+'00',colour)
  g.fillRect(0,y,tile,h)
  g.fillStyle=colour;g.fillRect(0,y+h,tile,950-y-h)
}
function streaks(g,colour,y){
  for(let i=0;i<32;i++){
    const x=150+noise(i)*(tile-300),v=y+noise(i+68)*160
    shape(g,colour,[x-140,v,x+57,v-4,x+145,v,x+83,v+1])
  }
}

function mesa(g,x,y,w,h,far){
  g.save();g.translate(x,y-h);g.scale(w/100,h/100)
  const face=far?'#de7756':'#b54437',dark=far?'#bb5251':'#71293a'
  const lit=far?'#f69762':'#eb6533'
  shape(g,face,[-100,100,-56,74,-49,48,-42,45,-39,8,-33,1,-7,2,0,-2,34,0,39,14,39,37,48,42,55,72,100,100])
  g.clip()
  shape(g,dark,[-100,-10,-15,-4,-27,34,-23,41,-33,64,-28,69,-65,100,-100,100])
  shape(g,lit,[17,-6,39,-6,63,80,40,63,30,31,24,52,22,18,14,23])
  shape(g,dark,[-12,0,-8,8,-11,52,-7,57,-19,79,-14,41])
  for(let i=0;i<9;i++){
    const v=4+i*9+noise(i)*4
    shape(g,i%2?'#ffb35a55':'#5f193455',[-80,v+4,30,v,85,v-4,38,v+2,-65,v+5+noise(i)*3])
  }
  g.restore()
}
function cactus(g,x,y,h){
  g.save();g.translate(x,y);g.scale(h/100,h/100)
  const arms=[[0,5,0,-94],[-3,-31,-17,-34,-23,-43,-23,-54-noise(h)*27]]
  if(h>60)arms.push([3,-49,14,-54,18,-61,18,-71-noise(h+1)*16])
  g.lineCap='round';g.lineJoin='round'
  for(const [colour,width] of [['#422e43',13],['#30504a',10],['#53805a',5],['#9aa459',1.8]]){
    for(const arm of arms)line(g,colour,width,arm)
    g.translate(1,0)
  }
  if(h>142){
    shape(g,'#ef4e48',[-7,-98,-12,-108,-6,-105,-4,-112,1,-105,6,-109,2,-98])
    circle(g,-3,-102,2.4,'#ffb946')
  }
  g.restore()
}
function canyon(g,i){
  if(i===0){
    streaks(g,'#ffecb94a',88)
    repeat(10,(x,k)=>mesa(g,x+55,445,121+noise(k)*130,145+noise(k+8)*140,true))
    haze(g,187,267,'#ffa365')
  }else if(i===1){
    repeat(4,(x,k)=>{
      if(k%2===0){
        mesa(g,x+101,488,237,251+noise(k)*84,false)
        mesa(g,x+267,488,110,216,false)
      }else{
        // A single concave outline leaves the opening transparent.
        g.save();g.translate(x-80,164+noise(k)*43)
        shape(g,'#86303a',[-109,322,-26,209,8,105,66,34,181,0,289,9,355,56,393,161,475,315,307,331,293,168,265,114,208,88,142,101,95,153,76,237,84,345])
        g.clip()
        shape(g,'#cf4d30',[-60,324,20,81,163,-8,337,-5,415,187,308,98,201,60,78,94,34,252])
        shape(g,'#fa853f',[-5,108,76,11,166,-14,302,0,356,42,187,21,101,44])
        for(let j=0;j<14;j++)line(g,'#60213b60',2+j%5,[-50,j*19+53,213,j*19+23,430,j*19+33])
        shape(g,'#68253b',[43,192,97,103,143,89,181,64,243,76,293,108,344,231,283,187,172,140])
        shape(g,'#ffae5780',[28,142,73,53,140,26,97,68,85,107,69,101])
        shape(g,'#ffca73',[48,41,180,-6,314,6,320,18,190,7,146,20])
        for(let j=0;j<8;j++){
          const u=70+35*j
          shape(g,'#6b203733',[u,39,u+13,42,u+31,118+noise(j)*94,u+8,137])
        }
        g.restore()
      }
    })
    haze(g,282,172,'#f28649')
  }else{
    repeat(11,(x,k)=>{
      const y=390+noise(k)*46
      shape(g,'#70263a',[x-140,520,x+35,y,x+174,y-12,x+367,513,x+367,950,x-140,950])
      shape(g,'#ac3930',[x-88,480,x+35,y,x+174,y-12,x+263,y+26,x+83,y+10])
      if(k%3){
        g.save();g.translate(x+65,y+5);g.scale(k%2?1:-1,1)
        cactus(g,0,0,76+noise(k)*118)
        if(k%2)cactus(g,41,6,56)
        g.restore()
      }
      for(let j=0;j<5;j++){
        const u=x+9+noise(k*5+j)*142,v=y+6+noise(j-k)*15,r=8+noise(k+j)*22
        shape(g,'#55253b',[u-r,v,u-r*.5,v-r*.66,u+r*.57,v-r*.47,u+r,v,u,v+r*.2])
        shape(g,'#e35e34',[u-r,v,u-r*.5,v-r*.66,u+r*.57,v-r*.47,u-r*.27,v-r*.32])
      }
      for(let j=-4;j<=4;j++){
        const v=y+9-noise(j+k)*34+Math.abs(j)*4
        shape(g,j%2?'#253448':'#38434a',[x,y+33,x+j*6,v+11,x+j*11,v,x+6,y+33])
      }
    })
  }
}

function fir(g,x,y,h,shade,light,k){
  g.save();g.translate(x,y);g.scale(h/100,h/100)
  g.fillStyle=shade;g.fillRect(-1.5,-90,3,94)
  for(let j=6;j>=0;j--){
    const b=j*10-100,r=5+j*2.7+noise(k+j)*3
    for(const d of [-1,1]){
      const w=d*r
      shape(g,d<0?shade:light,[0,b,w*.48,b+13,w*.38,b+12,w,b+25,w*.59,b+23,w*.66,b+26,w*.24,b+23,-d,b+27])
    }
  }
  g.restore()
}
// Both waves close at the tile boundary. Grass and soil share the same edge.
function forestEdge(x){
  return 466+13*Math.cos(x*8*Math.PI/tile)+8*Math.sin(x*24*Math.PI/tile)
}
function forest(g,i){
  if(i===0){
    for(let n=0;n<3;n++){
      const colour=['#73a29a','#497f7c','#406a67'][n]
      const hill=x=>249+n*52+54*Math.cos(x*2*Math.PI/tile*3+n*3)+23*Math.sin(x*2*Math.PI/tile*5+n)
      const ridge=[]
      for(let x=0;x<=tile;x+=20)ridge.push(x,hill(x))
      shape(g,colour,[...ridge,tile,900,0,900])
      // Fir crowns extend less than one quarter of their height to either side.
      repeat(220,(x,k)=>fir(g,x,hill(x)+15,23+noise(k)*27,colour,colour,k),16)
      haze(g,174+n*55,158,'#c7e4bd')
    }
  }else{
    const near=i===2
    repeat(near?34:88,(x,k)=>{
      const y=(near?507:409)+35*Math.sin(6*Math.PI*x/tile)
      const h=near?122+noise(k)*198:97+noise(k+58)*97
      fir(g,x,y,h,near?'#113d38':'#246560',near?'#235840':'#418475',k)
    },92)
    haze(g,near?335:244,171,near?'#3d7950':'#b2d8af')
    if(!near){
      for(let j=0;j<12;j++){
        const x=252+noise(j)*1850
        shape(g,fade(g,95,511,'#fff7b900','#fff7b943','#fff7b900'),[x,95,x+noise(j)*90,95,x-193,511,x-318,511])
      }
      streaks(g,'#efffd62b',238)
    }else{
      repeat(6,(x,k)=>{
        const h=285+noise(k)*150
        fir(g,x,513,h,'#092f2b','#16483a',k)
        fir(g,x+60,534,h*.7,'#102f28','#174131',k)
      })
      const edge=[]
      for(let x=0;x<=tile;x+=10)edge.push(x,forestEdge(x))
      shape(g,fade(g,450,630,'#224931','#142f31'),[...edge,tile,950,0,950])
      line(g,'#416c2d',6,edge)
      // Low vegetation and stones sit on the same continuous edge as the grass.
      repeat(35,(x,k)=>{
        const u=x+noise(k)*41,y=forestEdge(u)+5,r=12+noise(k-3)*25
        if(k%3===0){
          shape(g,'#122e30',[u-r,y,u-r*.57,y-r*.64,u+r*.4,y-r*.86,u+r,y,u+r*.3,y+7])
          shape(g,'#42654a',[u-r,y,u-r*.57,y-r*.64,u+r*.4,y-r*.86,u+3,y-7])
          shape(g,'#84a846',[u-r,y-2,u-r*.55,y-r*.75,u+r*.4,y-r*.86,u+4,y-r*.54,u-7,y-r*.49])
        }
        for(let j=-4;j<=4;j++){
          const a=u+j*10,b=y-r*(.6+noise(k*9+j))+.75*Math.abs(j)
          shape(g,j%2?'#1f5531':'#4d7e36',[u,y,a-j*4,b+3,a,b+Math.abs(j)*2,u+6,y+3])
          if(j%3===0)shape(g,'#99bf4666',[u,y,a-j*4,b+3,a,b+Math.abs(j)*2])
        }
        if(k%4===0)for(let j=0;j<5;j++)
          circle(g,u+noise(k+j)*38-17,y-noise(j)*18,1+noise(k-j)*2,'#ffd267')
      },110)
    }
  }
}

function city(g,i){
  if(i===2){
    repeat(5,x=>{
      line(g,'#141738',8,[x,540,x,257,x+21,236,x+82,236])
      line(g,'#546291',2,[x+3,496,x+3,259,x+23,239])
      const glow=g.createRadialGradient(x+56,243,4,x+56,243,67)
      glow.addColorStop(0,'#52f0ff95');glow.addColorStop(1,'#52f0ff00')
      g.fillStyle=glow;g.fillRect(x-11,176,134,134)
      line(g,'#c7ffff',5,[x+28,241,x+83,241])
      shape(g,fade(g,241,476,'#7aeaff50','#86faff00'),[x+26,241,x+84,241,x+197,476,x-39,476])
    })
    repeat(33,x=>line(g,'#171532',6,[x,419,x,508]))
    line(g,'#171532',10,[0,415,tile,415])
    line(g,'#ed3ba126',17,[0,414,tile,414])
    line(g,'#fd5299',3,[0,414,tile,414])
    return
  }
  if(!i)for(let k=0;k<200;k++)circle(g,noise(k)*tile,noise(k+8)*238,noise(7*k)*1.4,'#dae9ffc0')
  const count=i?20:44
  repeat(count,(x,k)=>{
    const w=tile/count*(.62+noise(k)*.47),y=(i?150:115)+noise(k+6)*155
    const light=['#fb7ea2','#60eeff','#ffbf67','#cc8bff'][k%4]
    const wall=i?'#171a41':'#493772'
    g.fillStyle=wall;g.fillRect(x,y,w,450-y)
    if(i&&k%3===1){
      shape(g,wall,[x,y+1,x+w*.31,y-32,x+w,y-53,x+w,y+1])
      line(g,light,2,[x,y,x+w*.31,y-32,x+w,y-53])
      for(let j=0;j<3;j++)line(g,light+'95',2,[x+w*(.4+j*.22),y-23-j*7,x+w*(.4+j*.22),y-2])
    }else if(k%2===0){
      g.fillRect(x+w*.16,y-17,w*.56,18)
      line(g,wall,4,[x+w*.4,y-15,x+w*.4,y-67])
      circle(g,x+w*.4,y-67,8,light+'38')
      circle(g,x+w*.4,y-67,3,light)
    }
    g.fillStyle=i?'#2a2256':'#604481';g.fillRect(x,y,w*.24,390-y)
    if(i&&k%3!==0){
      line(g,light,3,[x+3,346,x+3,y+1,x+w-2,y+1])
      line(g,light+'54',8,[x+3,346,x+3,y+1,x+w-2,y+1])
    }
    for(let a=6;a<w-6;a+=10)for(let b=y+10;b<357;b+=12){
      const on=noise(k*820+a+b*17)
      if(on<.51)continue
      g.fillStyle=on>.83?light+'bb':'#8992ff70'
      g.fillRect(x+a,b,5,4)
    }
    if(i&&k%4===0){
      g.fillStyle='#45285f';g.fillRect(x+w-18,y+28,38,91)
      for(let j=0;j<3;j++){
        const v=y+40+j*24
        line(g,light,4,[x+w-10,v,x+w+1,v+11,x+w+12,v])
      }
    }
  })
  if(!i)return haze(g,115,218,'#eb61af')
  g.fillStyle=fade(g,356,518,'#22235f','#44378a','#171535');g.fillRect(0,356,tile,594)
  line(g,'#ffc6d9',2,[0,357,tile,357])
  repeat(count,(x,k)=>{
    const c=['#fb7ea2','#60eeff','#ffbf67','#cc8bff'][k%4]
    const w=tile/count*(.62+noise(k)*.47)
    g.fillStyle=fade(g,358,488,c+'61',c+'00')
    g.fillRect(x,358,w*.48,130)
    for(let j=0;j<34;j++){
      const a=noise(j+81*k),u=x+(a-.36)*(29+j),v=360+j*3.6+noise(j+k)*3
      const width=7+noise(37*k-j)*w*.67
      g.fillStyle=j%4===0?'#1a184dcc':c+(a>.6?'ac':'55')
      g.fillRect(u,v,width,.9+noise(k+j)*2.8)
    }
  },150)
}

function palm(g,x,y,h,far){
  g.save();g.translate(x,y);g.scale(h/100,h/100)
  g.transform(1,0,(noise(h)-.5)*.51,1,0,0)
  const shade=far?'#478575':'#174e46',lit=far?'#8aa85b':'#75a73e'
  shape(g,far?'#9b7952':'#76432b',[-5,0,4,-47,0,-94,4,-95,10,-49,5,0])
  for(let j=0;j<10;j++){
    const u=j<5?j*1.65:8-(j-5)
    line(g,'#ebaf596e',1.8,[u-3,-j*9,u+3,-j*9-1])
  }
  for(const d of [-1,1])for(let j=0;j<4;j++){
    g.save();g.translate(1,-91);g.scale(d*(.82+.31*noise(h+j+d)),1);g.rotate(-1.12+j*.65+noise(h+j+d)*.32)
    shape(g,shade,[0,0,9,-10,24,-13,36,-9,45,2,49,15,37,5,30,1,29,-5,28,1,19,-2,16,-7,16,-1])
    shape(g,lit,[0,0,10,-11,24,-14,36,-10,45,2,30,-7,22,-9,12,-7])
    shape(g,far?'#daca7366':'#bcd956',[1,0,10,-11,24,-14,37,-9,23,-12,12,-9])
    for(let k=0;k<4;k++){
      const u=12+k*7,v=-6+k*.9
      shape(g,shade,[u,v,u+5,v,u+10,4+k*1.6])
    }
    g.restore()
  }
  g.restore()
}
function dunes(g,y,colour,shadow,offset){
  repeat(4,(x,k)=>{
    x+=offset
    const top=y-102-noise(k+5)*68
    const crest=[x-410,y,x-231,top+77,x-83,top+11,x-38,top,x,top+2]
    shape(g,colour,[...crest,x+138,top+73,x+291,y,x+291,950,x-410,950])
    shape(g,shadow,[x-38,top,x,top+2,x+138,top+73,x+291,y,x+131,y,x+42,top+85,x+15,top+32])
    line(g,'#fff4c9',3,crest)
    for(let j=0;j<3;j++){
      const u=x-99-j*28,v=top+31+j*19
      shape(g,'#fff9b54d',[u-84,v+38,u,v,u+52,v-14,u-3,v+5])
    }
  })
}
function desert(g,i){
  if(!i){
    streaks(g,'#fffdf580',93)
    dunes(g,331,'#fff1c0','#efb775',44)
    dunes(g,413,'#ffde87','#e89852',319)
  }else if(i===1){
    dunes(g,458,'#ffce67','#e38a36',158)
    repeat(16,(x,k)=>{if(noise(k)>.35)palm(g,x,388,52+noise(k)*50,true)})
    g.fillStyle=fade(g,380,486,'#268e94','#5dd5c4','#9cead1','#46b4bf');g.fillRect(0,380,tile,570)
    repeat(16,(x,k)=>{
      if(noise(k)<=.35)return
      const h=52+noise(k)*50
      shape(g,'#739443',[x-64,380,x-5,370,x+48,376,x+72,380])
      shape(g,'#ffde84',[x-67,380,x-5,373,x+68,380])
      for(let j=0;j<20;j++){
        const u=x+noise(k*20+j)*14-7,v=383+j*h*.038,r=j<12?4:6+noise(j+k)*23
        g.fillStyle=j<12?'#20556377':'#337b6877';g.fillRect(u-r,v,2*r,2)
      }
    },84)
    line(g,'#fff5b4',4,[0,380,tile,380])
    for(let j=0;j<138;j++){
      const u=noise(j)*tile,v=382+noise(j+44)*84
      line(g,'#f9ffdd99',2,[u,v,u+49*noise(j+9),v])
    }
  }else{
    repeat(4,(x,k)=>{
      if(k!==2)palm(g,x+76,468,180+noise(k)*105,false)
      palm(g,x+174,478,127+noise(k+6)*42,false)
      shape(g,'#f4af38',[x-94,502,x+28,452,x+103,441,x+244,461,x+481,505,x+481,950,x-94,950])
      shape(g,'#ffe597',[x-94,502,x+28,452,x+103,441,x+244,461,x+103,455])
      for(let j=0;j<22;j++){
        const u=x+52+j*6,v=447+Math.abs(j-9)*1.1
        const a=u+(j-10)*4+noise(k+j)*13,b=v-12-noise(j+k*22)*40
        shape(g,j%2?'#43823e':'#8baa39',[u,v,a-5,b+8,a,b,u+12,v+2])
        if(j%3===0)shape(g,'#cbcf43',[u+5,v,a-5,b+8,a,b,u+8,v])
      }
    })
  }
}
