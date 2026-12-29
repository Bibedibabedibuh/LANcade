const {test}=require('node:test')
const assert=require('node:assert/strict')
const {startServer}=require('../tests/kickring-server.cjs')

test('startup error is separate from application timeouts',async()=>{
 const missing=startServer('out/kickring-no-such-server.exe')
 try{await assert.rejects(missing.ready,/Kickring startup .*ENOENT/)}
 finally{await missing.close()}
})
test('startup deadline terminates the child even without a browser',async()=>{
 const late=startServer(null,{timeout:1})
 try{await assert.rejects(late.ready,/Kickring startup .*timeout/)}
 finally{await late.close()}
})
test('never run the Node test discovery command in place of LANcade',()=>{
 assert.throws(()=>startServer(process.execPath),/LANcade executable/)
})
