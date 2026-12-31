// Each map packs only the finishes it needs. Keep eight texels of edge
// padding around each tile for oblique views and the smaller mip levels.
const size=192,pad=8,step=size+pad*2,side=step*3
export function detailAtlas(){
  const slots=new Map()
  let baked=false
  function slot(name){
    if(slots.has(name))return slots.get(name)
    if(baked||slots.size>=9)throw Error('Static prop atlas: '+name)
    const x=(slots.size%3)*step+pad,y=Math.floor(slots.size/3)*step+pad
    const tile={x,y,u:x/side,v:1-(y+size)/side,span:size/side}
    slots.set(name,tile)
    return tile
  }
  function bake(){
    baked=true
    const c=document.createElement('canvas'),tile=document.createElement('canvas')
    c.width=c.height=side;tile.width=tile.height=256
    const p=c.getContext('2d',{willReadFrequently:true}),brush=tile.getContext('2d',{willReadFrequently:true})
    for(const [name,{x,y}] of slots){
      brush.save();paint(brush,name);brush.restore()
      // Clamp to the last texel instead of wrapping to another object's colour.
      const spans=[[0,1,-pad,pad],[0,256,0,size],[255,1,size,pad]]
      for(const [u,w,a,b] of spans)for(const [v,h,d,e] of spans)p.drawImage(tile,u,v,w,h,x+a,y+d,b,e)
    }
    return c
  }
  return {slot,bake}
}

