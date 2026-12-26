"""Import European Super Circuit course data from a user-supplied ZIP.
Usage: python build/kart95-super-circuit.py <archive.zip> <Color Correction.zip>
Pass --original-colors instead of the second ZIP for a comparison build.
Format notes: github.com/arcanite24/mksc-neo tools/portable/course_rom.py
Music renderer setup is described in kart95_gba_music.py. Keep the ROM outside the project.
"""
from pathlib import Path
import base64, hashlib, io, json, struct, sys, zipfile
from itertools import groupby
import numpy as np
from PIL import Image

def u(i):return struct.unpack_from('<I',r,i)[0]
def h(i):return struct.unpack_from('<H',r,i)[0]
def d(i):return u(0xe7fec+i*4)-0x8000000
def base(i):return 0x258000+u(0x258000+4*u(d(i)))
def records(c,addr):
    j=c+u(c+addr)
    if j!=c:
        while r[j]:
            yield tuple(r[j:j+4])
            j+=4

def decode(a,limit):
    if r[a]!=16 or u(a)>>8>limit: raise ValueError(f'Bad LZ77 at {a:x}')
    size=u(a)>>8
    a+=4
    buf=bytearray()
    while len(buf)<size:
        bits=r[a]
        a+=1
        for bit in range(7,-1,-1):
            if bits>>bit&1:
                length=3+(r[a]>>4)
                stride=((r[a]&15)<<8)+r[a+1]+1
                a+=2
                for _ in range(length): buf.append(buf[-stride])
            else:
                buf.append(r[a])
                a+=1
            if len(buf)>=size:break
    return bytes(buf[:size]).ljust(limit,b'\0')

def split(a,count,stride):
    return b''.join(decode(a+h(j),stride) if h(j) else bytes(stride) for j in range(a,a+2*count,2))

def color_restore(path):
    # Both supplied IPS variants point at the same 65536-entry palette LUT.
    # Read only its three data records. Do not patch the EU code or audio.
    with zipfile.ZipFile(path) as patch:
        info=patch.getinfo('MKSC_ColorRestore.ips')
        if info.file_size!=131664: raise ValueError('Unexpected Color Restore patch size')
        data=patch.read(info)
    if hashlib.sha256(data).hexdigest()!='67e07c014afff5dbdfa95aeadafcdfb51919fe3300b3e6d72c2b561027fdc9d6':
        raise ValueError('Expected the supplied MKSC Color Restore IPS')
    offset=5
    table=bytearray()
    while data[offset:offset+3]!=b'EOF':
        dest=int.from_bytes(data[offset:offset+3],'big')
        size=int.from_bytes(data[offset+3:offset+5],'big')
        offset+=5
        if not size:raise ValueError('Unexpected IPS RLE record')
        if dest>=0x879fc0:
            if dest!=0x879fc0+len(table):raise ValueError('Color Restore table gap')
            table.extend(data[offset:offset+size])
        offset+=size
    if len(table)!=68+2*65536 or struct.unpack_from('<I',table,64)[0]!=0x0887a004:
        raise ValueError('Invalid Color Restore palette pointer')
    return np.frombuffer(table,dtype='<u2',offset=68)

