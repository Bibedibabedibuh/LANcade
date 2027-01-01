import {main,position} from './alpine.js'

// Four 128 px paintings per course page. The thin border keeps the mip
// filter away from the adjacent facade. Faces run left to right, top down.
function paintings(pages,baked){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const ctx=c.getContext('2d',{willReadFrequently:true})
  const ink='#402522',cream='#ffefc3',slate='#253238'
  const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  function line(x,y,u,v,width,color){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v)
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
  }
  function label(name,y,bg,fg){
    rect(17,y,94,23,ink);rect(19,y+2,90,19,bg)
    ctx.textAlign='center'
    if(name==='POST'){
      ctx.font='1000 18px system-ui';ctx.fillStyle=fg
      ctx.fillText(name,64,y+18,84)
      return
    }
    ctx.font='900 17px Georgia,serif';ctx.fillStyle=ink
    ctx.fillText(name,65,y+18,84)
    ctx.fillStyle=fg;ctx.fillText(name,64,y+17,84)
  }
  let slot=0,seed=931,layer
  function paint(draw){
    if(baked){
      if(slot===0)layer=pages.push(baked())-1
      const u=(slot&1)*128,v=(slot>>1)*128
      slot=(slot+1)%4
      return {layer,u,v}
    }
    rect(0,0,128,128,ink)
    draw()
    const data=ctx.getImageData(0,0,128,128).data
    if(slot===0)layer=pages.push(new Uint8Array(256*256*4))-1
    const u=(slot&1)*128,v=(slot>>1)*128
    slot=(slot+1)%4
    // Chipped paint and broad patches of grime, baked once at load time.
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const src=4*(x+y*128),dst=4*(x+u+256*(y+v))
      seed=Math.imul(seed,1664525)+1013904223>>>0
      const grain=(seed>>>27)-16+7*Math.sin((x>>3)*2.1+(y>>3)*.74)+5*Math.cos(y*.24+x*.17)
      for(let j=0;j<3;j++)pages[layer][dst+j]=Math.min(255,Math.max(0,data[src+j]+grain))
      // These solids need no transparency. Store the lit panes in alpha,
      // above the shadow cutout threshold, before weathering the paint.
      const rgb=data[src]<<16|data[src+1]<<8|data[src+2]
      pages[layer][dst+3]=rgb===0xffe694||rgb===0xefa444||rgb===0xf2c873?128:255
    }
    return {layer,u,v}
  }
  function masonry(){
    rect(0,0,128,128,'#574d45')
    for(let j=0;j<10;j++)for(let k=-1;k<5;k++){
      const x=k*29+(j%2)*14,y=j*13
      rect(x,y,28,12,['#998375','#73675c','#aa9e8a','#8c8275'][(j*5+k+4)%4])
      rect(x,y,27,2,'#b3a995')
    }
  }
  function boards(color,y,h){
    rect(0,y,128,h,color)
    for(let j=y;j<y+h;j+=8){
      rect(0,j,128,2,'#2b111586');rect(0,j+2,128,1,'#ffecb933')
      rect((j*13)%115,j+3,1,4,'#30160b80')
    }
  }
  function window(x,y,w,h,trim,lit,flowers=false){
    rect(x-w/2-3,y-3,w+6,h+9,'#30171d66')
    for(const s of [-1,1]){
      const left=x+s*(w/2+6)-4
      rect(left,y-1,8,h+2,trim)
      for(let j=1;j<h;j+=5)rect(left,j+y,8,2,'#1c130e66')
    }
    rect(x-w/2-1,y-2,w+2,h+4,cream)
    rect(x-w/2,y,w,h,ink)
    rect(x-w/2+1,y+2,w-2,h-3,lit?'#efa444':'#30404c')
    rect(x-w/2+1,y+9,w-2,h-10,lit?'#ffe694':'#557081')
    rect(x-1,y,2,h,ink);rect(x-w/2,y+h*.43,w,2,ink)
    rect(x-w/2-3,y+h,w+6,3,cream)
    if(flowers){
      rect(x-w/2-2,y+h-4,w+4,8,'#315827')
      rect(x-w/2,y+h+3,w,4,'#8a3820')
      for(let i=0;i<5;i++)rect(x-w/2+4*i,y+h-6+i%2*3,4,5,i%2?'#ffcd59':'#f73838')
    }
  }
  function wall(kind,front){
    const [ground,trim,timber,name]=styles[kind]
    return paint(()=>{
      if(kind==='barn'||kind==='lodge')boards(ground,0,128)
      else rect(0,0,128,128,ground)
      if(timber)boards(timber,0,61)
      if(kind==='garage'||kind==='post'){
        rect(0,28,128,11,trim)
        if(kind==='garage')for(let j=0;j<16;j++)rect(j*8,28+(j%2)*5,8,6,cream)
      }
      const beams=kind==='barn'?cream:ink
      for(const x of [1,122])rect(x,0,5,128,beams)
      rect(0,0,128,10,'#29192369');rect(0,0,128,4,beams)
      rect(0,119,128,9,beams)
      if(kind==='chapel'){
        for(const x of [25,64,103]){
          for(let j=0;j<3;j++){
            const r=12-3*j
            ctx.fillStyle=['#a9906f',cream,'#284052'][j]
            ctx.beginPath();ctx.arc(x,44,r,Math.PI,2*Math.PI);ctx.fill()
            ctx.fillRect(x-r,44,r*2,53-j*3)
          }
          rect(x-1,37,2,54,'#dca153');rect(x-6,58,12,3,cream)
        }
        return
      }
      if(kind==='barn'&&front){
        rect(25,33,78,95,cream);rect(29,38,70,90,'#612625')
        for(let x=30;x<99;x+=6)rect(x,38,4,90,'#a1311c')
        for(const x of [32,96])line(x,40,128-x,121,4,cream)
        rect(63,38,3,90,ink)
        return
      }
      if(timber){
        rect(0,56,128,6,ink)
        for(const x of [25,64,103])window(x,15,16,30,trim,x!==64,kind!=='hotel')
      }
      if(front&&name)label(name,timber?58:12,trim,cream)
      if(front&&kind==='garage'){
        for(const x of [10,67]){
          rect(x,43,51,85,ink)
          for(let j=0;j<8;j++)rect(x+2,46+j*10,47,9,j===2?slate:'#9a9b91')
          for(let j=0;j<4;j++)rect(x+4+j*11,67,8,5,'#4e6873')
        }
        return
      }
      const low=timber?85:50
      if(front){
        rect(51,low-4,26,128-low+4,ink);rect(54,low,20,126-low,trim)
        rect(57,low+4,14,14,'#f2c873');rect(69,low+22,3,3,cream)
        for(const x of [26,102])window(x,low,20,timber?24:44,trim,true,kind!=='post')
        if(kind==='post'){
          rect(83,89,13,22,'#74512a');rect(84,90,11,20,'#ffc01b')
          rect(86,95,7,3,ink)
        }
      }else{
        const xs=kind==='hotel'||kind==='cafe'?[34,94]:[26,64,102]
        for(const x of xs)window(x,timber?78:45,xs.length===2?29:16,timber?27:42,trim,x===64,kind==='farm')
        if(kind==='post'||kind==='garage')label(name,10,trim,cream)
        if(kind==='hotel'||kind==='cafe')label(name,53,trim,cream)
      }
    })
  }
  const styles={
    lodge:['#915134','#345c53'],barn:['#b73829','#82382a'],
    hotel:['#e6c189','#2e6968','#754231','CLAN WARS'],
    garage:['#c9c4aa','#ad2c20',null,'JUMP PRIX'],
    cafe:['#f6d79d','#ab2b22','#9a5230','POGO RUSH'],
    inn:['#f0e2bb','#326153','#673d2a','CASTLE CARNAGE'],
    post:['#e9b64d','#264443',null,'POST'],
    bakery:['#a4c6bf','#20556a',null,'BRICKSTORM'],
    chapel:['#ede1bf'],farm:['#f3d9a8','#8e2921','#874a28']
  }
  const walls={}
  for(const kind of Object.keys(styles))walls[kind]=[wall(kind,true),wall(kind,false)]
  const clock=paint(()=>{
    rect(0,0,128,128,'#ebd7b4')
    for(const [r,color] of [[55,ink],[51,'#c2914c'],[46,cream]]){
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(64,64,r,0,Math.PI*2);ctx.fill()
    }
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,x=Math.sin(a),y=Math.cos(a)
      line(64+x*40,64+y*40,64+x*32,64+y*32,5,ink)
    }
    line(64,64,43,51,8,ink);line(64,64,89,42,6,ink)
  })
  const plaster=paint(()=>{
    rect(0,0,128,128,'#ede1bf')
    for(let i=0;i<16;i++)for(const x of [0,118])rect(x,i*8,10,7,i%2?'#c5af89':'#d0bc93')
    rect(0,116,128,12,'#968578')
  })
  const crest=paint(()=>{
    rect(0,0,128,128,'#84211c')
    rect(4,4,120,120,'#e9ad33');rect(10,10,108,108,'#812619')
    // Gilded castle and pennant on the inn's hanging enamel sign.
    rect(62,16,3,28,cream);rect(65,17,21,10,'#ffc147')
    for(const x of [20,48,76]){
      const top=x===48?37:49
      rect(x+3,top+9,26,81-top,'#c67326')
      rect(x+3,top+9,20,81-top,'#ffb129')
      for(let j=0;j<3;j++)rect(x+12*j,top,8,10,cream)
      rect(x,top+8,32,5,cream);rect(x+13,top+17,6,12,ink)
    }
    rect(54,73,20,17,ink);rect(58,69,12,5,ink)
    ctx.font='900 16px Georgia,serif';ctx.textAlign='center';ctx.fillStyle=cream
    ctx.fillText('CARNAGE',64,109,96)
  })
  const face=paint(()=>{
    rect(0,0,128,128,'#e29658');rect(0,0,128,29,'#67381d')
    for(const x of [26,80])rect(x,49,21,20,slate)
    rect(43,83,42,21,ink);rect(43,83,42,8,cream)
  })
  const barrier=paint(()=>{
    boards('#a7241b',0,128)
    for(let x=0;x<160;x+=32)line(x,0,x-16,128,9,cream)
  })
  return {walls,clock,plaster,crest,face,barrier,stone:paint(masonry),logs:paint(()=>boards('#79412a',0,128))}
}

