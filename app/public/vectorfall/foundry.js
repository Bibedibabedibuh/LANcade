import * as T from '../triggerfriends/three.module.min.js'
import {Surface} from './aero.js'
import {tile} from './art.js'
import {paint,trim,wear,dark,iron,rim,ice} from './fleet.js'

const orange='#ff6623',red='#ff2e16',gold='#ffd540'
const sides=[-1,1]
export const freight=['Trailer','Bed','Tractor']
export const loads=['Parcel','Coil','Capsule']
// All castings use local metres. Keep the centre pivot on the signed
// cross-section, including the two separate banks on forked roads.
export function casting(id,l){
  const a=new Surface(),hi=l>=2,n=hi?12:8
  const mount=new T.Matrix4(),e=new T.Euler()
  function add(g,x,y,z,c,rx=0,ry=0,rz=0){
    mount.makeRotationFromEuler(e.set(rx,ry,rz)).setPosition(x,y,z)
    a.append(g,mount,c);g.dispose()
  }
  function shell(x,y,z,w,h,d,c,cell=0,bevel=.12){
    const u=w/2,v=h/2,b=Math.min(u*.6,v*.6,d*.24,bevel)
    const cut=[[-u+b,-v],[u-b,-v],[u,-v+b],[u,v-b],[u-b,v],[-u+b,v],[-u,v-b],[-u,-v+b]]
    for(const s of sides){
      const zz=z+s*d/2
      for(let j=0;j<8;j++){
        const i=a.pos.length/3
        a.vertex(x,y,zz,c,.5,.5,0,0)
        for(const [p,q] of [cut[j],cut[(j+1)%8]])a.vertex(x+p,y+q,zz,c,.5+p/w,.5+q/h,0,0)
        if(s>0)a.index.push(i,i+1,i+2)
        else a.index.push(i,i+2,i+1)
      }
    }
    for(let i=0;i<8;i++)a.grid(1,1,(t,f)=>{
      const [p,q]=cut[(i+t)%8]
      return [x+p,y+q,z+d*(f-.5)]
    },c,0,0,false,true)
    if(cell)a.grid(1,1,(u,t)=>[x+(u-.5)*(w-2*b),y+(t-.5)*h,z+d*.5+.004],c,cell,0,false,true)
  }
  const pin=(x,y,z,r,h,c,angle=0)=>add(new T.CylinderGeometry(r,r,h,n),x,y,z,c,0,0,angle)
  const ring=(x,y,z,r,c,horizontal=false)=>add(new T.TorusGeometry(r,r*.16,hi?6:4,hi?16:10),x,y,z,c,horizontal?Math.PI/2:0)
  const hose=(c,...points)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),hi?10:5,.038,5,false),0,0,0,c)
  function thruster(x,y,z,r){
    a.lathe(x,y,z,r,[[1,-.38],[1,.02],[.76,.08],[.68,-.08]],n,iron)
    a.lathe(x,y,z,r,[[.72,.05],[0,.032]],n,ice)
  }
  if(id==='Fan'){
    pin(0,0,0,.136,.29,trim)
    for(let i=0;i<6;i++)add(new T.BoxGeometry(.61,.052,.13),.31*Math.cos(i*Math.PI/3),0,-.31*Math.sin(i*Math.PI/3),rim,.21,i*Math.PI/3)
  }else if(id==='Drone'){
    add(new T.SphereGeometry(.74,n,n),0,0,0,paint)
    ring(0,-.116,0,.718,iron,true)
    ring(0,.39,0,.623,trim,true)
    a.lathe(0,0,.73,.55,[[1,-.31],[1,.05],[.79,.15],[.65,.03]],n,dark)
    add(new T.SphereGeometry(.36,n,8),0,0,.83,red)
    ring(0,0,.96,.383,rim)
    for(const s of sides){
      ring(s*1.22,.19,0,.61,trim,true)
      pin(.84*s,.11,0,.13,.92,iron,-s*1.16)
      pin(.71*s,.01,0,.19,.38,rim)
      pin(1.34*s,-.41,0,.084,.89,iron,s*.52)
      a.loft([[s*1.55,-.77,.92,.11,.08],[s*1.55,-.81,.41,.22,.15],[s*1.55,-.81,-.43,.22,.15],[s*1.55,-.75,-.97,.071,.061]],8,5,.65,paint,tile.band)
      pin(s*1.42,-.62,0,.15,.23,trim,s*.52)
      if(hi)hose(orange,[s*.44,.33,.13],[s*.86,.64,.19],[s*1.43,.2,.39])
    }
  }else if(freight.includes(id)||id==='Cargo'){
    const cab=id==='Tractor',box=id==='Cargo'
    shell(0,-.91,0,3.46,.63,box?2.45:3.64,dark,tile.vents)
    if(cab){
      a.loft([[0,0,1.67,1.5,1.02],[0,.23,.84,1.69,1.21],[0,.05,-1.15,1.56,1],[0,-.44,-2.16,1.16,.43]],n,7,.46,paint,tile.band)
      a.loft([[0,.74,.58,1.53,.61],[0,.67,-.62,1.62,.65],[0,.17,-1.78,1.38,.22]],n,5,.53,'#378bbb',tile.glass)
    }else if(box||id==='Trailer'){
      const d=box?2.36:3.39,z=d*.5
      shell(0,.14,0,3.28,2.29,d,wear,tile.jacket,.31)
      shell(0,.11,z,2.6,1.91,.1,dark,tile.grate)
      shell(0,.17,z+.06,2.29,1.55,.09,paint,tile.iron)
      for(const s of sides){
        shell(1.49*s,.06,0,.53,2.54,d+.04,trim,tile.stripe)
        if(hi){
          pin(1.12*s,.13,z+.16,.061,1.91,rim)
          for(const j of sides)shell(1.1*s,.19+j*.61,z+.17,.39,.2,.18,iron)
          hose(orange,[s*1.54,-.84,z],[s*1.35,-.65,z+.21],[s*.71,-.72,z+.16],[s*.61,-1,z])
          for(let j=-1;j<2;j++)shell(s*1.74,.22,j*.82,.114,1.71,.32,iron)
        }
      }
    }
    for(const s of sides){
      thruster(s*1.38,-.83,box?1.26:1.83,.33)
      if(!box){
        pin(s*.71,-.74,-1.89,.18,.51,iron,0)
        ring(s*.71,-.74,-1.91,.23,ice)
        shell(s*.71,-.74,-1.87,.35,.29,.69,trim)
      }
      if(hi){
        pin(s*1.66,-.48,0,.129,1.29,rim,s*.17)
        pin(s*1.68,-.81,0,.182,.66,trim,s*.17)
        ring(s*1.34,-1.25,0,.32,ice,true)
      }
    }
  }else if(id==='Parcel'){
    for(const s of sides)shell(s*.79,.42,0,1.49,2.01,3.29,paint,tile.volta,.34)
    for(const j of [-1,0,1])shell(0,.32,j*1.31,3.25,2.31,.17,trim)
  }else if(id==='Coil'){
    for(const [x,y] of [[-.73,-.03],[.73,-.03],[0,1.01]]){
      a.lathe(x,y,0,.69,[[.49,-1.69],[1,-1.69],[1,1.69],[.49,1.69],[.49,-1.69]],n,iron)
      for(const s of sides)ring(x,y,s*.94,.681,trim)
    }
  }else if(id==='Capsule'){
    for(const s of sides){
      pin(s*.79,.31,0,.753,2.04,wear)
      for(let i=-1;i<=1;i++)ring(s*.79,.44+i*.79,0,.74,i?iron:'#d891ff',true)
      pin(s*.79,1.39,0,.42,.23,trim)
      shell(s*.79,.52,.76,.71,.64,.1,rim,tile.stripe)
    }
  }else if(id==='Slab'){
    shell(0,0,0,3.8,.4,7.94,iron,tile.grate)
    for(const s of sides){
      shell(s*1.45,-.29,0,.31,.49,7.9,wear)
      hose(trim,[s*1.51,-.24,2.87],[s*1.01,-1.39,.32],[s*1.52,-.32,-3.94])
    }
    for(let i=-1;i<=1;i++)shell(0,-.34,i*3,3.7,.28,.21,dark)
  }else if(id==='Emitter'||id==='Bearing'){
    const wave=id==='Emitter'
    shell(0,0,0,.93,1.07,.79,wear,tile.grate)
    ring(0,0,.45,.44,iron);ring(0,0,.49,.33,wave?gold:rim)
    a.lathe(0,0,.46,.25,[[1,0],[.8,.15],[0,.18]],n,wave?gold:trim)
    if(wave)for(let i=0;i<3;i++)ring(0,-.39+i*.34,0,.52,trim,true)
  }else if(id==='Girder'){
    for(const s of sides){
      pin(s*.43,0,.36,.076,1.77,rim,-s*.58)
      for(const t of sides){
        shell(s*.74,t*.66,.35,.39,.33,.11,trim)
        pin(s*.74,t*.66,.42,.09,.13,rim)
      }
    }
  }else if(id==='Counter'){
    shell(0,0,0,.84,.83,1.03,trim,tile.stripe)
    ring(0,0,.53,.26,iron)
    pin(0,0,0,.13,1.79,rim,Math.PI/2)
  }else if(id==='Laser'){
    shell(0,.03,0,.81,1.54,1.25,paint,tile.vents)
    ring(0,0,.76,.36,trim)
    add(new T.SphereGeometry(.243,n,8),0,0,.77,gold)
    for(const s of sides)pin(s*.31,0,.54,.07,1.33,iron)
    ring(0,-.47,0,.49,iron,true)
  }else if(id==='Rail'||id==='Ram'){
    shell(0,0,0,.41,3.14,.42,iron,tile.grate)
    pin(0,.12,.25,.115,2.94,rim)
    pin(0,.8,.25,.179,1.56,trim)
    for(const s of sides)shell(0,s*1.22,.19,.57,.29,.59,dark)
    if(id==='Ram')hose(orange,[0,1.29,.43],[.38,.88,.53],[.31,-.42,.51],[0,-1.21,.38])
  }else if(id==='Jump'||id==='Shutter'||id==='Pipe'){
    const low=id==='Jump',h=low?.94:2.56
    shell(0,0,0,3.99,h,low?.87:1.6,wear,tile.grate)
    for(const s of sides){
      shell(s*1.79,0,0,.39,h+.07,low?1.03:1.76,trim,tile.stripe)
      if(low){
        pin(s*1.35,0,.44,.076,.98,rim,s*.59)
        pin(s*1.42,-.11,.44,.119,.45,iron,s*.59)
      }else if(id==='Pipe'){
        pin(0,.32*s,.89,.23,3.9,iron,Math.PI/2)
        ring(s*1.26,.33,.96,.29,rim)
      }else{
        shell(0,s*.53,.81,3.12,.87,.15,paint,tile.jacket)
        shell(0,s*.22,.91,2.7,.18,.07,iron)
      }
    }
    if(low)shell(0,0,.46,2.18,.62,.12,gold,tile.stripe)
  }else{
    // Fractured aggregate and exposed reinforcing rods, or an interlocked
    // pair of powered jaws with different tracks for each door.
    const block=id==='Block',iris=id==='Iris'
    shell(0,0,-.16,3.53,3.07,2.19,iron,tile.grate,.34)
    for(const s of sides){
      if(block){
        shell(s*.86,-.44,.83,1.71,2.01,.88,wear,tile.metal,.37)
        shell(s*1.22,.89,.73,.94,1.15,1.02,paint,tile.steelDeck,.33)
        for(let i=0;i<3;i++)pin(s*(.19+i*.22),.7,1,.045,1.42-i*.29,iron,s*(i-.9)*.22)
        for(let i=0;i<4;i++)add(new T.DodecahedronGeometry(.17+.086*i),s*(.17+.28*i),.43+.03*i,1.01,wear,0,.61*i,.52*i)
      }else{
        shell(s*.77,0,1,1.46,2.79,.45,paint,tile.jacket,.31)
        for(let i=-1;i<=1;i++)pin(s*.71,i*.66,1.26,.093,1.41,iron,s*(iris?.91:1.57))
        shell(s*1.56,0,1,.35,2.92,.56,trim,tile.vents)
        if(id==='Slide')for(const t of sides)pin(0,t*1.39,1.24,.088,3.64,rim,Math.PI/2)
      }
    }
    if(!block){
      ring(0,0,1.33,iris?.79:.46,iron)
      ring(0,0,1.36,iris?.57:.27,trim)
      if(iris)for(let i=0;i<6;i++)add(new T.BoxGeometry(.32,.54,.08),.31*Math.cos(i*1.047),.31*Math.sin(i*1.047),1.38,iron,0,0,i*1.047+.52)
    }
  }
  return a
}
