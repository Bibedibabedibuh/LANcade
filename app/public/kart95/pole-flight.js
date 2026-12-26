// Poo.asm Sprite_poo, Q8 screen coordinates relative to the hit (128,80).
// Set_OBJ_200 uses the pipe table for Donut Plains 1 and the castle
// table for Rainbow Road. The final timer step restores the object slot.
export function poleFlight(event,clock){
  const t=clock-event.tick+1
  if(t<1||t>=event.duration)return
  const speed=event.duration===32?4:6
  return {x:event.side*t,y:-speed*t+3*t*(t-1)/16,flip:3*t>=8*speed}
}
