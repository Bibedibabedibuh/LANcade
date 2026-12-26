#include "cpu_state.h"
#include "smw_rtl.h"
#include "snes/ppu.h"
#include "snes/snes.h"

#define API(x) __attribute__((export_name(#x)))
static uint8 rom[524288];
static uint32_t pixels[256*240],wide[400*240];
static int expand;
API(wideVideo) uint32_t *wideVideo(void){return wide;}
API(widescreen) void widescreen(int on){expand=on;}
static int16_t pcm[2*540];
static const RtlGameInfo game={.title="smw",.run_frame=RunOneFrameOfGame,.draw_ppu_frame=SmwDrawPpuFrame,.save_name_prefix="smw"};

API(image) uint8 *image(void){return rom;}
API(video) uint32_t *video(void){return pixels;}
API(audio) int16_t *audio(void){return pcm;}
API(ram) uint8 *ram(void){return g_ram;}
API(boot) int boot(void){
  extern void jp_init(const uint8_t *);
  jp_init(rom);
  RtlRegisterGame(&game);
  return SnesInit(rom,sizeof(rom))!=NULL;
}
void jp_sample(void);
void jp_prepare(void);
void jp_restore(void);
// The guest still scrolls 256 columns. Spend unused margin on the
// opposite side near a level boundary. Vertical levels use two screens
// across even though their horizontal camera limit can be one.
static int origin;
API(wideOrigin) int wideOrigin(void){return origin;}
static int wide_origin(void){
  if(!expand || g_ram[0x100]!=20 || g_ram[0x71]==10 || (g_ram[0xd9b]&0x80))return -1;
  int width=(g_ram[0x5b]&1)?512:g_ram[0x5e]*256;
  if(width<400)return -1;
  int x=(int16_t)(g_ram[0x1a]|g_ram[0x1b]<<8);
  if(x<0 || x>width-256)return -1;
  // At spawn some horizontal rooms only initialise 24 Map16 columns.
  // Reserve one tile of edge scenery until the first scroll update.
  if(!(g_ram[0x5b]&1) && x<16)return 16;
  if(x<72)return x;
  if(x>width-328)return x+400-width;
  return 72;
}
// Render only the status lines twice near an edge, before the hardware
// raster advances. Keep the native view exact without a second game tick.
static int reserve_slot,hud_lines;
void SmwRendererCaptureLine(Ppu *ppu,int line){
  if(!expand || origin<0 || origin==72 || line<1 || line>hud_lines)return;
  PpuSetWidescreenHudAlwaysVisible(ppu,false);
  PpuSetWidescreenHudSplit(ppu,0,0,0);
  PpuSetWsHudOamShift(ppu,0);
  ppu_renderRasterLine(ppu,line);
  memcpy(pixels+256*(line-1),wide+400*(line-1)+origin,1024);
  PpuSetWidescreenHudAlwaysVisible(ppu,true);
  PpuSetWidescreenHudSplit(ppu,hud_lines+1,1,255);
  if(reserve_slot>=0)PpuSetWsHudOamShiftRange(ppu,reserve_slot,1);
}
// The guest's HDMA window can only express 0..255. Continue its arcs
// into the margins after preserving the original pixels for verification.
static void finish_window(void){
  int radius=g_ram[0x1433];
  if(!radius || !(g_ram[0xd9f]&128))return;
  if(g_ram[0x1434]){
    // A clipped keyhole has a symmetric outline around its stem. Use
    // the unclipped rows to locate the axis, then reflect only the
    // missing portion of each clipped span.
    const uint8_t *window=g_ram+0x4a0;
    int axis=-1;
    for(int y=0;y<224;y++){
      int l=window[y*2],r=window[y*2+1];
      if(l>0 && l<r && r<255){axis=l+r;break;}
    }
    if(axis<0)return;
    for(int y=0;y<224;y++){
      int l=window[y*2],r=window[y*2+1];
      uint32_t *p=wide+y*400+origin;
      if(!l && r<255)for(int x=-1;x>=-origin && x>=axis-r;x--)p[x]=0;
      if(r==255 && l)for(int x=256;x<400-origin && x<=axis-l;x++)p[x]=0;
    }
  }else if(g_ram[0x1493]==1){
    int cx=origin+(int16_t)(g_ram[0x7e]|g_ram[0x7f]<<8)+8;
    int cy=(int16_t)(g_ram[0x80]|g_ram[0x81]<<8)+16;
    for(int y=0;y<224;y++){
      int span=radius*radius-(y-cy)*(y-cy);
      for(int x=0;x<400;x++){
        if(y>=hud_lines && x>=origin && x<origin+256)continue;
        if((x-cx)*(x-cx)>span)wide[400*y+x]=0;
      }
    }
  }
}
static void draw_wide(void){
  // The course-clear text shares the status layer.
  hud_lines=g_ram[0x1493]?120:40;
  PpuSetExtraSpace(g_ppu,72);
  PpuSetWidescreenViewAnchor(g_ppu,true);
  PpuSetExtraSideSpace(g_ppu,origin,144-origin,0);
  if(origin==16 && !(g_ram[0x5b]&1))
    PpuSetWidescreenLayerWorldMirrorBand(g_ppu,0,0,224,0,512);
  // Extend layer 3 scenery (e.g. water), keeping the status bar unique.
  PpuSetWidescreenBg3Widen(g_ppu,40);
  reserve_slot=-1;
  if(g_ram[0xdc2]){
    for(int i=0;i<128;i++){
      uint16_t pos=g_ppu->oam[i*2];
      if((pos&255)==120 && (pos>>8)>=12 && (pos>>8)<=18){reserve_slot=i;break;}
    }
  }
  PpuBeginDrawing(g_ppu,(uint8_t*)wide,1600,kPpuRenderFlags_NewRenderer);
  SmwDrawPpuFrame();
  for(int y=origin==72?0:hud_lines;y<224;y++)memcpy(pixels+256*y,wide+400*y+origin,1024);
  finish_window();
  PpuSetWidescreenHudAlwaysVisible(g_ppu,false);
  PpuSetWidescreenHudSplit(g_ppu,0,0,0);
  PpuSetWsHudOamShift(g_ppu,0);
  PpuSetExtraSpace(g_ppu,0);
  PpuSetWidescreenBg3Widen(g_ppu,0);
}
// The verifier and browser checkpoint this state with the rest of the reactor.
// The unmodified reference run calls step without enabling the race rules.
int jp_race,jp_contact;
static int stun,frames=-1,credit;
int jp_seconds;
// The verifier and the browser can resync the display to the match clock.
API(raceTime) void race_time(int elapsed,int advantage){
  frames=elapsed-1;
  credit=advantage;
}
API(stun) int stun_frames(void){return stun;}

