import {botLines} from './bot-lines.js'

// Paths are relative to the game's bundled audio directory, without .wav.
export const calls={
  'Buy equipment':'radio/locknload',
  'Switch sides':'radio/regroup',
  'Move out':'radio/moveout',
  'Bomb planted':'radio/bombpl',
  'Bomb defused':'radio/bombdef',
  'Bomb dropped':'bot/the_bomb_is_down',
  'Hostage secured':'hostage/huse/illfollow',
  'Hostage rescued':'radio/clear',
  'Hostages rescued':'radio/rescued',
  'Terrorists win':'radio/terwin',
  'Counter terrorists win':'radio/ctwin'
}

// The second and third clips play on magazine removal and insertion.
// The pump shotgun uses the M3 recording from the supplied collection.
export const guns={
  0:['usp/usp_unsil-1','usp/usp_clipout','usp/usp_clipin'],
  1:['deagle/deagle-1','deagle/de_clipout','deagle/de_clipin'],
  2:['mp5navy/mp5-1','mp5navy/mp5_clipout','mp5navy/mp5_clipin'],
  3:['m3/m3-1','m3/m3_insertshell','m3/m3_pump'],
  4:['m4a1/m4a1_unsil-1','m4a1/m4a1_clipout','m4a1/m4a1_clipin'],
  5:['scout/scout_fire-1','scout/scout_clipout','scout/scout_clipin'],
  11:['glock/glock18-1','glock/glock_clipout','glock/glock_clipin'],
  12:['p90/p90-1','p90/p90_clipout','p90/p90_clipin'],
  13:['mac10/mac10-1','mac10/mac10_clipout','mac10/mac10_clipin'],
  14:['ak47/ak47-1','ak47/ak47_clipout','ak47/ak47_clipin'],
  15:['famas/famas-1','famas/famas_clipout','famas/famas_clipin'],
  16:['aug/aug-1','aug/aug_clipout','aug/aug_clipin'],
  17:['awp/awp1','awp/awp_clipout','awp/awp_clipin'],
  18:['xm1014/xm1014-1','xm1014/xm1014_insertshell','xm1014/xm1014_insertshell'],
  19:['m249/m249-1','m249/m249_boxout','m249/m249_boxin'],
  20:['knife/knife_slash1']
}
export const arcade=[0,3,2,12,18,20,13,1,5,19]
export const backgrounds={
  Sandstorm:'wind/lightwind',Bellavista:'nature/wind_leaves_mild_gust_1',
  Reactor:'machines/power_transformer_loop_1','Lost Temple':'weather/rumble_rain',
  Freight:'wind/wind_med1',Warehouse:'atmosphere/factory_loop_1',
  Headquarters:'machines/air_conditioner_loop_1',Mercato:'nature/water_streamloop3',
  Airlift:'wind/wind_outdoors_1',Homestead:'nature/woodland_ambient_1'
}
const floorTypes=['sand','tile','concrete','concrete','concrete','metal','metal','gravel',
  'mud','grass','concrete','snow','woodpanel','wood','tile','concrete']
export const step=(floor,i)=>'player/footsteps/'+(floorTypes[floor]||'concrete')+(i%4+1)
export const effects={
  confirm:'buttons/weapon_confirm',equip:'buttons/latchunlocked2',pick:'items/ammopickup',
  swap:'items/itempickup',zoom:'weapons/zoom',knife:'weapons/knife/knife_deploy1',
  door:'doors/door_metal_gate_move1',close:'doors/door_metal_gate_close1',
  glass:'physics/glass/glass_strain2',break:'weapons/debris1',
  throw:'weapons/pinpull',warning:'radio/ct_fireinhole',
  plant:'weapons/c4/c4_plant',disarm:'weapons/c4/c4_disarm',beep:'weapons/c4/c4_beep1',
  explosion:'weapons/c4/c4_explode1',burst:'weapons/hegrenade/explode3',
  smoke:'weapons/smokegrenade/sg_explode',flash:'weapons/flashbang/flashbang_explode1',
  burn:'ambient/nature/fire/fire_small1',thunder:'ambient/weather/thunder5',
  train:'ambient/machines/train_pass_far',hit:'player/damage1',armor:'player/kevlar1',
  helmet:'player/bhit_helmet-1',stab:'weapons/knife/knife_hit1',out:'player/death1',
  spawn:'items/itempickup',bounce:'weapons/hegrenade/he_bounce-1',impact:'weapons/debris2'
}
export const recordings=[...new Set([
  ...Object.values(botLines).map(([file])=>'bot/'+file),
  ...Object.values(calls),...Object.values(effects),
  ...Object.values(guns).flat().map(path=>'weapons/'+path),
  ...Object.values(backgrounds).map(path=>'ambient/'+path),
  ...floorTypes.flatMap((_,k)=>[0,1,2,3].map(i=>step(k,i)))
])]
