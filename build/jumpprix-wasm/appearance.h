#pragma once
#include <stdint.h>

// Per-frame replacements owned by the scene adapter. All original tiles,
// sprite positions and palettes remain available to the guest at all times.
typedef struct {
  int x, y, width, height, stride;
  int priority, math, slot, order;
  const uint16_t *pixels;
} JpActor;
extern JpActor jp_actor[2];
extern unsigned jp_count;
extern int jp_cape_slot, jp_cape_x;
extern uint8_t jp_hide[128], jp_tint[128];
extern unsigned jp_ending;
extern uint32_t jp_plane(int slot,int tile,int row,uint32_t original);
extern uint16_t jp_color(int slot,int pixel,int tile);

typedef struct {
  int label, timer;
  uint16_t name[40], digits[4], cells[5];
} JpHud;
extern JpHud jp_hud;
static const uint16_t jp_dash[8]={0,0,0x7e,0x3c7e,0x3c7e,0x7e,0,0};
