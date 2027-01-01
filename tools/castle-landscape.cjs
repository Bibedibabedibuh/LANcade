// Rebuild the six Castle Carnage vegetation/rock atlases from procedural
// brushes. The browser only executes local modules, with no external assets.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'../app/public')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await b.newPage()
  await p.route('**/*',r=>{
   const url=new URL(r.request().url())
   if(url.host!=='landscape.local')return r.abort()
   if(url.pathname==='/')return r.fulfill({body:'<!doctype html>',contentType:'text/html'})
   const file=path.resolve(root,'.'+url.pathname)
   if(!file.startsWith(root+path.sep)||!file.endsWith('.js'))return r.abort()
   return r.fulfill({path:file,contentType:'application/javascript'})
  })
  await p.goto('http://landscape.local/')
  for(let land=0;land<6;land++){
   const src=await p.evaluate(async i=>(await import('/castle/canopy.js')).forestAtlas(i).toDataURL(),land)
   fs.writeFileSync(path.join(root,'castle/art/canopy-'+land+'.png'),Buffer.from(src.split(',')[1],'base64'))
  }
 }finally{await b.close()}
})()
