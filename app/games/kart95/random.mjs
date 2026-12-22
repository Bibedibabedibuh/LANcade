// $81:BB70 advances the item randomizer once per tick in Match Race.
// Fish use the same recurrence with additional draws per jump ($80:DFED).
export function draw(s){
  const lo=s.seed&255
  const mixed=(lo<<8)^lo^(s.seed>>8)^(lo<<1)
  s.seed=(mixed>>1)^(mixed&1?0x7e00:0xff80)
  if(!(mixed&1)&&s.seed===0xaa55)s.seed=0
  return s.seed&255
}
