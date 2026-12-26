import {tile,noise,shape,line,circle,fade} from './vector.js'

// Soil colours run from the deepest rock up to the riding surface.
export const landscapes={
  alpine:{
    sky:['#21436a','#6395ba','#b1d5e8','#ffe6c4'],glow:'#fff5cdcc',sun:'#fff8df',radius:34,
    soil:['#1b2b45','#263d5a','#345273','#4e7592','#5686ae','#94d4f4','#d3f4ff','#fffdfa'],
    rim:'#d8fbff',particle:'#f5fcffa6',spray:['#ffffffde','#a7edffca']
  },
  canyon:{
    paint:canyon,sky:['#583d77','#e47773','#ffb16b','#ffe39b'],glow:'#ffbb55dd',sun:'#ffefac',radius:59,
    soil:['#421f32','#692838','#963937','#c45134','#862c2b','#e56535','#ff9949','#ffb562'],
    rim:'#ffe6ad',particle:'#ffd69389',spray:['#ffd093df','#d96036ef']
  },
  forest:{
    paint:forest,sky:['#4b8693','#98c4b1','#fff1b1','#bcded1'],glow:'#fffccde0',sun:'#fffde5',radius:31,
    soil:['#241e27','#422e2e','#5c3c2e','#875336','#38372a','#457127','#83b737','#b8d85a'],
    rim:'#effc99',particle:'#fdfdb477',spray:['#bd7f41','#633421']
  },
  city:{
    paint:city,sky:['#100f37','#302278','#a74696','#ff9097'],glow:'#77b1ffb8',sun:'#c4faff',radius:41,
    soil:['#0d1128','#211e42','#443776','#af50ad','#482c69','#fc419a','#2e4371','#657aa1'],
    rim:'#82faff',particle:'#99ceff83',spray:['#bbebffbc','#599ee8bc']
  },
  desert:{
    paint:desert,sky:['#147cb6','#5acbe0','#ffefc0','#ffdda3'],glow:'#fff6b8eb',sun:'#ffffe5',radius:44,
    soil:['#834123','#a55426','#c5742a','#e5923a','#b5692a','#f7a940','#ffcd64','#ffe497'],
    rim:'#fff7db',particle:'#fff2bd99',spray:['#fff1c6e8','#e9a23ee6']
  }
}

// Offscreen tiles wrap on both sides, including objects straddling a seam.
function repeat(count,draw){
  const overlap=Math.ceil(count*550/tile)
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
  for(const [colour,width] of [['#413345',13],['#366052',9],['#74904f',3]]){
    g.lineCap='round';g.lineJoin='round'
    line(g,colour,width,[0,0,0,-94])
    line(g,colour,width,[0,-33,-18,-34,-25,-43,-25,-65])
    line(g,colour,width,[0,-56,15,-58,21,-66,21,-80])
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
      for(let j=0;j<10;j++)shape(g,'#343746',[x,y+33,x-42+j*8,y+7-noise(j+k)*34,x+13,y+33])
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
function forest(g,i){
  if(i===0){
    for(let n=0;n<3;n++){
      const colour=['#73a29a','#497f7c','#406a67'][n]
      const hill=x=>249+n*52+54*Math.cos(x*2*Math.PI/tile*3+n*3)+23*Math.sin(x*2*Math.PI/tile*5+n)
      const ridge=[]
      for(let x=0;x<=tile;x+=20)ridge.push(x,hill(x))
      shape(g,colour,[...ridge,tile,900,0,900])
      repeat(220,(x,k)=>fir(g,x,hill(x)+15,23+noise(k)*27,colour,colour,k))
      haze(g,174+n*55,158,'#c7e4bd')
    }
  }else{
    const near=i===2
    repeat(near?34:88,(x,k)=>{
      const y=(near?507:409)+35*Math.sin(6*Math.PI*x/tile)
      const h=near?122+noise(k)*198:97+noise(k+58)*97
      fir(g,x,y,h,near?'#113d38':'#246560',near?'#235840':'#418475',k)
    })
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
        for(let j=0;j<9;j++){
          const u=x+j*44,y=446+noise(k+j)*56
          for(let d=-3;d<=3;d++)shape(g,d%2?'#244b24':'#568532',[u,y,u+d*16,y-56+Math.abs(d)*12,u+10,y])
        }
      })
    }
  }
}

function city(g,i){
  if(i===2){
    repeat(5,x=>{
      line(g,'#141738',8,[x,540,x,257,x+21,236,x+82,236])
      line(g,'#67faff',5,[x+28,241,x+83,241])
      shape(g,fade(g,241,476,'#7aeaff50','#86faff00'),[x+26,241,x+84,241,x+197,476,x-39,476])
    })
    repeat(33,x=>line(g,'#171532',6,[x,419,x,508]))
    line(g,'#171532',10,[0,415,tile,415])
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
    if(k%2===0){
      g.fillRect(x+w*.16,y-17,w*.56,18)
      line(g,wall,4,[x+w*.4,y-15,x+w*.4,y-67])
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
  repeat(27,(x,k)=>{
    const c=['#ff64a5','#54deff','#ffb772'][k%3]
    for(let j=0;j<27;j++){
      const u=x+noise(j+k)*32-16,v=360+j*4
      line(g,c+(j%3?'98':'44'),2,[u-j*.5,v,u+noise(k-j)*27,v])
    }
  })
}

function palm(g,x,y,h,far){
  g.save();g.translate(x,y);g.scale(h/100,h/100)
  const shade=far?'#478575':'#174e46',lit=far?'#8aa85b':'#75a73e'
  shape(g,far?'#9b7952':'#76432b',[-5,0,4,-47,0,-94,4,-95,10,-49,5,0])
  for(let j=0;j<10;j++){
    const u=j<5?j*1.65:8-(j-5)
    line(g,'#ebaf596e',1.8,[u-3,-j*9,u+3,-j*9-1])
  }
  for(const d of [-1,1])for(let j=0;j<4;j++){
    g.save();g.translate(1,-91);g.scale(d,1);g.rotate(-1.04+j*.65+noise(j+d)*.22)
    shape(g,shade,[0,0,9,-10,24,-13,36,-9,45,2,49,15,37,5,30,1,29,-5,28,1,19,-2,16,-7,16,-1])
    shape(g,lit,[0,0,10,-11,24,-14,36,-10,45,2,30,-7,22,-9,12,-7])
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
    g.fillStyle=fade(g,380,486,'#4abbaa','#8ae7ca','#46b4bf');g.fillRect(0,380,tile,570)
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
      for(let j=0;j<17;j++){
        const u=x+65+j*7
        shape(g,j%2?'#659636':'#aebb3d',[u,452,u+j*4-37,412-noise(j)*23,u+12,454])
      }
    })
  }
}
