// Compare all fifteen live volleys, including the actual slot-2 upgrade transition.
const {createCanvas,Image}=require('@napi-rs/canvas')
const sharp=require('sharp')
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const root=path.join(__dirname,'..')
const output=name=>path.join(root,'shots','galaxy-weapons.'+name)
global.document={createElement:()=>createCanvas(48,48)}
global.Image=class extends Image{
  set src(file){super.src=readFileSync(path.join(root,'app/public',file))}
}
async function run(){
  const {createMatch,tick,standings}=await import('../app/games/galaxy/engine.mjs')
  const {view}=await import('../app/games/galaxy/index.mjs')
  const {ships,guns}=await import('../app/public/galaxy/rules.js')
  const {render}=await import('../app/public/galaxy/render.js')
  const {label}=await import('../app/public/galaxy/pixels.js')
  const {bitmap,terrain}=await import('../app/public/galaxy/art.js')
  mkdirSync(path.dirname(output('')),{recursive:true})
  const game=createMatch(ships.map(({name},ship)=>({id:name,name,ship})),{stage:8},14)
  game.time=5
  await terrain(8).decode()
  const c=bitmap(640,360),hud=bitmap(640,360),strip=bitmap(960,244),grid=bitmap(960,1220)
  strip.logicalHeight=244/1.5
  const frames=[]
  for(const p of game.players)Object.assign(p,{sites:[],ground:[],wave:20,keys:{fire:true},y:221})
  for(let tier=0;tier<5;tier++){
    const samples=[new Set(),new Set(),new Set()]
    for(let i=0;i<36;i++){
      if(i===0&&tier)for(const p of game.players){p.cursor=1;p.actions.upgrade=true}
      tick(game);tick(game)
      const rows=standings(game)
      strip.fillStyle='#0a1525'
      strip.fillRect(0,0,960,244)
      for(const p of game.players){
        const x=p.ship*320,world=view(p)
        assert.equal(world.up[1],tier)
        assert.ok(world.shots.every(s=>s.every(Number.isFinite)))
        render(c,{rows,world,settings:game,time:game.time,marks:[[],[],[]]},null,false,hud)
        strip.drawImage(c.canvas,74,45,316,220,x+2,24,316,220)
        if(tier===4)strip.drawImage(hud.canvas,145,2,174,21,x+73,26,174,21)
        const color=['#5bdeff','#c6abff','#ffbf50'][p.ship]
        label(strip,p.name.toUpperCase()+'   '+guns[p.ship].toUpperCase(),(x+10)/1.5,11,color,9)
        label(strip,(tier+1)+'/5',(x+310)/1.5,11,'#ffffff',9,'right')
        strip.fillStyle=color
        strip.fillRect(x+2,22,316,2)
        const latest=world.shots.at(-1)
        if(latest&&(latest[5]??0)===tier)samples[p.ship].add(latest[0])
      }
      if(i===26)grid.drawImage(strip.canvas,0,tier*244)
      frames.push(Buffer.from(strip.getImageData(0,0,960,244).data))
    }
    assert.ok(samples.every(s=>s.size>1))
  }
  writeFileSync(output('png'),grid.canvas.toBuffer('image/png'))
  await sharp(Buffer.concat(frames),{raw:{width:960,height:244*frames.length,channels:4,pageHeight:244}})
    .webp({quality:95,effort:2,loop:0,delay:frames.map((_,i)=>i%3===2?34:33)}).toFile(output('webp'))
  console.log('PASS three ships and five live weapon levels')
}
run().catch(e=>{console.error(e);process.exitCode=1})
