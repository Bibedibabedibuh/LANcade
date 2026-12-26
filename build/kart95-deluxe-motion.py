# Capture native actor slots after the green signal, using Deluxe US saves
# from the track importer. The resulting dumps stay in the local build tree.
from pathlib import Path
import subprocess
rom=subprocess.check_output(['node','--input-type=module','-e',"""import {sources} from './build/kart95-import.mjs'
process.stdout.write(sources(...process.argv.slice(1),true)[1])""",*__import__('sys').argv[1:3]])
script=Path('build/kart95-snes.py').read_text(encoding='utf8').splitlines()
exec('\n'.join(script[:7])+'\ndiagnostic=False\n'+'\n'.join(script[132:222])+'\n'+'\n'.join(script[291:293]))
for i in [26,33,27,38,40,30,44,41,48]:
    restore(Path(f'out/dx/{i}.s').read_bytes())
    run(336)
    start=0x1800 if i in (27,38,40) else 0x1840
    with open(f'out/dx/{i}.motion','wb') as stream:
        for tick in range(36000):
            run(1)
            for b in range(start,start+512,128):
                stream.write(bytes(ram[b+23:b+26])+bytes(ram[b+27:b+30])+bytes(ram[b+31:b+33]))
    print(i,flush=True)
done()
