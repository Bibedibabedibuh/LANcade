#pragma once
// No desktop save slots in a private LAN match.
static inline int recomp_atomic_file_store(const char *p,const void *b,size_t n){return 0;}
