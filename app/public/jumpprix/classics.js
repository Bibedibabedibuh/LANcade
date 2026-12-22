import {rooms} from './classic-data.js'

// One continuous room per sprint. The origin is the runner's start, two
// cells in from the left edge, with the grass on Map16 row 24 at y=0.
export function makeClassic(track,tileW,tileH,flower){
  const island=track.classic===0,room=rooms[track.classic]
  const X=u=>(u-2)*tileW,Y=v=>(24-v)*tileH
  const length=X(room.goal),gates=[62,122,182,242].map(X)
  const stages=track.sections.map((title,i)=>[[0,...gates][i],title])
  const blocks=Array.from({length:20},(_,i)=>({i,x:X(i*16),kind:track.id,track:track.id,high:true}))
  const blockAt=x=>blocks[Math.min(19,Math.max(0,Math.floor((x-X(0))/(16*tileW))))]
  const surfaces=[],chips=[],packs=[],enemies=[],bonuses=[]
  function add(u,z,v,kind,options={}){
    const a=X(u)
    const p={id:surfaces.length,a,z:X(z),y:Y(v),kind,b:blockAt(a),speed:0,...options}
    surfaces.push(p)
    return p
  }
  // Bank 0D uses both solid raised earth and pass-through island platforms.
  const sides=island?[117,122,126,129,218]:[85,201,204,234]
  for(const [u,z,v] of [...room.ledges].sort((a,b)=>b[2]-a[2])){
    const kind=v===24?'floor':sides.includes(u)?'cliff':'roof'
    add(u,z,v,kind,{speed:v<=10?3:0})
  }
  for(const [u,v,h] of room.pipes)add(u,u+2,v,'pipe',{bottom:Y(v+h)})
  for(const [u,v] of room.turns)add(u,u+1,v,'turn')
  for(const [u,v,tile] of room.items){
    const item=tile===0x126?'egg':tile===0x11a?'vine':'coin'
    const a=add(u,u+1,v,'bonus',{bonus:bonuses.length})
    const vineTop=item==='vine'?Y(room.vines.find(([x])=>x===u)[1]):undefined
    bonuses.push({id:a.bonus,x:X(u+.5),y:a.y,item,turn:tile<0x120,vineTop})
  }
  // Jump Prix additions on open stretches. Preserve the room's original
  // block contents, including both egg sources and all coin blocks.
  for(const u of [13,150]){
    const a=add(u,u+1,20,'bonus',{bonus:bonuses.length})
    bonuses.push({id:a.bonus,x:X(u+.5),y:a.y,item:flower})
  }
  for(const dragon of [false,true])for(const [u,v] of dragon?room.dragons:room.coins){
    const x=X(u+.5),y=Y(v+(dragon?1:.5))
    if(!dragon)add(u,u+1,v,'coin',{coin:chips.length})
    chips.push({id:chips.length,x,y,dragon})
  }
  // Optional race launches alongside the original vine and cape routes.
  for(const [u,v] of island?[[193,17],[213,18]]:[[69,20],[101,17],[210,17],[265,17],[272,23]]){
    add(u,u+2,v,'spring')
  }
  const center=([u,v])=>({x:X(u+.5),y:Y(v+1)})
  const pickups=room.sprites.filter(([,,n])=>[0xc7,0x3e,0x80,0xe].includes(n))
    .map(cell=>({...center(cell),kind:({199:'hidden',62:'switch',128:'key',14:'hole'})[cell[2]]}))
  const fruit=room.fruit.map(cell=>({...center(cell),pink:cell[2]}))
  const checks=room.checks.map(center),midway=center(room.midway)
  // Sprite numbers from the room's bank 07 list. $B9 is a message box,
  // not a walker. $DA/$DB start in a resting shell state ($02:A95B).
  const kinds={0:'beach',1:'beach',5:'koopa',9:'para',0x4d:'mole',0x4e:'mole',
    0x4f:'piranha',0x72:'glider',0x73:'super',0x91:'chuck',0x98:'pitcher',0x99:'lotus'}
  const shells=[]
  for(const [u,v,type] of room.sprites){
    const kind=kinds[type],y=Y(v+1)
    if(type===0xda||type===0xdb)shells.push({x:X(u+.5),y,kind:type===0xda?'green':'red'})
    if(!kind)continue
    const x=X(u+(kind==='piranha'?1:.5))
    enemies.push({id:enemies.length,x,y,type,kind,u,v,red:type===5||type===1,
      danger:kind==='piranha'||kind==='lotus'})
  }
  const holes=(island?[[228,230]]:[[108,110],[118,122],[159,161],[190,192]]).map(([a,z])=>({a:X(a),z:X(z)}))
  for(const b of blocks){
    const near=(a,z,margin)=>z>=b.x-margin&&a<=b.x+16*tileW+margin
    b.parts=surfaces.filter(a=>near(a.a,a.z,1))
    b.chips=chips.filter(a=>near(a.x,a.x,.6))
    b.foes=enemies.filter(e=>near(e.x,e.x,3))
    b.gaps=holes.filter(g=>near(g.a,g.z,3))
    // Respawn on a real piece of ground, including when a screen starts in a pit.
    const safe=surfaces.filter(a=>a.kind==='floor'&&a.a<=b.x+tileW)
      .sort((a,b)=>b.a-a.a)[0]
    b.spawn={x:Math.max(0,Math.min(b.x+tileW,safe.z-3*tileW)),floor:safe.id}
  }
  return {...track,length,gates,stages,triangle:island?null:X(281.5),plan:blocks.map(b=>b.kind),music:[[0,'overworld']],
    blocks,surfaces,holes,chips,packs,enemies,bonuses,shells,pickups,checks,fruit,midway,blockAt,rails:[]}
}
