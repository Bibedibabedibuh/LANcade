import test from 'node:test'
import assert from 'node:assert/strict'
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'

test('Retro Mix and motor exports need only the reviewed masters',t=>{
  const root=mkdtempSync(join(tmpdir(),'Turbo Rally export-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const art='resources/turbo-rally/'
  const pages=Array.from({length:8},(_,i)=>'art/'+i+'.trb')
  // Deliberately omit the extraction, reference renderer, app, and browser modules.
  for(const name of ['tools/funtracks/masters.mjs','tools/funtracks/bake.mjs','tools/funtracks/motor-curves.mjs',
    ...[...pages,'motors.json','sha256.json'].map(n=>art+n)]){
    mkdirSync(dirname(join(root,name)),{recursive:true})
    copyFileSync(fileURLToPath(new URL('../'+name,import.meta.url)),join(root,name))
  }
  const run=(tool,...args)=>execFileSync(process.execPath,['tools/funtracks/'+tool+'.mjs',...args],
    {cwd:root,windowsHide:true,stdio:'pipe'})
  const read=name=>readFileSync(join(root,name))
  run('bake','base')
  // The optional lettering pass must not accumulate grain or glow on re-export.
  copyFileSync(fileURLToPath(new URL('../tools/funtracks/signs.mjs',import.meta.url)),join(root,'tools/funtracks/signs.mjs'))
  run('bake','posters','--signs')
  run('motor-curves','base')
  assert.ok(read('base/motors.json').equals(read(art+'motors.json')))
  run('bake','layers','--unpack')
  assert.throws(()=>run('bake','layers','--unpack'),/leeren Ordner/)
  const files=readdirSync(join(root,'layers'))
  assert.equal(files.length,352)
  run('bake','roundtrip','--from','layers')
  for(const [i,page] of pages.entries()){
    for(const dir of ['base','roundtrip','posters'])assert.ok(read(dir+'/'+i+'.trb').equals(read(art+page)),page)
  }

  const name='layers/7-256.rgba'
  const pixels=read(name)
  pixels[0]^=1
  writeFileSync(join(root,name),pixels)
  run('bake','edited','--from','layers')
  for(const [i,page] of pages.entries()){
    const src=read(art+page),dest=read('edited/'+i+'.trb')
    assert.ok(src.subarray(0,1024).equals(dest.subarray(0,1024)))
    if(i!==7)assert.ok(src.equals(dest))
    else{
      assert.ok(!src.equals(dest))
      let offset=1024
      while(offset<dest.length){
        const id=dest.readUInt32LE(offset),size=dest.readUInt32LE(offset+8)
        const page=inflateSync(dest.subarray(offset+12,offset+12+size))
        assert.ok(page.equals(read('layers/7-'+id+'.rgba')))
        offset+=12+Math.ceil(size/4)*4
      }
      assert.equal(offset,dest.length)
    }
  }
  writeFileSync(join(root,name),pixels.subarray(1))
  assert.throws(()=>run('bake','bad-size','--from','layers'),/7-256.rgba/)
  copyFileSync(join(root,'edited/7.trb'),join(root,art+pages[7]))
  assert.throws(()=>run('bake','invalid'),/Prüfsumme/)
  assert.throws(()=>run('motor-curves',art),/außerhalb/)
})
