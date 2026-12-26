// Render the cabinet using the same tiny sprites as the live game.
const {chromium}=require('playwright')
const fs=require('node:fs')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage()
  for(const name of ['rules','art','viruses']){
   const source=fs.readFileSync('app/public/bugbusters/'+name+'.js','utf8')
   await page.addScriptTag({content:source.replace(/^import .*$/gm,'').replaceAll('export ','')})
  }
  const image=await page.evaluate(()=>{
   const c=document.createElement('canvas')
   c.width=960;c.height=494
   const art=palette(c),{boss,enemy}=cast(art)
   const {g,group,background,glow,piece}=art
   g.lineJoin='round';g.lineCap='round'
   group(0,0,2/3,background)
   glow(620,215,370,'#00ffe281')
   group(637,224,4.35,()=>boss('idle',.75),-.13)
   for(const [x,y,k,s,rot] of [[43,65,1,138,-.23],[205,171,2,142,.22],[310,28,3,111,.32],[799,93,GREEN,112,.25]]){
    group(x+s/2,y+s/2,1,()=>enemy(-s/2,-s/2,k,s,1),rot)
   }
   group(815,367,1,()=>piece(-96,-48,96,1,2),-.43)
   return c.toDataURL('image/webp',.97)
  })
  fs.writeFileSync('app/public/bugbustersArt.webp',Buffer.from(image.split(',')[1],'base64'))
 }finally{await browser.close()}
})()
