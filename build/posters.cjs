// Optional: rebuild the two small lobby posters from the supplied in-game art.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'../app/public')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await b.newPage()
  await p.addScriptTag({path:path.join(__dirname,'posters.js')})
  const data=(file,type)=>'data:image/'+type+';base64,'+fs.readFileSync(path.join(root,file)).toString('base64')
  const {kickringPortraits}=await import('../app/public/kickring/portraits.js')
  const faces=Object.fromEntries(kickringPortraits.map(({file})=>[path.basename(file,'.webp'),data('kickring/'+file,'webp')]))
  for(const [file,width] of [['kickArt.webp',960],['kickring/volley.webp',1920]]){
    const img=await p.evaluate(async ({faces,width})=>{
      const canvas=document.createElement('canvas')
      canvas.width=width;canvas.height=width*494/960
      await kickringCover(canvas,faces)
      return canvas.toDataURL('image/webp',.94)
    },{faces,width})
    fs.writeFileSync(path.join(root,file),Buffer.from(img.split(',')[1],'base64'))
  }
  if(!process.argv.includes('--kickring')){
    const sheet=data('dagebaem/assets/fighters-attacks.png','png')
    const img=await p.evaluate(async src=>{
      const canvas=document.createElement('canvas')
      canvas.width=960;canvas.height=494
      await fightCover(canvas,src)
      return canvas.toDataURL('image/webp',.89)
    },sheet)
    fs.writeFileSync(path.join(root,'fightArt.webp'),Buffer.from(img.split(',')[1],'base64'))
  }
 }finally{await b.close()}
})()
