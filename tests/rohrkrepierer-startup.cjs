// node tests/rohrkrepierer-startup.cjs [runtime/LANcade.exe] [pairs]
// A cold room starts a new server process. A warm room reuses that process and
// the party connection, but creates a fresh game and a new game WebSocket.
const {spawnSync}=require('node:child_process')
const path=require('node:path')
const fs=require('node:fs')
const binary=process.argv[2]
const pairs=Number(process.argv[3]??10)
if(!Number.isSafeInteger(pairs)||pairs<1)throw Error('Anzahl der Startpaare muss positiv und ganzzahlig sein')
const dir=path.resolve(__dirname,'../out/rk-tests')
fs.mkdirSync(dir,{recursive:true})
const file=path.join(dir,'startup-'+Date.now()+'.jsonl')
const rows=[]
console.log(file)
for(let pair=1;pair<=pairs;pair++){
  const args=[path.join(__dirname,'rohrkrepierer-lan.cjs'),'--pair']
  if(binary)args.push(path.resolve(binary))
  const result=spawnSync(process.execPath,args,{cwd:path.resolve(__dirname,'..'),windowsHide:true,encoding:'utf8'})
  const records=(result.stdout||'').split(/\r?\n/).filter(s=>s.startsWith('START ')).map(s=>JSON.parse(s.slice(6)))
  for(const kind of ['cold','warm']){
    const record=records.find(r=>r.kind===kind)
    const row={pair,kind,server:binary?'exe':'node',...record}
    if(!record){
      row.ok=false
      row.phase=kind==='warm'&&!records.some(r=>r.ok)?'blocked':'testProcess'
    }
    if(row.ok){
      const {ms}=row
      const milestones=kind==='cold'?['process','url','partySocket']:[]
      milestones.push('gameSocket','firstState','startRequest','firstFrame','firstTick','allLive')
      const invalid=milestones.find((key,i)=>!Number.isFinite(ms[key])||i&&ms[key]<ms[milestones[i-1]])
      if(invalid){row.ok=false;row.phase=invalid}
    }
    rows.push(row)
    fs.appendFileSync(file,JSON.stringify(row)+'\n')
    console.log(pair,kind,row.ok?row.ms.firstTick+' ms':'Fehler in '+row.phase)
  }
  if(result.status!==0){
    process.exitCode=1
    console.error(result.error?.message||result.stderr)
  }
}
for(const kind of ['cold','warm']){
  const starts=rows.filter(row=>row.kind===kind&&row.ok)
  if(starts.length!==pairs)process.exitCode=1
  console.log(kind,starts.length+'/'+pairs)
  if(!starts.length)continue
  for(const key of Object.keys(starts[0].ms)){
    const values=starts.map(row=>row.ms[key]).sort((a,b)=>a-b)
    const median=(values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2
    console.log(' ',key,'Median',median,'ms, p95',values[Math.ceil(.95*values.length)-1],'ms')
  }
}
