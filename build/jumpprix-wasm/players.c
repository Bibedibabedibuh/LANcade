// Cosmetic objects live outside the guest. The CPU still generates every
// animation, overlap, blink, cape, mount and hit box on the original timeline.
#include "smw_rtl.h"
#include "snes/ppu.h"
#include "players.h"
#include "custom.h"
#include <string.h>

static unsigned skin, count;
extern int jp_race,jp_seconds;
static uint16_t surface[2][64*64], luigi[2][10];
static PpuExtraObject actor[2];
uint8_t jp_hide[128], jp_tint[128];
uint16_t *jp_green, jp_map[16];
static unsigned action;
static int heading;

__attribute__((export_name("costume"))) void costume(unsigned id){skin=id<sizeof jp_set?id:0;}
__attribute__((export_name("action"))) unsigned jp_action(void){return action;}
__attribute__((export_name("mapRight"))) int jp_map_right(void){return heading;}
void jp_init(const uint8_t *rom){
  for(int fire=0;fire<2;fire++)
    memcpy(luigi[fire],rom+0x32c8+20+40*fire,20);
}
static int tile(int i){return g_ppu->oam[2*i+1]&511;}
static int attr(int i){return g_ppu->oam[2*i+1]>>8;}
static int xof(int i){
  return (g_ppu->oam[2*i]&255)-((g_ppu->highOam[i/4]>>(2*(i%4)))&1)*256;
}
static int yof(int i){
  int y=g_ppu->oam[2*i]>>8;
  return y>=240?y-256:y;
}
static void replace(int i){
  if(skin==1)jp_tint[i]=1;
  else jp_hide[i]=1;
}

static void draw(int i,int x,int y,int size,int frame,int flip){
  if(frame<0||frame>=JP_count||count>=2)return;
  unsigned index=skin*JP_count+frame;
  uint16_t *out=surface[count];
  memset(out,0,size*size*2);
  const uint16_t *src=bank+start[index], *end=bank+start[index+1];
  while(src<end){
    unsigned header=*src++, n=header>>12, pos=header&4095;
    if(flip&&n)pos+=size-1-2*(pos%size);
    for(;n;n--,pos+=flip?-1:1){
      unsigned color=*src++;
      if(g_ram[0x1490]&&g_ram[0x100]==20){
        // Use the cartridge's cycling star palette, retaining dark outlines.
        unsigned light=(color&31)+((color>>5)&31)+((color>>10)&31);
        if(light>20&&light<85)color=32768|g_ppu->cgram[0x86+light*9/85];
      }
      out[pos]=color;
    }
  }
  actor[count++]=(PpuExtraObject){.x=x,.y=y,.width=size,.height=size,.stride=size,
    .priority=(attr(i)>>4)&3,.math=(attr(i)>>3)&1,.oamSlot=i,.order=1,.pixels=out};
}

static int form(void){
  int power=g_ram[0x19];
  if((g_ram[0x71]==1||g_ram[0x71]==2)&&(g_ram[0x1496]&4))return !power;
  return power==3?2:!!power;
}
static int body(int pose,int suit){
  const int base=suit==2?JP_fire:suit*21;
  const int move=JP_moves+8*suit;
  if(g_ram[0x71]==9)return base+15;
  if(g_ram[0x187a])return base+(pose==0x27?19:pose==0x28?20:18);
  if(pose>=0x2a&&pose<=0x2f&&g_ram[0x19]==2)return JP_flight+pose-0x2a;
  if(g_ram[0x74])return move+(g_ram[0x149e]?7:5+(pose&1));
  if(g_ram[0x13ed])return move+1;
  if(g_ram[0x73]||pose==0x3c)return move;
  if(suit==2&&(pose==0x3f||pose==0x16||g_ram[0x149c]))return base+(g_ram[0x72]?22:21);
  if(pose==0x44||pose==0x25)return base+16;
  if(pose==0x45||pose==0xf)return base+17;
  if(g_ram[0x1470]||g_ram[0x148f])return base+7+(g_ram[0x72]?2:g_ram[0x13db]%3);
  if(g_ram[0x75])return move+2+pose%3;
  if(pose<15)return base+pose;
  if(pose==0x1d||g_ram[0x1498])return base+7;
  if(g_ram[0x149a])return base+14;
  if(g_ram[0x1499])return base+17;
  if(g_ram[0x72])return base+(g_ram[0x7d]<128?12:11);
  return base+g_ram[0x13db]%3;
}

