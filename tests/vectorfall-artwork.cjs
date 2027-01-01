// Standalone renderer tests intercept requests before the LANcade server.
const path=require('node:path')
module.exports=page=>page.route(/\/vectorfall\/(vista-[3-7]\.webp|nature\.png)$/,route=>{
  const file=path.basename(new URL(route.request().url()).pathname)
  return route.fulfill({path:path.join(__dirname,'../app/public/vectorfall',file)})
})
