// Offline renderer. Link against the APU in the supplied recompilation, not the LANcade client.
#include "apu.h"
#include <fcntl.h>
#include <io.h>
uint64_t g_apu_timer0_total_ticks;
uint32_t snes_saveload_get_version(void){return 11;}
void audio_trace_on_sample(int16_t l,int16_t r,int dropped,uint32_t fill){}
void audio_trace_on_reg_write(uint8_t addr,uint8_t val){}
void audio_trace_on_consume(uint64_t read,uint32_t count,uint32_t avail){}
void audio_trace_on_cpu_port_apply(uint8_t port,uint8_t val){}
void audio_trace_on_spc_port_read(uint8_t port,uint8_t val){}
void audio_trace_on_spc_port_write(uint8_t port,uint8_t val){}
int main(int argc,char **argv){
  if(argc<3)return 1;
  _setmode(_fileno(stdin),_O_BINARY);
  _setmode(_fileno(stdout),_O_BINARY);
  Apu *a=apu_init();
  apu_reset(a);
  if(fread(a->ram,1,65536,stdin)!=65536)return 2;
  a->spc->pc=0x800;
  unsigned frames=atoi(argv[1]),command=strtoul(argv[2],NULL,0);
  unsigned hold=argc>3?atoi(argv[3]):3200;
  unsigned last=0;
  for(unsigned i=0;i<frames+3200;i++){
    if(i==3200||i==3200+hold)for(int j=0;j<4;j++)a->inPorts[j]=i==3200?command>>(8*j):0;
    for(int k=0;k<32;k++)apu_cycle(a);
    // Course themes use the uploaded sequence at D000. The star lives in
    // the permanent sound bank at 10BF and loops back to 10C1.
    if(command==8 && a->ram[0x41]==0x10 && a->ram[0x40]!=last){
      last=a->ram[0x40];
      if(last==0xc3)fprintf(stderr,"%u %u\n",i-3200,last);
    }
    if(command==4 && a->ram[0x41]==0xd0 && a->ram[0x40]!=last){
      last=a->ram[0x40];
      if(!(last&1))fprintf(stderr,"%u %u\n",i-3200,last);
    }
    Dsp *d=a->dsp;
    while(d->sampleRead!=d->sampleWrite){
      unsigned index=d->sampleRead++&(DSP_SAMPLE_RING-1);
      if(i>=3200)fwrite(d->sampleBuffer+index*2,4,1,stdout);
    }
  }
  apu_free(a);
  return 0;
}
