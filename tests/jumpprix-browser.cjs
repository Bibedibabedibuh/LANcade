// Run against the dev server or a packed LANcade runtime.
// Each test owns a fresh local server and isolated browser profiles.
const {spawnSync}=require('node:child_process')
const path=require('node:path')
const [mode='all',exe='dev']=process.argv.slice(2)
const cases=['world','zone','wasmwin','series']
if(mode!=='all'&&!cases.includes(mode))throw Error('Use all, '+cases.join(', '))
for(const scenario of mode==='all'?cases:[mode]){
  const test=path.join(__dirname,'jumpprix-phase1/world.cjs')
  const result=spawnSync(process.execPath,[test,exe,scenario],{stdio:'inherit',windowsHide:true})
  if(result.error)throw result.error
  if(result.status!==0)process.exit(result.status??1)
}
