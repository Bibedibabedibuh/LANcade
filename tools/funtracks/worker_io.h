// Select SDL's regular stdio implementation for the standalone Android worker.
#include "SDL_internal.h"
#undef SDL_PLATFORM_ANDROID
