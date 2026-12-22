import {draw} from './random.mjs'

// $80:E1B5. Each of four slots keeps its own vertical motion when
// the course changes the group of anchors under it. Height is 8.8.
export function makeBlocks(){
  return Array.from({length:4},()=>({z:4096,v:0,phase:0,timer:0}))
}

export function advanceBlocks(slots,started,random,order=[0,3,2,1]){
  for(const i of order){
    const b=slots[i]
    b.z+=b.v
    switch(b.phase){
      case 0:
        if(started){
          b.phase=1
          b.timer=16+(draw(random)&127)
        }
        break
      case 1:
        if(!--b.timer){b.phase=2;b.v=-64}
        break
      case 2:
        if(b.z<0){b.z=b.v=0;b.phase=3;b.timer=14}
        else b.v-=32
        break
      case 3:
        if(!--b.timer){b.phase=4;b.timer=b.touched?12:120;delete b.touched}
        break
      case 4:
        if(!--b.timer)b.phase=5
        break
      case 5:
        b.v=64
        if(b.z>=4096)b.phase=0
        break
    }
  }
  draw(random)
}
