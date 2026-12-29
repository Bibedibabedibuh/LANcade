// Browser fixture launched as an IPC child by rtminigolf-browser.cjs.
// Redirect only the server's import. Production and packaged servers have
// neither a time-control endpoint nor a dependency on this module.
import {registerHooks} from 'node:module'
import {golfClock} from './rtminigolf-clock.mjs'

if(!process.send||!process.argv.includes('--test'))throw Error('Requires the golf test runner')
const clock=golfClock()
export const createGame=clock.room
process.on('message',ms=>process.send(clock.advance(ms)))
const server=new URL('../app/server.mjs',import.meta.url).href
registerHooks({
  resolve(specifier,context,next){
    if(context.parentURL===server&&specifier==='./games/rtminigolf/index.mjs')
      return {url:import.meta.url,shortCircuit:true}
    return next(specifier,context)
  }
})
// Allow this module to finish evaluation before server.mjs imports it.
import(server)
