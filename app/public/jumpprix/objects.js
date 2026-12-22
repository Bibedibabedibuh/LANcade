// Packed in native pixels, one horizontal strip per animation. Source rows
// distinguish direction, shell colour and team flags in the Classic pack.
let offset=0
function strip(file,count,ticks,row=0,w=32,h=32){
  const y=offset
  offset+=h
  return {file,count,ticks,row,w,h,y}
}
export const art={
  goomba:strip('modeobjects/goomba',2,8),
  flat:strip('eyecandy/goombadead',1,10),
  buzzy:strip('modeobjects/buzzybeetle',2,8),
  koopa:strip('modeobjects/koopa',2,8,0,32,54),
  spiny:strip('modeobjects/spiny',2,8),
  green:strip('projectiles/shell',4,4),
  red:strip('projectiles/shell',4,4,1),
  blueShell:strip('projectiles/shell',4,4,3),
  turbo:strip('modeobjects/star',8,6,4),
  shield:strip('modeobjects/star',8,6,5),
  star:strip('powerups/starpowerup',4,8),
  flag:strip('modeobjects/flags',4,8),
  yellow:strip('modeobjects/flags',4,8,4),
  blue:strip('modeobjects/flags',4,8,6),
  goal:strip('modeobjects/racegoal',2,8,1,68,54),
  sparks:strip('eyecandy/coinsparks',7,3),
  impact:strip('eyecandy/shellbounce',4,4,0,42,40),
  poof:strip('eyecandy/poof',4,4,0,48,48),
  smoke:strip('eyecandy/frictionsmoke',4,4,0,16,16)
}
export const atlasHeight=offset
export const frameAt=(strip,t)=>Math.floor(Math.max(0,t)/strip.ticks)%strip.count
