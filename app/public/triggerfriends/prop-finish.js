// One deterministic albedo/height source per finish, baked at scene creation.
export const paintSteel=33,canvasCloth=34,rug=35
export function propFinish(id){
  const c=document.createElement('canvas')
  c.width=c.height=256
  const p=c.getContext('2d')
  const rect=(x,y,w,h,color)=>{p.fillStyle=color;p.fillRect(x,y,w,h)}
  let seed=id
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const metal=id===paintSteel
  rect(0,0,256,256,metal?'#d8d6cc':id===rug?'#92362c':'#f9ecd4')
  if(metal){
    for(let i=0;i<1400;i++){
      const x=rand()*256,y=rand()*256
      rect(x,y,rand()*42,rand()*2,rand()<.5?'#5246381c':'#ffffff41')
      if(i%6===0){
        rect(x,y,1+rand()*9,1+rand()*4,'#64452ec2')
        rect(x,y+2,1+rand()*6,1,'#ffefe1bc')
      }
    }
    p.lineWidth=7;p.strokeStyle='#49312255';p.strokeRect(0,0,256,256)
  }else if(id===rug){
    const diamond=(x,y,d,ink)=>{
      p.save();p.translate(x,y);p.rotate(Math.PI/4);rect(-d/2,-d/2,d,d,ink);p.restore()
    }
    for(const [d,color] of [[7,'#ebc080'],[13,'#273749'],[29,'#c38b52'],[33,'#802625']]){
      rect(d,d,256-2*d,256-2*d,color)
    }
    for(let j=0;j<10;j++)for(const y of [21,235]){
      diamond(20+j*24,y,9,'#f2cd88');diamond(y,20+j*24,9,'#f2cd88')
    }
    for(const [d,col] of [[122,'#d99d57'],[104,'#263444'],[76,'#e1ba76'],[57,'#83221a'],[25,'#f3d9a1']])diamond(128,128,d,col)
    for(const x of [57,199])for(const y of [57,199])diamond(x,y,21,'#c78c50')
  }else{
    for(const x of [4,248])rect(x,0,3,256,'#49302a85')
    for(let y=5;y<256;y+=10)for(const x of [8,244])rect(x,y,2,5,'#805e37a3')
    for(const y of [10,240])rect(0,y,256,4,'#57342a62')
  }
  const image=p.getImageData(0,0,256,256),data=image.data
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const wear=metal?9*Math.sin(x*.13+y*.047):14*((x%3+y%3)-2)+16*Math.cos(x*.098+y*.011)
    const grain=(rand()-.5)*53+wear+9*Math.sin(.033*x+y*.1)
    for(let j=0;j<3;j++)data[(x+y*256)*4+j]+=grain
  }
  p.putImageData(image,0,0)
  return c
}
