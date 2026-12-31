import {animations} from './champion-frames.js'
import {profile} from './champions.js'
import {texture,worldScale} from './art.js'

// Hero atlases use a separate world-space lift. Troop clips already include it.
const bounds={}
for(const [skin,state] of Object.entries(animations)){
 const frames=state.idle[3].flat()
 bounds[skin]={
  top:Math.max(...frames.map(f=>f[5])),
  bottom:Math.min(...frames.map(f=>f[5]-f[3])),
  width:Math.max(...frames.map(f=>f[2]))
 }
}
export const heroBody=skin=>bounds[skin]
export const heroLift=tile=>tile*46/32
export function prepareChampion(p){
 const state=animations[profile(p).skin]
 for(const [file] of Object.values(state))texture('champions/'+file)
}

// The supplied atlas stores screen directions clockwise from east. Anchor
// points stay fixed across poses.
export function championArt(c,p,x,y,tile,face,time,walk,phase,death=null){
 const {skin,air}=profile(p)
 const state=animations[skin]
 const [file,fps,action,frames]=state[death!=null?'die':phase!=null?'attack':walk?'walk':'idle']
 const direction=(Math.round(face.angle*4/Math.PI)+8)%8
 const seq=frames[direction],last=seq.length-1
 const frame=death!=null?death*last:phase==null?time*fps/1000%seq.length:
  phase<=0?(1+phase)*action:action+phase*(last-action)
 let sheet=texture('champions/'+file)
 const ready=!!sheet.naturalWidth
 if(!ready)sheet=texture('champions/'+state.idle[0])
 if(!sheet.naturalWidth)return
 const [sx,sy,w,h,ax,ay]=ready?seq[Math.floor(frame)]:state.idle[3][direction][0]
 const scale=worldScale(tile)
 if(air)y-=heroLift(tile)
 c.save()
 if(death!=null)c.globalAlpha=1-death**3
 if([1,5,6].includes(p.hero))c.filter=['','hue-rotate(190deg)','','','','hue-rotate(300deg)','hue-rotate(75deg)'][p.hero]
 c.drawImage(sheet,sx,sy,w,h,x-ax*scale,y-ay*scale,w*scale,h*scale)
 c.restore()
}