static void no_message(void){
  if(g_ram[0x100]!=20||!g_ram[0x1426]||g_ram[0x109])return;
  g_ram[0x1426]=0;
  if(g_ram[0x13d2]){
    // The palace exit normally runs in the dialog's close handler ($05B14x).
    g_ram[0x1de9]++;
    g_ram[0x13ce]=1;
    g_ram[0xdd5]=0;
    g_ram[0x100]=11;
  }
}
static void retry_course(void){
  unsigned x=g_ram[0x1f1f],y=g_ram[0x1f21],id=g_ram[0x13bf];
  if(id>=96||x>=32||y>=32)return;
  // The room used Layer 1's memory. Restore the entrance byte read by
  // the normal loader, without returning to the map or ending this run.
  unsigned tile=(g_ram[0x1f11]?1024:0)+(x>>4)*256+(y>>4)*512+(y&15)*16+(x&15);
  g_ram[0xd000+tile]=id;
  if(g_ram[0x13ce])g_ram[0x1ea2+id]|=0x40;
  g_ram[0x71]=g_ram[0x141a]=g_ram[0x1496]=g_ram[0x9d]=0;
  g_ram[0x19]=g_ram[0x187a]=g_ram[0x0dc1]=g_ram[0x13c7]=0;
  g_ram[0x1dfb]=0;
  g_ram[0x100]=15;
}
static void race_result(int music){
  no_message();
  if(g_ram[0x100]==14){frames=-1;credit=0;}
  if((frames>=0||g_ram[0x100]==20)&&!g_ram[0x1493]&&!g_ram[0x1434])frames++;
  jp_seconds=(int)(frames/60.0988)-credit;
  if(g_ram[0x100]!=20){stun=0;return;}
  if(g_ram[0x71]==9){
    if(!jp_contact){stun=0;retry_course();return;}
    // Cancel the death song before the next audio transfer. Do not
    // reissue the old song at recovery, which would restart the track.
    g_ram[0x1dfb]=0;
    g_ram[0xdda]=music;
    g_ram[0x71]=g_ram[0x1496]=g_ram[0x9d]=0;
    g_ram[0x7b]=g_ram[0x7d]=0;
    stun=180;
  }else if(stun&&!--stun){
    g_ram[0x1497]=60;
  }
  if(stun){
    g_ram[0x7b]=0;
    g_ram[0x1497]=32+(stun&31);
  }
}
// Motion prediction in an isolated bot scratch instance only. The live
// verifier always advances via step(), including graphics and sound.
API(predict) void predict(uint32_t keys){
  jp_race=1;
  extern void RunOneFrameOfGame_Internal(void);
  uint8_t main=__builtin_bitreverse8(keys),extra=__builtin_bitreverse8(keys>>8);
  // SMW merges held A/B and X/Y, but latches the two jump edges separately.
  g_ram[0x18]=g_ram[0xda8]=extra & ~g_ram[0xda4];
  g_ram[0xda6]=main & ~g_ram[0xda2];
  g_ram[0x16]=g_ram[0xda6] | (g_ram[0x18]&64);
  g_ram[0x15]=main | (extra&192);
  g_ram[0x17]=g_ram[0xda4]=extra;
  g_ram[0xda2]=g_ram[0xdaa]=main;
  g_ram[0x10]=255;
  CpuState before=g_cpu;
  RunOneFrameOfGame_Internal();
  g_cpu=before;
}
API(step) int step(uint32_t keys,int race){
  static double frac;
  jp_race=race;
  jp_contact=0;
  int music=g_ram[0xdda];
  if(race){
    no_message();
    if(stun&&g_ram[0x100]==20)keys=0;
  }
  PpuBeginDrawing(g_ppu,(uint8_t*)pixels,1024,kPpuRenderFlags_NewRenderer);
  jp_sample();
  RtlRunFrame(keys);
  if(race)race_result(music);
  jp_prepare();
  origin=wide_origin();
  if(origin>=0)draw_wide();else SmwDrawPpuFrame();
  jp_restore();
  frac+=32040.0/60.0988;
  int samples=(int)frac;frac-=samples;
  RtlRenderAudio(pcm,samples,2);
  return samples;
}
void Die(const char *msg){__builtin_trap();}
