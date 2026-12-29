// Draw every sector, skin and weapon through the game renderer without a browser.
const {createCanvas,Image}=require('@napi-rs/canvas')
const {writeFileSync,mkdirSync,readFileSync}=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')
const root=path.join(__dirname,'..')
global.document={createElement(type){
  assert.equal(type,'canvas')
  return createCanvas(48,48)
}}
global.Image=class extends Image{
  set src(file){super.src=readFileSync(path.join(root,'app/public',file))}
}
async function run(){
  const {terrain,sprite,shadow,explosion,background}=await import('../app/public/galaxy/art.js')
  const {render}=await import('../app/public/galaxy/render.js')
  const {label}=await import('../app/public/galaxy/pixels.js')
  const {bossFrames}=await import('../app/public/galaxy/bosses.js')
  const {levels,mount,openSpace,seekerKind}=await import('../app/public/galaxy/rules.js')
  const {createMatch}=await import('../app/games/galaxy/engine.mjs')
  const {surface,groundView}=await import('../app/games/galaxy/ground.mjs')
  const overview=createCanvas(928,1800)
  const c=createCanvas(640,360).getContext('2d')
  c.imageSmoothingEnabled=false
  // The vertical stem is a single rectangle, the separated caps stay distinct.
  const rects=[]
  label({canvas:c.canvas,fillRect:(...args)=>rects.push(args)},'I',0,7,'white',9)
  assert.deepEqual(rects,[[1,0,3,1],[2,1,1,5],[1,6,3,1]])
  label(c,'g',0,7,'white',9)
  assert.equal(c.getImageData(2,7,1,1).data[3],255,'lowercase descender disappears')
  for(const bank of [-4,0,4]){
    c.clearRect(0,0,64,64)
    sprite(c,'sweeper',32,32,1,1,bank)
    for(const x of [8,55]){
      const edge=c.getImageData(x,8,1,48).data
      assert.ok(!edge.some((v,i)=>i%4===3&&v),'sweeper wing clips at sprite boundary')
    }
  }
  for(const age of [.08,.7]){
    c.clearRect(0,0,64,64)
    explosion(c,32,32,age,26)
    const alpha=c.getImageData(32,32,1,1).data[3]
    assert.ok(age<.1?alpha===255:alpha===0,'blast opens up after the initial flash')
    assert.ok(c.getImageData(0,0,64,64).data.some((v,i)=>i%4===0&&v>175),'visible flame')
  }
  for(let stage=0;stage<levels.length;stage++){
    const tile=terrain(stage)
    await tile.decode()
    assert.equal(tile.naturalWidth,464)
    assert.equal(tile.naturalHeight,stage===0?1440:3312)
    c.clearRect(0,0,640,360)
    sprite(c,'core',100,100,stage)
    const alpha=(x,y)=>c.getImageData(x,y,1,1).data[3]
    assert.ok(alpha(101,101)>240&&alpha(106,106)>240,'boss centre missing in sector '+stage)
    assert.equal(alpha(155,155),0,'displaced panel in sector '+stage)
    const p={id:'pilot',slot:0,x:232,y:280,ship:stage%3,rank:1,distance:0,score:0,name:'Pilot',value:0}
    const parts=[[232,72],...[-1,1].map(side=>mount(stage,side,.75).map((v,j)=>v+(j?72:232)))]
    const enemies=['core','pod','pod','wing','sweeper','dart','heavy','guard',openSpace(stage)?'rock':'mine',openSpace(stage)?'wall':'needle','turret','mine']
      .map((type,i)=>[i,type,...(parts[i]||[50+(i-3)%5*90,i>=8?205:145]),12,12,100,100,false])
    const shots=Array.from({length:8},(_,i)=>[i,i,52+i*42,174])
    shots.push([8,seekerKind,388,174,-118,410,145,12,12])
    const [pilot]=createMatch([{id:'pilot'}],{stage}).players
    pilot.scroll=370
    surface(pilot)
    const world={stage,ground:groundView(pilot),slot:0,hp:70,scroll:370,boss:2,up:[1,1,1,1,1,1],weapon:0,nova:1,attack:100,
      special:0,rocketReload:.5,effect:-1,enemies,shots,items:[],trail:[],bullets:[[1,0,150,245],[2,1,280,245]],
      fx:[{x:112,y:280,type:'boom',t:.16,size:30},{x:150,y:245,type:'boom',t:.04,size:24}]}
    // Track the actual mask sprites used by the renderer, separately from
    // hull lighting and the sabotage overlay.
    const masks=new Map(),seen=new Set()
    for(const type of ['player','wing','core']){
      const capture={globalAlpha:1,drawImage:img=>masks.set(img,type)}
      if(type==='core')for(let frame=0;frame<bossFrames;frame++)shadow(capture,type,0,0,stage,frame)
      else shadow(capture,type,0,0,type==='player'?p.ship:stage)
    }
    const draw=c.drawImage,bullets=[]
    c.drawImage=function(img,...args){
      if(masks.has(img))seen.add(masks.get(img))
      if(img.width===9&&img.height===9)bullets.push(img)
      draw.call(this,img,...args)
    }
    render(c,{rows:[p],world,settings:{mode:'score',minutes:1},time:7-stage*.05,marks:[[]]},null,false)
    c.drawImage=draw
    assert.equal(bullets.length,2)
    assert.equal(bullets[0],bullets[1],'normal and tracking rounds reuse the same sprite')
    for(const x of [150,280]){
      const rgb=dx=>[...c.getImageData(x+dx,245,1,1).data].slice(0,3)
      assert.deepEqual(rgb(0),[255,240,171],'centred luminous core')
      assert.deepEqual(rgb(-4),[48,17,44],'left rim')
      assert.deepEqual(rgb(4),[48,17,44],'right rim')
    }
    assert.deepEqual([...seen].sort(),stage===8||stage===9?[]:['core','player','wing'],'shadow pass in sector '+stage)
    overview.getContext('2d').putImageData(c.getImageData(0,0,464,360),464*(stage%2),360*Math.floor(stage/2))
    if(stage<3){
      const cockpit=()=>c.getImageData(p.x-1,p.y-1,3,3).data
      const pilotPixels=cockpit()
      world.fx.push({x:p.x,y:p.y,type:'hit',size:24,t:.04})
      const state={rows:[p],world,settings:{mode:'score',minutes:1},time:7-stage*.05,marks:[[]]}
      render(c,state,null,false)
      assert.deepEqual(cockpit(),pilotPixels,'fireball covers pilot')
      world.fx.at(-1).type='boom'
      render(c,state,null,true)
      assert.notDeepEqual(cockpit(),pilotPixels,'nearby blast missing on hull')
    }
  }
  const rotor=time=>{
    background(c,3,0,time)
    return c.getImageData(12,262,52,52).data
  }
  assert.notDeepEqual(rotor(0),rotor(1/3),'stationary rotor')
  assert.deepEqual(rotor(0),rotor(2/3),'rotor loop has a seam')
  mkdirSync(path.join(root,'shots'),{recursive:true})
  writeFileSync(path.join(root,'shots/galaxy-sectors.png'),overview.toBuffer('image/png'))
  console.log('PASS all sector textures, sprites, weapon and boss renders')
}
run().catch(err=>{console.error(err);process.exitCode=1})
