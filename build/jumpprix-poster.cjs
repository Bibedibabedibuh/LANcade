// Rebuild the local 960 x 494 lobby card using the game's own sprites and scenery.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path')
const pub=path.resolve(__dirname,'../app/public')
async function make(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const p=await browser.newPage()
    const source=fs.readFileSync(path.join(pub,'jumpprix/scenery.js'),'utf8')
    const data=await p.evaluate(async ({source,img,world})=>{
      const {landscape}=await import(URL.createObjectURL(new Blob([source],{type:'text/javascript'})))
      const sheet=new Image();sheet.src=img;await sheet.decode()
      const scenery=new Image();scenery.src=world;await scenery.decode()
      const canvas=document.createElement('canvas'),out=document.createElement('canvas')
      canvas.width=320;canvas.height=165
      const c=canvas.getContext('2d')
      c.imageSmoothingEnabled=false
      landscape(c,320,165,85,0,true,scenery)
      function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
      const ink='#182044',gold='#ffd124',white='#fffded'
      for(let j=0;j<320;j++){
        const y=12+Math.round(9*Math.sin(j/320*Math.PI*3))
        rect(j,y,1,1,ink)
        if(j%12<9)rect(j,y+1,1,11-2*Math.abs(j%12-4),['#ff3757',gold,white,'#6457df'][Math.floor(j/12)%4])
      }
      const tile=(n,x,y,w)=>c.drawImage(sheet,n%16*16,sheet.naturalHeight-64+(n>>4)*16,16,16,x,y,w,w)
      for(let j=0;j<320;j+=16)for(let y=125;y<165;y+=16)c.drawImage(scenery,y===125?0:48,2592,16,16,j,y,16,16)
      for(let j=0;j<7;j++)c.drawImage(scenery,(16+j)*16,2592,16,16,26+j*16,109,16,16)
      for(let j=0;j<40;j++)for(let k=0;k<2;k++)rect(j*8,145+k*8,8,8,(j+k)%2?ink:white)
      for(let i=0;i<5;i++)tile(24,59+i*32,42-Math.round(15*Math.sin(i*.78)),16)
      for(let j=0;j<2;j++){tile(11+j,269+16*j,93,16);for(let n=0;n<2;n++)c.drawImage(sheet,(13+j)*16,sheet.naturalHeight-64,16,8,269+16*j,109+n*8,16,8)}
      tile(16,182,89,18);tile(16,200,89,18);tile(3,239,105,20)
      for(const [id,f,x,y,size] of [[2,1,18,89,36],[3,2,49,66,55],[1,1,91,55,70],[0,2,141,16,84]]){
        c.drawImage(sheet,32*f,id*32,32,32,x,y,size,size)
      }
      for(let j=0;j<7;j++){
        const x=197+j*4
        rect(x,103+j*2,4,2,white)
      }
      tile(5,232,34,26)
      out.width=960;out.height=494
      const ctx=out.getContext('2d');ctx.imageSmoothingEnabled=false
      ctx.drawImage(canvas,0,0,960,495)
      return out.toDataURL('image/webp',1).split(',')[1]
    },{source,world:'data:image/png;base64,'+fs.readFileSync(path.join(pub,'jumpprix/worlds.png')).toString('base64'),img:'data:image/png;base64,'+fs.readFileSync(path.join(pub,'jumpprix/racers.png')).toString('base64')})
    fs.writeFileSync(path.join(pub,'jumpprixArt.webp'),Buffer.from(data,'base64'))
  }finally{await browser.close()}
}
make()
