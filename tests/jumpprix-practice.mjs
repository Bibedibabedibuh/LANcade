// Isolated course tests can start at any course, even an endgame one.
// Keep their previous arrival timing for platforms, enemies and doors.
// No production module imports this fixture. Use jumpprix-overworld.mjs
// or jumpprix-missions.mjs --from-start to include the real walk.
export function practiceRoute(r,scratch,stops,id,target){
  const distance=(stops.indexOf(target)-stops.indexOf(id)+stops.length)%stops.length
  return distance===0?0:distance<=stops.length/2?128:64
}
export function practicePad(r,area,mask){
  if(r[256]!==14||r[0x13d9]!==3)return mask
  const x=r[0x1f1f],y=r[0x1f21],map=r[0x1f11]
  const tile=(map?1024:0)+(x>>4)*256+(y>>4)*512+(y&15)*16+(x&15)
  const list=area.levels,index=list.findIndex(v=>(v[1]??v)===r[0xd000+tile])
  const dir=mask&128?1:mask&64?-1:0
  if(index>=0&&(!dir||r[0x15]&15))return mask&~240
  const item=list[index<0?0:(index+dir+list.length)%list.length]
  const id=item[1]??item,sub=item[0]??(id<37?0:area.map),base=sub?0xd400:0xd000
  const pos=r.subarray(base,base+1024).indexOf(id)
  if(pos<0)throw Error('Missing practice course '+id)
  const tx=(pos&15)+((pos>>8)&1)*16,ty=((pos>>4)&15)+(pos>>9)*16
  const mem=new DataView(r.buffer,r.byteOffset,r.byteLength)
  r[0x1f11]=sub
  mem.setUint16(0x1f17,tx*16+8,true);mem.setUint16(0x1f19,ty*16+8,true)
  mem.setUint16(0x1f1f,tx,true);mem.setUint16(0x1f21,ty,true)
  r[256]=11
  return mask&240
}
