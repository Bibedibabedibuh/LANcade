#include <jni.h>
#include <string.h>
#include <stdlib.h>

namespace node { int Start(int argc, char **argv); }

extern "C" JNIEXPORT jint JNICALL
Java_de_lancade_handheld_OfflineService_runNode(JNIEnv* env, jclass, jstring script) {
    // Node expects argv strings in one writable block for process.title.
    const char* path = env->GetStringUTFChars(script, nullptr);
    if (!path) return -1;
    const char* arguments[] = {"node", path, "--handheld", "--no-browser"};
    auto storage = static_cast<char*>(malloc(strlen(path) + 64));
    if (!storage) {
        env->ReleaseStringUTFChars(script, path);
        return -1;
    }
    char* argv[5] = {};
    auto ptr = storage;
    for (int i = 0; i < 4; ++i) {
        argv[i] = strcpy(ptr, arguments[i]);
        ptr += strlen(ptr) + 1;
    }
    env->ReleaseStringUTFChars(script, path);
    int status = node::Start(4, argv);
    free(storage);
    return status;
}
