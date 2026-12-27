// Test-only adapter for the old PPU renderer, which has no scene inputs.
// Never link this file into world.wasm.
#include "smw_rtl.h"
#include "snes/ppu.h"
#include "appearance.h"
#include <string.h>

void jp_reference_frame(void){
  Ppu *p=g_ppu;
  PpuExtraObject extra[2]={0};
  uint16_t cells[5],name[40],digits[4],dash[8],pos=0;
  uint8_t high=0;
  uint16_t *v=p->vram;
  if(jp_hud.label){
    memcpy(cells,v+0x5042,sizeof cells);
    memcpy(name,v+0x4180,sizeof name);
    memcpy(v+0x5042,jp_hud.cells,sizeof cells);
    memcpy(v+0x4180,jp_hud.name,sizeof name);
  }
  if(jp_hud.timer){
    memcpy(digits,v+0x5073,sizeof digits);
    memcpy(v+0x5073,jp_hud.digits,sizeof digits);
    if(jp_hud.timer==2){
      memcpy(dash,v+0x41a8,sizeof dash);
      memcpy(v+0x41a8,jp_dash,sizeof dash);
    }
  }
  int j=jp_cape_slot;
  if(j>=0){
    int bit=(j%4)*2;
    pos=p->oam[2*j];high=p->highOam[j/4];
    p->oam[2*j]=(pos&0xff00)|(jp_cape_x&255);
    p->highOam[j/4]=(high&~(1<<bit))|(((jp_cape_x>>8)&1)<<bit);
  }
  for(unsigned i=0;i<jp_count;i++){
    const JpActor *a=jp_actor+i;
    extra[i]=(PpuExtraObject){a->x,a->y,a->width,a->height,a->stride,
                              a->priority,a->math,a->slot,a->order,a->pixels};
  }
  // The old engine requires one dummy entry to enable palette overrides.
  int tint=jp_ending;
  for(int i=0;i<128;i++)tint|=jp_tint[i];
  PpuSetExtraObjects(p,extra,jp_count?jp_count:!!tint);
  SmwDrawPpuFrame();
  PpuSetExtraObjects(p,NULL,0);
  if(j>=0){p->oam[2*j]=pos;p->highOam[j/4]=high;}
  if(jp_hud.label){
    memcpy(v+0x5042,cells,sizeof cells);
    memcpy(v+0x4180,name,sizeof name);
  }
  if(jp_hud.timer){
    memcpy(v+0x5073,digits,sizeof digits);
    if(jp_hud.timer==2)memcpy(v+0x41a8,dash,sizeof dash);
  }
}
