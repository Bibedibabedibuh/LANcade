// Repeatable close-ups of fixed cover and the surrounding map, at 12-player scale.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {spawn}=require('node:child_process')
const root='out/trigger-squad/props',exe=process.argv[2]
const tag=process.env.HTF_CAPTURE||'current'
fs.mkdirSync(root,{recursive:true})
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
;(async()=>{
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('server timeout')),15000)
    let diagnostic=''
    server.stderr.on('data',v=>{diagnostic=(diagnostic+v).slice(-1800)})
    server.once('exit',code=>{
      clearTimeout(timer)
      reject(Error('server exited '+code+' '+diagnostic))
    })
    server.on('error',reject)
    server.stdout.on('data',v=>{
      const m=String(v).match(/http:\/\/127\.0\.0\.1:\d+\//)
      if(m){clearTimeout(timer);resolve(m[0])}
    })
  })
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    await page.goto(url)
    // The seams around one finish must not contain pixels from the next
    // finish, including when a map is rebuilt in a different order.
    await page.evaluate(async()=>{
      const {detailAtlas}=await import('/triggerfriends/prop-atlas.js')
      function sample(names){
        const atlas=detailAtlas()
        names.forEach(name=>atlas.slot(name))
        const {x,y}=atlas.slot('slats')
        const canvas=atlas.bake(),c=canvas.getContext('2d')
        const px=(u,v)=>c.getImageData(x+u,y+v,1,1).data
        if(px(0,83).some((v,i)=>Math.abs(v-px(-4,83)[i])>5))throw Error('Missing atlas padding')
        return c.getImageData(x,y,128,128).data
      }
      const first=sample(['slats','fan']),second=sample(['fan','slats'])
      if(first.some((v,i)=>v!==second[i]))throw Error('Material changes with atlas order')
    })
    const summary=[]
    for(let i=0;i<10;i++){
      const {png,...stats}=await page.evaluate(async i=>{
        const {operation}=await import('/triggerfriends/operations.js')
        const {fieldReady}=await import('/triggerfriends/field.js')
        const {spatialScene}=await import('/triggerfriends/spatial.js')
        await fieldReady
        const mode=i<5?3:4,m=operation(mode,i%5,12)
        m.rescue=mode===4
        const scene=spatialScene(m),canvas=document.createElement('canvas'),sheet=document.createElement('canvas')
        canvas.width=768;canvas.height=384;sheet.width=1536;sheet.height=384
        const c=canvas.getContext('2d'),out=sheet.getContext('2d')
        const detail=[0,0,1,1,0,1,0,2,1,0][i],context=[0,9,7,9,7,11,30,7,12,16][i]
        const targets=[m.beams.at(detail-m.features.length),m.beams[context]]
        const gl=WebGL2RenderingContext.prototype,draw=gl.drawElements
        let calls=0,triangles=0
        gl.drawElements=function(...args){
          calls++;triangles+=args[1]/3
          return draw.apply(this,args)
        }
        try{
          for(let j=0;j<2;j++){
            const [x,y]=targets[j],w=j?15:9,p={x,y:y-(j?.8:.55)},scale=canvas.width/w
            c.setTransform(scale,0,0,scale,384-x*scale,192-p.y*scale)
            calls=triangles=0
            if(!scene.paint(c,p,w,m.doors.map(()=>0),0,null,[],100,[],[],null,.45))throw Error(m.name)
            out.drawImage(canvas,j*768,0)
          }
          return {name:m.name,calls,triangles,png:sheet.toDataURL()}
        }finally{gl.drawElements=draw;scene.dispose()}
      },i)
      assert.deepEqual(errors,[])
      assert(stats.calls>0&&stats.triangles>0)
      fs.writeFileSync(path.join(root,tag+'-'+stats.name+'.png'),Buffer.from(png.split(',')[1],'base64'))
      console.log(stats);summary.push(stats)
    }
    fs.writeFileSync(path.join(root,tag+'-geometry.json'),JSON.stringify(summary,null,2))
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>server.kill())
