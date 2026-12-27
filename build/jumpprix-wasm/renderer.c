#include "renderer.h"
#include <string.h>

// The scene consists of indexed tile strips and arbitrarily wide RGBA sprites.
// Work in the game's original 5-bit colour space until the final lighting pass.
typedef struct {
  uint16_t rgb;
  uint8_t depth, source;
} Sample;

static inline void paint(Sample *dst, Sample s) {
  if(s.depth>dst->depth)*dst=s;
}

static inline uint32_t light(int c,int brightness) {
  if(c>31)c=31;
  int level=(c*brightness+7)/15;
  return (level<<3)|(level>>2);
}

static uint32_t resolve(const JpScene *scene,const JpSpan *span,Sample fg,Sample bg) {
  int c=span->clip?0:fg.rgb;
  int r=c&31,g=c>>5&31,b=c>>10&31;
  if(span->blend && (scene->blendLayers & (1<<fg.source))){
    int sky=scene->secondary && !bg.depth;
    int second=scene->secondary && !sky ? bg.rgb : scene->ambient;
    int k=scene->subtract?-1:1;
    r+=k*(second&31);g+=k*(second>>5&31);b+=k*(second>>10&31);
    if(r<0)r=0;
    if(g<0)g=0;
    if(b<0)b=0;
    if(scene->halve && !sky && !span->clip){r/=2;g/=2;b/=2;}
  }
  int l=scene->light;
  return light(r,l)<<16 | light(g,l)<<8 | light(b,l);
}

// Actor order breaks ties *before* testing the winning sprite against scenery.
// This also lets a replacement costume sit between the original cape and mount.
static void actors(const JpScene *s,Sample *line,int width,int origin,int hud) {
  int order[JP_MAX_WIDTH];
  for(int x=0;x<width;x++)order[x]=0x7fffffff;
  for(int i=0;i<s->count;i++){
    const JpSpriteRow *sprite=s->sprites+i;
    int start=sprite->x+origin+(sprite->hud?hud:0);
    for(int u=0;u<sprite->length;u++){
      int x=start+u;
      if((unsigned)x>=(unsigned)width || order[x]<=sprite->order)continue;
      uint16_t ink=sprite->pixels[u];
      if(!(ink&0x8000))continue;
      order[x]=sprite->order;
      line[x]=(Sample){ink&32767,sprite->depth,sprite->blend?JP_ACTORS:6};
    }
  }
}

void jp_render(const JpScene *s,uint32_t *target,uint8_t *coverage,
               int width,int origin,int hud) {
  if(!s->light){
    memset(target,0,width*sizeof(*target));
    if(coverage)memset(coverage,0,width);
    return;
  }
  Sample actorsLine[JP_MAX_WIDTH]={0};
  if(s->count)actors(s,actorsLine,width,origin,hud);
  for(int i=0;i<s->spansCount;i++){
    const JpSpan *span=s->spans+i;
    int begin=i?origin+span->left:0;
    int end=i+1<s->spansCount?origin+span->right:width;
    int active=span->visible[0]|span->visible[1];
    Sample main[JP_MAX_WIDTH],back[JP_MAX_WIDTH];
    for(int x=begin;x<end;x++){
      main[x]=back[x]=(Sample){s->palette[0],0,JP_SKY};
      if(span->visible[0]&(1<<JP_ACTORS))paint(main+x,actorsLine[x]);
      if(span->visible[1]&(1<<JP_ACTORS))paint(back+x,actorsLine[x]);
    }
    for(int layer=0;layer<JP_LAYERS;layer++){
      int bit=1<<layer;
      if(!(active&bit))continue;
      const JpStrip *strip=s->layers+layer;
      if(!strip->count)continue;
      int offset=origin+strip->x;
      if(layer==2)offset+=hud;
      if(strip->step>1){
        // Mosaic starts at the camera origin, even across a window edge.
        int anchor=offset-strip->x;
        for(int x=begin;x<end;x++){
          int d=x-anchor,phase=((d%strip->step)+strip->step)%strip->step;
          int index=x-offset-phase;
          if((unsigned)index>=strip->count*8u)continue;
          const JpTileRow *tile=&strip->tiles[index/8];
          if(!tile->depth)continue;
          int n=tile->texel[index&7];
          if(!n)continue;
          Sample pixel={s->palette[tile->palette+n],tile->depth,layer};
          if(span->visible[0]&bit)paint(main+x,pixel);
          if(span->visible[1]&bit)paint(back+x,pixel);
        }
        continue;
      }
      for(int t=0;t<strip->count;t++){
        const JpTileRow *tile=strip->tiles+t;
        if(!tile->depth)continue;
        int x0=offset+t*8;
        if(x0+8<=begin||x0>=end)continue;
        int first=x0<begin?begin-x0:0;
        int last=x0+8>end?end-x0:8;
        for(int u=first;u<last;u++){
          int n=tile->texel[u];
          if(!n)continue;
          int x=x0+u;
          Sample pixel={s->palette[tile->palette+n],tile->depth,layer};
          if(span->visible[0]&bit)paint(main+x,pixel);
          if(span->visible[1]&bit)paint(back+x,pixel);
        }
      }
    }
    for(int x=begin;x<end;x++){
      target[x]=resolve(s,span,main[x],back[x]);
      if(coverage)coverage[x]=(s->light<<4)|(span->clip?8:0)|main[x].source;
    }
  }
}

// LANcade supplies one transparent RGBA plane for territories and remote
// actors. Respect the exact silhouette of the local sprites, window cutouts
// and fades. Never alter the canonical frame used by the verifier.
void jp_compose(const uint32_t *base,const uint8_t *coverage,uint32_t *rgba,int actors){
  for(int i=0;i<JP_WIDTH*JP_HEIGHT;i++){
    uint32_t c=base[i];
    uint32_t out=0xff000000u|((c&255)<<16)|(c&65280)|((c>>16)&255);
    uint32_t src=actors?rgba[i]:0;
    int a=src>>24,mask=coverage[i],layer=mask&7;
    if(a && mask>=16 && !(mask&8) && layer!=JP_ACTORS && layer!=6){
      for(int shift=0;shift<24;shift+=8){
        int fg=(((src>>shift)&255)*(mask>>4)+7)/15;
        int bg=(out>>shift)&255;
        int v=(a*fg+(255-a)*bg+127)/255;
        out=(out&~(255u<<shift))|((uint32_t)v<<shift);
      }
    }
    rgba[i]=out;
  }
}
