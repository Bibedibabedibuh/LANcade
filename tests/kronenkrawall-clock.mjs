// Time travel for the loopback browser test only. Production provides no clock command.
import {mock} from 'node:test'
import {createGame} from '../app/games/kronenkrawall/index.mjs'

let offset=0
process.on('message',m=>{
 if(m==='advance-round')offset+=600000
 if(m==='advance-age')offset+=18000
 if(m==='before-wave')offset+=23000
})
mock.module('../app/games/kronenkrawall/index.mjs',{exports:{
 createGame:options=>createGame({...options,clock:()=>performance.now()+offset})
}})
