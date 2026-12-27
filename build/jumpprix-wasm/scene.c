// Adapter between the recompiled title and Jump Mania's renderer. Read the
// current scene after each scroll, window or palette change. No framebuffer
// from the guest is needed; the frame driver retains DMA and IRQ timing.
#include "renderer.h"
#include "smw_rtl.h"
#include "snes/ppu.h"
#include <string.h>

#include "appearance.h"

static inline int unpack(uint32_t bits,int shift){
  bits>>=shift;
  return (bits&1)|((bits>>7)&2)|((bits>>14)&4)|((bits>>21)&8);
}

static void tiles(JpStrip *s,const Ppu *p,int layer,int y,int left,int right){
  const int mode=PPU_mode(p);
  static const int low[]={8,7,1,1},high[]={12,11,3,3};
  int bpp=mode==0||layer>=2?2:mode==3&&!layer?8:4;
  int mosaic=PPU_mosaicEnabled(p,layer)?PPU_mosaicSize(p):1;
  int big=!!PPU_bigTiles(p,layer);
  int width=PPU_bgTilemapWider(p,layer)?64:32;
  int height=PPU_bgTilemapHigher(p,layer)?64:32;
  int sy=y-y%mosaic+p->vScroll[layer];
  int ty=(sy>>(3+big))&(height-1);
  int map=PPU_bgTilemapAdr(p,layer)+(ty/32)*width*32+(ty&31)*32;
  int scroll=p->hScroll[layer];
  s->step=mosaic;
  s->x=left-((left+scroll)&7);
  s->count=0;
  for(int x=s->x;x<right;x+=8){
    unsigned sx=x+scroll;
    unsigned tx=(sx>>(3+big))&(width-1);
    int index=(map+(tx/32)*1024+(tx&31))&32767;
    int cell=p->vram[index];
    // Replace only the named HUD cells. Other scenery can reuse the same
    // pattern numbers, even within a single frame after a scroll interrupt.
    const uint16_t *glyph=NULL;
    if(layer==2 && bpp==2 && !big){
      if(jp_hud.label && (unsigned)(index-0x5042)<5){
        cell=jp_hud.cells[index-0x5042];
        glyph=jp_hud.name+8*(index-0x5042);
      }else if(jp_hud.timer && (unsigned)(index-0x5073)<4){
        cell=jp_hud.digits[index-0x5073];
        if(cell==0x3c35)glyph=jp_dash;
      }
    }
    int u=(cell&0x4000)?~sx:sx,v=(cell&0x8000)?~sy:sy;
    int tile=cell&1023;
    if(big)tile=(tile+((u>>3)&1)+((v&8)*2))&1023;
    int a=(PPU_bgTileAdr(p,layer)+tile*4*bpp+(v&7))&32767;
    uint32_t plane=glyph?glyph[v&7]:p->vram[a];
    if(bpp>=4)plane|=(uint32_t)p->vram[a+8]<<16;
    uint32_t upper=bpp==8?p->vram[a+16]|(uint32_t)p->vram[a+24]<<16:0;
    JpTileRow *out=&s->tiles[s->count++];
    if(!(plane|upper)){out->depth=0;continue;}
    int front=cell&0x2000;
    int priority=front?high[layer]:low[layer];
    if(layer==2 && mode==1 && front && PPU_bg3priority(p))priority=15;
    if(mode==2||mode==3)priority=layer?(front?8:1):(front?12:4);
    out->depth=priority*2+!(layer&1);
    out->palette=(mode==0?32*layer:0)+(((cell>>10)&7)<<bpp);
    for(int i=0;i<8;i++){
      int bit=(cell&0x4000)?i:7-i;
      out->texel[i]=unpack(plane,bit)|(unpack(upper,bit)<<4);
    }
  }
}

static int signed13(int n){return ((n&8191)^4096)-4096;}
static int delta(int n){return (n&1023)-(n&8192?1024:0);}