// OAM DMA consumes the pose prepared by the preceding guest frame. Sampling
// after the CPU runs would start e.g. a dive one frame before its cape.
static int suit, prepared, flight_x, flight_y, riding, fire;
// Packed GFX32 sets follow the cartridge's actual DMA pointers. Only
// the corresponding OAM slots use these bitplanes, never the global VRAM.
static int pack, source_pose;
static unsigned dma[7];
static const uint8_t *tiles[128];
static const uint16_t *ink;
static uint16_t star_ink[16];
unsigned jp_ending;

static unsigned word(int pos){return g_ram[pos]|g_ram[pos+1]<<8;}
static void sample_tiles(void){
  for(int n=0;n<3;n++){
    dma[n]=word(0xd85+2*n)-0x2000;
    dma[n+3]=word(0xd8f+2*n)-0x2000;
  }
  dma[6]=word(0xd99)-0x2000;
  source_pose=g_ram[0x13e0];
}
static void patterns(void){
  const uint8_t *aux=jp_objects+pack*4096;
  for(int i=0;i<128;i++)tiles[i]=aux+i*32;
  for(int j=0;j<7;j++){
    int t=j==6?127:(j/3)*16+(j%3)*2;
    int length=j==6?32:64;
    const uint8_t *data=(jp_layout[pack]&128)||dma[j]>23808-length?NULL:jp_bodies+23808*jp_layout[pack]+dma[j];
    tiles[t]=data;
    if(j!=6)tiles[t+1]=data?data+32:NULL;
  }
}
static const uint8_t *ending[512];
static void ending_tiles(void){
  // The two blush graphics may occupy different OBJ pages. Match the
  // original two low planes in VRAM instead of assuming one fixed page.
  for(int t=0;t<512;t++){
    ending[t]=NULL;
    const uint8_t *tile=(const uint8_t *)(g_ppu->vram+0x6000+16*t);
    for(int k=0;k<8;k++)if(!memcmp(tile,jp_original_ending+16*k,16)){
      ending[t]=jp_endings+pack*256+32*k;
      break;
    }
  }
}
uint32_t jp_plane(int slot,int t,int row,uint32_t original){
  const uint8_t *data=NULL;
  if(jp_ending&&t<512)data=ending[t];
  if(!data&&t<128){
    if(jp_tint[slot]==3)data=tiles[t];
    if(jp_tint[slot]==4)data=jp_maps+pack*4096+32*t;
  }
  if(!data)return original;
  data+=2*(row&7);
  return data[0]|data[1]<<8|data[16]<<16|(uint32_t)data[17]<<24;
}
uint16_t jp_color(int slot,int pixel,int t){
  if(jp_ending&&t<512&&ending[t])return 32768|ink[pixel];
  switch(jp_tint[slot]){
    case 1:return pixel>=6?32768|jp_green[pixel-6]:0;
    case 2:return jp_map[pixel];
    case 3:return 32768|ink[pixel];
    case 4:return 32768|jp_colors[48*pack+32+pixel];
    case 5:return 32768|g_ppu->cgram[0x90+pixel];
    case 6:return 32768|jp_cloth[16*skin+pixel];
    default:return 0;
  }
}

static void whole_pose(int slot,int x,int y,int flip){
  // PlayerGFX uses one whole cell per pose. Flight includes the cape.
  int pose=source_pose<70?source_pose:0;
  if(!suit&&pose>=0x2a&&pose<=0x2f)pose=0x20;
  int sheet=jp_layout[pack]&127;
  int index=jp_cells[140*sheet+pose+(suit?70:0)];
  const uint8_t *cell=jp_frames+65536*sheet+512*index;
  uint16_t *out=surface[count];
  int top=index==111?8:0;
  if(top){
    memset(out,0,32*top*2);
    for(int i=0;i<120;i++){
      int col=i%15+8;
      if(jp_tip[i])out[32*(i/15)+(flip?31-col:col)]=32768|ink[jp_tip[i]];
    }
  }
  for(int i=0;i<1024;i++){
    unsigned code=(cell[i>>1]>>(4*(i&1)))&15;
    out[32*top+(flip?i^31:i)]=code?32768|ink[code]:0;
  }
  actor[count++]=(PpuExtraObject){.x=x,.y=y-top,.width=32,.height=32+top,.stride=32,
    .priority=(attr(slot)>>4)&3,.math=(attr(slot)>>3)&1,.oamSlot=slot,.order=1,.pixels=out};
}

