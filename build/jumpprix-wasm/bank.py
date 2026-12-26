"""Pack Jump Prix's unfiltered RGBA sheets as runs of opaque SNES RGB555."""
import struct
import zlib

def pack(root, dest):
    sheets = (('native',32,21,2), ('fire',32,23,1), ('flight',48,6,1),
              ('moves',32,8,3), ('walkers',16,6,1), ('ending',32,7,1))
    output=['// Generated from the same sheets as the browser ghosts.']
    offset=0
    frames=None
    for name,size,cols,rows in sheets:
        data=(root/'app/public/jumpprix'/(name+'.png')).read_bytes()
        width,height,depth,kind=struct.unpack_from('>IIBB',data,16)
        if frames is None:
            count=height//(size*rows)
            frames=[[] for _ in range(count)]
        assert (width,height,depth,kind)==(cols*size,count*rows*size,8,6)
        assert data[37:41]==b'IDAT'
        pixels=zlib.decompress(data[41:41+struct.unpack_from('>I',data,33)[0]])
        stride=width*4+1
        assert len(pixels)==stride*height and not any(pixels[::stride])
        output.append(f'#define JP_{name} {offset}')
        offset+=rows*cols
        for actor in range(count):
            for row in range(rows):
                for col in range(cols):
                    runs=[]
                    for y in range(size):
                        pos=((rows*actor+row)*size+y)*stride+1+col*size*4
                        for x in range(size):
                            r,g,b,a=struct.unpack_from('BBBB',pixels,pos+x*4)
                            if a:
                                if not x or not pixels[pos+x*4-1]:
                                    run=len(runs)
                                    runs.append(y*size+x)
                                color=32768+round(r*31/255)+(round(g*31/255)<<5)+(round(b*31/255)<<10)
                                runs[run]+=4096
                                runs.append(color)
                                if runs[run]>=15*4096:
                                    run=len(runs)
                                    runs.append(y*size+x+1)
                    assert runs or name=="ending" and actor<12 or actor<2 and name!="native",(name,actor,row,col)
                    frames[actor].append(runs)
    offsets=[0]
    output.append('static const uint16_t bank[]={')
    for actor in frames:
        for runs in actor:
            if runs:output.append(','.join(map(str,runs))+',')
            offsets.append(offsets[-1]+len(runs))
    output+=['};',f'#define JP_count {offset}',
             'static const unsigned start[]={'+','.join(map(str,offsets))+'};']
    result='\n'.join(output)+'\n'
    if not dest.exists() or dest.read_text()!=result:
        dest.write_text(result)
