const {chromium}=require('playwright')
const fs=require('node:fs')
const path=require('node:path')
async function run(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage()
    const root=path.join(__dirname,'../app/public')
    const src=['pieces','art'].map(name=>fs.readFileSync(path.join(root,'brickstorm',name+'.js'),'utf8')).join('\n').replace("import {shapes} from './pieces.js'",'')
    const data=await page.evaluate(async src=>{
      const {poster}=await import(URL.createObjectURL(new Blob([src],{type:'text/javascript'})))
      const c=document.createElement('canvas')
      c.width=960;c.height=494;poster(c)
      return c.toDataURL('image/webp',.94).split(',')[1]
    },src)
    fs.writeFileSync(path.join(root,'brickArt.webp'),Buffer.from(data,'base64'))
  }finally{await browser.close()}
}
run()
