// Exercise the real procedural factories with both tessellation budgets.
const {chromium}=require('playwright')
const path=require('node:path')
const assert=require('node:assert/strict')
async function measure(){
  const T=await import('/triggerfriends/three.module.min.js')
  const {hardware}=await import('/vectorfall/hardware.js')
  const {craft}=await import('/vectorfall/craft.js')
  const {machinery}=await import('/vectorfall/machinery.js')
  const {atlas}=await import('/vectorfall/art.js')
  const {ships}=await import('/vectorfall/rules.js')
  const map=atlas(),basic=new T.MeshBasicMaterial({map})
  const totals=[]
  function check(condition,description){if(!condition)throw Error(description)}
  function triangles(g){return Math.min(g.drawRange.count,g.index?.count??g.attributes.position.count)/3}
  for(const mobile of [false,true]){
    const world=new T.Scene(),kit=hardware(world,map,mobile)
    const fixtures=machinery(kit,world),matrix=new T.Matrix4()
    for(const [role,ghost,preview,quality] of [['Ghost',true,false,0],['Low',false,false,1],
      ['Race',false,false,0],['High',false,false,2],['Garage',false,true,2]]){
      const samples=[]
      for(let i=0;i<ships.length;i++){
        const root=craft(i,i,null,ghost,basic,basic,quality,kit,preview)
        root.updateMatrixWorld(true)
        let count=0,parts=0
        root.traverse(o=>{
          if(!o.isMesh)return
          parts++
          if(ghost&&o.isInstancedMesh)return // packed with the airframe
          const geo=o.geometry
          count+=triangles(geo)*(o.isInstancedMesh?o.count:1)
          for(const [key,a] of Object.entries(geo.attributes)){
            check(a.array.every(Number.isFinite),root.name+' invalid '+key)
          }
          if(!o.isInstancedMesh&&geo.attributes.normal){
            const normal=geo.attributes.normal,v=new T.Vector3()
            for(let j=0;j<normal.count;j++)check(Math.abs(v.fromBufferAttribute(normal,j).length()-1)<.001,root.name+' normal '+j)
          }
        })
        check(parts>=8&&parts<=15,root.name+' assembly size '+parts)
        check(new T.Box3().setFromObject(root).getSize(new T.Vector3()).x<4,root.name+' spans lanes')
        // Exclude the variable exhaust plume from the body dimensions.
        const bounds=new T.Box3()
        root.getObjectByName('Airframe').traverse(o=>{
          if(o.isMesh&&!o.isInstancedMesh)bounds.expandByObject(o,true)
        })
        const extent=bounds.getSize(new T.Vector3())
        const ratio=extent.z*.96/(extent.x*.93)
        check(ratio>2.24&&ratio<2.57,root.name+' delta proportions '+ratio)
        check(extent.y/extent.x<.49&&bounds.min.y>-.7,root.name+' height')
        check(bounds.min.z< -4.4&&bounds.max.z>1.8,root.name+' fore/aft reach')
        if(!ghost){
          kit.power(root,0,0,true,false)
          const rotor=root.userData.rotors[0],initial=rotor.rotation.z
          kit.power(root,13,1,true,false);check(rotor.rotation.z!==initial,'rotor stalled')
          kit.power(root,14,1,false,false);check(rotor.rotation.z===0,'reduced motion')
        }
        samples.push(count)
        root.traverse(o=>{if(o.isInstancedMesh)o.dispose();else o.geometry?.dispose()})
      }
      totals.push({mobile,role,min:Math.min(...samples),max:Math.max(...samples)})
    }
    const gates=[]
    for(let k=0;k<18;k++){
      fixtures.begin(0,0,0,10,false,mobile)
      check(fixtures.place(k,matrix,10),'missing obstacle '+k)
      fixtures.finish()
      gates.push(world.children.reduce((n,o)=>n+(o.isInstancedMesh?o.count*triangles(o.geometry):0),0))
    }
    totals.push({mobile,role:'Drone',min:gates[4],max:gates[4]})
    gates.splice(4,1)
    totals.push({mobile,role:'Obstacles',min:Math.min(...gates),max:Math.max(...gates)})
    kit.dispose()
  }
  map.dispose();basic.dispose()
  return totals
}
async function run(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage()
    await page.route('**/*',route=>{
      const file=new URL(route.request().url()).pathname
      if(file==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'})
      if(!/^\/(vectorfall|triggerfriends)\/[\w.-]+\.js$/.test(file))return route.abort()
      return route.fulfill({contentType:'text/javascript',path:path.join(__dirname,'../app/public',file)})
    })
    await page.goto('http://localhost:4417/')
    const data=await page.evaluate(measure)
    console.table(data)
    for(const {mobile,role,min,max} of data){
      const limits=mobile?{Ghost:1500,Low:7000,Race:7000,High:7000,Garage:18000,Drone:1200,Obstacles:700}:
        {Ghost:3500,Low:16000,Race:16000,High:16000,Garage:40000,Drone:2500,Obstacles:1500}
      assert.ok(min>0&&max<=limits[role],JSON.stringify({mobile,role,min,max}))
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})

