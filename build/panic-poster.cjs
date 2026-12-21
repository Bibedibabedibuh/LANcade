const {chromium}=require('playwright')
const fs=require('node:fs')
const path=require('node:path')
async function poster(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage()
    const art=fs.readFileSync(path.join(__dirname,'../app/public/panic/art.js'),'utf8')
    const data=await page.evaluate(async src=>{
      const {sprites,sparkle,random}=await import(URL.createObjectURL(new Blob([src],{type:'text/javascript'})))
      const rand=random(456)
      const c=document.createElement('canvas'),g=c.getContext('2d')
      c.width=960;c.height=494
      const bg=g.createRadialGradient(479,242,0,479,242,570)
      ;['#fffcd7','#ffb438','#fa348b','#672bd4','#121958'].forEach((col,i)=>bg.addColorStop(i/4,col))
      g.fillStyle=bg;g.fillRect(0,0,960,494)
      g.save();g.translate(480,234)
      for(let i=0;i<80;i++){
        g.rotate(Math.PI/40)
        g.fillStyle=i%2?'#ffffff23':'#4619b329'
        g.beginPath();g.moveTo(0,0);g.lineTo(600,0);g.lineTo(600,rand()*65);g.fill()
        g.fillStyle='#ffeca7';g.fillRect(rand()*430,0,rand()*110,rand()*6)
      }
      g.restore()
      for(let i=0;i<100;i++)sparkle(g,960*rand(),494*rand(),rand()*15,'#fff8cc')
      for(const [id,x,y,s,a] of [[4,118,66,119,-.4],[5,858,83,147,.42],[1,918,316,106,-.4],[2,50,298,124,.3],[4,610,389,162,.15],[5,326,386,185,-.25],[2,665,217,225,.32],[1,283,209,221,-.35],[3,476,166,260,-.09]]){
        g.save();g.translate(x,y);g.rotate(a)
        g.shadowColor='#210842ad';g.shadowBlur=14;g.shadowOffsetY=14
        g.drawImage(sprites[id],-s/2,-s/2,s,s);g.restore()
      }
      for(const [x,y,r] of [[339,86,40],[236,314,22],[572,257,34],[695,90,17],[437,336,25],[781,246,21]]){
        sparkle(g,x,y,r*1.35,'#ffd651bb');sparkle(g,x,y,r,'#fff')
      }
      return c.toDataURL('image/webp',.94).split(',')[1]
    },art)
    fs.writeFileSync(path.join(__dirname,'../app/public/panicArt.webp'),Buffer.from(data,'base64'))
  }finally{await browser.close()}
}
poster()