correction=None
def colors(data):
    v=np.frombuffer(data,'<u2')
    # Bit 15 participates in the hack's lookup, even for equal BGR555 values.
    if correction is not None:v=correction[v]
    return np.stack([((v>>i)&31)*255//31 for i in [0,5,10]],axis=-1).astype('uint8')

def ground(i):
    c=base(i)
    width=r[c+4]*128
    layout=c+u(c+0xd4)
    data=split(layout,16,4096) if r[c+3]&2 else decode(layout,width**2)
    cells=np.frombuffer(data,'u1',width**2).reshape(width,width)
    src=base(i+struct.unpack_from('b',r,c+48)[0])
    a=src+u(src+128)
    gfx=r[a:a+16384] if not r[src+1] else split(a,4,4096) if r[src+3]&1 else decode(a,16384)
    tiles=np.frombuffer(gfx[:0x3800]+decode(0x76c1c,2048),'u1').reshape(256,8,8)
    a=c+u(c+132)
    palette=colors(r[a:a+96]+r[0x76de8:0x76e08])
    indices=tiles[cells].transpose(0,2,1,3).reshape(width*8,width*8)
    surface=np.frombuffer(r,'u1',256,c+u(c+136))[cells]
    return palette[indices&63],surface

def sky(i):
    idx=u(d(i)+4)
    a=0x234000+u(0x234000+4*idx)
    raw=np.frombuffer(split(a+u(a+4),5,2048),'u1')
    tiles=np.stack((raw&15,raw>>4),axis=1).reshape(-1,8,8)
    palette=colors(r[a+u(a+20):a+u(a+20)+126]+bytes(2))
    sky=np.zeros((256,512),dtype='u1')
    for layer in (2,1,0):
        wide=r[a]==32<<layer
        tall=r[a]==4<<layer
        data=decode(a+u(a+8+4*layer),4096 if wide or tall else 2048)
        m=np.frombuffer(data,'<u2').reshape(-1,32,32)
        m=np.hstack((m[0],m[-1] if wide else m[0]))
        y,x=np.indices((8,8))
        t=m[:,:,None,None]
        pix=tiles[(t&1023).clip(0,319),np.where(t&2048,7-y,y),np.where(t&1024,7-x,x)]
        out=np.where(pix==0,0,pix+((t>>12)-6)*16).transpose(0,2,1,3).reshape(sky.shape)
        sky=np.where(out>0,out,sky)
    return palette[sky&63]

# Header order differs from Grand Prix order. Each set has five cups of four.
courses=[
 (4,"Peach Circuit",1),(5,"Shy Guy Beach",5),(9,"Riverside Park",2),(7,"Bowser Castle 1",6),
 (12,"Mario Circuit",1),(17,"Boo Lake",0),(18,"Cheese Land",3),(11,"Bowser Castle 2",6),
 (8,"Luigi Circuit",1),(20,"Sky Garden",7),(13,"Cheep-Cheep Island",5),(6,"Sunset Wilds",3),
 (16,"Snow Land",4),(14,"Ribbon Road",1),(10,"Yoshi Desert",3),(15,"Bowser Castle 3",6),
 (23,"Lakeside Park",2),(21,"Broken Pier",0),(22,"Bowser Castle 4",6),(19,"Rainbow Road",7)]
cups=["Mushroom","Flower","Lightning","Star","Special"]
extra=["Mario Circuit 1","Donut Plains 1","Ghost Valley 1","Bowser Castle 1","Mario Circuit 2",
       "Choco Island 1","Ghost Valley 2","Donut Plains 2","Bowser Castle 2","Mario Circuit 3",
       "Koopa Beach 1","Choco Island 2","Vanilla Lake 1","Bowser Castle 3","Mario Circuit 4",
       "Donut Plains 3","Koopa Beach 2","Ghost Valley 3","Vanilla Lake 2","Rainbow Road"]
courses.extend((32+j,"SNES "+name,t) for j,(name,t) in enumerate(zip(extra,[1,2,0,6,1,3,0,2,6,1,5,3,4,6,1,2,5,0,4,7])))
courses.extend((24+j,"Battle Course "+str(j+1),t) for j,t in enumerate([1,6,3,1]))

def route(i):
    c=base(i)
    # Normalize to pack coordinates only. The runtime restores native tile size.
    scale=8//r[c+4]
    b=c+u(c+204)
    a=b+h(b+3)
    path=[(h(j)*scale,h(j+2)*scale) for j in range(a,a+8*r[b],8)]
    finish=None
    if 24<=i<=27:
        # Arenas have no ordered lap. Distribute grid seats along an outer loop.
        path=[(160,160),(512,160),(864,160),(864,512),(864,864),(512,864),(160,864),(160,512)]
    else:
        _,sx,sy,_=next(t for t in records(c,152) if t[0]==139)
        x,y=(sx+5)*scale,(sy+1)*scale
        finish=[max(0,x-72),y,144]
        # The last target already lies beyond the stripe. Cut at the stripe.
        path=[(x,y)]+path[:-1]
    points=[]
    for px,py in path:
        p=[round((v-512)*.4,2) for v in (px,py)]
        if not points or sum((x-y)**2 for x,y in zip(points[-1],p))>=4: points.append(p)
    while sum((x-y)**2 for x,y in zip(points[0],points[-1]))<4: points.pop()
    # Long ramp flights followed by tiny target steps can reverse the
    # Catmull-Rom tangent. Subdivide only the long straight segments.
    result=[]
    for j,p in enumerate(points):
        q=points[(j+1)%len(points)]
        count=max(1,round(sum((x-y)**2 for x,y in zip(p,q))**.5/20))
        for k in range(count):
            result.append([round(x+(y-x)*k/count,2) for x,y in zip(p,q)])
    return result,finish

def encode(b):return base64.b64encode(b).decode('ascii')

def terrain(surface):
    out=bytearray()
    for v,row in groupby(surface.tobytes()):
        n=len(list(row))
        while n:
            out.extend((min(n,255),v))
            n-=min(n,255)
    return encode(out)

def png(data):
    buf=io.BytesIO()
    Image.fromarray(data).save(buf,format="PNG",compress_level=4)
    return encode(buf.getvalue())

def grid(i,m):
    src=sorted((k,x,y) for k,x,y,_ in records(base(i),152) if 129<=k<=136)
    scale=r[base(i)+4]
    pts=[((x+(0 if i>=32 else .5))/scale,(y+.5)/scale) for _,x,y in src]
    if not 24<=i<=27:return pts
    # Battle has four primary starts. Add two offset seats per side.
    pts=pts[:4]
    for j,(x,y) in enumerate(pts[:]):
        for dx,dy in [(3,0),(-3,0),(0,3),(0,-3)]:
            if len(pts)>=6+2*j:break
            if 64<=m[int(y+dy),int(x+dx)]<84 and all((x+dx-a)**2+(y+dy-b)**2>=8 for a,b in pts):
                pts.append((x+dx,y+dy))
        if len(pts)>=12:break
    assert len(pts)==12
    return pts

def objclass(i,k):
    pools=(0x1054,0x1060,0x1088,0x10a0,0x1118,0x1130,0x1154,0x10a0,0x1174,0x1188,0x11a0,0x10a0,0x11c0,0x11d8,0x1204,0x1228,0x125c,0x11ec,0x10a0,0x126c)
    a=0xf0000+(pools[i-4] if i<24 and k<128 else 0x1008)
    return u(a+4*(k if k<128 else k-128))

# Object class -> first OAM descriptor. Variants select different sprite cells.
def descriptor(code):
    typ,variant=divmod(code,65536)
    if typ==12:
        return (0xf09e8,0xf0148,0xf04e8,0xefde8,0xf0508,0xf0168,
                0xf0188,0xf01a8,0xf0d48,0xf0dc8,0xf0e08,0xf0448)[variant]
    addr={1:0xf06a8,3:0xf0128,6:0xf03c8,8:0xf04a8,10:0xf02c8,11:0xf0408,
          128:0xeffc8,129:0xefee8,130:0xeff08,132:0xf0048,134:0xeff88,
          135:0xf0528,138:0xf0588,141:0xf07a8,142:0xf01c8,143:0xf08e8,
          146:0xf0668,151:0xf0a08,152:0xf0aa8,156:0xf0c08,160:0xf0e28,
          161:0xf0e68,162:0xf0ee8,163:0xf0fe8}[typ]
    return addr+(variant*32 if typ in [1,6,10,11,152] else 0)

def sprite(desc,tiles,pal):
    ptr=desc if desc==0x7c540 else u(desc)-0x8000000
    pieces=[]
    for j in range(h(ptr)):
        a,b,c=struct.unpack_from('<HHH',r,ptr+2+6*j)
        side=1<<(b>>14)
        w,hgt=side,side
        if a>>14:
            w,hgt=[(2,1),(4,1),(4,2),(8,4)][b>>14]
            if a>>14==2:w,hgt=hgt,w
        start=c&1023
        pix=tiles[start:start+w*hgt].reshape(hgt,w,8,8).transpose(0,2,1,3).reshape(hgt*8,w*8)
        if b&4096:pix=pix[:,::-1]
        if b&8192:pix=pix[::-1]
        rgba=np.dstack((pal[(c>>12)*16+pix],(pix!=0).astype('u1')*255))
        pieces.append(((b+256)%512-256,(a+128)%256-128,Image.fromarray(rgba)))
    left=min(x for x,y,img in pieces)
    top=min(y for x,y,img in pieces)
    result=Image.new("RGBA",(max(x+img.width-left for x,y,img in pieces),max(y+img.height-top for x,y,img in pieces)))
    for x,y,img in reversed(pieces):result.alpha_composite(img,(x-left,y-top))
    return result.crop(result.getbbox())

def props(i):
    c=base(i)
    src=base(i+struct.unpack_from('b',r,c+236)[0])
    off=src+u(src+228)
    data=split(off,2,4096) if r[src+3]&4 else decode(off,8192)
    raw=np.frombuffer(bytes(data)+r[0x66f0c:0x6af0c],'u1')
    tiles=np.stack((raw&15,raw>>4),axis=1).reshape(-1,8,8)
    pal=colors(r[c+u(c+232):c+u(c+232)+96]+r[0x66e4c:0x66eec])
    # Keep consecutive animation cells together. The volcano skips a descriptor,
    # and the tent rider has a direct OAM list instead of a descriptor.
    counts={128:4,130:2,132:7,135:3,138:5,141:2,142:2,143:8,
            146:2,151:5,156:6,160:2,161:4}
    special={3:[0xf0128,0xf0ce8,0xf0d08,0xf0d28,0x7c540],
             134:[0xeff88,0xeff68],162:[0xf0ee8,0xf0f28,0xf0f48,0xf0f68,0xf0f88]}
    frames={}
    objects=[]
    cells=[]
    palettes=[pal]
    if i==19:
        for j in range(8):
            row=colors(r[0x76bca+j*10:0x76bd4+j*10])
            flash=pal.copy()
            flash[17:22]=flash[33:38]=row
            palettes.append(flash)
    for k,x,y,_ in records(c,140):
        code=objclass(i,k)
        typ,variant=divmod(code,65536)
        addr=descriptor(code)
        if addr not in frames:
            frames[addr]=len(cells)
            sequence=special.get(typ,[addr+32*j for j in range(counts.get(typ,1))])
            for palette in (palettes if typ==143 else [pal]):
                for cell in sequence:
                    img=sprite(cell,tiles,palette)
                    if max(img.size)>64:img.thumbnail((64,64),Image.Resampling.NEAREST)
                    cells.append(img)
        objects.append([(x+.5)/2,(y+.5)/2,frames[addr],typ,variant])
    assert 0<len(cells)<=80
    atlas=Image.new('RGBA',(512,64*((len(cells)+7)//8)))
    for n,img in enumerate(cells):
        atlas.paste(img,(64*(n%8)+(64-img.width)//2,64*(n//8+1)-img.height))
    return atlas,objects

def panel_atlas(classic,template):
    # The SNES floor contains the active face, the atlas contains used faces.
    def image(key):
        return Image.open(io.BytesIO(base64.b64decode(classic['images'][key]))).convert('RGB')
    atlas=Image.new('RGB',(128,16))
    atlas.paste(image(template['panelArt']))
    x,y,_=next(drop for drop in template['drops'] if drop[2])
    face=image(template['ground']).crop(((x-1)*8,(y-1)*8,(x+1)*8,(y+1)*8))
    # SNES atlas order: north, south, west, east. Only rotate by full quarter turns.
    turns=[0,2,1,3]
    for style,angle in enumerate(turns):
        atlas.paste(face.rotate(90*(angle-turns[template['panelStyles'][0]])),(64+style*16,0))
    return png(np.asarray(atlas))

def panel_styles(drops,points):
    # Keep neighbouring panels in a row facing the same approach.
    result=[]
    last=None
    for x,y,box in drops:
        if not box:continue
        pos=np.array([x-64,y-64])*3.2
        if last is None or np.linalg.norm(pos-last)>12:
            j=min(range(len(points)),key=lambda k:np.sum((pos-points[k])**2))
            dx,dy=np.array(points[(j+1)%len(points)])-points[j-1]
            style=(2 if dx<0 else 3) if abs(dx)>abs(dy) else (0 if dy<0 else 1)
        result.append(style)
        last=pos
    return result

def cup_icons():
    # EU course selector, OBJ tiles 0x1e0..0x22f. The Extra cups reuse
    # the same OAM cells with a separate set of five gold palettes.
    raw=np.frombuffer(decode(0xb7720,3072),'u1')
    tiles=np.stack((raw&15,raw>>4),axis=1).reshape(-1,8,8)
    strip=Image.new('RGBA',(160,64))
    for j,addr in enumerate((0xb75c0,0xbb5a0)):
        for i in range(5):
            cell=u(0xd94fc+i*20)-0x8000000
            obj=h(cell+6)
            first=(obj&1023)-0x1e0
            start=addr+32*((obj>>12)-8)
            pal=colors(r[start:start+32])
            pix=tiles[first:first+16].reshape(4,4,8,8).transpose(0,2,1,3).reshape(32,32)
            strip.paste(Image.fromarray(np.dstack((pal[pix],(pix!=0).astype('u1')*255))),(i*32,j*32))
    return strip

def create():
    from kart95_gba_music import soundtrack
    folder=Path(__file__).resolve().parents[1]/'app/kart95-packs'
    classic=json.loads((folder/'classic.kart95').read_bytes())
    images={}
    pack=dict(format=1,id="super-circuit",name="Super Circuit",version="gba-eu-1",cups=[],images=images)
    # Each course definition contains its own MP2K song number.
    songs={i:u(d(i)+0x18) for i,_,_ in courses}
    pack['audio']=soundtrack(r,set(songs.values()),classic['audio'])
    templates={t['theme']:t for cup in classic['cups'] if not cup.get('arena') for t in cup['tracks']}
    for j,(i,name,theme) in enumerate(courses):
        if j%4==0:
            label=("Extra " if j>=20 else "")+cups[(j//4)%5]+" Cup" if j<40 else "Battle Courses"
            pack["cups"].append(dict(name=label,tracks=[],arena=j>=40))
        c=base(i)
        native=r[c+4]
        floor,m=ground(i)
        # Keep seam jumps (0x1e) and destructible borders (0x82).
        points,finish=route(i)
        drops=[[x/native,y/native,int(field==148)] for field in [148,144] for _,x,y,_ in records(c,field)]
        bg=sky(i)
        # Match the SNES renderer's horizon at row 108.
        bottom=[144,112,112,112,112,112,112,112,112,112,112,112,112,112,112,112,132,112,112,112][u(d(i)+4)]
        band=bg[bottom-108:bottom].copy()
        if u(d(i)+4)==4:band[104:]=band[103]
        backdrop=np.tile(np.vstack((band,np.repeat(band[-1:],12,axis=0))),(1,2,1))
        color=lambda p:'#'+bytes(p).hex()
        key='gba-'+str(i)
        images[key]=png(floor)
        images['sky-'+key]=png(backdrop)
        template=templates[theme]
        t={k:v for k,v in template.items() if k.endswith('Art') and k not in ('panelArt','blockArt','fishArt','obstacleArt','lavaArt') or k in ('drivers','lakitu','turns','sprites')}
        for v in t.values():images[v]=classic['images'][v]
        panel='gba-panels-'+str(theme)
        if panel not in images:images[panel]=panel_atlas(classic,template)
        t.update(panelArt=panel,panelStyles=panel_styles(drops,points))
        t.update(id=key,name=name,ground=key,background='sky-'+key,theme=theme,music='gba-'+str(songs[i]),
                 points=points,finish=finish,sky=[color(band[k,0]) for k in (0,40,90)],
                 grid=grid(i,m),resolution=native,terrain=terrain(m),drops=drops,obstacles=[],objectType=0)
        if native==2:
            atlas,t['props']=props(i)
            t['propArt']='props-'+key
            t['propRows']=atlas.height//64
            images[t['propArt']]=png(np.asarray(atlas))
        pack["cups"][-1]["tracks"].append(t)
    cup_icons().save(folder.parent/'public/kart95/cups-super-circuit.png')
    from kart95_gba_surfaces import surfaces
    surfaces(r,pack)
    from kart95_gba_effects import floor_effects
    floor_effects(r,pack,colors,png)
    (folder/'super-circuit.kart95').write_text(json.dumps(pack,separators=(',',':')),encoding='utf-8')

if __name__=='__main__':
    with zipfile.ZipFile(sys.argv[1]) as archive:
        entry,=[f for f in archive.infolist() if f.filename.lower().endswith('.gba') and f.file_size==4194304]
        r=archive.read(entry)
    if r[160:176]!=b'MARIO KART\x00\x00AMKP':raise ValueError("Expected European Super Circuit")
    if len(sys.argv)>2 and sys.argv[2]=='--original-colors':
        correction=None
    else:
        path=Path(sys.argv[2]) if len(sys.argv)>2 else Path(sys.argv[1]).with_name('Color Correction.zip')
        correction=color_restore(path)
    create()
