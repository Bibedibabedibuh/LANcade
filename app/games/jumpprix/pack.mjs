import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {inflateSync} from 'node:zlib'
import {getAsset,isSea} from 'node:sea'

// Private server assets. Browser clients receive their own initialized
// checkpoint after joining a game, never a public file URL.
export function loadPack(read=name=>isSea()
  ?Buffer.from(getAsset('jumpprix-pack/'+name))
  :readFileSync(new URL('../../jumpprix-pack/'+name,import.meta.url))){
  const manifest=JSON.parse(read('manifest.json'))
  function unpack(name){
    const data=read(name)
    const {sha256,length}=manifest[name]
    if(createHash('sha256').update(data).digest('hex')!==sha256)
      throw Error('Jump Mania: beschädigte Ressource '+name)
    const result=inflateSync(data,{maxOutputLength:length})
    if(result.length!==length)throw Error('Jump Mania: falsche Größe '+name)
    return result
  }
  return {code:unpack('world.deflate'),snapshot:unpack('start.deflate')}
}
