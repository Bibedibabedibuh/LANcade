const fs = require('node:fs'), path=require('node:path'), cp=require('node:child_process');
const root=path.resolve(__dirname,'..'), app=path.join(root,'app');
const output=path.resolve(process.argv[2]||'LANcade.exe');
const temp=fs.mkdtempSync(path.join(__dirname,'pack-'));
const assets={'windows/PartyWifi.exe':path.join(root,'windows','PartyWifi.exe'),
              'jetoni/JetoniEngine.exe':path.join(root,'jetoni','JetoniEngine.exe')};
const desktop=path.join(__dirname,'desktop');
const wasm=path.join(root,'out/jumpprix/wasm/world.wasm');
const notices=[];
if(fs.existsSync(wasm)){
  const src=path.join(root,'out/jumpprix/phase1/source');
  const engine=path.join(src,'snesrecomp-af3c34538dcd59c0c690fac1a7f97945c1d7915a');
  const game=path.join(src,'SuperMarioWorldRecomp-0.15.17');
  notices.push('Jump Mania · SuperMarioWorldRecomp v0.15.17 · https://github.com/mstan/SuperMarioWorldRecomp',
    fs.readFileSync(path.join(game,'LICENSE'),'utf8'),
    'snesrecomp · https://github.com/RetroPortingToolKit/snesrecomp',
    fs.readFileSync(path.join(engine,'LICENSE'),'utf8'),
    fs.readFileSync(path.join(engine,'THIRD_PARTY_ATTRIBUTION.md'),'utf8'));
  assets['jumpprix/world.wasm']=wasm;
}
assets['windows/DashboardKey.exe']=path.join(desktop,'DashboardKey.exe');
assets['updater/LANcadeUpdate.exe']=path.join(desktop,'LANcadeUpdate.exe');
for(const name of ['LANcadeHost.exe','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll'])
  assets['desktop/'+name]=path.join(desktop,name);
function* bundleFiles(dir){
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
    const file=path.join(dir,entry.name);
    if(entry.isSymbolicLink())throw Error('Keine Dateiverknüpfungen im Paket: '+file);
    if(entry.isDirectory())yield* bundleFiles(file);
    else if(entry.isFile())yield path.relative(app,file);
  }
}
for(const name of bundleFiles(app)){
  const file=path.resolve(app,name);
  const key=name.replaceAll('\\','/');
  if(key.startsWith('node_modules/')&&!key.startsWith('node_modules/ws/'))continue;
  // Include the standalone race for installations without a local world.
  assets[key]=file;
}
const {bundlePacks,unpackPacks}=require('../app/games/kart95/bundle.mjs');
const packs=new Map();
for(const key of Object.keys(assets))if(key.startsWith('kart95-packs/')&&key.endsWith('.kart95')){
  packs.set(path.basename(key),fs.readFileSync(assets[key]));
  delete assets[key];
}
const packed=bundlePacks(packs);
const restored=unpackPacks(packed);
for(const [name,bytes] of packs){
  require('node:assert/strict').deepEqual(JSON.parse(restored.get(name)),JSON.parse(bytes));
}
const bundle=path.join(temp,'tracks.br');
fs.writeFileSync(bundle,packed);
assets['tracks.br']=bundle;
const licences=path.join(temp,'lizenzen.txt');
fs.writeFileSync(licences,[fs.readFileSync(assets['public/lizenzen.txt'],'utf8'),'Microsoft WebView2 SDK',
  ...notices,
  ...['LICENSE.txt','NOTICE.txt'].map(name=>fs.readFileSync(path.join(desktop,name),'utf8'))].join('\n\n'));
assets['public/lizenzen.txt']=licences;
const config={main:path.join(__dirname,'main.cjs'),output,disableExperimentalSEAWarning:true,assets};
const json=path.resolve(temp,'sea.json');
fs.writeFileSync(json,JSON.stringify(config));
// Updating the Windows resources after SEA generation duplicates the entire
// asset section. Brand a disposable runtime before adding the game data.
const runtime=path.join(temp,'node.exe');
try {
  fs.copyFileSync(process.execPath,runtime);
  cp.execFileSync(path.join(__dirname,'Brand.exe'),[runtime],{stdio:'inherit',windowsHide:true});
  cp.execFileSync(runtime,['--build-sea='+json],{stdio:'inherit',windowsHide:true});
}finally{
  if(fs.existsSync(runtime))fs.unlinkSync(runtime);
  fs.unlinkSync(bundle);
  fs.unlinkSync(licences);
  fs.unlinkSync(json);
  fs.rmdirSync(temp);
}
