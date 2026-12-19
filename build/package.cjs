const fs = require('node:fs'), path=require('node:path'), cp=require('node:child_process');
const root=path.resolve(__dirname,'..'), app=path.join(root,'app');
const output=path.resolve(process.argv[2]||'LANcade.exe');
const temp=fs.mkdtempSync(path.join(__dirname,'pack-'));
const assets={'windows/PartyWifi.exe':path.join(root,'windows','PartyWifi.exe'),
              'jetoni/JetoniEngine.exe':path.join(root,'jetoni','JetoniEngine.exe')};
for(const name of fs.readdirSync(app,{recursive:true})){
  const file=path.resolve(app,name);
  if(!fs.statSync(file).isFile())continue;
  const key=name.replaceAll('\\','/');
  if(key.startsWith('node_modules/')&&!key.startsWith('node_modules/ws/'))continue;
  assets[key]=file;
}
const config={main:path.join(__dirname,'main.cjs'),output,disableExperimentalSEAWarning:true,assets};
const json=path.resolve(temp,'sea.json');
fs.writeFileSync(json,JSON.stringify(config));
try {
  cp.execFileSync(process.execPath,['--build-sea='+json],{stdio:'inherit'});
}finally{
  fs.unlinkSync(json);
  fs.rmdirSync(temp);
}
