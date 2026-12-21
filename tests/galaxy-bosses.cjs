// Boss contact sheet and an optional animated reel of actual Boss Rush volleys.
const {createCanvas,Image}=require('@napi-rs/canvas')
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const root=path.join(__dirname,'..')
global.document={createElement:()=>createCanvas(48,48)}
global.Image=class extends Image{
  set src(file){super.src=readFileSync(path.join(root,'app/public',file))}
}
async function run(){
  const {terrain,sprite,bitmap}=await import('../app/public/galaxy/art.js')
  const {levels,mount}=await import('../app/public/galaxy/rules.js')
  const {bossFrames}=await import('../app/public/galaxy/bosses.js')
  const {render}=await import('../app/public/galaxy/render.js')
  const {createMatch,tick,standings}=await import('../app/games/galaxy/engine.mjs')
  const {view}=await import('../app/games/galaxy/index.mjs')
  const {label}=await import('../app/public/galaxy/pixels.js')
  const out=path.join(root,'shots')
  mkdirSync(out,{recursive:true})
  const gallery=bitmap(1280,1400),games=[]
  const check=bitmap(144,144)
  gallery.logicalHeight=700
  gallery.fillStyle='#080e18';gallery.fillRect(0,0,1280,1400)
  for(const [stage,[,name,accent]] of levels.entries()){
    for(const type of ['guard','pod','core']){
      const poses=new Set()
      for(let pose=0;pose<bossFrames;pose++){
        check.clearRect(0,0,144,144)
        sprite(check,type,72,72,stage,1,pose)
        const px=check.getImageData(0,0,144,144).data
        let visible=0,hash=1
        const extent=type==='core'?72:type==='guard'?35:28
        for(let i=3;i<px.length;i+=4){
          if(!px[i])continue
          visible++
          const x=(i>>2)%144,y=Math.floor(i/576)
          assert.ok(x>72-extent&&x<71+extent&&y>72-extent&&y<71+extent,
            name+' '+type+' clipped at '+x+','+y+' in pose '+pose)
          hash=Math.imul(hash,31)+i+px[i-1]
        }
        assert.ok(visible>150)
        poses.add(hash)
      }
      assert.ok(poses.size>=5,name+' '+type+' lacks distinct poses')
    }
    const x=stage%2*640,y=Math.floor(stage/2)*280
    gallery.fillStyle='#172232';gallery.fillRect(x+6,y+6,628,268)
    gallery.fillStyle='#101927';gallery.fillRect(x+6,y+6,628,43)
    label(gallery,String(stage+1).padStart(2,'0')+'   '+name.toUpperCase(),x/2+13,y/2+18,accent,12)
    label(gallery,'VORHUT',x/2+267,y/2+18,'#8eabc0',10,'center')
    gallery.fillStyle='#344151';gallery.fillRect(x+432,y+61,2,193)
    const phase=Math.round(bossFrames*3/16)
    sprite(gallery,'core',x+218,y+160,stage,2,phase)
    for(const d of [-1,1]){
      const [dx,dy]=mount(stage,d,.76)
      gallery.save()
      gallery.translate(x+218+2*Math.round(dx),y+160+2*Math.round(dy))
      if(d<0&&(stage===1||stage===2))gallery.scale(-1,1)
      sprite(gallery,'pod',0,0,stage,2,phase)
      gallery.restore()
    }
    sprite(gallery,'guard',x+534,y+160,stage,2,phase)
    if(process.argv.includes('--motion')){
      await terrain(stage).decode()
      const g=createMatch([{id:'p',name:'Viper'}],{mode:'boss',stage},501+stage)
      g.time=0
      for(let j=0;j<108;j++)tick(g)
      games.push({g,c:bitmap(640,360),hud:bitmap(640,360)})
    }
  }
  writeFileSync(path.join(out,'galaxy-bosses.png'),gallery.canvas.toBuffer('image/png'))
  console.log('PASS all '+bossFrames*30+' boss, guard and pod poses')
  if(!games.length)return
  const frames=[],film=bitmap(640,800)
  film.logicalHeight=800
  for(let f=0;f<94;f++){
    for(const [s,{g,c,hud}] of games.entries()){
      const p=g.players[0]
      if(f===52)p.enemies.find(e=>e.type==='core').hp=40
      if(f===80)p.enemies.find(e=>e.type==='core').hp=0
      for(let j=0;j<3;j++)tick(g)
      const world=view(p),boss=world.enemies.find(e=>e[1]==='core')
      if(f<80){
        assert.ok(boss)
        if(boss[11]!==undefined)games[s].shot=true
        games[s].centre=boss
      }else if(f===80){
        assert.ok(games[s].shot)
        assert.ok(world.fx.some(fx=>fx.hull==='core'))
      }
      const focus=games[s].centre
      render(c,{world,rows:standings(g),time:g.time,settings:g,marks:[[]]},null,false,hud)
      const x=s%2*320,y=Math.floor(s/2)*160
      film.drawImage(c.canvas,Math.max(12,Math.min(132,focus[2]-160)),Math.max(0,focus[3]-69),320,144,x,y+16,320,144)
      film.fillStyle='#0c1521';film.fillRect(x,y,320,16)
      label(film,levels[s][1].toUpperCase(),x+8,y+12,levels[s][2],10)
    }
    frames.push(Buffer.from(film.getImageData(0,0,640,800).data))
  }
  const sharp=require('sharp')
  await sharp(Buffer.concat(frames),{raw:{width:640,height:800*frames.length,channels:4,pageHeight:800}})
    .webp({effort:2,quality:93,loop:0,delay:frames.map(()=>50)}).toFile(path.join(out,'galaxy-bosses.webp'))
  console.log('PASS 10 animated Boss Rush encounters')
}
run().catch(e=>{console.error(e);process.exitCode=1})
