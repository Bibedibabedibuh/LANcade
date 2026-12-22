"""Extract only the sprite inputs of War2Patch.mpq with a local Windows StormLib."""
import argparse
import ctypes as C
from pathlib import Path
import re


def extract(source, library, destination):
    dll = C.WinDLL(str(library.resolve(strict=True)), use_last_error=True)
    for name in ('SFileOpenArchive', 'SFileOpenFileEx', 'SFileReadFile'):
        getattr(dll, name).restype = C.c_bool
    dll.SFileGetFileSize.restype = C.c_uint32
    archive = C.c_void_p()
    if not dll.SFileOpenArchive(str(source.resolve(strict=True)), 0, 0x100, C.byref(archive)):
        raise C.WinError(C.get_last_error())

    def read(name):
        handle = C.c_void_p()
        if not dll.SFileOpenFileEx(archive, name.encode('ascii'), 0, C.byref(handle)):
            raise ValueError(f'Missing archive entry {name}')
        try:
            size = dll.SFileGetFileSize(handle, None)
            if not 0 < size <= 8_388_608:
                raise ValueError(f'Unexpected file size for {name}')
            data, got = C.create_string_buffer(size), C.c_uint32()
            if not dll.SFileReadFile(handle, data, size, C.byref(got), None) or got.value != size:
                raise ValueError(f'Incomplete archive entry {name}')
            return data.raw
        finally:
            dll.SFileCloseFile(handle)

    try:
        paths = {name.lower().replace(chr(92), '/'): name
                 for name in read('(listfile)').decode('latin1').splitlines()}
        sprites = {key for key in paths if re.fullmatch(
            r'art/unit/(human|orc|other|portrait)/[a-z0-9_]+[.]grp', key)}
        palettes = {f'art/bgs/{theme}/{theme}.ppl' for theme in ('swamp', 'xswamp')}
        if len(sprites) != 56 or not palettes.issubset(paths):
            raise ValueError('Expected 56 sprite files and two terrain palettes')
        output = {key: read(paths[key]) for key in sorted(sprites | palettes)}
    finally:
        dll.SFileCloseArchive(archive)
    for key, data in output.items():
        target = (destination / key).resolve()
        target.relative_to(destination.resolve())
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('archive', type=Path)
    args.add_argument('--stormlib', type=Path, default=Path('out/castle-mt193/reader/x64/StormLib.dll'))
    args.add_argument('--dest', type=Path, default=Path('out/castle-patch'))
    options = args.parse_args()
    extract(options.archive, options.stormlib, options.dest)
