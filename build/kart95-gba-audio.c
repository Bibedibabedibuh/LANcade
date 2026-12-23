// Offline bridge to MKSC Neo's MP2K renderer. Input is a tuning table,
// a course sequence, its instrument bank and sample blocks from the importer.
#include "audio_song_runtime.h"
#include <stdio.h>
#include <stdlib.h>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

#define CHECK(test) do { if (!(test)) { fprintf(stderr, "Audio import failed at line %d\n", __LINE__); return 1; } } while (0)
static unsigned char *block(uint32_t *n) {
    if (fread(n, sizeof *n, 1, stdin) != 1 || !*n || *n > 4194304) return NULL;
    unsigned char *b = malloc(*n);
    return b && fread(b, 1, *n, stdin) == *n ? b : NULL;
}

int main(int argc, char **argv) {
#ifdef _WIN32
    _setmode(_fileno(stdin),_O_BINARY);
    _setmode(_fileno(stdout),_O_BINARY);
#endif
    CHECK(argc == 2);
    PortableAudioTuning tuning;
    PortableAudioSequenceView seq;
    PortableAudioVoiceBankView bank;
    PortableAudioSampleView samples[256];
    PortableAudioSongRuntime rt;
    uint32_t n, count;
    CHECK(fread(&count, sizeof count, 1, stdin)==1 && count<=256);
    unsigned char *b=block(&n);
    CHECK(b && portable_audio_tuning_open(&tuning,b,n));
    b=block(&n);
    CHECK(b && !portable_audio_sequence_open(&seq,b,n));
    b=block(&n);
    CHECK(b && !portable_audio_voice_bank_open(&bank,b,n));
    for (unsigned i=0;i<count;i++) {
        b=block(&n);
        CHECK(b && !portable_audio_sample_open(&samples[i],b,n));
    }
    CHECK(!portable_audio_song_runtime_init(&rt,&seq,&bank,samples,count));
    rt.pcm.tuning=&tuning;
    rt.psg.tuning=&tuning;
    rt.tempo_scale=atoi(argv[1]);
    uint32_t begin=0,end=0,tail=0;
    for (uint32_t i=0;i<seq.event_count;i++){
        PortableAudioSequenceEvent e,target;
        CHECK(!portable_audio_sequence_event(&seq,i,&e));
        if(e.operation==PORTABLE_AUDIO_EVENT_LOOP){
            CHECK(!portable_audio_sequence_event(&seq,e.target,&target));
            CHECK(!end || (begin==target.tick && end==e.tick));
            begin=target.tick;
            end=e.tick;
        }
        if(e.tick>tail)tail=e.tick;
    }
    const int size=PORTABLE_AUDIO_PCM_FRAME_SAMPLES;
    int16_t pcm[PORTABLE_AUDIO_PCM_FRAME_SAMPLES*2];
    int start=-1,stop=-1;
    for(int frame=0; frame<10800; ++frame){
        CHECK(!portable_audio_song_runtime_render_frame(&rt,pcm));
        if(start<0 && rt.next_tick>begin) start=frame;
        if(stop<0 && rt.next_tick>(end?end:tail)) stop=frame;
        CHECK(fwrite(pcm,sizeof pcm,1,stdout)==1);
        // Rainbow Road's introduction explicitly signals the main sequence.
        if (seq.song_id==36 && rt.player.memory[2]) {
            fprintf(stderr,"0 0 %d\n",PORTABLE_AUDIO_PCM_RATE);
            return 0;
        }
        if(stop>=0 && frame>=stop+60){
            CHECK(seq.song_id!=36);
            fprintf(stderr,"%d %d %d\n",end?start*size:0,end?stop*size:0,PORTABLE_AUDIO_PCM_RATE);
            return 0;
        }
    }
    return 1;
}