function paint(p,name){
  let seed=119
  for(const ch of name)seed=seed*31+ch.charCodeAt(0)>>>0
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const rect=(x,y,w,h,c)=>{p.fillStyle=c;p.fillRect(x,y,w,h)}
  const circle=(x,y,r,c)=>{
    p.beginPath();p.arc(x,y,r,0,Math.PI*2);p.fillStyle=c;p.fill()
  }
  const rim=(x,y,r,w,c)=>{
    p.beginPath();p.arc(x,y,r,0,Math.PI*2);p.lineWidth=w;p.strokeStyle=c;p.stroke()
  }
  const frame=(inset,w,c)=>{
    p.lineWidth=w;p.strokeStyle=c;p.strokeRect(inset,inset,256-2*inset,256-2*inset)
  }
  function gradient(g,...colors){
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
    return g
  }
  const radial=(...colors)=>gradient(p.createRadialGradient(128,128,0,128,128,128),...colors)
  const screw=(x,y)=>{
    circle(x,y+1,4,'#191919af');circle(x,y,3,'#cac4b3')
    rect(x-2,y-1,4,2,'#464038')
  }
  const ink='#282625',gold='#ecbc70'
  function stamp(word,x,y,h,c){
    p.fillStyle=c;p.font='bold '+h+'px Arial';p.textAlign='center';p.fillText(word,x,y,220)
  }
  rect(0,0,256,256,'#e1dcd0')
  switch(name){
    case 'slats':
    case 'cooperage':{
      for(let j=0;j<8;j++){
        const x=j*32
        rect(x,0,32,256,['#c29565','#ce9e71','#e1b688','#cea475'][j%4])
        for(let l=0;l<60;l++){
          const a=x+random()*30,b=random()*300-60
          p.beginPath();p.moveTo(a,b);p.quadraticCurveTo(a+4*random()-2,b+30,a,b+110*random())
          p.strokeStyle=l%3?'#5e312234':'#fff1c347';p.lineWidth=.4+random()*1.8;p.stroke()
        }
        rect(x,0,2,256,'#623e2b');rect(x+2,0,2,256,'#f3d09d')
        if(name==='slats')for(const y of [15,241])screw(x+16,y)
      }
      if(name==='cooperage'){
        rim(128,128,108,14,'#5e351f99');rim(128,128,101,2,'#ffdea8')
        rim(128,128,68,4,'#58321a');rim(128,128,61,2,'#58321a')
        stamp('VINO',128,128,34,'#59331d');stamp('N° 08',128,155,19,'#59331d')
      }
      break
    }
    case 'sheet':
    case 'shutter':{
      const blind=name==='shutter'
      if(blind){
        for(let j=8;j<243;j+=24)rect(10,j,236,24,gradient(p.createLinearGradient(0,j,0,j+24),'#625849','#e2dfcd','#fbf7f0'))
        frame(8,15,'#beb6a1')
      }else{
        for(let j=0;j<700;j++)rect(random()*256,random()*256,random()*2,random()*57,random()<.4?'#57433421':'#ffffff41')
        for(const y of [10,123,246]){
          rect(0,y,256,3,'#4439338c');rect(0,y+3,256,3,'#fcf4e3')
          for(let x=14;x<250;x+=38)screw(x,y-5)
        }
        for(let j=0;j<63;j++){
          const x=random()*256,y=random()*256
          rect(x,y,random()*14,1+random()*2,'#663f2794')
          rect(x,y-1,random()*8,1,'#fcf4e3')
        }
      }
      break
    }
    case 'fan':{
      rect(0,0,256,256,radial('#6f8387','#1b272e','#091318','#2f414e'))
      for(let j=0;j<15;j++){
        p.save();p.translate(128,128);p.rotate(j*2*Math.PI/15)
        p.beginPath();p.moveTo(12,1);p.quadraticCurveTo(57,-38,107,-27)
        p.lineTo(112,1);p.quadraticCurveTo(70,-17,12,9)
        p.fillStyle=gradient(p.createLinearGradient(0,-29,0,3),'#aac1cc','#5a6873','#293237')
        p.fill();p.restore()
      }
      for(let r=40;r<114;r+=14)rim(128,128,r,3,'#101e23')
      rim(128,128,116,8,'#918d7e');rim(128,128,120,3,'#232a30')
      for(let j=0;j<12;j++)screw(128+115*Math.sin(j*.524),128+115*Math.cos(j*.524))
      circle(128,128,25,'#363d46');circle(128,128,18,'#ada595')
      break
    }
    case 'freight':
    case 'invoice':{
      rect(0,0,256,256,'#f7edd1');frame(6,4,'#896952')
      if(name==='freight'){
        rect(10,11,236,48,'#32383a');stamp('LC  /  284',128,48,38,'#f4e5bb')
        for(let x=21;x<229;x+=4)rect(x,116,1+random()*3,75,ink)
        stamp('CARGO',74,97,26,ink);stamp('7  04128   64',127,220,21,ink)
        rect(154,72,81,32,'#c96935');stamp('04',194,97,24,ink)
      }else{
        rect(18,18,96,23,'#43728a')
        for(let y=53;y<224;y+=11)rect(20,y,73+random()*139,4,'#606055')
        rect(137,158,98,65,'#ac6541');rect(145,163,82,52,'#d7c6a9')
        stamp('14',186,204,44,'#86452a')
      }
      break
    }
    case 'carton':{
      rect(0,0,256,256,'#c59966')
      for(let i=0;i<256;i+=4)rect(i,0,1,256,'#61432329')
      rect(0,126,256,5,'#4e3721');rect(0,107,256,42,'#ebc07a9c')
      rect(0,108,256,3,'#ffdcac9c');rect(14,15,107,74,'#e4d8c0')
      for(let i=0;i<24;i++)rect(22+i*3.7,22,random()*3,41,ink)
      stamp('271 A',66,82,17,ink);stamp('↑ ↑',191,226,46,'#523c2c')
      break
    }
    case 'basin':{
      rect(0,0,256,256,radial('#b6ece0','#509e90','#227671','#134644'))
      for(let j=0;j<115;j++){
        p.beginPath();p.arc(128,128,random()*115,0,random()*2.2);p.strokeStyle='#cfffff56'
        p.lineWidth=random()*4;p.stroke();p.translate(128,128);p.rotate(1.46);p.translate(-128,-128)
      }
      break
    }
    case 'carving':{
      rect(0,0,256,256,'#a98747')
      for(const [inset,w,col] of [[5,8,gold],[13,7,'#59472d'],[42,5,'#4b3923'],[47,4,gold]])frame(inset,w,col)
      for(let j=0;j<8;j++){
        const u=22+j*27
        for(const y of [20,218]){
          rect(u,y,17,17,'#523c20');rect(y,u,17,17,'#523c20')
          rect(u+3,y+3,11,11,gold);rect(y+3,u+3,11,11,gold)
        }
      }
      circle(128,128,68,'#304637')
      for(let j=0;j<12;j++)circle(128+51*Math.cos(j*.524),128+51*Math.sin(j*.524),9,gold)
      rim(128,128,32,8,gold);circle(128,128,15,'#77c5ac')
      break
    }
    case 'citrus':
    case 'bloom':{
      const flower=name==='bloom'
      rect(0,0,256,256,radial('#fffdf3','#fcf5e1','#856345'))
      for(let j=0;j<(flower?6:1);j++){
        const a=j*Math.PI/3
        const x=flower?128+58*Math.cos(a):128,y=flower?128+58*Math.sin(a):128
        const g=p.createRadialGradient(x-23,y-29,3,x,y,flower?66:127)
        circle(x,y,flower?66:128,gradient(g,'#fffef7','#f0dec6','#91633f'))
      }
      circle(128,128,flower?31:10,flower?'#ffcd68':'#533920')
      if(!flower){
        p.beginPath();p.ellipse(158,112,38,13,-.55,0,2*Math.PI);p.fillStyle='#47713a';p.fill()
      }
      break
    }
    case 'binding':{
      rect(0,0,256,256,'#922f1e')
      frame(11,7,'#552a24');frame(19,3,gold);frame(30,2,gold)
      for(const y of [59,197]){
        rect(48,y-2,160,4,gold)
        p.save();p.translate(128,y);p.rotate(Math.PI/4);rect(-12,-12,24,24,gold);p.restore()
      }
      for(const [w,y] of [[133,104],[102,121],[114,138],[68,155]])rect(128-w/2,y,w,6,'#ffe9b2')
      break
    }
    case 'weave':
    case 'hide':{
      const leather=name==='hide'
      rect(0,0,256,256,gradient(p.createLinearGradient(0,0,256,0),'#827260','#ece8de','#cec3b2','#eeeae0','#8c8273'))
      for(let i=0;i<256;i+=4){
        rect(0,i,256,2,leather?'#00000009':'#493e3726')
        rect(i,0,2,256,'#ffffff2e')
      }
      frame(11,4,'#423531aa')
      p.setLineDash([6,5]);frame(17,2,'#fffaed');p.setLineDash([])
      if(leather){
        for(let i=0;i<3;i++){
          const x=45+i*64
          rect(x,29,44,198,gradient(p.createLinearGradient(x,0,x+44,0),'#716963','#f5eee6','#d1cec6','#716963'))
        }
      }
      break
    }
    case 'keys':{
      rect(0,0,256,256,'#232c34')
      for(let j=0;j<5;j++)for(let i=0;i<15;i++){
        if(j===4&&i>3&&i<10)continue
        const w=i===3&&j===4?110:13
        rect(8+i*16,9+j*49,w,40,i===13&&j===2?'#89bdd0':'#798393')
        rect(8+i*16,38+j*49,w,11,'#515765')
      }
      break
    }
    case 'screen':{
      rect(0,0,256,256,gradient(p.createLinearGradient(0,0,102,256),'#5491ac','#18354b','#132033'))
      rect(7,8,242,22,'#76bcbd')
      for(let i=0;i<10;i++)rect(16,47+i*19,random()*105+12,7,'#98c9d4')
      for(let i=0;i<7;i++){
        const h=22+random()*118
        rect(145+i*13,211-h,10,h,i===4?'#efb96b':'#649eb3')
      }
      break
    }
    default:throw Error('Missing prop finish '+name)
  }
  // Soften the edges and break up the flat tint with seeded fine grain.
  const image=p.getImageData(0,0,256,256),data=image.data
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const edge=Math.min(x,y,255-x,255-y)
    const grain=(random()-.5)*38+6*Math.sin(x*.09+y*.13)-Math.max(0,12-edge)*2
    for(let j=0;j<3;j++)data[(x+y*256)*4+j]+=grain
  }
  p.putImageData(image,0,0)
}
