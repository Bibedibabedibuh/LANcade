"""Sample the interrupted 65816 instruction in a disposable one-field replay."""
import ctypes as c
import os
import struct
import subprocess
import sys
from pathlib import Path


class IrqProbe:
    def __init__(self, rom, size, fish=False, early=False):
        self.fish=fish
        self.early=early
        self.worker = subprocess.Popen(
            [sys.executable, '-B', __file__, str(len(rom)), str(size), *(['fish'] if fish else []), *(['early'] if early else [])],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE)
        self.worker.stdin.write(rom)
        self.size = size

    def sample(self, state, keys, previous=None):
        if len(state) != self.size:
            raise ValueError('Invalid IRQ replay state size')
        self.worker.stdin.write(struct.pack('<H', keys))
        if self.early:
            self.worker.stdin.write(struct.pack('<H',previous))
        self.worker.stdin.write(state)
        self.worker.stdin.flush()
        if self.fish:
            return struct.unpack('<3H32h', self.worker.stdout.read(70))
        return struct.unpack('<I6H', self.worker.stdout.read(16))

    def close(self):
        self.worker.stdin.write(b'\xff\xff')
        self.worker.stdin.flush()
        if self.worker.stdout.read(2)!=b'OK':
            raise RuntimeError('Missing IRQ probe shutdown acknowledgement')
        self.worker.stdin.close()
        code = self.worker.wait(timeout=10)
        if code:
            raise RuntimeError(f'IRQ probe exited with {code:#x}')


def worker(length, size):
    source = sys.stdin.buffer
    result = sys.stdout.buffer
    # Keep libretro's C diagnostic messages out of the binary response.
    output = os.fdopen(os.dup(result.fileno()), 'wb', buffering=0)
    os.dup2(sys.stderr.fileno(), result.fileno())
    image = bytearray(source.read(length))
    # The original core never sees this copy. Stop just after the IRQ
    # dispatcher saves the registers, before the scanline handler runs.
    assert image[0x8b8f:0x8b93] == bytes.fromhex('a9 0a 85 d0')
    fish='fish' in sys.argv
    early='early' in sys.argv
    if fish:
        # Stop just after subtracting the Y anchor for the first jumping fish.
        assert image[0xe02e:0xe030]==bytes.fromhex('10 0a')
        image[0xe02e:0xe030]=bytes.fromhex('80 fe')
    elif early:
        image[0x8b8a:0x8b8c]=bytes.fromhex("80 fe")
    else:
        image[0x8b8f:0x8b91] = bytes.fromhex('80 fe')
    dll = c.CDLL(str(Path('out/kart95-snes/snes9x_libretro.dll').resolve()))
    U, P, N = c.c_uint, c.c_void_p, c.c_size_t
    callbacks = []

    def bind(name, callback, ret, *args):
        cb = c.CFUNCTYPE(ret, *args)(callback)
        callbacks.append(cb)
        getattr(dll, 'retro_set_'+name)(cb)

    root = os.fsencode(Path('out/kart95-snes').resolve())

    def env(cmd, ptr):
        if cmd in (9, 31):
            c.cast(ptr, c.POINTER(c.c_char_p))[0] = root
            return True
        return cmd == 10 and c.cast(ptr, c.POINTER(U))[0] == 2

    bind('environment', env, c.c_bool, U, P)
    bind('video_refresh', lambda *args: None, None, P, U, U, N)
    bind('input_poll', lambda: None, None)
    bind('input_state', lambda port, device, index, k:
         int(port == 0 and device == 1 and k < 16 and (keys >> k) & 1), c.c_int16, U, U, U, U)
    bind('audio_sample', lambda *args: None, None, c.c_int16, c.c_int16)
    bind('audio_sample_batch', lambda data, n: n, N, P, N)

    class Game(c.Structure):
        _fields_ = [('path', c.c_char_p), ('data', P), ('size', N), ('meta', c.c_char_p)]

    keys = 0
    dll.retro_init()
    dll.retro_get_memory_data.restype = P
    for fn in (dll.retro_load_game, dll.retro_unserialize, dll.retro_serialize):
        fn.restype = c.c_bool
    data = c.create_string_buffer(bytes(image))
    if not dll.retro_load_game(c.byref(Game(b'smk.sfc', c.addressof(data), length, None))):
        raise RuntimeError('Cannot load IRQ probe image')
    ram = (c.c_ubyte*131072).from_address(dll.retro_get_memory_data(2))
    scratch = c.create_string_buffer(size)
    while header := source.read(2):
        if header==b'\xff\xff':
            break
        keys, = struct.unpack('<H', header)
        if early:
            current=keys
            keys,=struct.unpack('<H',source.read(2))
        state = source.read(size)
        if len(state) != size or not dll.retro_unserialize(state, size):
            raise RuntimeError('Cannot restore IRQ replay state')
        if early:
            dll.retro_run()
            keys=current
        dll.retro_run()
        if not dll.retro_serialize(scratch, size):
            raise RuntimeError('Cannot capture IRQ replay state')
        reg = state.index(b'REG:000016:')+11
        bank, _, _, a, _, sp, x, _, pc = struct.unpack_from('>BB7H', scratch, reg)
        if pc == 0xff85:  # NMI already pushed its return frame.
            sp += 4
            pc, bank = struct.unpack_from('<HB', ram, sp-2)
        if fish:
            words=[struct.unpack_from('<h',ram,j+k)[0] for j in range(0x1800,0x1a00,128)
                   for k in (24,28,40,42,88,92,104,106)]
            output.write(struct.pack('<3H32h',pc,x,a,*words))
            continue
        assert (bank, pc) == (0x80, 0x8b8a if early else 0x8b8f), (hex(bank), hex(pc))
        # JSR at $80:802F, PHY, PHX, PHA, PHB, PHP, JSL, native IRQ.
        marker, y, x, a = struct.unpack_from('<4H', ram, sp+1)
        assert marker == 0x8031
        at, bank = struct.unpack_from('<HB', ram, sp+15)
        display, _, step = struct.unpack_from('<3H', ram, 0x34)
        # The interrupted routine's stack starts above the bank byte.
        saved_x=struct.unpack_from('<H',ram,sp+18)[0] if bank==0x80 and at==0xad73 else 0
        output.write(struct.pack('<I6H', bank*65536+at, x, y, a, display, step, saved_x))
    dll.retro_unload_game()
    dll.retro_deinit()
    # The unbuffered response pipe is independent of the redirected
    # CRT stdout handle. Acknowledge only after the core is unloaded.
    output.write(b'OK')
    output.close()
    os._exit(0)


if __name__ == '__main__':
    worker(int(sys.argv[1]), int(sys.argv[2]))
