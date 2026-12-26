// kart-apu.asm Check_drift_sound and kart-effect.asm Black_hall.
// One-shot commands use port 0. Continuous sounds use port 1 with
// engine revs on port 2. Shared by the ROM importer and both players.
export const terrainSounds={
  woodskid:{command:0x2c00,file:'wood-skid',gain:3},
  roadskid:{command:0x2100,file:'road-skid'},
  brake:{command:0x2000,file:'brake'},
  groundspin:{command:0x2900,file:'ground-spin'},
  lift:{command:0x2a00,file:'lift'},
  mole:{command:0x2e00,file:'mole'},
  stompNear:{command:0x44,file:'stomp-near'},
  stompMid:{command:0x45,file:'stomp-mid'},
  stompFar:{command:0x46,file:'stomp-far'},
  seam:{command:0x22,file:'seam'},
  woodwall:{command:0x40,file:'wood-wall'}
}
