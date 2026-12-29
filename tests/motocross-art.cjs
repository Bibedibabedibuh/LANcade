// node tests/motocross-art.cjs [runtime/LANcade.exe]
// Inspect the actual vector artwork in the browser, including its motion.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {timing,launch}=require('./motocross-timing.cjs')
const log=timing('art'),errors=[]
const {address,stop}=launch(process.argv[2]&&path.resolve(process.argv[2]),log,e=>errors.push(e))
let browser
async function run(){
  const url=await address
  browser=await chromium.launch({channel:'chrome'})
  const page=await browser.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url)
  log.stage('track.graphics')
  const result=await page.evaluate(async()=>{
    const {pennant,ramp,ford}=await import('/motocross/course-art.js')
    const {ground,jumps,water}=await import('/motocross/physics.js')
    const {landscapes}=await import('/motocross/landscapes.js')
    const canvas=document.createElement('canvas')
    canvas.width=820
    canvas.height=510
    const g=canvas.getContext('2d',{willReadFrequently:true})
    function reset(x,y,z){
      g.resetTransform()
      g.clearRect(0,0,canvas.width,canvas.height)
      g.setTransform(z,0,0,z,10-x*z,y*z)
    }
    const marks=[]
    for(let i=0;i<16;i++){
      reset(0,3.4,100)
      pennant(g,0,3.1,i/10,false)
      // Track the centre of each pale arrow independently of the red cloth.
      marks.push([38,79].map(x=>{
        const pixels=g.getImageData(x,0,39,140).data
        let n=0,sum=0
        for(let j=0;j<pixels.length;j+=4){
          if(pixels[j]>245&&pixels[j+1]>230&&pixels[j+2]>195&&pixels[j+3]===255){
            n++
            sum+=Math.floor(j/156)
          }
        }
        return sum/n
      }))
    }
    const waterColours=new Set()
    let ramps=0
    for(const theme of Object.values(landscapes)){
      reset(water.start,.25,48)
      ford(g,0,theme)
      const still=canvas.toDataURL()
      waterColours.add(still)
      reset(water.start,.25,48)
      ford(g,.3,theme)
      if(canvas.toDataURL()===still)throw Error('Stationary ford')
      for(const r of jumps){
        reset(r.x,ground(r.x)+12,34)
        ramp(g,r,theme)
        for(let k=1;k<40;k++){
          const x=r.x+(r.end-r.x)*k/40
          const u=Math.floor(10+(x-r.x)*34),y=Math.floor((ground(r.x)+12-ground(x))*34)
          if(g.getImageData(u,y-3,1,1).data[3]||!g.getImageData(u,y+4,1,1).data[3])
            throw Error('Ramp edge off course at '+x)
        }
        ramps++
      }
    }
    const travel=[0,1].map(i=>{
      const y=marks.map(row=>row[i])
      return Math.max(...y)-Math.min(...y)
    })
    return {travel,ramps,waterColours:waterColours.size}
  })
  log.mark('measured',result)
  assert.ok(result.travel.every(delta=>delta>5),'Both chevrons must move with the cloth')
  assert.equal(result.ramps,75)
  assert.equal(result.waterColours,5)
  assert.deepEqual(errors,[])
  console.log('PASS animated chevrons, five fords and all ramps',result)
}
run().catch(e=>{log.fail(e);console.error(e);process.exitCode=1})
  .finally(async()=>{await browser?.close();await stop();log.save()})