static void imported_player(int map){
  patterns();
  ink=jp_colors+48*pack+16*fire;
  if(g_ram[0x1490]&&!map){
    for(int i=0;i<16;i++)star_ink[i]=i<6?ink[i]:g_ppu->cgram[128+i];
    ink=star_ink;
  }
  if(jp_ending)ending_tiles();
  if(map){
    for(int i=0x27;i<=0x2e;i++){
      int t=tile(i);
      if(t>=128||yof(i)==-16)continue;
      if((attr(i)&15)!=4)continue;
      // The left-facing mount has four entries incorrectly tagged as
      // Mario's palette. Restore Yoshi's green independently of the rider.
      if(t==0x42||t==0x43||t==0x52||t==0x53){jp_tint[i]=5;continue;}
      jp_tint[i]=4;
      if(i==0x27||i==0x2b){
        int n=t&14;
        action=JP_walkers+1+(n==10?0:n==12?1:n==6?2:n==8?3:n==14?4:5);
      }
    }
  }else action=prepared+1;
  int first=map?0x78:0x40,last=map?0x7f:0x4b,anchor=-1;
  int flying=!map&&source_pose>=0x2a&&source_pose<=0x2f&&suit;
  for(int j=first;j<=last;j++){
    int t=tile(j);
    if((attr(j)&15)||yof(j)==-16||t>=128)continue;
    int cape=t==4||t==127||t==0x4a||t==0x4b||t==0x5a||t==0x5b;
    if(t!=0&&t!=2&&!cape&&t!=0x7e&&(t<0x0a||t>0x0d)&&t!=0x1a&&t!=0x1b&&
        (t<0x20||t>0x23)&&(t<0x30||t>0x33))continue;
    if(t==0|| (t==2&&anchor<0))anchor=j;
    jp_tint[j]=3;
  }
  if((jp_layout[pack]&128)&&anchor>=0){
    for(int j=first;j<=last;j++)if(jp_tint[j]==3){
      int t=tile(j);
      if(flying||(t!=4&&t!=127&&t!=0x4a&&t!=0x4b&&t!=0x5a&&t!=0x5b))jp_hide[j]=1;
    }
    int x=xof(anchor)-8,y=yof(anchor)-(tile(anchor)==2?16:0);
    if(!map&&!riding){x=flight_x-8;y=flight_y+1;}
    whole_pose(anchor,x,y,attr(anchor)&64);
  }
  // The PPU activates its per-pixel OBJ color buffer with extra objects.
  if(!count){actor[0]=(PpuExtraObject){0};count=1;}
}
void jp_sample(void){
  if(jp_set[skin])sample_tiles();
  suit=form();
  prepared=body(g_ram[0x13e0],suit);
  flight_x=(int16_t)(g_ram[0x7e]|g_ram[0x7f]<<8);
  flight_y=(int16_t)(g_ram[0x80]|g_ram[0x81]<<8);
  riding=g_ram[0x187a];
  fire=g_ram[0x19]==3;
}
// Kirby is only 15px tall in both forms. Move the hanging cape out
// from behind the body for this render pass, including the ninth X bit.
static int moved_cape=-1;
static uint16_t old_xy;
static uint8_t old_high;
static void player(int map){
  // Select the actual pair, including poses shifted by holding a sprite.
  int first=map?0x78:0x40,last=map?0x7e:0x4e;
  for(int i=first;i<=last;i++){
    if(tile(i)!=0||tile(i+1)!=2||(attr(i)&14)||(attr(i+1)&14))continue;
    int a=yof(i), b=yof(i+1);
    if(a==-16&&b==-16)continue;
    int anchor=a==-16?i+1:i;
    int x=xof(anchor), y=anchor==i?a:b-16;
    if(map&&x>80)continue;

    int frame=map?(suit==2?JP_fire:suit*21)+(g_ram[0x13db]&1):prepared;
    if(!map && skin>=12){
      // Peach emits her temporary blush overlay into OAM $034C.
      if(g_ram[0x71]==11 && yof(0x53)!=-16 && (tile(0x53)==0x16e||tile(0x53)==0x188)){
        replace(0x53);
        frame=JP_ending+suit;
      }else if(g_ram[0x100]>=0x19){
        int pose=g_ram[0x13e0];
        if(pose==15)frame=JP_ending+3;
        if(pose==38)frame=JP_ending+4+((g_ram[0x13]>>4)&1);
      }
    }
    int flying=frame>=JP_flight&&frame<JP_moves;
    replace(i);replace(i+1);
    if(!map){
      action=frame+1;
      // Aux hands/feet share the player OAM area. The deployed cape is
      // already in the 48px flight frames. Retain the loose cape otherwise.
      for(int j=0x40;j<0x4c;j++){
        if(j==i||j==i+1||(attr(j)&15)||yof(j)==-16)continue;
        int t=tile(j);
        if(!flying&&(t==4||t==127||t==0x4a||t==0x4b||t==0x5a||t==0x5b)){
          if(jp_cloth[16*skin+15]&&!g_ram[0x1490])jp_tint[j]=6;
          if(skin==12&&t==4&&moved_cape<0){
            int pos=(xof(j)+((attr(anchor)&64)?-5:5))&511,bit=(j%4)*2;
            moved_cape=j;
            old_xy=g_ppu->oam[2*j];
            old_high=g_ppu->highOam[j/4];
            g_ppu->oam[2*j]=(old_xy&0xff00)|(pos&255);
            g_ppu->highOam[j/4]=(old_high&~(1<<bit))|((pos>>8)<<bit);
          }
        }else if(flying||j==i+2||j==i+3)replace(j);
      }
    }
    if(!map&&riding)y-=5;
    if(flying){
      x=flight_x;
      y=flight_y;
    }
    draw(anchor,x-(flying?16:8),y-(flying?8:suit?1:0),flying?48:32,frame,attr(anchor)&64);
    return;
  }
}
static void small_walker(void){
  static int enter;
  if(g_ram[0x100]!=15)enter=0;
  // Match the native walking quartet, including the offset while riding.
  // Keep the lives portrait (slots $78..$7F) independent of the map pawn.
  for(int i=0x27;i<=0x2b;i+=4){
    // Bank 04 uses $46/$47 on ladders. In water the two bottom tiles
    // are already animated ripples ($38/$39), not part of the player.
    int ladder=(tile(i)&~1)==0x46;
    if((attr(i)&15)!=4||yof(i)==-16||(tile(i)>=0x26&&!ladder))continue;
    int water=(tile(i+2)&~1)==0x38&&g_ram[0x100]!=15;
    for(int k=0;k<(water?2:4);k++)jp_hide[i+k]=1;
    // The small sheets repeat pose 1 in cell 2. Alternate 0 and 1.
    int step=!water&&g_ram[0x13d9]==4&&((g_ram[0x13]>>3)&1);
    if(g_ram[0x100]!=15){
      if(g_ram[0x1f13]<16)heading=(g_ram[0x1f13]&6)==6;
    }
    else if(enter<32)enter++;
    action=step+1;
    if(enter)action=200+32-enter;
    if(enter==32)break;
    int slot=count;
    draw(i,xof(i)-8,yof(i)-16-(skin==9&&step),32,step,heading);
    if(water&&count>slot){
      // The feet align at row 31. Ignore the transparent margin above
      // the head so short and tall characters sink by the same fraction.
      int first=0;
      while(first<32*32&&!surface[slot][first])first++;
      int cut=(first/32+33)/2;
      actor[slot].height=cut;
      actor[slot].y=yof(i+2)-cut;
      // Map actions 120..185 encode visible rows and the ripple frame.
      action=120+2*cut+(tile(i+2)&1);
    }else if(enter&&count>slot){
      // Scale the same idle pose toward the entrance, anchored at the feet.
      int n=32-enter;
      PpuExtraObject *o=&actor[slot];
      uint16_t *pixels=surface[slot];
      for(int y=0;y<n;y++)for(int x=0;x<n;x++)
        pixels[y*n+x]=pixels[((2*y+1)*16/n)*32+(2*x+1)*16/n];
      o->x+=enter/2;o->y+=enter;
      o->stride=o->width=o->height=n;
    }
    break;
  }
}
static void overworld(void){
  // Walking is four 8x8 pieces. With Yoshi the first quartet is the mount.
  for(int i=0x27;i<=0x2b;i+=4){
    if((attr(i)&15)!=4||yof(i)==-16||tile(i)>=0x22)continue;
    if(xof(i+1)!=xof(i)+8||yof(i+2)!=yof(i)+8)continue;
    int t=tile(i)&0x0e;
    int n=t==10?0:t==12?1:t==6?2:t==8?3:t==14?4:5;
    for(int k=0;k<4;k++)replace(i+k);
    if(skin==1){
      // The map uses palette A and a different set of indices. Leave
      // skin tones, outlines and whites alone, changing just the red cap.
      for(int k=0;k<4;k++)jp_tint[i+k]=2;
      for(int k=0;k<16;k++){
        unsigned c=g_ppu->cgram[0xa0+k],r=c&31,g=(c>>5)&31,b=c>>10;
        jp_map[k]=(r>g+8&&g<8&&b<12)?32768|(c&0x7c00)|(r<<5)|g:0;
      }
    }
    action=JP_walkers+n+1;
    draw(i,xof(i),yof(i),16,JP_walkers+n,attr(i)&64);
    break;
  }
}
// Status bar: the five name tiles start at BG3 $5042. Substitute the
// drawing data for this pass only. Keep the original lives and counters.
static const uint8_t glyphs[26][6]={
  ['A'-65]={14,27,27,31,27,27}, ['B'-65]={30,27,30,27,27,30},
  ['C'-65]={15,24,24,24,24,15}, ['D'-65]={30,27,27,27,27,30},
  ['E'-65]={31,24,30,24,24,31}, ['G'-65]={15,24,27,27,27,15},
  ['H'-65]={27,27,31,27,27,27}, ['I'-65]={15,6,6,6,6,15},
  ['K'-65]={27,27,30,28,30,27}, ['L'-65]={24,24,24,24,24,31},
  ['N'-65]={27,31,31,31,27,27}, ['O'-65]={14,27,27,27,27,14},
  ['P'-65]={30,27,27,30,24,24}, ['R'-65]={30,27,27,30,27,27},
  ['S'-65]={15,24,14,3,3,30}, ['T'-65]={31,6,6,6,6,6},
  ['U'-65]={27,27,27,27,27,14}, ['W'-65]={17,17,21,21,31,10},
  ['Y'-65]={27,27,14,6,6,6}
};
static uint16_t old_label[40],old_cells[5];
static int label;
static void status(void){
  static const char *names[]={"","","PEACH","YOSHI","TOAD","WARIO","DK",NULL,"KOOPA",NULL,NULL,"DAISY",
    "KIRBY","CTOAD","TOADSW","WALUIGI","TAILS","SONIC","WARIO"};
  // CGRAM subpalette and ink. Keep black outlines; no shared color writes.
  static const uint8_t pal[]={2,2,3,2,6,7,7,6,2,3,2,7,3,2,7,3,7,6,7};
  static const uint8_t ink[]={2,3,3,3,2,3,2,2,3,2,3,3,2,2,3,2,3,2,3};
  uint16_t *map=g_ppu->vram+0x5042,*chr=g_ppu->vram+0x4180;
  for(int i=0;i<5;i++)if(map[i]!=0x2830+i)return;
  label=1;
  memcpy(old_cells,map,sizeof old_cells);
  memcpy(old_label,chr,sizeof old_label);
  for(int i=0;i<5;i++)map[i]=0x2030+i+(pal[skin]<<10);
  if(jp_set[skin]&&skin!=5){
    memcpy(chr,jp_names+80*pack,sizeof old_label);
    // Wario has no GFX28 and uses the generated lettering below.
    return;
  }
  if(skin==1){
    // GFX28 includes Luigi's original lettering in tiles $40..$44.
    memcpy(chr,g_ppu->vram+0x4200,sizeof old_label);
    return;
  }
  const char *name=names[skin];
  int length=strlen(name),pitch=length<=5?7:length==6?6:5;
  uint64_t lines[10]={0};
  for(int y=0;y<6;y++)for(int i=0;i<length;i++){
    int shift=(40-length*pitch)/2+i*pitch+(y<3);
    lines[y+2]|=(uint64_t)glyphs[name[length-1-i]-'A'][y]<<(shift+(y<3?0:2));
  }
  for(int y=0;y<8;y++){
    uint64_t fill=lines[y+1],border=lines[y]|fill|lines[y+2];
    border|=(border>>1)|(border<<1);
    if(ink[skin]==2)border&=~fill;
    for(int i=0;i<5;i++){
      int bits=8*(4-i);
      chr[8*i+y]=((border>>bits)&255)|(((fill>>bits)&255)<<8);
    }
  }
}
static uint16_t old_time[4],old_dash[8];
static int timer;
static void show_time(void){
  uint16_t *v=g_ppu->vram,*digits=v+0x5073;
  if(v[0x5053]!=0x3c3d||v[0x5054]!=0x3c3e||v[0x5055]!=0x3c3f)return;
  memcpy(old_time,digits,sizeof old_time);
  for(int i=0;i<4;i++)digits[i]=0x38fc;
  timer=1;
  int neg=jp_seconds<0,n=neg?-jp_seconds:jp_seconds;
  if(n>9999)n=9999;
  int end=n>=1000?3:n>=100||neg?2:1;
  do{digits[end--]=0x3c00+n%10;n/=10;}while(n&&end>=0);
  if(neg&&end>=0){
    static const uint16_t dash[8]={0,0,0x7e,0x3c7e,0x3c7e,0x7e,0,0};
    memcpy(old_dash,v+0x41a8,sizeof old_dash);
    memcpy(v+0x41a8,dash,sizeof dash);
    digits[end]=0x3c35;
    timer=2;
  }
}
void jp_prepare(void){
  int mode=g_ram[0x100], map=mode>=0x0c&&mode<=0x0f;
  if(jp_race&&mode==20)show_time();
  action=count=0;
  if(jp_set[skin]&&mode>=0x0c&&mode<=0x29){
    pack=jp_set[skin]-1;
    jp_ending=mode>=0x19;
    for(int i=0x101;i<=0x104;i++)if(g_ram[i]==0x22||g_ram[i]==0x24)jp_ending=1;
    if(!map)status();
    imported_player(map);
    if(map&&jp_race)small_walker();
    PpuSetExtraObjects(g_ppu,actor,count);
    return;
  }
  if(skin>=12 && mode>=0x19 && mode<=0x29){
    if(mode<=0x20)player(0);
    // The final tableau uses ten 16x16 objects for the left portrait.
    // Replace just these tiles. Peach and Luigi retain their own slots.
    if(mode>=0x27 && xof(0)==83 && yof(0)==106){
      for(int i=0;i<10;i++)replace(i);
      draw(0,63,122,32,JP_ending+6,0);
      for(int y=0;y<64;y++)for(int x=0;x<64;x++)
        surface[1][64*y+x]=surface[0][32*(y/2)+x/2];
      actor[0].pixels=surface[1];
      actor[0].stride=actor[0].width=actor[0].height=64;
    }
    if(count)PpuSetExtraObjects(g_ppu,actor,count);
    return;
  }
  if(!map&&(mode<0x11||mode>0x18))return;
  if(!skin){
    if(!map)action=prepared+1;
    if(map&&jp_race){
      small_walker();
      if(count)PpuSetExtraObjects(g_ppu,actor,count);
    }
    return;
  }
  jp_green=luigi[fire];
  if(!map)status();
  player(map);
  if(map&&!jp_race)overworld();
  if(skin==1){
    // Use the original player shapes and the ROM's second player colors.
    if(!map&&g_ram[0x1490])memset(jp_tint,0,sizeof jp_tint);
    actor[0]=(PpuExtraObject){0};count=1;
  }
  if(map&&jp_race)small_walker();
  if(count)PpuSetExtraObjects(g_ppu,actor,count);
}
void jp_restore(void){
  if(timer){
    memcpy(g_ppu->vram+0x5073,old_time,sizeof old_time);
    if(timer==2)memcpy(g_ppu->vram+0x41a8,old_dash,sizeof old_dash);
    timer=0;
  }
  jp_ending=0;
  if(moved_cape>=0){
    g_ppu->oam[2*moved_cape]=old_xy;
    g_ppu->highOam[moved_cape/4]=old_high;
    moved_cape=-1;
  }
  if(label){
    memcpy(g_ppu->vram+0x5042,old_cells,sizeof old_cells);
    memcpy(g_ppu->vram+0x4180,old_label,sizeof old_label);
    label=0;
  }
  if(count)PpuSetExtraObjects(g_ppu,NULL,0);
  if(skin||jp_race){
    memset(jp_hide,0,sizeof jp_hide);memset(jp_tint,0,sizeof jp_tint);
  }
}