// Node, side, setback, half-width, half-depth, eaves, rise, roof, use,
// turn towards the incoming cars, ridge direction and hip length.
const lots=new Map([
  [589,[-1,402,98,93,94,58,4,'lodge',.29,true]],
  [592,[1,398,117,109,123,81,7,'barn',.34,true]],
  [593,[-1,384,145,86,174,59,13,'hotel',.16,false,61]],
  [595,[1,395,137,75,97,12,22,'garage',.12]],
  [597,[-1,414,105,82,147,72,22,'cafe',.36,true]],
  [599,[1,380,123,92,155,64,4,'inn',.24,false,23]],
  [2,[-1,354,114,83,98,64,13,'post',.17,false,75]],
  [3,[1,391,100,81,108,62,7,'bakery',.42,true]],
  [6,[-1,382,131,69,137,96,13,'chapel',.11]],
  [7,[1,363,137,88,131,53,22,'farm',.15]],
  [506,[-1,401,114,83,102,51,7,'lodge',.11]],
  [512,[1,415,125,108,115,72,13,'barn',.15]],
  [522,[-1,362,135,97,133,51,22,'farm',.21]]
])

export function alpineVillage(pages,{box,tri,quad,post,roofs,ground,fir},baked){
  const {walls,clock,stone,logs,plaster,crest,face,barrier}=paintings(pages,baked)
  const lamps=[]
  // Local +X is right when looking at the front door, +Z goes into the house.
  function house(i,side,distance,w,d,h,rise,tile,kind,turn,cross=false,hip=0){
    const p=main[i],c=Math.cos(turn),s=-Math.sin(turn)*side
    const f=(x,y,z)=>position(p,side*(distance+z*c-x*s),y,-side*(x*c+z*s))
    const [front,flank]=walls[kind]
    // Reuse the painted strip on the exposed fascia. A timber beam takes
    // its place on the wall behind the awning or balcony.
    function fascia(row,width,top,bottom,z){
      const y=h-(row-2)*(h-10)/124
      quad(f(-w,y+1,-d-1),f(w,y+1,-d-1),f(w,y-24*(h-10)/124,-d-1),f(-w,y-24*(h-10)/124,-d-1),4)
      quad(f(-width,top,z),f(width,top,z),f(width,bottom,z),f(-width,bottom,z),
        front,1,0,(row-2)/124,(row+21)/124)
    }
    const peak=h+rise,roof=roofs.get(tile)
    box(f,0,-94,0,w+2,104,d+2,stone)
    for(const e of [-1,1]){
      quad(f(-e*w,h,-e*d),f(e*w,h,-e*d),f(e*w,10,-e*d),f(-e*w,10,-e*d),e===1?front:flank,e===1?1:.79)
      quad(f(e*w,h,-e*d),f(e*w,h,e*d),f(e*w,10,e*d),f(e*w,10,-e*d),flank,e===side?.95:.76)
    }
    // Turn the gable independently of the entrance. The two triangular
    // planes at the ends close the short ridge on half-hipped roofs.
    const g=cross?((x,y,z)=>f(z,y,-x)):f
    const a=cross?d:w,b=cross?w:d,B=b+16,A=a+(hip?16*hip/B:15)
    const lip=h-16*rise/b
    for(const e of [-1,1]){
      quad(g(-A,lip,e*B),g(A,lip,e*B),g(A-hip,peak,0),g(-A+hip,peak,0),roof,e>0?.77:1)
      box(g,0,lip-6,e*B,A,6,2,4)
      if(hip){
        tri(g(e*A,lip,-B),g(e*A,lip,B),g(e*(A-hip),peak,0),roof,e<0?.93:.79)
        box(g,e*A,lip-6,0,2,6,B,4)
      }else{
        tri(g(e*a,h,-b),g(e*a,h,b),g(e*a,peak,0),kind==='chapel'?plaster:logs)
        for(const z of [-B,B])post(g(e*A,lip-5,z),g(e*A,peak-5,0),6,2,kind==='barn'?0:4)
        if(rise>36){
          box(g,e*a,h+6,0,2,rise*.46,14,kind==='barn'?0:4)
          box(g,e*(a+2),h+9,0,2,rise*.36,10,kind==='lodge'?24:23)
        }
      }
    }
    box(g,0,peak-3,0,A-hip,6,4,tile)
    if(!['garage','barn','chapel'].includes(kind)){
      const x=(i%2?1:-1)*a*.36
      box(g,x,peak-40,b*.37,11,64,12,stone)
      box(g,x,peak+24,b*.37,14,6,15,4)
      box(f,0,1,-d-8,28,10,11,stone)
    }
    if(kind==='inn'||kind==='hotel'||kind==='farm'){
      const width=kind==='farm'?w*.52:w-6
      const story=h*.54
      box(f,0,story-7,-d-13,width,7,16,4)
      if(kind!=='farm')fascia(58,width,story+1,story-20,-d-32)
      box(f,0,story+21,-d-28,width,4,3,6)
      const n=Math.floor(width/7)
      for(let j=0;j<=n;j++)box(f,(2*j/n-1)*width,story,-d-28,4,21,2,5)
      for(const x of [-width*.72,0,width*.72]){
        box(f,x,story+12,-d-33,22,10,5,8)
        for(let j=-2;j<=2;j++)box(f,x+j*8,story+19,-d-34,4,7+(j&1)*4,5,j%2?1:2)
      }
      if(kind==='hotel'){
        for(const x of [-77,58]){
          box(f,x,h-1,-d*.68,22,34,32,logs)
          box(f,x,h+3,-d*.68-32,14,24,2,21)
          box(f,x,h+3,-d*.68-35,2,24,1,0)
          box(f,x,h+14,-d*.68-35,14,2,1,0)
          box(f,x,h+33,-d*.68,26,6,38,roof)
        }
      }else if(kind==='inn'){
        // Projecting gilded inn sign, legible from the grid.
        box(f,w-12,h*.78,-d-33,3,5,35,3)
        box(f,w-12,h*.78-47,-d-46,4,47,21,2)
        for(const s of [-1,1]){
          const sign=(u,y)=>f(w-12+5*s,h*.78-y,-d-46+s*u)
          quad(sign(-21,4),sign(21,4),sign(21,47),sign(-21,47),crest)
        }
      }
    }
    if(kind==='cafe'||kind==='bakery'||kind==='garage'){
      const garage=kind==='garage',height=garage?74:kind==='bakery'?78:57
      const depth=garage?94:39,n=garage?1:13
      const shade=garage?22:kind==='cafe'?1:19
      for(let j=0;j<n;j++){
        const x=(2*j/n-1)*w,u=x+2*w/n,m=j%2?0:shade
        quad(f(x,height,-d),f(u,height,-d),f(u,height-12,-d-depth),f(x,height-12,-d-depth),garage?roof:m)
        quad(f(x,height-12,-d-depth),f(u,height-12,-d-depth),f(u,height-20,-d-depth),f(x,height-20,-d-depth),m,.79)
      }
      if(garage)fascia(12,w,height+5,height-20,-d-depth-1)
      if(garage)for(const e of [-1,1]){
        box(f,e*112,-10,-d-83,4,72,4,0)
        box(f,e*65,-6,-d-76,10,32,9,1)
        box(f,e*65,26,-d-76,11,17,10,0)
        box(f,e*65,30,-d-86,8,9,1,3)
      }
    }
    if(kind==='chapel'){
      const t=(x,y,z)=>f(x-w-45,y,z-24)
      box(t,0,-34,0,46,277,46,plaster)
      box(t,0,159,0,49,9,49,15)
      box(t,0,239,0,54,9,54,4)
      for(let k=0;k<4;k++){
        const x=[-1,1,1,-1],z=[-1,-1,1,1],j=(k+1)%4
        const q=(n,h,r)=>t(x[n]*r,h,z[n]*r)
        quad(q(k,248,62),q(j,248,62),q(j,281,34),q(k,281,34),roof,.7+.1*k)
        tri(q(k,281,34),q(j,281,34),t(0,395,0),roof,.73+.1*k)
        const dial=(u,y,v=0)=>t((47+v)*(x[k]+x[j])/2+u*(x[j]-x[k])/2,y,(47+v)*(z[k]+z[j])/2+u*(z[j]-z[k])/2)
        quad(dial(-34,237),dial(34,237),dial(34,169),dial(-34,169),clock)
        box(dial,0,86,0,10,44,2,3)
      }
      box(t,0,390,0,3,34,3,2);box(t,0,411,0,3,5,13,2)
      box(t,0,0,-47,21,64,2,logs)
      box(t,0,62,-57,29,8,19,roof)
    }
    if(kind==='barn'&&i===592){
      for(let j=0;j<10;j++){
        const edge=(k,y,r)=>f(-w-52+Math.cos(k*Math.PI/5)*r,y,31+Math.sin(k*Math.PI/5)*r)
        const shade=.8+.23*Math.cos(j*Math.PI/5)
        quad(edge(j,-30,42),edge(j+1,-30,42),edge(j+1,174,42),edge(j,174,42),16,shade)
        for(const y of [63,148,169])quad(edge(j,y,43),edge(j+1,y,43),edge(j+1,y+5,43),edge(j,y+5,43),13,shade)
        tri(edge(j,174,48),edge(j+1,174,48),edge(0,210,0),roofs.get(22),shade)
      }
    }
  }

  function site(i,side,along=0){
    const p=main[i],[x,y,z]=position(p,side,0,along)
    const base=(ground(x,z)??y)-y
    return (u,h,v)=>position(p,side+u,base+h,along+v)
  }
  function terrace(i,along,tint){
    const f=site(i,-263,along)
    box(f,0,-5,0,3,78,3,4)
    box(f,0,26,0,19,4,19,logs)
    for(const s of [-1,1])box(f,0,-3,s*26,15,17,5,5)
    for(let k=0;k<8;k++){
      const rim=j=>f(44*Math.cos(j*Math.PI/4),58,44*Math.sin(j*Math.PI/4))
      tri(rim(k),rim(k+1),f(0,79,0),k%2?0:tint)
    }
  }
  function lantern(i,side,along){
    const f=site(i,side,along)
    lamps.push(f(0,102,0))
    box(f,0,-9,0,8,31,8,13)
    box(f,0,21,0,3,68,3,3)
    box(f,0,87,0,10,5,10,3)
    box(f,0,92,0,9,21,9,24)
    for(const x of [-9,9])for(const z of [-9,9])box(f,x,92,z,1.4,21,1.4,3)
    for(const e of [-1,1]){
      tri(f(-14,113,14*e),f(14,113,14*e),f(0,128,0),3)
      tri(f(14*e,113,-14),f(14*e,113,14),f(0,128,0),13)
    }
  }
  function planter(i,side,along){
    const f=site(i,side,along)
    box(f,0,-6,0,13,22,32,logs)
    box(f,0,15,0,14,4,33,4)
    for(let k=-3;k<=3;k++){
      const x=k%2*4,h=26+Math.cos(8*k)*4
      box(f,x,18,k*9,8,h-16,6,k%2?9:10)
      box(f,x,h,k*9,4,7,5,k%3?1:0)
    }
  }
  function fans(i,side,count){
    const e=Math.sign(side),f=site(i,side)
    for(const v of [-1,1])box(f,0,-8,v*count*14,3,41,3,4)
    box(f,0,10,0,3,18,count*14,barrier)
    for(let n=0;n<count;n++){
      const z=28*(n-(count-1)/2),k=(i+3*n)%7
      const g=site(i,side+e*(15+k),z)
      const h=35+(k%4)*4,shirt=[1,21,0,2,19,10,31][k]
      for(const s of [-1,1])box(g,0,-3,s*4,5,h-16,3,3)
      box(g,0,h-19,0,7,19,9,shirt)
      const head=(u,y,v)=>g(e*v,h+y,e*u)
      box(head,0,0,0,6,13,6,6)
      quad(head(-6,13,-6.5),head(6,13,-6.5),head(6,0,-6.5),head(-6,0,-6.5),face)
      box(head,0,5,5,6,7,2,4)
      box(head,0,11,0,7,5,7,k%2?4:shirt)
      if(k%2===0)box(head,0,11,-8,7,2,3,shirt)
      for(const s of [-1,1]){
        const up=k%3===0||n===1&&s===1
        const a=g(0,h-10,s*8),b=g(-e*7,h+(up?6:-14),s*15)
        post(a,b,6,3,shirt)
        box(g,-e*7,h+(up?5:-16),s*15,3,6,3,6)
      }
      if(n===1){
        box(g,-e*7,h-12,15,1,69,1,4)
        for(let j=0;j<3;j++){
          const a=h+56-j*9,b=g(-e*7,a-5,57),c=g(-e*7,a-14,57)
          b.flag=c.flag=true
          quad(g(-e*7,a,15),b,c,g(-e*7,a-9,15),j===1?0:1)
        }
      }
    }
  }
  // Slightly raised paving follows the road grade. Only the shop fronts
  // have a sidewalk, with open grass between the outlying farms.
  function paving(i,e,width,endWidth){
    const f=(j,u,h)=>position(main[j],e*u,h)
    const a=178+width,b=178+endWidth
    quad(f(i,178,4),f(i,a,4),f(i+1,b,4),f(i+1,178,4),stone,1.06)
    for(const [u,v] of [[178,178],[a,b]])quad(f(i,u,-10),f(i,u,4),f(i+1,v,4),f(i+1,v,-10),15)
    for(const [j,u] of [[i,a],[i+1,b]])quad(f(j,178,-9),f(j,u,-9),f(j,u,4),f(j,178,4),15)
  }
  function span(i){
    const lot=lots.get(i)
    if(lot)house(i,...lot)
    if(i>=592&&i<=597)paving(i,-1,i===592?107:183,i===597?142:183)
    if(i>=594&&i<=595)paving(i,1,186,186)
    if(i>=1&&i<=2)paving(i,-1,142,142)
    if(i>=2&&i<=3)paving(i,1,168,173)
    if(i===593){lantern(i,-203,-57);planter(i,-208,31)}
    if(i===597){terrace(i,-62,1);terrace(i,53,10);lantern(i,-201,-105)}
    if(i===596)lantern(i,211,-10)
    if(i===599)planter(i,235,-14)
    if(i===2){lantern(i,-201,-87);planter(i,-209,46)}
    if(i===3){lantern(i,213,-77);planter(i,215,37)}
    if(i===595)fans(i,-197,5)
    if(i===598)fans(i,201,4)
    if(i===599)fans(i,-206,6)
    if(i===1)fans(i,202,5)
    if(i===4)fans(i,209,3)
    if(i===0){
      for(const [j,d,h] of [[0,-352,169],[1,382,174],[4,-389,162],[5,342,216],[8,-352,190],
        [9,-457,147],[10,335,168],[591,-333,183],[594,422,132],[598,-395,140],
        [596,-484,139],[2,495,180],[5,-526,211]])
        fir(site(j,d)(0,-11,0),h)
    }
  }
  return {span,lamps}
}
