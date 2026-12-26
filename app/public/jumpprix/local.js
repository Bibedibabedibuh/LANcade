import {zones,zoneStep} from './zones.js'
import {machine,tag,fps} from './machine.js'
import {areaFor,travel} from './territories.js'

let compiled
async function inflate(bytes){
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

// Local simulation never waits for a response to an individual button.
// Keep a small, bounded lead over the independent replay on the host.
export function localPlay(send,show,play,loading,wide){
  let seat,world,game,seq,epoch,round,mask=0,edge=0,next=0,generation=0
  let area,destination,launch
  const post=msg=>send({...msg,epoch,round})
  function close(){
    generation++;seat=game=world=null;epoch=round=null;mask=edge=next=destination=launch=0
  }
  function update(s,player){
    if(!player?.epoch)return
    if(epoch!==player.epoch||round!==s.round){
      close()
      epoch=player.epoch;round=s.round
      area=s.match.domination?areaFor(s.zone,s.match.count):zones[s.zone]
      if(!window.WebAssembly||!window.DecompressionStream){
        loading('Für Jump Mania brauchst du einen aktuellen Browser mit WebAssembly.')
        return
      }
      loading('Spiel wird auf diesem Gerät geladen …')
      post({type:'copy',cached:!!compiled})
    }
    world=s;seat=player
  }
  async function load(data){
    const token=generation
    const [magic,r,e,t,size]=new Uint32Array(data,0,5)
    if(magic!==tag||r!==round||e!==epoch)return
    try{
      const [module,snapshot]=await Promise.all([
        size?inflate(new Uint8Array(data,20,size)).then(bytes=>WebAssembly.compile(bytes)):compiled,
        inflate(new Uint8Array(data,20+size))
      ])
      if(token!==generation)return
      compiled=module
      const started=await machine(module,{snapshot})
      if(token!==generation)return
      game=started;seq=t
      loading('Warte auf die anderen Spieler …')
      post({type:'loaded'})
    }catch(error){
      console.error(error)
      loading('Laden fehlgeschlagen. Tritt erneut bei.')
    }
  }
  function pad(keys){edge|=keys&~mask;mask=keys}
  function tick(now){
    if(!game||!world.go||document.hidden){next=0;return}
    if(!next||now-next>120)next=now
    const masks=[],start=seq,expand=wide()
    game.widescreen(+expand)
    try{
      while(now>=next&&masks.length<6&&seq-seat.seq<24){
        let keys=mask|edge
        if((keys&48)===48)keys&=~48
        if((keys&192)===192)keys&=~192
        edge=0
        if(world.shared)game.share(world.shared)
        game.costume(seat.skin)
        const ram=game.ram()
        if(launch){
          // Use the ordinary travel and B inputs, including a released frame
          // between them. Never start the wrong level while the map reloads.
          keys=0
          if(ram[256]===14&&ram[0x13d9]===3){
            const [m,x,y]=area.nodes[launch]
            if(ram[0x1f11]===m&&ram[0x1f1f]===x&&ram[0x1f21]===y&&!destination){
              keys=1;launch=0
            }else{keys=travel+launch;destination=0}
          }else if(ram[256]>=15)launch=destination=0
        }else if(destination){keys=destination;destination=0}
        if(seat.run)game.raceTime(Math.max(0,world.t+seq-seat.seq+1-seat.run.start),seat.run.credit)
        const n=zoneStep(game,area,keys)
        play(game.audio(n))
        masks.push(keys);next+=1000/fps;seq++
      }
      if(!masks.length)return
      post({type:'steps',seq:start,masks,v:world.mapVersion||0})
      const r=game.ram()
      const signed=i=>(r[i]|r[i+1]<<8)<<16>>16
      const map=r[0x100]===14,level=r[0x100]===20
      const origin=expand&&level?game.wideOrigin():-1
      show(origin>=0?game.wideVideo():game.video(),seq,{origin:Math.max(0,origin),scene:map?'map':level?'level':'other',map:r[0x1f11],level:r[0x13bf],
        room:r[0xce]|r[0xcf]<<8|r[0xd0]<<16,cx:signed(0x1a),cy:signed(0x1c),
        x:signed(map?0x1f17:0x94),y:signed(map?0x1f19:0x96),mounted:!!r[0x187a],stun:game.stun()})
    }catch(err){
      console.error(err);game=null
      loading('Spiel angehalten. Tritt über die Lobby erneut bei.')
    }
  }
  return {update,load,close,pad,tick,
    retreat(){if(game?.ram()[256]===20)destination=8192},
    travel(id,start=false){
      if(!area?.ids?.includes(id)||game?.ram()[256]!==14)return
      destination=travel+id;launch=start?id:0
    }}
}
