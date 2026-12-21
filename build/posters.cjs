// Optional: rebuild the two small lobby posters from the supplied in-game art.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'../app/public')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await b.newPage()
  await p.setContent('<canvas id="kickArt" width="960" height="494"></canvas><canvas id="fightArt" width="960" height="494"></canvas>')
  const data=(file,type)=>'data:image/'+type+';base64,'+fs.readFileSync(path.join(root,file)).toString('base64')
  await p.addScriptTag({content:"const $=sel=>document.querySelector(sel);\n"+fs.readFileSync(path.join(__dirname,'posters.js'),'utf8').replace('/kickring/volley.webp',data('kickring/volley.webp','webp')).replace('/dagebaem/assets/fighters-attacks.png',data('dagebaem/assets/fighters-attacks.png','png'))+'\ncovers()'})
  await p.waitForFunction(()=>['kickArt','fightArt'].every(id=>document.getElementById(id).getContext('2d').getImageData(1,1,1,1).data[3]))
  for(const id of ['kickArt','fightArt']){
    if(process.argv.includes('--kickring')&&id!=='kickArt')continue
    const img=await p.locator('#'+id).evaluate(c=>c.toDataURL('image/webp',.89))
    fs.writeFileSync(path.join(root,id+'.webp'),Buffer.from(img.split(',')[1],'base64'))
  }
 }finally{await b.close()}
})()
