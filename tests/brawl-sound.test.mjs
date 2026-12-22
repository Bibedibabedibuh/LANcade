import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const script=readFileSync(new URL('../app/public/brawl-audio.js',import.meta.url),'utf8')

// Capture the actual mono samples fed to Web Audio without a speaker or a DOM.
function rig(){
  let ctx,seed=713
  const voices=[],document={addEventListener(){}}
  const MathCopy=Object.create(Math)
  MathCopy.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)
  class AudioContext {
    constructor(){ctx=this;this.state='running';this.currentTime=0}
    createGain(){return {gain:{setTargetAtTime(v){this.value=v}},connect(to){return to}}}
    createBuffer(channels,length,rate){
      assert.equal(channels,1)
      const pcm=new Float32Array(length)
      return {duration:length/rate,getChannelData:()=>pcm}
    }
    createBufferSource(){
      return {playbackRate:{},connect(to){this.level=to.gain.value;return to},disconnect(){},
        start(){voices.push(this)},stop(){this.onended()}}
    }
  }
  const window={AudioContext,addEventListener(){}}
  new Function('window','document','Math',script)(window,document,MathCopy)
  const audio=window.BrawlAudio
  audio.setMusic(false)
  return {audio,voices,document,next(){ctx.currentTime+=3}}
}

test('Lobby emotes have varied takes, audible levels and clean buffer edges',()=>{
  const {audio,voices,next}=rig()
  audio.unlock()
  for(const [name,count,min,max] of [
    ['burp',4,.5,.9],['fart',4,.45,.8],['megaFart',3,1.5,1.9],
    ['beer',3,.6,.9],['pizza',3,.4,.5],['push',3,.2,.3],
  ]){
    const takes=new Set()
    let last
    for(let i=0;i<32;i++){
      audio.play(name)
      const voice=voices.at(-1),clip=voice.buffer
      assert.notEqual(clip,last,name+' varied')
      assert.ok(clip.duration>=min&&clip.duration<=max,name+' duration')
      if(!takes.has(clip)){
        const samples=clip.getChannelData(0)
        let peak=0,sum=0,dc=0
        for(const v of samples){
          sum+=v*v;peak=Math.max(peak,Math.abs(v));dc+=v
        }
        const rms=Math.sqrt(sum/samples.length)
        assert.ok(rms>.055&&rms<.62,name+' rms '+rms)
        assert.ok(peak>.25&&peak<=.95,name+' peak '+peak)
        assert.ok(Math.abs(dc/samples.length)<.04,name+' DC offset')
        assert.equal(Math.abs(samples[0]),0)
        assert.equal(Math.abs(samples.at(-1)),0)
        takes.add(clip)
      }
      last=clip
      voice.stop()
      next()
    }
    assert.equal(takes.size,count,name+' cached variants')
  }
})

test('Lobby emotes respect user unlock, mute, background and simultaneous voice limits',()=>{
  const {audio,voices,document}=rig()
  audio.play('beer')
  assert.equal(voices.length,0)
  audio.unlock()
  document.hidden=true
  audio.play('beer')
  assert.equal(voices.length,0)
  document.hidden=false
  for(const name of ['beer','beer','burp','fart','push','hit','megaFart'])audio.play(name)
  assert.equal(voices.length,5)
  assert.ok(voices.slice(0,4).every(v=>v.level===.15))
  assert.equal(voices.at(-1).level,1.65)
  const maximum=voices.reduce((sum,v)=>{
    const peak=v.buffer.getChannelData(0).reduce((max,x)=>Math.max(max,Math.abs(x)),0)
    return sum+peak*v.level*(v.level>1?voices[0].level:1)
  },0)
  assert.ok(maximum<1,'effects mix has headroom even at coincident peaks')
  audio.mute(true)
  audio.play('jump')
  assert.equal(voices.length,5)
  audio.mute(false)
  audio.play('jump')
  assert.equal(voices.length,6)
})
