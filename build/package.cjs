const fs = require('node:fs'), path=require('node:path'), cp=require('node:child_process');
const root=path.resolve(__dirname,'..'), app=path.join(root,'app');
const output=path.resolve(process.argv[2]||'LANcade.exe');
const temp=fs.mkdtempSync(path.join(__dirname,'pack-'));
const assets={'jetoni/JetoniEngine.exe':path.join(root,'jetoni','JetoniEngine.exe')};
require('./check-audio.cjs')(app);
const rally=require('./turbo-rally.cjs').verifyPack();
for(const [name,file] of rally.files)assets['funtracks/'+name]=file;
assets['funtracks/windows-x64/fun_tracks_recomp.exe']=rally.windows;
const desktop=path.join(__dirname,'desktop');
const notices=[rally.notices,require('./check-jumpmania.cjs')(app)];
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
// Existing Windows updaters accept at most 512 MiB after extraction.
async function encodePublic(){
  const sharp=require('sharp');
  const {brotliCompressSync,constants}=require('node:zlib');
  const codecs={}, generated=[];
  for(const [key,file] of Object.entries(assets)){
    if(!key.startsWith('public/') || !/\.(png|js|css|wav|html|ttf)$/.test(key))continue;
    const png=key.endsWith('.png');
    const size=fs.statSync(file).size;
    if(size<(png?80000:1024))continue;
    const source=fs.readFileSync(file);
    const bytes=png?await sharp(source).webp({lossless:true,effort:2}).toBuffer():
      brotliCompressSync(source,{params:{[constants.BROTLI_PARAM_QUALITY]:5}});
    if(bytes.length>=size)continue;
    const encoded=path.join(temp,'asset-'+generated.length);
    fs.writeFileSync(encoded,bytes);
    generated.push(encoded);
    assets[key]=encoded;
    codecs[key.slice(7)]=png?'webp':'br';
  }
  const manifest=path.join(temp,'codecs.json');
  fs.writeFileSync(manifest,JSON.stringify(codecs));
  assets['codecs.json']=manifest;
  return [...generated,manifest];
}
async function packageDesktop(){
const generated=await encodePublic();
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
  for(const file of generated)fs.unlinkSync(file);
  fs.rmdirSync(temp);
}
}
packageDesktop().catch(error=>{console.error(error);process.exitCode=1});
