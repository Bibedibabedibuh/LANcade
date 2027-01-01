// Build the private simulation worker. Only the web client needs a GPU.
// Adapt a build copy, leaving both the local checkout and Windows target intact.
const fs=require('node:fs'),path=require('node:path')
const {execFileSync}=require('node:child_process')
const src=path.resolve(process.env.FT_SOURCE||(process.platform==='darwin'?path.resolve(__dirname,'../../out/funtracks/checkout'):path.resolve(__dirname,'../../Privatarchiv/Quellen/FUNTRACKS-SRC')))
const ndk=process.argv[2]
const out=path.resolve(__dirname,'../../out/funtracks',ndk?'android':'macos')
const root=path.join(out,'source')
fs.mkdirSync(root,{recursive:true})
for(const part of ['CMakeLists.txt','game','platform','render','tests/harness','tests/assets']){
  fs.cpSync(path.join(src,part),path.join(root,part),{recursive:true,preserveTimestamps:true})
}
function change(name,...pairs){
  const file=path.join(root,name)
  let s=fs.readFileSync(file,'utf8').replaceAll('\r\n','\n')
  for(const [from,to] of pairs){
    const changed=s.replace(from,to)
    if(s===changed)throw Error('Missing portable hook in '+name+': '+from)
    s=changed
  }
  fs.writeFileSync(file,s)
}
// SDL in this worker has no Java activity. Resolve data under the private race directory.
// The web client sends all controls over the worker pipe, including gamepads.
change('platform/ft_input.c',['(void)SDL_InitSubSystem(SDL_INIT_GAMEPAD);',''],
  ['if (!SDL_InitSubSystem(SDL_INIT_JOYSTICK))','if (SDL_getenv("LANCADE_RACE") || !SDL_InitSubSystem(SDL_INIT_JOYSTICK))'])
change('platform/ft_fs.c',['SDL_GetAndroidExternalStoragePath()','SDL_getenv("LANCADE_RACE_DIR")'])
// Use the executable target on both POSIX systems. The SDL activity target
// is a shared library, which cannot own the stdin/stdout simulation protocol.
change('game/game.cmake',[/if\(ANDROID\)\n\s*# Android[\s\S]+?else\(\)\n(\s*add_executable[\s\S]+?)endif\(\)/,'$1'])
// A long is 64 bits here, but the client rectangle stores four int32_t values.
for(const ext of ['c','h'])change('platform/ft_window.'+ext,['long rectangle[4]','int rectangle[4]'])
change('game/application/application_main_window.c',['#include <SDL3/SDL_main.h>','#define SDL_MAIN_HANDLED\n#include <SDL3/SDL_main.h>'])
change('render/render.cmake',[/include\(FetchContent\)[\s\S]*?add_library\(ft_render STATIC/,'add_library(ft_render STATIC'],
  [/\s+\$\{CMAKE_CURRENT_LIST_DIR\}\/ft_render_webgpu[^)]+[)]/,')'],['ft_wgpu_native ft_stb_image','ft_stb_image'])
const scene=fs.readFileSync(path.join(root,'render/ft_render_webgpu_scene.c'),'utf8')
const blend=scene.match(/void ft_render_webgpu_fit_blend_row_weighted\([\s\S]*?\n\}/)[0]
change('render/ft_render.c',['#include "render/ft_render_webgpu_scene.h"',[
  'const FtRenderEngine g_render_engine_webgpu={.name="webgpu"};',
  'void ft_render_webgpu_set_backend(int kind){(void)kind;}',
  'int ft_render_webgpu_begin_prepare(struct SDL_Window *w,int v){(void)w;(void)v;return 0;}',
  'FtRenderWebgpuPrepare ft_render_webgpu_prepare_state(int *p){if(p)*p=0;return FT_RENDER_WEBGPU_PREPARE_NONE;}',
  'void ft_render_webgpu_set_capture_source(int (*f)(void),long (*c)(void)){(void)f;(void)c;}',
  blend,
  'static void ft_render_webgpu_fit_blend_row(const uint8_t *r,const uint32_t *p,float *o){ft_render_webgpu_fit_blend_row_weighted(r,p,NULL,o);}'
].join('\n')])
const opts=['-DFT_SOURCE='+root,'-DCMAKE_BUILD_TYPE=Release','-DSDL_DUMMYVIDEO=ON','-DSDL_DUMMYAUDIO=ON','-DCMAKE_POLICY_VERSION_MINIMUM=3.5']
if(ndk)opts.push('-DCMAKE_TOOLCHAIN_FILE='+path.resolve(ndk,'build/cmake/android.toolchain.cmake'),'-DANDROID_ABI=arm64-v8a','-DANDROID_PLATFORM=android-28','-DANDROID_STL=c++_static')
for(const lib of ['sdl3','enet','stb_image','stb_vorbis']){
  const dir=path.join(src,'build/windows-x64/_deps',lib+'-src')
  if(fs.existsSync(dir))opts.push('-DFETCHCONTENT_SOURCE_DIR_'+lib.toUpperCase()+'='+dir)
}
execFileSync('cmake',['-S',__dirname,'-B',out,'-G',ndk?'Ninja':'Unix Makefiles',...opts],{stdio:'inherit'})
execFileSync('cmake',['--build',out,'--target','funtracks_dev','--parallel','10'],{stdio:'inherit'})
