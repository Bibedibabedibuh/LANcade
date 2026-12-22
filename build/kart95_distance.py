"""Generate a standalone 65816 test cartridge in memory for DSP-1 command $28."""
from math import isqrt
import struct

def vectors():
    # Cover every interpolation fraction of every reachable Q15 interval.
    # Choose the largest integral X, then round the remaining Y up.
    for n in range(8192,32768):
        square=n<<15
        x=isqrt(square)
        rest=square-x*x
        y=isqrt(rest-1)+1 if rest else 0
        assert (x*x+y*y)>>15==n
        yield x,y
    # Short vectors use earlier normalization shifts. Alternate signs and
    # include axes, 45 degrees and the limits of ordinary kart speeds.
    for i in range(2048):
        yield (i,0)
        yield (-i,i)
        yield (i,-(i%31))
        yield (-(i%251),-i)

def cartridge():
    data=bytearray(262144)
    header=b'KART DISTANCE CHECK  '+bytes([0x21,3,8,0,1,1,0])
    assert len(header)==28
    data[0xffc0:0xffdc]=header
    for i,(x,y) in enumerate(vectors()):
        struct.pack_into('<h',data,0x10000+2*i,x)
        struct.pack_into('<h',data,0x20000+2*i,y)
    assert i==32767
    # Native mode, 8-bit accumulator, 16-bit index. Each DSP access
    # transfers a byte through $00:6000. Store each reply in $7F:0000,X.
    code=bytearray.fromhex('78 18 fb c2 10 a2 00 00')
    loop=len(code)
    code+=bytes.fromhex('a9 28 8d 00 60')
    for bank in (0xc1,0xc2):
        for byte in (0,1):
            code+=bytes([0xbf,byte,0,bank,0x8d,0,0x60])
    code+=bytes.fromhex('9c 00 60 9c 00 60') # Z = 0
    for byte in (0,1):
        code+=bytes([0xad,0,0x60,0x9f,byte,0,0x7f])
    code+=bytes.fromhex('e8 e8')
    code+=bytes([0xd0,256+loop-len(code)-2])
    code+=bytes.fromhex('a9 42 8f 00 10 7e 80 fe')
    data[0x8000:0x8000+len(code)]=code
    struct.pack_into('<H',data,0xfffc,0x8000)
    check=(sum(data)+510)&65535
    struct.pack_into('<HH',data,0xffdc,check^65535,check)
    return bytes(data)
