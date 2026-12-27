const fs = require('node:fs')
process.chdir(__dirname)
function failed(error) {
  fs.writeFileSync('failed', String(error.stack || error))
  process.exitCode = 1
}
process.on('uncaughtException', failed)
import('./server.mjs').catch(failed)