// The affine boss plane is an indexed 1024×1024 texture. Round each
// contribution at the game's fixed-point precision before summing it.
static void affine(JpStrip *s,const Ppu *p,int y,int left,int right){
  const int16_t *m=p->m7matrix;
  int cx=signed13(m[4]),cy=signed13(m[5]);
  int dx=delta(signed13(m[6])-cx),dy=delta(signed13(m[7])-cy);
  s->step=PPU_mosaicEnabled(p,0)?PPU_mosaicSize(p):1;
  y-=y%s->step;
  if(PPU_m7yFlip(p))y=255-y;
  int ox=cx*256+(m[0]*dx&~63)+(m[1]*dy&~63)+(m[1]*y&~63);
  int oy=cy*256+(m[2]*dx&~63)+(m[3]*dy&~63)+(m[3]*y&~63);
  s->count=0;s->x=left;
  for(int x=left;x<right;x+=8){
    JpTileRow *out=&s->tiles[s->count++];
    out->depth=10;out->palette=0;
    for(int i=0;i<8;i++){
      int t=PPU_m7xFlip(p)?255-x-i:x+i;
      int u=(ox+t*m[0])>>8,v=(oy+t*m[2])>>8;
      int outside=PPU_m7largeField(p)&&((unsigned)(u|v)>=1024);
      int tile=outside?0:p->vram[((v&1016)<<4)+((u&1023)>>3)]&255;
      out->texel[i]=outside&&!PPU_m7charFill(p)?0:p->vram[64*tile+(v&7)*8+(u&7)]>>8;
    }
  }
}

static int window(const Ppu *p,int layer,int x){
  int w=GET_WINDOW_FLAGS(p,layer)&15;
  if(!(w&10))return 0;
  int a=(x>=p->window1left&&x<=p->window1right)^(w&1);
  int b=(x>=p->window2left&&x<=p->window2right)^((w>>2)&1);
  if(!(w&2))return b;
  if(!(w&8))return a;
  switch(p->wbgobjlog>>(2*layer)&3){
    case 0:return a||b;
    case 1:return a&&b;
    case 2:return a!=b;
    default:return a==b;
  }
}
static int masked(int condition,int inside){
  return condition==3 || (condition==1&&!inside) || (condition==2&&inside);
}

static int spans(JpScene *s,const Ppu *p){
  int edges[]={p->window1left,p->window1right+1,p->window2left,p->window2right+1};
  int end=0,active=0;
  s->spansCount=0;
  while(end<256){
    JpSpan *span=&s->spans[s->spansCount++];
    int x=end;end=256;
    for(int i=0;i<4;i++)if(edges[i]>x&&edges[i]<end)end=edges[i];
    int mask=0;
    for(int l=0;l<=JP_ACTORS;l++)mask|=window(p,l,x)<<l;
    int in=window(p,5,x);
    span->left=x;span->right=end;
    span->clip=masked(PPU_clipMode(p),in);
    span->blend=s->blendLayers&&!masked(PPU_preventMathMode(p),in);
    for(int k=0;k<2;k++){
      span->visible[k]=k&&!(s->secondary&&span->blend)?0:
        p->screenEnabled[k]&~(mask&p->screenWindowed[k]);
      active|=span->visible[k];
    }
  }
  return active;
}

