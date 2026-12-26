#pragma once
// Browser builds have no desktop watchdog context. Stop a runaway guest
// instead of returning to a desktop event loop that doesn't exist here.
typedef int jmp_buf[1];
#define setjmp(env) 0
#define longjmp(env,code) __builtin_trap()
