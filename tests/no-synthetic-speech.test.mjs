import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,relative} from 'node:path'

test('all games and shared browser components avoid speech synthesis',()=>{
  const root=fileURLToPath(new URL('../app/',import.meta.url))
  const forbidden=/\b(?:speechSynthesis(?:Utterance)?|textToSpeech|responsiveVoice|meSpeak|SpeechSynthesizer)\b/i
  const violations=[]
  function inspect(folder){
    for(const entry of readdirSync(folder,{withFileTypes:true})){
      const path=join(folder,entry.name)
      if(entry.isDirectory())inspect(path)
      else if(/\.(?:[cm]?js|ts|html)$/i.test(entry.name)&&forbidden.test(readFileSync(path,'utf8')))
        violations.push(relative(root,path))
    }
  }
  for(const name of ['public','games'])inspect(join(root,name))
  assert.deepEqual(violations,[])
})
