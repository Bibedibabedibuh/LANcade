// Desktop instrumentation, expansion chips absent from the US cartridge,
// extra controllers, plugins, widescreen and HD rendering are disabled.
// Signatures correspond to the pinned snesrecomp wasm32 C ABI.
// Single threaded. No host audio device or APU mutex is shared.
#include "framedump.h"
FrameDumpCallback g_framedump_callback;
int g_tier2_capture_active;
void debug_on_wram_write_byte(int x0, int x1, int x2){}
void debug_on_wram_write_word(int x0, int x1, int x2){}
void tier2_capture_set_default_enabled(int x0){}
void msu1_init(void){}
void dsp1_report_unsupported(int x0){}
long long superfx_interpreted_instructions(void){return 0;}
long long cx4_interpreted_instructions(void){return 0;}
long long superfx_native_hook_entries(void){return 0;}
void audio_trace_set_beam_probe(int x0){}
void tier2_capture_set_entry_probe(int x0){}
void tier2_capture_set_checkpoint_hook(int x0){}
void tier2_capture_set_identity(int x0, int x1, int x2, int x3){}
void tier2_capture_set_build_digest(int x0){}
void SnesReplaySessionRomLoaded(int x0, int x1){}
void snes_mod_audio_stop_all(void){}
void RtlApuLock(void){}
void RtlApuUnlock(void){}
void audio_trace_get_stats(int x0){}
void ppudma_frame_snapshot(int x0){}
void audio_trace_set_producer(int x0){}
void audio_trace_on_guest_sync(int x0, long long x1){}
int audio_trace_copy_pcm(long long x0, int x1, int x2, int x3, int x4){return 0;}
int msu1_enabled(void){return 0;}
int cx4_ram_ptr(int x0, int x1){return 0;}
int sa1_timing_is_hybrid(void){return 0;}
void msu1_write(int x0, int x1){}
void audio_trace_on_cpu_port_write(int x0, int x1){}
int sa1_cpu_read(int x0, int x1, int x2, int x3){return 0;}
int msu1_read(int x0){return 0;}
long long audio_trace_wall_ms(void){return 0;}
int snes_runahead_active(void){return 0;}
void audio_trace_on_pace(int x0, int x1){}
void audio_trace_on_spc_port_read(int x0, int x1){}
void audio_trace_on_output_priming(int x0){}
void audio_trace_on_output_underflow(int x0, int x1){}
void msu1_mix(int x0, int x1){}
void snes_mod_audio_mix(int x0, int x1, int x2, int x3){}
void audio_trace_on_cpu_port_apply(int x0, int x1){}
void audio_trace_on_spc_port_write(int x0, int x1){}
void superfx_destroy(int x0){}
void cx4_destroy(int x0){}
void dsp1_destroy(int x0){}
void sa1_destroy(int x0){}
void sdd1_destroy(int x0){}
void superfx_reset(int x0){}
void cx4_reset(int x0){}
void dsp1_reset(int x0){}
void sa1_reset(int x0){}
void sdd1_reset(int x0){}
int superfx_create(int x0, int x1, int x2, int x3){__builtin_trap();}
int cx4_create(int x0, int x1, int x2, int x3){__builtin_trap();}
int cx4_load_firmware(int x0, int x1){return 0;}
int dsp1_create(void){__builtin_trap();}
int dsp1_load_firmware(int x0, int x1){return 0;}
int sdd1_create(int x0, int x1, int x2, int x3){__builtin_trap();}
int sa1_create(int x0, int x1, int x2, int x3){__builtin_trap();}
void superfx_sync(int x0, long long x1){}
void cx4_sync(int x0, long long x1){}
void dsp1_sync(int x0, long long x1){}
void sdd1_sync(int x0, long long x1){}
void sa1_set_cpu_bus_address(int x0, int x1){}
void sa1_sync(int x0, long long x1){}
int sdd1_mmc_offset(int x0, int x1){return 0;}
int sdd1_lorom_window_offset(int x0, int x1, int x2){return 0;}
int sa1_cpu_memory_ptr(int x0, int x1, int x2){return 0;}
int dsp1_read(int x0, int x1){return 0;}
int cx4_read(int x0, int x1){return 0;}
int cx4_owns_bus(int x0){return 0;}
int cx4_read_vector_override(int x0, int x1){return 0;}
int sdd1_read(int x0, int x1){return 0;}
int sdd1_cpu_read(int x0, int x1, int x2){return 0;}
int sdd1_mmc_read(int x0, int x1){return 0;}
int superfx_cpu_read_io(int x0, int x1){return 0;}
int superfx_cpu_read_ram(int x0, int x1, int x2){return 0;}
int superfx_cpu_read_rom(int x0, int x1, int x2){return 0;}
void dsp1_write(int x0, int x1, int x2){}
void cx4_write(int x0, int x1, int x2){}
void sdd1_write(int x0, int x1, int x2){}
void superfx_cpu_write_io(int x0, int x1, int x2){}
void sa1_cpu_write(int x0, int x1, int x2, int x3){}
void superfx_cpu_write_ram(int x0, int x1, int x2){}
int sdd1_dma_active(int x0, int x1){return 0;}
int sdd1_dma_get_byte(int x0, int x1){return 0;}
void sdd1_dma_init(int x0, int x1, int x2, int x3){}
int dsp_shadow_create(void){return 0;}
void dsp_shadow_process(int x0, int x1, int x2, int x3, int x4, int x5){}
void audio_trace_on_sample(int x0, int x1, int x2, int x3){}
void audio_trace_on_reg_write(int x0, int x1){}
void audio_trace_on_consume(long long x0, int x1, int x2){}
int tier2_capture_enabled(void){return 0;}
int tier2_capture_entry_reason(int x0, int x1){return 0;}
long long tier2_capture_next_sequence(void){return 0;}
int tier2_capture_journal_failed(void){return 0;}
void tier2_capture_write_header(int x0, int x1, int x2){}
void tier2_capture_write_costs(int x0){}
int tier2_capture_replace(int x0, int x1){return 0;}
void tier2_capture_flush(void){}
int tier2_capture_has_identity(void){return 0;}
int tier2_capture_manifest_path(int x0){return 0;}
void debug_on_block_enter(int x0, int x1, int x2, int x3){}
int cx4_irq_pending(int x0){return 0;}
int sa1_cpu_irq_pending(int x0){return 0;}
void tier2_capture_instruction(int x0, int x1, int x2, int x3){}
int tier2_capture_journal(int x0){return 0;}
void SnesHdFrameDestroy(int x0){}
int SnesHdFrameCreate(int x0, int x1){return 0;}
int SnesHdFrameSetSampling(int x0, int x1){return 0;}
int SnesHdFrameSetLine(int x0, int x1, int x2){return 0;}
int SnesHdFrameSeal(int x0){return 0;}
int SnesHdFrameAddPicture(int x0, int x1){return 0;}
void WsShadowOnVramWrite(int x0, int x1){}
int WsShadowLayerActive(int x0){return 0;}
int WsShadowTile(int x0, int x1, int x2, int x3, int x4, int x5){return 0;}
int WsShadowWorldX(int x0){return 0;}
int WsShadowPresentWorldY(int x0, int x1){return 0;}
int WsShadowScrollY(int x0){return 0;}
void audio_trace_on_cpu_port_read(int x0, int x1){}
void ppudma_record_dma(int x0, int x1, int x2, int x3, int x4, int x5){}
void sdd1_dma_channel_write(int x0, int x1, int x2){}
int SmwCoopFrozen(void){return 0;}
void SmwRendererBeginFrame(void){}
void SmwCoopPresentationPrepare(void){}
void smw_falcon_presentation_finalize_ppu_oam(int x0){}
void SmwRendererBeginHardwareRaster(int x0){}
void SmwRendererHardwareVramChanged(void){}
void SmwRendererEndHardwareRaster(void){}
void SmwRendererSpawnFrame(void){}
void SmwRendererLatchFrame(void){}
void SmwCoopPresentationLatch(void){}
void SmwCoopSimulationBegin(void){}
void SmwCoopSimulationEnd(void){}
int SmwCoopGuestHook(int x0, int x1){return 0;}
int SmwCoopNativeTail(int x0, int x1, int x2, int x3){__builtin_trap();}
void SmwFalconAfterPhysics(int x0){}
void SmwFalconBeforePlayerPhysics(int x0){}
void SmwFalconBeforePhysics(int x0){}
void SmwRendererGuestHook(int x0, int x1){}
void SmwFalconBeforeCrushCheck(int x0){}
void SmwFalconOnPlayerBlockCode(int x0){}
void SmwFalconBeforeNormalSprites(int x0){}
void SmwRendererDrawInfo(int x0){}
void SmwFalconOnNativeStompBounce(int x0){}
void SmwFalconBeforeYoshi(int x0){}
int SmwFalconSkipYoshiMount(int x0){return 0;}
int SmwRendererShooterTail(int x0){return 0;}
