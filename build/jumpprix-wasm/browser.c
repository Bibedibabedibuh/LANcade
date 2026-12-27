#include "cpu_state.h"
#include "smw_rtl.h"
#include "snes/ppu.h"
#include "snes/snes.h"
#include "snes/interp_bridge.h"
#include "apu_frame_clock.h"
#include "renderer.h"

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
// A retry reuses the level music bank. At $00:9702 the level loader
// normally uploads it again, silencing the SPC even for the same song.
// Resume at the next JSR so the loader still selects the destination music.
static int retrying;
// The synchronous loader simulates many video periods inside one displayed
// frame. Keep the SPC on the presentation clock during that step, or the
// bounded audio queue drops about 430 ms. CPU and physics clocks stay intact.
static uint64_t audio_limit,audio_skipped;
static uint64_t audio_clock(uint64_t start,uint32_t lead){
  uint64_t time=start+lead;
  if(audio_limit && time>audio_limit)time=audio_limit;
  return time-audio_skipped;
}
static void keep_level_music(CpuState *cpu,uint32_t pc){
  if(retrying)interp_bridge_pre_opcode_redirect(pc+3);
}
API(boot) int boot(void){
  extern void jp_init(const uint8_t *);
  jp_init(rom);
  RtlRegisterGame(&game);
  return SnesInit(rom,sizeof(rom))!=NULL &&
         interp_bridge_add_pre_opcode_hook(0x009702,keep_level_music);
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
// The frame driver advances IRQ and DMA as usual. The scene adapter
// consumes the prepared draw state instead of rendering a PPU image.
static int reserve_slot,hud_lines;
static uint8_t coverage[JP_WIDTH*JP_HEIGHT];
// Use the same rendered scanline as the paper at the top of the map.
// The live brightness register may already belong to the next frame.
// Read-only visibility for client effects. No changes to the verified frame.
API(visibility) const uint8_t *jp_visibility(void){return coverage;}
API(frameLight) unsigned frame_light(void){return coverage[0]>>4;}
static uint32_t presentation[JP_WIDTH*JP_HEIGHT];
API(presentation) uint32_t *jp_presentation(void){return presentation;}
API(compose) void compose(int actors){jp_compose(pixels,coverage,presentation,actors);}
void jp_line(Ppu *,int,uint32_t *,uint8_t *,uint32_t *,int,int,int);
void SmwRendererCaptureLine(Ppu *ppu,int line){
  int row=line?line-1:0;
  jp_line(ppu,line,pixels+256*row,coverage+256*row,
          origin<0?NULL:wide+400*row,origin,line<=hud_lines,reserve_slot);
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
  reserve_slot=-1;
  if(g_ram[0xdc2]){
    for(int i=0;i<128;i++){
      uint16_t pos=g_ppu->oam[i*2];
      if((pos&255)==120 && (pos>>8)>=12 && (pos>>8)<=18){reserve_slot=i;break;}
    }
  }
  SmwDrawPpuFrame();
  finish_window();
}
// The verifier and browser checkpoint this state with the rest of the reactor.
// The unmodified reference run calls step without enabling the race rules.
int jp_race,jp_contact;
// Native overworld coordinates. Layer 1 uses four 16x16 pages per map,
// Layer 2 uses four 32x32 pages of little-endian tile and palette words.
static void clear_node(int sub,int x,int y){
  int i=sub*1024+(y/16)*512+(x/16)*256+(y%16)*16+x%16;
  g_ram[0xc800+i]=g_ram[0xd000+i]=g_ram[0xd800+i]=0;
}
static void terrain(int sub,int x,int y,uint16_t tile){
  int i=0x14000+2*(sub*4096+(y/32)*2048+(x/32)*1024+(y%32)*32+x%32);
  g_ram[i]=tile;
  g_ram[i+1]=tile>>8;
}
void jp_trim_map(void){
  // Yellow: retire both ends of the submap crossing and the walking tiles.
  for(int y=0;y<=6;y++)clear_node(1,4,y);
  clear_node(1,3,6);
  clear_node(1,3,7);
  for(int y=17;y<=20;y++)clear_node(0,2,y);
  // Even the unexplored map has ladders and a dark path painted on it.
  // Keep the mountain lake and use the surrounding cliff and grass tiles.
  for(int y=0;y<3;y++)
    for(int x=6;x<=11;x++)terrain(1,x,y,0x1069);
  for(int y=7;y<=9;y++)
    for(int x=7;x<=10;x++)terrain(1,x,y,0x1069);
  for(int y=10;y<=15;y++){
    int x=y<12?8:y<14?7:6;
    terrain(1,x,y,0x1071);
    terrain(1,x+1,y,y==12||y==15?0x1058:0x1071);
  }
  for(int y=38;y<=48;y++){
    terrain(0,4,y,0x1c69);
    terrain(0,5,y,0x1c69);
    if(y==45||y==46){
      terrain(0,3,y,0x1c69);
      terrain(0,6,y,0x1c69);
    }
  }
  // Green, red and blue: remove the palace and every intermediate step.
  clear_node(0,1,13);clear_node(0,2,13);
  clear_node(1,9,16);clear_node(1,10,16);
  clear_node(1,10,17);clear_node(1,10,18);
  clear_node(1,11,26);clear_node(1,12,26);
}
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
  retrying=1;
  g_ram[0x100]=15;
}
static void race_result(int music){
  no_message();
  if(g_ram[0x100]==14){frames=-1;credit=0;}
  if((frames>=0||g_ram[0x100]==20)&&!g_ram[0x1493]&&!g_ram[0x1434])frames++;
  jp_seconds=(int)(frames/60.0988)-credit;
  if(g_ram[0x100]!=20){stun=0;return;}
  if(g_ram[0x71]==9){
    // Cancel the death song before the next audio transfer. Do not
    // reissue the old song at recovery, which would restart the track.
    g_ram[0x1dfb]=0;
    g_ram[0xdda]=music;
    if(!jp_contact){stun=0;retry_course();return;}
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
  if(!race||g_ram[0x100]<15||g_ram[0x100]>=20)retrying=0;
  jp_contact=0;
  int music=g_ram[0xdda];
  if(race){
    no_message();
    if(stun&&g_ram[0x100]==20)keys=0;
  }
  jp_sample();
  if(retrying){
    audio_limit=g_cpu.master_cycles+RTL_MASTER_CYCLES_PER_FRAME;
    RtlSetCpuAccessClockHook(audio_clock);
  }
  RtlRunFrame(keys);
  if(audio_limit){
    if(g_cpu.master_cycles>audio_limit)audio_skipped+=g_cpu.master_cycles-audio_limit;
    audio_limit=0;
  }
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
