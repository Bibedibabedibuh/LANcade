#pragma once
#include <stdint.h>

// Jump Mania's presentation interface. No guest addresses or device registers.
// One horizontal slice can be drawn repeatedly into different camera views.
enum { JP_WIDTH=256, JP_HEIGHT=224, JP_MAX_WIDTH=400, JP_LAYERS=4, JP_ACTORS=4, JP_SKY=5 };
typedef struct {
  uint8_t texel[8], palette, depth;
} JpTileRow;
typedef struct {
  int x, step, count;
  JpTileRow tiles[JP_MAX_WIDTH/8+2];
} JpStrip;
typedef struct {
  int x, length, order;
  uint8_t depth, blend, hud;
  const uint16_t *pixels; // RGB555 with bit 15 indicating coverage
} JpSpriteRow;
typedef struct {
  int left,right;
  uint8_t visible[2],clip,blend;
} JpSpan;
typedef struct {
  const uint16_t *palette;
  JpStrip layers[JP_LAYERS];
  JpSpriteRow sprites[40];
  int count;
  JpSpan spans[5];
  int spansCount;
  int light, blendLayers, subtract, halve, secondary;
  uint16_t ambient;
} JpScene;

void jp_render(const JpScene *scene, uint32_t *target, uint8_t *coverage,
               int width, int origin, int hudOffset);
void jp_compose(const uint32_t *base,const uint8_t *coverage,uint32_t *rgba,int actors);
