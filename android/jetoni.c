// Standalone child process, never loads Mono in Android's UI or Node VM.
#include <mono/jit/jit.h>
#include <mono/metadata/assembly.h>
#include <stdlib.h>
#include <unistd.h>
#include <limits.h>
extern int monovm_initialize(int, const char **, const char **);

int main(void) {
    char dir[PATH_MAX];
    if (!getcwd(dir,sizeof(dir))) return 2;
    const char *keys[]={"APP_CONTEXT_BASE_DIRECTORY","APP_PATHS","System.Globalization.Invariant","System.Text.Json.JsonSerializer.IsReflectionEnabledByDefault"};
    const char *values[]={dir,dir,"true","true"};
    mono_set_assemblies_path(dir);
    if(monovm_initialize(4,keys,values)!=0) return 3;
    MonoDomain *domain=mono_jit_init_version("Jetoni","v4.0.30319");
    if(!domain) return 4;
    char *args[]={"JetoniEngine.dll",NULL};
    MonoAssembly *app=mono_assembly_open(args[0],NULL);
    if(!app) return 5;
    return mono_jit_exec(domain,app,1,args);
}