// Keep the original range/fetch limits in the adapter. Custom actors and
// multiplayer graphics do not consume slots. Hidden originals still do.
static void sprites(JpScene *s,Ppu *p,int y,int reserve,uint16_t ink[34][8]){
  static const uint8_t sizes[][2]={{8,16},{8,32},{8,64},{16,32},{16,64},{32,64},{16,32},{16,32}};
  int first=PPU_objPriority(p)?p->oamaddl>>1:0;
  int accepted[32],count=0,fetched=0;
  for(int i=0;i<128;i++){
    int j=(first+i)&127;
    int pos=p->oam[2*j],row=(y-(pos>>8))&255;
    int hi=p->highOam[j/4]>>(2*(j%4));
    int size=sizes[PPU_objSize(p)][(hi>>1)&1];
    int x=j==jp_cape_slot?jp_cape_x:(pos&255)-256*(hi&1);
    if(row>=size||(x+size<=0&&x!=-256))continue;
    if(count==32){p->rangeOver=true;break;}
    accepted[count++]=j;
  }
  while(count){
    int j=accepted[--count],pos=p->oam[2*j],a=p->oam[2*j+1];
    int hi=p->highOam[j/4]>>(2*(j%4));
    int size=sizes[PPU_objSize(p)][(hi>>1)&1];
    int start=j==jp_cape_slot?jp_cape_x:(pos&255)-256*(hi&1);
    int row=(y-(pos>>8))&(size-1);
    if(a&32768)row=size-1-row;
    for(int u=0;u<size;u+=8){
      int x=start+u;
      if(start!=-256&&(x<=-8||x>=256))continue;
      if(fetched==34){p->timeOver=true;count=0;break;}
      uint16_t *colors=ink[fetched++];
      if(start==-256||jp_hide[j])continue;
      int column=a&16384?size-8-u:u;
      int tile=((a+column/8)&15)|((a+16*(row/8))&240);
      int base=(a&256)?PPU_objTileAdr2(p):PPU_objTileAdr1(p);
      int addr=(base+16*tile+(row&7))&32767;
      uint32_t data=p->vram[addr]|(uint32_t)p->vram[addr+8]<<16;
      if(jp_tint[j]>=3||jp_ending)data=jp_plane(j,tile,row,data);
      if(!data)continue;
      for(int i=0;i<8;i++){
        int n=unpack(data,a&16384?i:7-i);
        uint16_t alt=n&&(jp_tint[j]||jp_ending)?jp_color(j,n,tile):0;
        colors[i]=!n?0:alt&32768?alt:32768|p->cgram[128+((a>>5)&112)+n];
      }
      s->sprites[s->count++]=(JpSpriteRow){x,8,((j-first)&127)*4,
        4+8*((a>>12)&3),!!(a&2048),j==reserve,colors};
    }
  }
  for(unsigned i=0;i<jp_count&&s->count<40;i++){
    const JpActor *o=jp_actor+i;
    int row=y-o->y;
    if(!o->pixels||(unsigned)row>=o->height)continue;
    s->sprites[s->count++]=(JpSpriteRow){o->x,o->width,((o->slot-first)&127)*4+o->order,
      4+8*o->priority,o->math,0,o->pixels+row*o->stride};
  }
}

void jp_line(Ppu *p,int y,uint32_t *target,uint8_t *coverage,uint32_t *wide,int origin,int hud,int reserve){
  if(!y){
    p->rangeOver=p->timeOver=false;
    p->evenFrame=!p->evenFrame;
    return;
  }
  JpScene scene;
  uint16_t ink[34][8];
  scene.light=PPU_forcedBlank(p)?0:PPU_brightness(p);
  scene.palette=p->cgram;
  scene.ambient=p->fixedColor;
  scene.secondary=PPU_addSubscreen(p);
  scene.blendLayers=PPU_mathEnabled(p);
  scene.subtract=PPU_subtractColor(p);
  scene.halve=PPU_halfColor(p);
  scene.count=0;
  if(!PPU_forcedBlank(p))sprites(&scene,p,y-1,reserve,ink);
  if(scene.light){
    int active=spans(&scene,p);
    int mode=PPU_mode(p),n=mode==0?4:mode==1?3:mode==7?1:2;
    for(int l=0;l<4;l++){
      JpStrip *strip=scene.layers+l;
      strip->count=0;
      if(l>=n||!(active&(1<<l)))continue;
      int side=wide&&!(l==2&&hud);
      int left=side?-origin:0,right=side?400-origin:256;
      if(mode==7)affine(strip,p,y,left,right);
      else tiles(strip,p,l,y,left,right);
    }
  }
  jp_render(&scene,target,coverage,256,0,0);
  if(wide)jp_render(&scene,wide,NULL,400,origin,hud?72-origin:0);
}
