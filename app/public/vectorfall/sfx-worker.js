import {lengths,synthesize} from './sfx.js'

// Keep sample preparation off the render thread, including on handhelds.
for(const kind of Object.keys(lengths)){
  const pcm=synthesize(kind)
  self.postMessage({kind,pcm},pcm.map(channel=>channel.buffer))
}
self.close()
