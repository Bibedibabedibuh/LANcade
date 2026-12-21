const {chromium}=require('playwright')
const {writeFileSync,readFileSync}=require('node:fs')
const path=require('node:path')
const root=path.resolve(__dirname,'../app/public')
async function generate(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage()
    await page.route('http://localhost/**',route=>{
      const name=new URL(route.request().url()).pathname
      if(name==='/')return route.fulfill({contentType:'text/html',body:'<!DOCTYPE html>'})
      route.fulfill({contentType:name.endsWith('.webp')?'image/webp':'text/javascript',body:readFileSync(path.join(root,name))})
    })
    await page.goto('http://localhost/')
    const data=await page.evaluate(async()=>{
      const {bitmap,background,glow,sprite,terrain}=await import('/galaxy/art.js')
      const {jets}=await import('/galaxy/hulls.js')
      await terrain(0).decode()
      const c=bitmap(464,239)
      background(c,0,500,0)
      function ship(x,y,scale,angle,model){
        c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale)
        for(const d of [-1,1]){
          glow(c,d*jets[model],16,19,'#32aaff')
          c.fillStyle='#78faff';c.fillRect(d*jets[model]-1,12,2,18)
          c.fillStyle='#ffffff';c.fillRect(d*jets[model]-1,12,2,7)
          for(let j=0;j<3;j++){
            c.fillStyle='#89ffff';c.fillRect(d*8,-29-j*21,1,13)
          }
        }
        sprite(c,'player',0,0,model)
        c.restore()
      }
      for(let i=0;i<5;i++)sprite(c,'wing',32+i*39,86-i*16,0,1.15)
      for(let i=0;i<3;i++)sprite(c,'dart',368+35*i,24+i*12,1,1.2)
      for(const [x,y,z] of [[85,68,31],[372,35,18],[132,102,12]]){
        glow(c,x,y,z*1.6,'#ff4016')
        for(let i=0;i<86;i++){
          const n=i/87,r=(1-n)*z*.85
          c.fillStyle=n>.66?'#fffac4':n>.36?'#ffbf35':'#fe5021'
          c.fillRect(Math.round(x+Math.cos(i*17)*r),Math.round(y+Math.sin(i*17)*r),2+i%4,2+i%5)
        }
      }
      ship(136,147,1.65,.32,1);ship(351,133,1.94,.32,2);ship(234,94,3.8,.32,0)
      const out=bitmap(960,494)
      out.drawImage(c.canvas,0,0,960,494)
      return out.canvas.toDataURL('image/webp',.97)
    })
    writeFileSync(path.join(root,'galaxyArt.webp'),Buffer.from(data.split(',')[1],'base64'))
  }finally{await browser.close()}
}
generate().catch(e=>{console.error(e);process.exitCode=1})
