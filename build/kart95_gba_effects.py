"""Extract AMKP surface effect cells from the same ROM as the course importer."""
from pathlib import Path
import struct
import sys
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'out/k95-scref/tools/portable'))
from ui_rom import cell_image_indexed

def floor_effects(rom, pack, colors, png):
    # sub_803DF10 selects one of three age frames. Water and snow share
    # their cells, only 0x5C adds the wide spray from sub_8049D78.
    cells = [base+8*i for base in (0x7AFCC,0x7AFFC,0x7B014,0x7B044) for i in range(3)]
    cells.append(0x7AF14)
    # sub_805B44C holds each sequence row for its duration plus one tick.
    for sequence, durations in ((0xF312C,[6,6]),(0xF3014,[8,8,8]),
                                (0xF3158,[4,3,2]),(0xF3180,[8])):
        for j,expected in enumerate(durations):
            pointer, duration = struct.unpack_from('<II',rom,sequence+j*8)
            if duration!=expected or not 0x8000000<=pointer<0x8400000:
                raise ValueError('Unexpected AMKP particle sequence')
            cells.append(pointer-0x8000000)
    # OBJ tile base 0x100 and palette base 3. Preserve the signed anchor
    # of each cell, including the offset of every shard during thawing.
    tiles = bytes(0x2000)+rom[0x66F0C:0x68F0C]
    palette = bytes(96)+rom[0x66E4C:0x66EEC]
    rgb = colors(palette)
    atlas = np.zeros((256,384,4),np.uint8)
    for i,cell in enumerate(cells):
        data = cell_image_indexed(rom,cell,tiles,palette)
        w,h,x,y = struct.unpack_from('<HHhh',data,12)
        if x < -32 or x+w>32 or y < -32 or y+h>32:
            raise ValueError('AMKP particle outside frame')
        pixels = np.frombuffer(data,'u1',w*h,32).reshape(h,w)
        opaque = pixels!=255
        if not opaque.any():
            raise ValueError('Empty AMKP effect')
        x += 32+i%6*64
        y += 32+i//6*64
        region = atlas[y:y+h,x:x+w]
        region[opaque,:3] = rgb[pixels[opaque]]
        region[opaque,3] = 255
    pack['images']['gba-floor-fx'] = png(atlas)
    for cup in pack['cups']:
        for track in cup['tracks']:
            track['floorArt'] = 'gba-floor-fx'
