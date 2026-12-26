"""Cross-check a local SMW input replay against an independent Snes9x libretro core."""
import ctypes as c
from hashlib import sha256
from pathlib import Path
import numpy as np
from PIL import Image

def replay(library, rom, directory, script, count, saved=None):
    # Libretro joypad button order. Both engines consume held states.
    keys = "B Y SELECT START UP DOWN LEFT RIGHT A X L R".split()
    steps = {}
    for line in script.read_text().splitlines():
        t, buttons = line.split()
        steps[int(t)] = sum(1 << keys.index(btn) for btn in buttons.split("+") if btn != "-")
    core = c.CDLL(str(library.resolve()))
    ptr, uint, size = c.c_void_p, c.c_uint, c.c_size_t
    class Game(c.Structure):
        _fields_ = [('path', c.c_char_p), ('data', ptr), ('size', size), ('meta', c.c_char_p)]
    callbacks = []
    def register(name, result, *params):
        def wrap(fn):
            callback = c.CFUNCTYPE(result, *params)(fn)
            callbacks.append(callback)
            getattr(core, "retro_set_" + name)(callback)
            return fn
        return wrap

    root = str(directory.resolve()).encode()
    @register("environment", c.c_bool, uint, ptr)
    def env(cmd, data):
        if cmd in (9, 31):
            c.cast(data, c.POINTER(c.c_char_p))[0] = root
            return True
        if cmd == 10:
            return c.cast(data, c.POINTER(uint))[0] == 2  # RGB565
        return False

    @register("input_state", c.c_int16, uint, uint, uint, uint)
    def key(port, device, index, button):
        return int(not port and device == 1 and button < 16 and (held >> button) & 1)

    register("input_poll", None)(lambda: None)
    register("audio_sample", None, c.c_int16, c.c_int16)(lambda a,b: None)
    sound = bytearray()
    @register("audio_sample_batch", size, ptr, size)
    def samples(data, count):
        sound.extend(c.string_at(data, 4*count))
        return count
    video_hash = sha256()
    hashes = []
    @register("video_refresh", None, ptr, uint, uint, size)
    def video(buf, w, h, pitch):
        if buf and (w,h) == (256,224):
            raw = c.string_at(buf, pitch * (h-1) + w * 2)
            image = np.ndarray((h,w), '<u2', raw, strides=(pitch,2)).copy()
            video_hash.update(image)
            hashes.append(sha256(image).digest())
            if frame in wanted:
                screens[frame] = image

    data = c.create_string_buffer(rom.read_bytes())
    game = Game(b'smw.sfc', c.addressof(data), len(data)-1, None)
    core.retro_get_memory_data.restype = ptr
    core.retro_load_game.restype = c.c_bool
    core.retro_init()
    if not core.retro_load_game(c.byref(game)):
        raise RuntimeError("Cannot load ROM in the reference core")
    core.retro_set_controller_port_device(0, 1)
    ram = (c.c_uint8 * 131072).from_address(core.retro_get_memory_data(2))
    if saved is not None:
        c.memmove(core.retro_get_memory_data(0),saved,2048)
    held = 0
    screens, states = {}, {}
    wanted = set(range(1, count+1, 25))
    for frame in range(1, count + 1):
        held = steps.get(frame, held)
        core.retro_run()
        states[frame] = (ram[0x100],ram[0x13bf],ram[0x94]+256*ram[0x95],ram[0x96]+256*ram[0x97],ram[0x187a])
    sram = c.string_at(core.retro_get_memory_data(0),2048)
    core.retro_unload_game()
    core.retro_deinit()
    return screens, states, sound, video_hash.hexdigest(), sram, hashes

def rgb555(rgb):
    rgb = rgb.astype(np.uint16) >> 3
    return (rgb[:,:,0]<<11) | (rgb[:,:,1]<<6) | rgb[:,:,2]
