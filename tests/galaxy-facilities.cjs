const {createCanvas,Image}=require('@napi-rs/canvas')
const {writeFileSync,mkdirSync,readFileSync}=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')
const root=path.join(__dirname,'..')
global.document={createElement:()=>createCanvas(48,48)}
global.Image=class extends Image{
  set src(file){super.src=readFileSync(path.join(root,'app/public',file))}
}
const {terrain,bitmap,hash}=require('../app/public/galaxy/art.js')
const {facility}=require('../app/public/galaxy/facilities.js')
const {environment}=require('../app/public/galaxy/environment.js')
const {surface,groundView,groundFire}=require('../app/games/galaxy/ground.mjs')
const {createMatch}=require('../app/games/galaxy/engine.mjs')
mkdirSync(path.join(root,'shots'),{recursive:true})
function save(c,name,zoom=1){
  const out=bitmap(c.canvas.width*zoom,c.canvas.height*zoom)
  out.drawImage(c.canvas,0,0,out.canvas.width,out.canvas.height)
  writeFileSync(path.join(root,'shots','galaxy-'+name+'.png'),out.canvas.toBuffer('image/png'))
}
async function run(){
  await Promise.all([1,2,3,4,5,6].map(s=>terrain(s).decode()))
  const sheet=bitmap(384,298),unique=new Set()
  // Neutral gravel under the models for the lighting comparison.
  for(let y=0;y<298;y++)for(let x=0;x<384;x++){
    const n=Math.floor(12*hash(x,y)+7*hash(x>>2,y>>2))
    sheet.fillStyle='rgb('+(106+n)+','+(58+n)+','+(45+n)+')'
    sheet.fillRect(x,y,1,1)
  }
  for(const type of ['depot','hangar'])for(let k=0;k<(type==='depot'?6:4);k++){
    for(let d=0;d<3;d++){
      const tile=facility(type,k,d)
      assert.equal(tile,facility(type,k,d))
      unique.add(tile.toBuffer('image/png').toString('base64'))
      if(type==='depot'&&d===0)sheet.drawImage(tile,5+k%3*125,Math.floor(k/3)*75-9)
      if(type==='hangar'&&d===0)sheet.drawImage(tile,k*92-8,138)
      if(type==='depot'&&k===2)sheet.drawImage(tile,5+d*125,205)
    }
  }
  assert.equal(unique.size,30)
  save(sheet,'facilities',3)
  const shots=bitmap(480,380)
  for(const [index,[stage,x,top]] of [[1,69,2796],[2,104,2875],[3,104,93],[4,288,1717]].entries()){
    const [p]=createMatch([{id:'a'}],{stage}).players
    p.scroll=(2952-top)/.8
    for(let i=0;i<36;i++){
      p.x=205;p.y=232
      surface(p,1/60)
      groundFire(p,1/60,i/60,84,1,()=>{})
    }
    const scene=bitmap(464,360)
    environment(scene,{stage,ground:groundView(p),scroll:p.scroll},2)
    shots.drawImage(scene.canvas,x,0,240,190,index%2*240,Math.floor(index/2)*190,240,190)
  }
  save(shots,'installations',3)
  console.log('PASS 10 distinct building silhouettes with intact, breached and ruined states')
  const {drawGround}=require('../app/public/galaxy/ground-art.js')
  for(const type of ['ship','tank']){
    const poses=new Set()
    for(let k=0;k<16;k++){
      const scene=bitmap(128,96),a=k*Math.PI/8
      drawGround(scene,[[type,64,48,14,-1,false,type==='ship'?[a*1000,-a*1000]:[a*1000],-1,-1]],1,0,1)
      poses.add(scene.canvas.toBuffer('image/png').toString('base64'))
    }
    assert.equal(poses.size,16)
    for(const reverse of [true,false]){
      const states=new Set([0,1,2].map(d=>facility(type,0,d,reverse).toBuffer('image/png').toString('base64')))
      assert.equal(states.size,3)
    }
  }
  console.log('PASS tanks and ships render 16 distinct aim directions and three damage states')
}
run().catch(e=>{console.error(e);process.exitCode=1})
