import http from 'node:http';
import { isIPv4 } from 'node:net';
import { networkInterfaces } from 'node:os';
import { advertise, findHosts } from './lan-discovery.mjs';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync, renameSync } from 'node:fs';
import { isSea, getAsset, getAssetKeys } from 'node:sea';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unpackPacks } from './games/kart95/bundle.mjs';
import { installPacks } from './games/kart95/packs.mjs';
import { WebSocketServer } from 'ws';
import { hostingConfig,publicIPv4 } from './hosting.mjs';
import { httpsGateway } from './https-gateway.mjs';
import { Brawl } from './brawl.mjs';
import { gameRatings } from './game-ratings.mjs';
import { createViewBroadcast } from './view-broadcast.mjs';
import { television } from './tv.mjs';
import { createGame as chaosconquer } from './games/chaosconquer/index.mjs';
import { createGame as kronenkrawall } from './games/kronenkrawall/index.mjs';
import { createGame as vectorfall } from './games/vectorfall/index.mjs';
import { createGame as kickring } from './games/kickring/index.mjs';
import { createGame as dagebaem } from './games/dagebaem/index.mjs';
import { createGame as jetoni } from './games/jetoni/index.mjs';
import { createGame as rohrkrepierer } from './games/rohrkrepierer/index.mjs';
import { createGame as rtminigolf } from './games/rtminigolf/index.mjs';
import { createGame as galopp } from './games/galopp/index.mjs';
import { createGame as jumpprix } from './games/jumpprix/index.mjs';
import { localWorld } from './games/jumpprix/snes.mjs';
import { createGame as kart95 } from './games/kart95/index.mjs';
import { createGame as cableclash } from './games/cableclash/index.mjs';
import { createGame as tauziehen } from './games/tauziehen/index.mjs';
import { createGame as hoehenrausch } from './games/hoehenrausch/index.mjs';
import { createGame as funtracks } from './games/funtracks/index.mjs';
import { raceAsset, available as funTracksAvailable } from './games/funtracks/engine.mjs';
import { createGame as motocross } from './games/motocross/index.mjs';
import { createGame as jetpackjumble } from './games/jetpackjumble/index.mjs';
import { createGame as toyboxtnt } from './games/toyboxtnt/index.mjs';
import { createGame as triggerfriends } from './games/triggerfriends/index.mjs';
import { createGame as aimgott } from './games/aimgott/index.mjs';
import { createGame as galaxy } from './games/galaxy/index.mjs';
import { createGame as panic } from './games/panic/index.mjs';
import { createGame as bugbusters } from './games/bugbusters/index.mjs';
import { createGame as brickstorm } from './games/brickstorm/index.mjs';
import { createGame as castle } from './games/castle/index.mjs';
import { PartySeries } from './series.mjs';
import { sessionFinalMs } from './public/reveal.js';
import { createReadiness } from './readiness.mjs';
import { portrait, servePortrait, uniqueName } from './profile.mjs';
import { Dashboard, profileColor } from './dashboard.mjs';
import { dashboardStore } from './dashboard-store.mjs';
import { launchDesktop } from './desktop.mjs';
import { updateGate } from './update.mjs';
import { createAdminDebug } from './admin-debug.mjs';

const games = new Map(Object.entries({kickring,dagebaem,jetoni,galopp,aimgott,galaxy,panic,brickstorm,toyboxtnt}));
games.set('kronenkrawall',kronenkrawall);
games.set('vectorfall',vectorfall);
games.set('bugbusters',bugbusters);
games.set('hoehenrausch',hoehenrausch);
games.set('motocross',motocross);
if(funTracksAvailable)games.set('funtracks',funtracks);
games.set('jetpackjumble',jetpackjumble);
games.set('cableclash',cableclash);
games.set('tauziehen',tauziehen);
games.set('jumpprix',jumpprix);
games.set('kart95',kart95);
games.set('rohrkrepierer',rohrkrepierer);
games.set('rtminigolf',rtminigolf);
games.set('triggerfriends',triggerfriends);
// The WebView always uses authenticated loopback. LAN hosting adds a separate
// guest listener bound to the private address selected by the Android service.
const handheld = !isSea() && process.argv.includes('--handheld');
const localKey = handheld && randomBytes(32).toString('hex');
const handheldLan = handheld && process.env.LANCADE_HANDHELD_ADDRESS;
if(handheldLan && (!isIPv4(handheldLan) || !privateIp(handheldLan) || /^(127\.|169\.254\.)/.test(handheldLan)))
  throw Error('Ungültige LAN-Adresse');
const seriesGames = new Map(games);
games.set('castle',castle);
games.set('chaosconquer',chaosconquer);
// Accept pre-rename clients at the boundary. Rooms, plans and reports share one ID.
const renamedGames=new Map([['kabelsalat','cableclash'],['duesenchaos','jetpackjumble'],['bombenstimmung','toyboxtnt']]);
const gameId=id=>renamedGames.get(id)??id;
const options = new Set(process.argv.slice(2));
const version = JSON.parse(isSea() ? getAsset('package.json','utf8') :
    readFileSync(new URL('./package.json',import.meta.url),'utf8')).version;
const signature = 'LANcade-'+version;
const test = handheld || options.has('--test');
const ratings=gameRatings(!test&&process.env.LOCALAPPDATA?join(process.env.LOCALAPPDATA,'LANcade'):null);
const desktop = !options.has('--no-browser') && (options.has('--desktop') || (isSea() && !test));
const automatic = desktop || (!test && !options.has('--no-browser'));
let activateDesktop;
let offlineCheck=false;
const startPort = test ? 18541 : 8787;
let port = startPort, origins=[], chosen='', cookieName;
const root = new URL('./public/',import.meta.url);
const assets = new Map();
const mime = { '.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.ogg':'audio/ogg',
  '.wav':'audio/wav',
  '.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp',
  '.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon','.txt':'text/plain; charset=utf-8' };
// Build the same allowlist in development and in the EXE. Never follow
// directory junctions or symlinks from the web bundle into other folders.
function* publicFiles(folder=''){
  for(const entry of readdirSync(new URL(folder,root),{withFileTypes:true})){
    if(!/^[\w-][\w.-]*$/.test(entry.name))continue;
    const name=folder+entry.name;
    if(entry.isDirectory())yield* publicFiles(name+'/');
    else if(entry.isFile())yield name;
  }
}
import {brotliDecompressSync} from 'node:zlib';
const codecs = isSea() && getAssetKeys().includes('codecs.json') ? JSON.parse(getAsset('codecs.json','utf8')) : {};
const files = isSea() ? getAssetKeys().filter(k=>k.startsWith('public/')).map(k=>k.slice(7)) : publicFiles();
for (const name of files) {
  if(!name.split('/').every(part=>/^[\w-][\w.-]*$/.test(part)))continue;
  const type=codecs[name]==='webp'?'image/webp':mime[extname(name)];
  if (!type) continue;
  let data = isSea() ? Buffer.from(getAsset('public/'+name)) : readFileSync(new URL(name,root));
  if(codecs[name]==='br')data=brotliDecompressSync(data);
  if(handheld&&name==='index.html'){
    data=Buffer.from(data.toString().replace('<html ', '<html data-handheld="'+(handheldLan?'lan':'offline')+'" '));
  }else if(!funTracksAvailable&&name==='index.html'){
    data=Buffer.from(data.toString().replace(/<article data-game="funtracks"[\s\S]*?<\/article>/,'')
      .replace(/<button data-bind="funtracks">[^<]*<\/button>/,''));
  }
  assets.set('/'+name,{data,type,etag:'"'+createHash('sha256').update(data).digest('hex').slice(0,20)+'"'});
}

const jumpWorld=localWorld();

const kartRoot=isSea()?dirname(process.execPath):process.cwd();
const kartFolder=join(kartRoot,'kart95-packs');
const customPacks=process.env.LANCADE_KART95_PACKS || (existsSync(kartFolder)?kartFolder:null);
function bundledPacks(){
  if(!isSea())return fileURLToPath(new URL('./kart95-packs/',import.meta.url));
  const prefix='kart95-packs/';
  const packs=unpackPacks(Buffer.from(getAsset('tracks.br')));
  for(const key of getAssetKeys())if(key.startsWith(prefix))packs.set(key.slice(prefix.length),Buffer.from(getAsset(key)));
  return packs;
}
installPacks(customPacks || bundledPacks(),assets);

function privateIp(ip) {
  const [a,b]=ip.split('.').map(Number);
  return a===127 || a===10 || a===172 && b>=16 && b<32 || a===192 && b===168 || a===169 && b===254;
}
function networks() {
  if(handheld || (test && desktop))return; // A loopback-only desktop must not advertise LAN invitations.
  const list=[];
  for(const [name,addrs] of Object.entries(networkInterfaces())) {
    for(const {address,family,internal} of addrs) {
      if(internal || family!=='IPv4' || !privateIp(address))continue;
      const rank=/^169\.254/.test(address)?4:/vpn|virtual|hyper-v|vmware|vbox|veth|docker|wsl|tailscale|hamachi|zerotier|tunnel|^tun/i.test(name)?3:/wlan|wi-?fi|wireless/i.test(name)?0:/eth/i.test(name)?1:2;
      list.push({url:'http://'+address+':'+port+'/',name,rank});
    }
  }
  origins=list.sort((a,b)=>a.rank-b.rank);
  if(!origins.some(x=>x.url===chosen))chosen=origins[0]?.url||'';
}
// The integrated TLS listener and the optional loopback proxy are mutually exclusive.
let {mode:hostingMode,externalHost}=hostingConfig('lan');
let ipLookup,integrated=false,configuring=false,attempt=0,gatewayError='',probe;
let externalScope=null;
function guestScope(req){
  if(external(req))return externalScope;
  return null;
}
function external(req){
  if(!externalHost||req.headers.host!==externalHost)return false;
  if(integrated)return !!req.socket.encrypted&&gateway.active?.host===externalHost&&!forwarded(req);
  return !req.socket.encrypted&&req.socket.remoteAddress==='127.0.0.1'&&req.headers['x-forwarded-proto']==='https';
}
function forwarded(req){
  return Object.keys(req.headers).some(key=>key==='forwarded'||key.startsWith('x-forwarded-')||key==='x-real-ip');
}
function local(req) {return !req.socket.encrypted&&req.socket.remoteAddress==='127.0.0.1' && req.headers.host==='127.0.0.1:'+port && !forwarded(req)}
function permitted(req) {
  if(handheld){
    if(req.socket.localAddress==='127.0.0.1')
      return local(req) && (req.headers.cookie||'').split(/;\s*/).includes('lcOffline='+localKey);
    return !!handheldLan && req.socket.localAddress===handheldLan && !forwarded(req) &&
      privateIp(req.socket.remoteAddress||'') && !req.socket.remoteAddress.startsWith('127.') &&
      req.headers.host===handheldLan+':'+req.socket.localPort;
  }
  if(external(req))return true;
  if(req.socket.encrypted)return false;
  if(hostingMode==='internet')return local(req);
  if(forwarded(req))return false;
  const h=req.headers.host;
  if(!h || !privateIp(req.socket.remoteAddress||''))return false;
  if(h==='127.0.0.1:'+port || h==='localhost:'+port)return req.socket.remoteAddress==='127.0.0.1';
  return h===req.socket.localAddress+':'+port && origins.some(n=>n.url==='http://'+h+'/');
}

const token=()=>randomBytes(24).toString('hex');
const sessions=new Map(), rooms=new Map();
const tv=television(rooms),tvCookie='lcTV='+token();
const tvAvailable=req=>!external(req)&&hostingMode!=='internet'&&(!handheld||!!handheldLan&&!local(req));
const tvAccess=req=>tvAvailable(req)&&(req.headers.cookie||'').split(/;\s*/).includes(tvCookie);
function makeUser(host=false,scope=null){
  const u={id:randomUUID(),portraitKey:randomUUID(),name:host?'Host':'',host,avatar:sessions.size%12, key:token(), party:new Set(),playing:new Map(),gameTabs:new Map(),seen:Date.now()};
  u.scope=scope;
  sessions.set(u.key,u);
  return u;
}
const boss=makeUser(true);
if(handheld)boss.name=process.env.LANCADE_HANDHELD_NAME||'Handheld';
boss.device='host';
const users=()=>[...sessions.values()];
const dashboard=new Dashboard({
  store:test?{load(){},save(){}}:dashboardStore(),
  request:test&&!(handheldLan&&process.env.LANCADE_NATIVE_DIR)?async()=>{throw Error('Offline test')}:undefined,
  users,notify(user){
    if(user)syncProfile(user);
    for(const u of user?[user]:sessions.values())if(!u.scope)for(const ws of u.party)send(ws,dashboardState(u));
  }
});
function dashboardState(u){
  const info=dashboard.state(u);
  if(info.profile)info.profile.avatarUrl=u.picture?.path??null;
  return info;
}
const identity=({id,name,host,avatar,guestColor,guestMotif,dashboardProfile,picture,portraitKey})=>({id,name,host,avatar,portraitKey,
  ...(dashboardProfile?{linked:true,avatarUrl:picture?.path,profileColor:profileColor(dashboardProfile.color)}:
    {...(guestColor?{profileColor:guestColor}:{}),...(guestMotif?{avatarUrl:guestMotif}:{})}),
});
function taken(u,name){
  const key=name.toLowerCase();
  return users().some(p=>p!==u&&p.name.toLowerCase()===key&&
    (p.host||p.party.size||p.playing.size||series?.players.has(p.id)||Date.now()-p.seen<15000))||
    (u.name.toLowerCase()!==key&&[...rooms.values()].some(g=>g.status().names?.some(n=>n.toLowerCase()===key)));
}
function selfIdentity(u){
  const keyProfile=u.dashboardProfile&&createHash('sha256').update('keys:'+u.dashboardProfile.profileId).digest('hex');
  return {type:'me',...identity(u),keyProfile,nameConflict:u.nameConflict,playOnly:(handheld&&!handheldLan)||!!u.scope};
}
function publishIdentity(u){
  const player=identity(u);
  series?.profile(player);
  if(series?.report&&series.players.has(u.id)){series.report.sync(seriesPlayers());series.report.publish()}
  for(const s of u.party){
    send(s,selfIdentity(u));
    welcomeChat(s,u);
    syncRatings(s,u);
  }
  refresh();
  for(const room of rooms.values())room.updateUser?.(player);
}
function syncProfile(u){
  const profile=u.dashboardProfile;
  if(u.activeProfile===profile)return;
  u.activeProfile=profile;
  if(profile){
    u.localName??=u.name;
    u.name=uniqueName(profile.nickname,name=>taken(u,name),24);
    u.picture=portrait(profile.avatarUrl);
  }else{
    const localName=u.localName||(u.host?'Host':'Gast');
    u.name=uniqueName(localName,name=>taken(u,name),14);
    delete u.localName;
    delete u.picture;
  }
  publishIdentity(u);
  syncAccountRatings(u);
  scheduleRatingRefresh();
}
function identify(req) {
  const key=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  const u=sessions.get(key);
  if (u && u.scope===guestScope(req) && (!u.host || local(req))) {
    // A cookie outlives the short name reservation. Recheck before making
    // this identity visible again, including a direct game reconnect.
    if(!u.host&&u.name&&!u.party.size&&!u.playing.size&&taken(u,u.name)){
      if(u.dashboardProfile)u.name=uniqueName(u.dashboardProfile.nickname,name=>taken(u,name),24);
      else {u.name='';u.nameConflict=true}
    }
    u.seen=Date.now();
    return u;
  }
}
function page(req,res){
  let u=local(req)?boss:identify(req);
  if(!u) {
    if(sessions.size>=2048)return false;
    u=makeUser(false,guestScope(req));
  }
  const attributes='; Path=/; HttpOnly; SameSite=Lax'+(external(req)?'; Secure':'');
  const cookies=[cookieName+'='+u.key+attributes];
  if(!u.host&&!u.scope&&!u.device){
    const stored=(req.headers.cookie||'').match(/(?:^|;\s*)lancadeDevice=([0-9a-f]{48})(?:;|$)/)?.[1];
    const device=stored||token();
    u.device=createHash('sha256').update(device).digest('hex');
    if(!stored)cookies.push('lancadeDevice='+device+attributes+'; Max-Age=31536000');
  }
  res.setHeader('Set-Cookie',cookies);
  return true;
}
// Mobile players enter via Jump Prix. TV uses a separate read-only socket
// and loads the other games only as renderers with the LAN TV cookie.
const phoneBrowser=req=>/iPhone|iPod|Windows Phone|Android.*Mobile|Opera Mini|BlackBerry|webOS/i.test(req.headers['user-agent']||'');
const httpOptions={headersTimeout:10000,requestTimeout:12000};
const server=http.createServer(httpOptions,serve);
function serve(req,res){
  const fail=(n,msg)=>{res.writeHead(n,{'Content-Type':'text/plain; charset=utf-8'});res.end(msg)};
  if(!permitted(req))return fail(403,'Dieser Zugang ist für die Party nicht freigegeben.');
  if(req.method!=='GET' && req.method!=='HEAD')return fail(405,'GET erforderlich.');
  let path=req.url.split('?')[0];
  const screen=path==='/tv'||path==='/tv/';
  if(screen){
    if(!tvAvailable(req))return fail(403,'LANcade TV ist im LAN verfügbar.');
    res.setHeader('Set-Cookie',tvCookie+'; Path=/; HttpOnly; SameSite=Strict');
    path='/index.html';
  }
  if(path==='/__lancade' && local(req)){
    if(activateDesktop && req.headers['x-lancade-activate']==='desktop'){
      activateDesktop();
      res.setHeader('X-LANcade-Desktop','active');
    }
    return res.end(signature);
  }
  if(path.startsWith('/player-avatar/')){
    const image=(identify(req)?.name||tvAccess(req))&&users().find(u=>u.picture?.path===path)?.picture;
    if(!image)return fail(404,'Nicht gefunden.');
    return servePortrait(image,req,res);
  }
  if(/^\/funtracks\/(?:(?:preview|retro|music)\/[0-7]|cover\/0|fx\/[0-9]{1,3}|sound\/[0-9]|(?:car|engine)\/(?:[0-9]|10))$/.test(path)){
    if(!identify(req)?.name&&!tvAccess(req))return fail(404,'Nicht gefunden.');
    const [,game,kind,id]=path.split('/');
    let body;
    try{body=raceAsset(kind,Number(id))}catch{return fail(404,'Spielpaket fehlt.')}
    res.writeHead(200,{'Content-Type':kind==='car'?'image/png':(kind==='engine'||kind==='fx')?'application/octet-stream':kind==='sound'?'audio/wav':kind==='music'?'audio/ogg':'image/jpeg',
      'Content-Length':body.length,'Cache-Control':'private, no-store','Cross-Origin-Resource-Policy':'same-origin'});
    return res.end(req.method==='HEAD'?undefined:body);
  }
  if(path==='/health')return res.end('OK');
  path=path.replace(/^\/([a-z][a-z0-9]*)\//,(_,id)=>'/'+gameId(id)+'/');
  if(path==='/kabelArt.webp')path='/cableclashArt.webp';
  if(path==='/bombArt.webp')path='/toyboxtntArt.webp';
  if(path==='/duesenArt.webp')path='/jetpackjumbleArt.webp';
  if(path.endsWith('/'))path+='index.html';
  if(path.startsWith('/kart95/packs/') && !identify(req)&&!tvAccess(req))return fail(404,'Nicht gefunden.');
  const file=assets.get(path);
  if(!file)return fail(404,'Nicht gefunden.');
  const jumpPage=path==='/jumpprix/index.html';
  const jumpInvite=path==='/index.html'&&new URLSearchParams(req.url.split('?')[1]).get('spiel')==='jumpprix';
  if(path.endsWith('.html')&&phoneBrowser(req)&&!screen&&!jumpPage&&!jumpInvite){
    const renderer=path.match(/^\/([a-z][a-z0-9]*)\/index\.html$/)?.[1];
    if(!games.has(renderer)||req.url!=='/'+renderer+'/?tv=1'||!tvAccess(req))
      return fail(403,'Öffne diesen Link auf einem PC oder Laptop, um LANcade zu spielen. / Open this link on a PC or laptop to play LANcade.');
  }
  const home=path==='/index.html';
  if(home&&!screen&&!page(req,res))return fail(503,'Party ist voll.');
  res.setHeader('X-Frame-Options',home?'DENY':'SAMEORIGIN');
  const protocol=external(req)?'wss://':'ws://';
  const wasm=jumpPage?" 'wasm-unsafe-eval'":"";
  res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self' "+protocol+req.headers.host+"; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'"+wasm+"; media-src 'self' data: blob:; frame-ancestors "+(home?"'none'":"'self'")+"; object-src 'none'; base-uri 'none'; form-action 'none'");
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Cache-Control',home?'no-store':'private, no-cache');
  if(!home){
    res.setHeader('ETag',file.etag);
    if(req.headers['if-none-match']===file.etag){res.writeHead(304);return res.end()}
  }
  res.setHeader('Content-Type',file.type);
  res.setHeader('Content-Length',file.data.length);
  res.end(req.method==='HEAD'?undefined:file.data);
}
server.maxConnections=480;
const wss=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false});
const gateway=httpsGateway(server,{
  // Loopback tests never contact the CA or expose a public listener.
  ...(test?{bind:'127.0.0.1',provide:async()=>{
    const pem=process.env.LANCADE_TEST_HTTPS_PEM;
    if(!pem)throw Error('Missing test certificate');
    return {key:pem,cert:pem.slice(pem.indexOf('-----BEGIN CERTIFICATE-----'))};
  }}:{}),
  notify:()=>refresh(),
  expired(){
    gatewayError='Zertifikat abgelaufen. HTTPS ist gestoppt. Bitte erneut übernehmen.';
    for(const ws of wss.clients)if(ws.external)ws.close(4003,'HTTPS beendet');
    refresh();
  }
});
function proxyStatus(){
  return {integrated,configuring,expires:gateway.active?.expires,warning:gateway.active?.warning,error:gatewayError};
}
async function configureHosting(ws,msg){
  const reply=message=>ws&&send(ws,{type:'inviteStatus',message});
  let next;
  try{next=hostingConfig(msg.mode??(msg.address===''?'lan':'both'),msg.address)}
  catch{return reply('Bitte eine öffentliche IPv4-Adresse mit optionalem HTTPS-Port eingeben.')}
  if(configuring&&next.mode!=='lan')return reply('HTTPS wird bereits eingerichtet.');
  const builtin=!!next.externalHost&&msg.proxy!=='existing';
  if(builtin){
    const number=Number(new URL('https://'+next.externalHost).port||443);
    if(number===80||number===port)return reply('Wähle einen freien HTTPS-Port, zum Beispiel 443 oder 8443.');
    if(!gateway.active&&msg.agree!==true)return reply('Bitte zuerst die Bedingungen von Let’s Encrypt bestätigen.');
  }
  const id=++attempt;
  gatewayError='';
  if(builtin){
    configuring=true;
    refresh();
    try{await gateway.start(next.externalHost)}
    catch(e){
      if(id!==attempt)return;
      configuring=false;
      gatewayError=['EADDRINUSE','EACCES'].includes(e.code)?'TCP-Port belegt oder gesperrt. Prüfe die angezeigten Ports.':
        e.code==='RATE_LIMIT'?'Let’s Encrypt hat das Anfragelimit erreicht. Versuche es später erneut.':
        e.code==='BUSY'?'HTTPS ist beschäftigt. Versuche es in Kürze erneut.':
        'HTTPS konnte nicht starten. Prüfe öffentliche IPv4, Portfreigabe, Internetzugang und Zertifikatspeicher.';
      refresh();
      return;
    }
    if(id!==attempt)return;
  }else gateway.close();
  configuring=false;
  const changed=next.externalHost!==externalHost||builtin!==integrated;
  integrated=builtin;
  hostingMode=next.mode;
  externalHost=next.externalHost;
  if(changed){probe=null;externalScope=externalHost?{after:chatId}:null;}
  for(const peer of wss.clients){
    if(!peer.host&&(peer.external?changed:hostingMode==='internet'))peer.close(4003,'Zugang geändert');
  }
  refresh();
  reply('Hosting-Modus übernommen.');
}
function send(ws,data){
  if(ws.readyState===1&&ws.bufferedAmount<131072)ws.send(JSON.stringify(data));
}
let hostExitTimer;
function releaseGameTab(u,game,prompt){
  const owner=u.gameTabs.get(game);
  u.gameTabs.delete(game);
  if(!prompt||!owner?.played||owner.watch||!hasRatingAccess(u)||roomRating(game,u).mine)return;
  const ws=[...u.party].find(peer=>peer.protocol===owner.tab);
  if(!ws)return;
  // Send after the room's closing snapshot, so the lobby can show the dialog.
  queueMicrotask(()=>{
    if(ws.readyState!==1||u.gameTabs.has(game)||!hasRatingAccess(u))return;
    ws.exitRating={game,profile:u.dashboardProfile.profileId};
    send(ws,{type:'ratingOffer',game});
  });
}
function closeRoom(id) {
  const room=rooms.get(id);
  if(!room)return;
  rooms.delete(id);
  tv.remove(room);
  for(const u of sessions.values()){
    releaseGameTab(u,id,!series);
    const s=u.playing.get(id);
    u.playing.delete(id);
    if(s)s.close(4001,'Spiel geschlossen');
  }
  room.close();
}
function leave(u,id,tab){
  // Keep the owner across a transient game socket disconnect. A stale
  // lobby tab must never release the replacement tab's seat.
  const owner=u.gameTabs.get(id);
  if(!owner||owner.tab!==tab||(!tab&&u.party.size>1))return;
  const room=rooms.get(id);
  releaseGameTab(u,id,true);
  const s=u.playing.get(id);
  u.playing.delete(id);
  if(s){room?.audience.delete(s);s.close(4004,'Lobby')}
  if(owner.watch)return;
  // Timed games may have reached the deadline since their last broadcast.
  room?.beforeLeave?.();
  const running=room?.status().phase==='running';
  if(running)room.left.add(u.id);
  room?.disconnected.delete(u.id);
  // A watching audience may still need the module's final standings (e.g. Kart Cup).
  if(running&&room.alone(u)&&(series||![...room.audience.values()].some(Boolean))){
    if(series?.game===id)settleRound();
    else closeRoom(id);
    return;
  }
  const previous=room?.leaderId;
  room?.depart(u);
  // A transfer already released the outgoing seat after changing its role.
  if(previous!==u.id||room?.leaderId===u.id)room?.leave?.({...identity(u),host:room.leaderId===u.id});
}
let series=null;
function seriesPlayers(){
  const live=new Map(users().map(u=>[u.id,u]));
  return [...series.players.values()].map(p=>{
    const u=live.get(p.id);
    return {...p,dashboardProfile:u?.dashboardProfile,validatedAt:u?.validatedAt};
  });
}
function settleRound(){
  const game=series.game;
  const skipping=series.phase==='playing';
  series.settle();
  if(skipping&&series.report){
    series.report.sync(seriesPlayers());
    series.report.skip(series.round);
  }
  closeRoom(game);
  refresh();
}
function openRoom(game,owner=null,leader=boss){
  let room,single,prepared,pending=false;
  // Games read host.id at command time. Never modify a session's server privileges.
  const host={...identity(leader),host:true};
  const readiness=createReadiness(game,!!owner,u=>u===leader);
  const members=new Set();
  let handover,expiry,resultTimer,vacant=false;
  function elect(){
    if(!current()||(owner&&(!starters||owner.phase!=='playing')))return;
    const status=room.status();
    const next=[...members].find(u=>u.playing.get(game)?.readyState===1&&
      (status.playerIds?.includes(u.id)||status.portraitKeys?.includes(u.portraitKey)));
    if(!next){
      vacant=true;
      if(!owner)expiry??=setTimeout(()=>{if(current()&&vacant){closeRoom(game);refresh()}},60000).unref();
      return;
    }
    clearTimeout(expiry);expiry=null;vacant=false;
    if(next===leader)return;
    const old=leader;
    leader=next;
    Object.assign(host,identity(next),{host:true});
    room.leaderId=leader.id;
    room.leaderChanged?.();
    if(!members.has(old)&&(!disconnected.has(old.id)||status.phase!=='running'))room.leave?.({...identity(old),host:false});
    refresh();
  }
  function depart(u,grace=false){
    members.delete(u);
    if(leader!==u||(owner&&!starters))return;
    clearTimeout(handover);
    if(grace)handover=setTimeout(elect,5000).unref();
    else elect();
  }
  function alone(u){
    // Keep disconnected seats available for reconnect, even without a live socket.
    return ![...members].some(p=>p!==u)&&![...disconnected].some(id=>!left.has(id));
  }
  function joined(u){
    members.add(u);
    if(u===leader){
      clearTimeout(handover);clearTimeout(expiry);expiry=null;vacant=false;
    }else if(vacant)elect();
  }
  // Read-only connections stay outside every game's player list and scoring.
  const audience=new Map();
  const broadcastView=createViewBroadcast(audience);
  const reportResult=result=>left.size?{...result,dnfIds:[...new Set([...(result.dnfIds||[]),...left])]}:result;
  let starters;
  const left=new Set(),disconnected=new Set();
  // A delayed child-process exit or result from a previous round must never
  // touch another instance of the same game, even in consecutive rounds.
  const current=()=>room&&rooms.get(game)===room;
  // Recheck after the missing-player dialog and dashboard round-trip. A new
  // arrival or a withdrawn vote must not slip through an old start request.
  function checkReady(ws,key){
    if(!current()||leader.playing.get(game)!==ws||ws.readyState!==1)return;
    const ready=readiness.snapshot(room.status(),sessions.values());
    if(!ready)return;
    if(ready.all&&(!key||key===ready.key))return ready;
    const message=ready.all?'Die Besetzung hat sich geändert. Starte noch einmal.':
      'Noch nicht bereit: '+ready.players.filter(p=>!p.ready).map(p=>p.name).join(', ');
    for(const tab of leader.party)if(tab.protocol===ws.protocol)send(tab,{type:'error',message});
  }
  room=games.get(game)({
    worldCore:game==='jumpprix'?jumpWorld:null,
    onJoin:id=>{
      left.delete(id);
      if(owner&&starters&&owner.hasSeat(id)&&!starters.includes(id))starters.push(id);
    },
    host,session:!!owner,hasDashboardEvent:()=>!!dashboard.event,onChange:()=>{if(vacant)elect();refresh()},broadcastView,
    beforePractice:(ws,start)=>{if(checkReady(ws))start()},
    beforeStart:(ws,start)=>{
      const ready=checkReady(ws);
      if(!ready)return;
      const launch=()=>start(ready.players.map(p=>p.id));
      if(owner){
        if(!current()||owner.phase!=='playing'||boss.playing.get(game)!==ws)return;
        const missing=users().filter(p=>owner.hasSeat(p.id)&&p.playing.get(game)?.readyState!==1);
        const tab=[...boss.party].find(peer=>peer.protocol===ws.protocol&&peer.readyState===1);
        room.confirmStart=null;
        if(!starters&&missing.length&&tab){
          const request=randomUUID();
          room.confirmStart=(peer,id)=>{
            if(peer!==tab||id!==request||!current()||boss.playing.get(game)!==ws||ws.readyState!==1)return;
            room.confirmStart=null;
            if(checkReady(ws,ready.key))launch();
          };
          send(tab,{type:'confirmStart',key:owner.key,request,missing:missing.map(p=>p.name)});
          return;
        }
        launch();
        return;
      }
      if(room.debug?.enabled||!dashboard.event){launch();return}
      if(pending)return;
      pending=true;
      dashboard.prepare().then(ticket=>{
        pending=false;
        if(!checkReady(ws,ready.key))return;
        prepared=ticket;
        launch();
      }).catch(()=>{pending=false});
    },
    onStart:(ids,delay=0)=>{
      if(!current())return;
      room.returnPhase=null;
      readiness.reset();
      left.clear();
      if(owner){
        starters=[...ids];
        owner.report?.start(owner.round,delay,ids);
        return;
      }
      single?.abort();
      if(room.debug?.enabled){single=null;prepared=null;return}
      const players=users().filter(p=>ids.includes(p.id));
      single=dashboard.begin([game],players,prepared);
      prepared=null;
      single?.start(0,delay,ids);
    },
    onPause:paused=>(owner?.report||single)?.pause(paused),
    onAbort:()=>single?.abort(),
    onSingleResult:result=>{if(!owner&&current())single?.finish(reportResult(result))},
    onResult:result=>{
      if(!current())return;
      if(!owner){single?.finish(reportResult(result));return}
      if(owner!==series||!owner.finish(result,starters,left,disconnected))return;
      owner.report?.finish(reportResult(result),owner.history.at(-1).awards);
      refresh();
      const awaitingResult=()=>current()&&series===owner&&owner.phase==='result';
      const afterReport=()=>{
        if(!awaitingResult())return;
        owner.resultVisible=true;
        refresh();
        resultTimer=setTimeout(()=>{if(awaitingResult())settleRound()},sessionFinalMs).unref();
      };
      const presentation=room.presentationDone??result.presentationDone;
      if(presentation)presentation.then(afterReport);
      else afterReport();
    },
    onEnd:message=>{
      if(!current())return;
      if(series&&series===owner)settleRound();
      else {closeRoom(game);refresh()}
      if(message)for(const peer of leader.party)send(peer,{type:'error',message});
    }
  });
  Object.assign(room,{alone,left,disconnected,audience,readiness,leaderId:leader.id,depart,joined,chat:[]});
  if(!owner){
    // Keep the room, connections, settings and chat. Only the match is discarded.
    room.backToRoom=(u,ws,key)=>{
      if(!current()||series||u!==leader||!inRoom(ws,u,game)||u.gameTabs.get(game)?.watch)return;
      const status=roomStatus(room);
      if(!key||key!==status.returnKey)return;
      room.returnKey=null;
      readiness.reset();
      if(status.phase==='running')single?.abort();
      room.returnToLobby();
      refresh();
    };
    room.debug=createAdminDebug(game,room);
    room.debugBlocked=()=>!!(dashboard.event||pending||prepared||single&&!single.closed);
  }
  const close=room.close.bind(room);
  room.close=()=>{clearTimeout(handover);clearTimeout(expiry);clearTimeout(resultTimer);single?.abort();close()};
  rooms.set(game,room);
  if(!owner)handover=setTimeout(elect,15000).unref();
}
function manageSeries(u,msg,prepared){
  if(msg.action==='create'){
    if(!u.host||series)throw new Error('Nur der Host kann eine neue Session anlegen.');
    const plan=new PartySeries(Array.isArray(msg.list)?msg.list.map(gameId):msg.list,seriesGames,boss.id);
    if(rooms.size&&!msg.closeOpen)throw new Error('Schließe zuerst die offenen Spiele.');
    for(const id of rooms.keys())closeRoom(id);
    series=plan;
  }else{
    if(!series||msg.key!==series.key)throw new Error('Die Session hat sich bereits geändert.');
    if(msg.action==='rejoin')series.rejoin(u.id);
    else if(msg.action==='pick'){
      series.choose(identity(u),msg.priority);
      if(series.report){series.report.sync(seriesPlayers());series.report.publish()}
    }
    else if(!u.host)throw new Error('Nur der Host steuert die Session.');
    else if(msg.action==='release'){
      const online=new Set(users().filter(p=>p.party.size||p.playing.size).map(p=>p.id));
      series.release(msg.id,online);
    }else if(msg.action==='local'&&series.phase==='break'&&series.reportFull&&series.free){
      series.report.abort();
      series.report=null;
    }else if(msg.action==='settle'&&series.canSettle){
      settleRound();
      return;
    }else if(msg.action==='end'){
      series.report?.abort();
      if(series.active)closeRoom(series.game);
      series=null;
    }else if(msg.action==='skip'){
      if(series.phase==='result')throw new Error('Das Ergebnis steht bereits fest.');
      const first=series.phase==='pick';
      if(!series.active)series.start();
      if(first)series.report=dashboard.begin(series.list,seriesPlayers(),prepared,series.id);
      settleRound();
      return;
    }else if(msg.action==='start'){
      const {round,phase}=series;
      series.start();
      try{openRoom(series.game,series)}
      catch{
        Object.assign(series,{round,phase});
        throw new Error('Spiel konnte nicht geöffnet werden. Versuche es erneut oder überspringe die Runde.');
      }
      if(phase==='pick')series.report=dashboard.begin(series.list,seriesPlayers(),prepared,series.id);
      series.report?.open(series.round);
    }else return;
  }
  refresh();
}
const rosterLocked=status=>status.phase==='running'&&!status.lateJoin||status.phase==='finished';
function roomStatus(room){
  const status=room.status();
  // A confirmation for a previous round must never interrupt a rematch.
  if(room.returnPhase!==status.phase){
    room.returnPhase=status.phase;
    room.returnKey=room.backToRoom&&['running','finished'].includes(status.phase)?randomUUID():undefined;
  }
  const ready=room.readiness.snapshot(status,sessions.values());
  const watchOnly=rosterLocked(status)||status.count>=status.max&&!status.replaceable;
  return {...status,returnKey:room.returnKey,debug:room.debug?.enabled||undefined,quitIds:status.phase==='running'?[...room.left]:[],leaderId:room.leaderId,ready,spectate:true,watchOnly,viewerKeys:[...new Set(room.audience.values())].filter(Boolean)};
}
function asViewer(room,u,requested){
  const status=roomStatus(room);
  if(status.quitIds.includes(u.id))return true;
  const own=u.id===room.leaderId||status.playerIds?.includes(u.id)||status.portraitKeys?.includes(u.portraitKey);
  // Only games advertising lateJoin accept new competitors after the start.
  return !own&&(requested||(series?rosterLocked(status):status.watchOnly));
}
function snapshot(){
  const users=[];
  for(const u of sessions.values())if(u.name && (u.party.size || u.playing.size)){
    const game=[...u.playing.keys()][0]||null;
    users.push({...identity(u),game,watching:!!u.gameTabs.get(game)?.watch});
  }
  const active={};
  for(const [k,g] of rooms)active[k]=roomStatus(g);
  return {type:'state',users,active,series:series?.snapshot()??null,tv:handheld&&!handheldLan?undefined:tv.settings(),origins,chosen,hostingMode,externalHost,proxy:proxyStatus(),version,offlineCheck};
}
// The lobby shares its existing connection. Keep motion separate from the
// party snapshot so a punch never refreshes the QR code or the game cards.
const brawl=new Brawl();
const missedFrames=new Set();
function sendArena(ws,json){
  if(ws.readyState!==1){missedFrames.delete(ws);return}
  if(ws.bufferedAmount>32768){missedFrames.add(ws);return}
  missedFrames.delete(ws);
  ws.send(json);
}
setInterval(()=>{
  const changed=brawl.step(.04,performance.now());
  if(!changed&&!missedFrames.size)return;
  const json=JSON.stringify(brawl.frame());
  tv.arena(json);
  for(const u of sessions.values()){
    if(!u.name||u.playing.size)continue;
    for(const ws of u.party)if(changed||missedFrames.has(ws))sendArena(ws,json);
  }
},40).unref();
let last='';
function refresh(force=false) {
  const state=snapshot(),json=JSON.stringify(state);
  // Practice and late joins don't always appear in the scored round's onStart.
  for(const u of sessions.values())for(const [id,visit] of u.gameTabs){
    if(visit.watch||visit.played||!u.playing.has(id))continue;
    const room=state.active[id];
    if(room?.phase==='running'&&(room.playerIds?.includes(u.id)||room.portraitKeys?.includes(u.portraitKey)))visit.played=true;
  }
  if(!force && json===last)return;
  last=json;
  // Stamp only outgoing changes so clients can draw the countdown locally,
  // without a stream of full lobby snapshots or synchronized device clocks.
  const guestState={type:'state',users:state.users,active:state.active,series:state.series,origins:[],chosen:'',hostingMode,externalHost,version};
  brawl.sync(state.users);
  tv.update(state);
  const pending={type:'state',users:[],active:{},series:null,origins:[],chosen:'',externalHost:'',version};
  for(const u of sessions.values())for(const ws of u.party)send(ws,u===boss?state:!u.name?pending:guestState);
}
// A phone may suspend the lobby tab while the user is approving the login.
// Only the host holds the device credential and schedules the next check.
function waitForApproval(u,login){
  if(!login?.token)return;
  const check=async()=>{
    if(u.login!==login)return;
    if(!u.party.size&&Date.now()>=login.expires){dashboard.cancelLogin(u);return}
    if(u.party.size&&!u.dashboardBusy){
      u.dashboardBusy=true;
      try{await dashboard.pollLogin(u)}
      catch(e){
        for(const peer of u.party)send(peer,{type:'dashboardError',message:e.message});
      }finally{u.dashboardBusy=false}
    }
    if(u.login===login)setTimeout(check,3050).unref();
  };
  setTimeout(check,3050).unref();
}
// One in-memory conversation for the whole party, separate from game snapshots.
const chatHistory=[];
let chatId=0;
function welcomeChat(ws,u){
  if(!u.name||ws.chatReady)return;
  ws.chatReady=true;
  sendHistory(ws,u,chatHistory);
  for(const game of u.playing.keys())if(inRoom(ws,u,game))sendHistory(ws,u,rooms.get(game).chat,game);
}
function inRoom(ws,u,game){
  const socket=u.playing.get(game);
  return rooms.has(game)&&socket?.readyState===1&&socket.protocol===ws.protocol;
}
function syncRatings(ws,u){
  if(ws.exitRating&&(!hasRatingAccess(u)||ws.exitRating.profile!==u.dashboardProfile.profileId)){
    ws.exitRating=null;
    send(ws,{type:'ratingOffer',game:null});
  }
  if(u.name)send(ws,{type:'cardRatings',ratings:Object.fromEntries([...games.keys()].map(id=>[id,ratings.card(id,hasRatingAccess(u))]))});
  for(const id of u.playing.keys())if(inRoom(ws,u,id))send(ws,roomRating(id,u));
}
function hasRatingAccess(u){
  return !!(!u.scope&&u.party.size&&u.dashboardProfile?.profileId&&u.dashboardProfile!==u.expiredRatingsProfile&&dashboard.data.links[u.device]);
}
function ratingToken(){
  const member=users().find(hasRatingAccess);
  return member&&dashboard.data.links[member.device];
}
function roomRating(game,u){
  return ratings.result(game,u,hasRatingAccess(u));
}
async function requestRatings(data,token){
  try{return await dashboard.request(data,token)}
  catch(error){
    if(token&&[401,403,410].includes(error.status)){
      for(const u of users())if(dashboard.data.links[u.device]===token){
        u.expiredRatingsProfile=u.dashboardProfile;
        for(const ws of u.party)syncRatings(ws,u);
      }
      scheduleRatingRefresh();
    }
    throw error;
  }
}
let ratingTimer;
function scheduleRatingRefresh(){
  if(test||ratingTimer)return;
  ratingTimer=setTimeout(()=>{
    ratingTimer=null;
    const token=ratingToken();
    ratings.refresh(data=>requestRatings(data,token),games,publishRating,!!token);
  },150).unref();
}
function publishRating(game){
  const cards={type:'cardRatings',ratings:{[game]:ratings.card(game,false)}};
  const linked={type:'cardRatings',ratings:{[game]:ratings.card(game,true)}};
  for(const peer of sessions.values())for(const tab of peer.party){
    if(peer.name)send(tab,hasRatingAccess(peer)?linked:cards);
    if(inRoom(tab,peer,game))send(tab,roomRating(game,peer));
  }
}
function syncAccountRatings(u){
  if(!hasRatingAccess(u))return;
  const token=dashboard.data.links[u.device];
  ratings.synchronize(u,data=>requestRatings(data,token),games,publishRating,scheduleRatingRefresh);
}
function sendHistory(ws,u,history,game){
  send(ws,{type:'chatHistory',game,messages:u.scope?history.filter(m=>m.id>u.scope.after):history});
}
function postChat(ws,u,value,game){
  if(!u.name)return;
  if(game!==undefined&&!inRoom(ws,u,game)){
    return send(ws,{type:'chatError',game,message:'Du bist nicht in diesem Spielraum.'});
  }
  const history=game===undefined?chatHistory:rooms.get(game).chat;
  if(typeof value!=='string')return;
  const text=value.replace(/[\x00-\x1f\x7f-\x9f\s]+/g,' ').trim();
  if(!text)return;
  if(text.length>240)return send(ws,{type:'chatError',game,message:'Maximal 240 Zeichen pro Nachricht.'});
  const now=Date.now();
  u.chatTimes=(u.chatTimes||[]).filter(t=>now-t<3000);
  if(u.chatTimes.length>=4)return send(ws,{type:'chatError',game,message:'Bitte kurz warten und erneut senden.',text});
  u.chatTimes.push(now);
  const {id,name,avatar,profileColor}=identity(u);
  const entry={id:++chatId,author:{id,name,avatar,profileColor},time:now,text};
  history.push(entry);
  if(history.length>50)history.shift();
  for(const user of sessions.values())if(user.name){
    for(const peer of user.party)if(game===undefined||inRoom(peer,user,game))send(peer,{type:'chat',game,entry});
  }
}
function lobby(ws,u){
  let stopHostSearch;
  u.party.add(ws);
  const welcome=()=>send(ws,selfIdentity(u));
  welcome();
  if(!u.scope)send(ws,dashboardState(u));
  async function dashboardAction(msg){
    const action=msg.action;
    if(action==='loginCancel'){dashboard.cancelLogin(u);return}
    if(u.dashboardBusy){
      if(action==='loginStart')throw Error('Bitte kurz warten und die Anmeldung erneut starten.');
      return;
    }
    if(!u.host&&!['pair','profile','unlink','loginStart'].includes(action))return;
    if(action==='pair'&&(typeof msg.code!=='string'||!/^\d{6}$/.test(msg.code)))return;
    if(['pair','profile','connect','status','loginStart'].includes(action)){
      u.nextDashboard??=new Map();
      if(Date.now()<(u.nextDashboard.get(action)||0))throw Error('Bitte kurz warten.');
      u.nextDashboard.set(action,Date.now()+1500);
    }
    u.dashboardBusy=true;
    try{
      if(action==='loginStart'){
        await dashboard.startLogin(u);
        waitForApproval(u,u.login);
      }else if(action==='pair'||action==='profile'){
        if(action==='pair'&&u.login)dashboard.cancelLogin(u);
        await dashboard.profile(u,action==='pair'?msg.code:undefined);
      }else if(action==='unlink')dashboard.unlink(u);
      else if(action==='connect')await dashboard.connect(msg.token);
      else if(action==='disconnect')dashboard.disconnect();
      else if(action==='status'&&dashboard.event)await dashboard.connect(dashboard.event.token);
    }finally{u.dashboardBusy=false}
  }
  const dashboardError=e=>send(ws,{type:'dashboardError',message:e.message});
  if(!u.scope&&dashboard.data.links[u.device]&&Date.now()-(u.validatedAt||0)>30000)
    dashboardAction({action:'profile'}).catch(dashboardError);
  if(u===boss){
    clearTimeout(hostExitTimer);
  }
  refresh(true);
  welcomeChat(ws,u);
  syncRatings(ws,u);
  syncAccountRatings(u);
  if(u.dashboardProfile)scheduleRatingRefresh();
  if(u.name&&!u.playing.size)sendArena(ws,JSON.stringify(brawl.frame()));
  ws.on('close',()=>{
    stopHostSearch?.();
    missedFrames.delete(ws);
    u.party.delete(ws);u.seen=Date.now();
    if(u.dashboardProfile&&!u.party.size)scheduleRatingRefresh();
    if(u===boss&&!boss.party.size){
      clearTimeout(hostExitTimer);
      hostExitTimer=setTimeout(()=>{if(!boss.party.size){configureHosting(null,{mode:'lan',address:''});}},5000).unref();
    }
    refresh();
  });
  ws.on('message',raw=>{
    if(ws.readyState!==1)return;
    let msg;try{msg=JSON.parse(raw)}catch{return}
    if(!msg || typeof msg!=='object')return;
    const {type}=msg,game=gameId(msg.game);
    if(handheld && ['external','publicIp','network','checkAccess'].includes(type))return;
    // LANdash profiles live only for this Android party. No event keys or Cup submissions.
    if(handheld&&type==='dashboard'&&(!handheldLan||
      !['loginStart','loginCancel','pair','profile','unlink'].includes(msg.action)))return;
    const error=message=>send(ws,{type:'error',message});
    if(type==='ping'){send(ws,{type:'pong'});return}
    if(type==='findParty'||type==='findTV'){
      if(u!==boss||handheld||!desktop&&!test)return;
      stopHostSearch?.();
      const screen=type==='findTV';
      stopHostSearch=msg.start===true?findHosts(port,screen,result=>
        send(ws,{type:screen?'tvHost':'partyHost',...result})):null;
      return;
    }
    if(type==='tv'){
      if(u===boss){tv.configure(msg);refresh()}
      return;
    }
    if(type==='adminDebug'){
      // Game socket host flags can follow room leadership. Only the original
      // loopback party identity can administer its own currently open frame.
      if(u!==boss||!inRoom(ws,u,game)||!['read','enable','apply'].includes(msg.op))return;
      const room=rooms.get(game);
      const reply=data=>{
        if(rooms.get(game)===room&&inRoom(ws,u,game))send(ws,{type,game,...data});
      };
      if(series||!room.debug||room.debugBlocked())return reply({blocked:true});
      const before=room.debug.enabled;
      room.debug.request(msg).then(reply).catch(e=>{
        console.error('Debug',game,e.message);
        reply({failed:true});
      });
      if(room.debug.enabled!==before)refresh();
      return;
    }
    if(type==='checkAccess'){
      if(u===boss&&externalHost&&(!integrated||gateway.active)){
        probe={id:randomUUID(),until:Date.now()+120000};
        send(ws,{type:'accessTest',url:'https://'+externalHost+'/#check='+probe.id});
      }else if(ws.external&&probe&&msg.id===probe.id&&Date.now()<probe.until){
        probe=null;
        for(const peer of boss.party)send(peer,{type:'accessTest',success:true});
        send(ws,{type:'accessTest',success:true});
      }
      return;
    }
    if(type==='dashboard'){
      if(!u.scope)dashboardAction(msg).catch(dashboardError);
      return;
    }
    if(type==='name'){
      if(u.dashboardProfile)return welcome();
      const name=typeof msg.name==='string'?msg.name.trim().replace(/ +/g,' ').normalize('NFC'):'';
      if(!/^[\p{L}\p{Nd}_. -]{1,14}$/u.test(name))return error('Bitte 1 bis 14 Zeichen verwenden. Erlaubt sind Buchstaben, Zahlen, Leerzeichen, Punkt, Strich und Unterstrich.');
      if(taken(u,name))
        return error('Dieser Name ist schon vergeben.');
      u.name=name;
      delete u.nameConflict;
      if(Number.isInteger(msg.avatar)&&msg.avatar>=0&&msg.avatar<12)u.avatar=msg.avatar;
      // Only local catalog files. Keep the numeric avatar for game sprites and colours.
      if(msg.motif==='')delete u.guestMotif;
      else if(typeof msg.motif==='string'&&/^[a-z0-9-]+\.png$/.test(msg.motif)&&assets.has('/avatars/'+msg.motif))
        u.guestMotif='/avatars/'+msg.motif;
      if(profileColor(msg.color))u.guestColor=profileColor(msg.color);
      publishIdentity(u);return;
    }
    if(!u.name)return error('Gib zuerst deinen Namen ein.');
    if(type==='chat')return postChat(ws,u,msg.text,msg.game);
    if(type==='series'){
      if(msg.action==='confirmStart'&&u.host&&series?.phase==='playing'&&series.key===msg.key){
        rooms.get(series.game)?.confirmStart?.(ws,msg.request);
        return;
      }
      if(u.host&&series?.phase==='pick'&&series.key===msg.key&&dashboard.event&&['start','skip'].includes(msg.action)){
        if(u.preparing)return;
        u.preparing=true;
        dashboard.prepare().then(ticket=>{
          if(ws.readyState===1)manageSeries(u,msg,ticket);
        }).catch(e=>error(e.message)).finally(()=>{u.preparing=false});
        return;
      }
      try{manageSeries(u,msg)}catch(e){error(e.message)}
      return;
    }
    if(type==='brawl'){
      if(!u.playing.size)brawl.input(u.id,msg,performance.now());
      return;
    }
    if(type==='network' && u.host&&hostingMode!=='internet'){
      if(origins.some(o=>o.url===msg.url))chosen=msg.url;
      refresh();return;
    }
    if(type==='publicIp'&&u===boss){
      if(!ipLookup){
        ipLookup=(test?Promise.resolve(''):publicIPv4().catch(()=>''));
        ipLookup.finally(()=>setTimeout(()=>{ipLookup=undefined},3000).unref());
      }
      ipLookup.then(ip=>send(ws,{type:'publicIp',ip,request:msg.request}));
      return;
    }
    if(type==='external' && u===boss)return configureHosting(ws,msg);
    if(!games.has(game))return;
    if(type==='rateGame'||type==='exitRating'){
      if(!hasRatingAccess(u))return;
      if(type==='exitRating'){
        const offer=ws.exitRating;
        if(offer?.game!==game)return;
        ws.exitRating=null;
        if(msg.stars==null)return;
        if(offer.profile!==u.dashboardProfile?.profileId||roomRating(game,u).mine)return;
      }else if(!inRoom(ws,u,game)||u.gameTabs.get(game)?.watch)return;
      if(ratings.vote(game,u,msg.stars)){
        publishRating(game);
        syncAccountRatings(u);
      }else send(ws,roomRating(game,u));
      return;
    }
    if(type==='backToRoom'){
      rooms.get(game)?.backToRoom?.(u,ws,msg.key);
      return;
    }
    if(type==='ready'||type==='readyAll'){
      if(type==='readyAll'&&u.id!==rooms.get(game)?.leaderId)return;
      const room=rooms.get(game);
      if(room?.readiness.snapshot(room.status(),sessions.values())&&room.readiness.vote(u,ws,msg))refresh();
      return;
    }
    if(type==='invitePlayer'){
      const reply=(message,sent=false)=>send(ws,{type:'inviteStatus',message,sent,game,target:msg.target});
      if(!u.name||u.playing.get(game)?.readyState!==1||!rooms.has(game))return reply('Du bist nicht in diesem Spielraum.');
      const recipient=users().find(p=>p.id===msg.target);
      if(!recipient?.name||recipient===u||recipient.playing.size||!recipient.party.size)return reply('Dieser Spieler ist nicht mehr in der Lobby.');
      const now=Date.now();
      if(now<recipient.inviteAfter||now<u.nextInvite)return reply('Bitte warte kurz vor der nächsten Einladung.');
      const peers=[...recipient.party].filter(peer=>peer.readyState===1&&peer.bufferedAmount<131072);
      if(!peers.length)return reply('Dieser Spieler ist gerade nicht erreichbar.');
      const watch=asViewer(rooms.get(game),recipient,!!series&&!series.hasSeat(recipient.id));
      recipient.inviteAfter=now+8000;
      u.nextInvite=now+500;
      for(const peer of peers)send(peer,{type:'gameInvite',from:u.id,game,watch});
      reply('Einladung an '+recipient.name+' gesendet.',true);
      return;
    }
    if(type==='leave'){
      if(msg.round!=null&&msg.round!==series?.round)return;
      leave(u,game,ws.protocol);refresh();return;
    }
    const request=Number.isSafeInteger(msg.request)?msg.request:undefined;
    const deny=message=>send(ws,{type:'denied',game,request,message});
    if(series&&(type!=='open'||!series.active||series.game!==game||(!series.hasSeat(u.id)&&msg.watch!==true)))
      return deny('Hier läuft eine Party-Session. Öffne den Spielplan in der Lobby.');
    if(type==='open'){
      if(!rooms.has(game)){
        if(!u.name||msg.invite||msg.watch)return deny('Dieses Spiel ist geschlossen.');
        try{openRoom(game,null,u)}
        catch{return deny('Dieses Spiel konnte nicht geöffnet werden. Prüfe, ob die EXE vollständig ist.')}
      }
      const watch=asViewer(rooms.get(game),u,msg.watch===true&&(!series||!series.hasSeat(u.id)));
      refresh();send(ws,{type:'enter',game,request,watch});return;
    }
    if(type==='close'&&(u.host||u.id===rooms.get(game)?.leaderId)){closeRoom(game);refresh()}
  });
}
server.on('upgrade',upgrade);
function upgrade(req,socket,head){
  socket.on('error',()=>{});
  if(!permitted(req)||req.headers.origin!==(external(req)?'https://':'http://')+req.headers.host || wss.clients.size>=256)
    return socket.destroy();
  const id=gameId(req.url.match(/^\/socket\/([a-z][a-z0-9]*)(?:\?watch=1)?$/)?.[1]);
  if(phoneBrowser(req)&&id!=='party'&&id!=='jumpprix'&&id!=='tv')return socket.destroy();
  if(id==='tv'?!tvAccess(req):id!=='party'&&!games.has(id))return socket.destroy();
  wss.handleUpgrade(req,socket,head,ws=>{
    ws.on('error',()=>{});
    ws.external=external(req);
    const u=id==='tv'?null:identify(req);
    if(id!=='tv'&&(!u || (id!=='party'&&!u.name)))return ws.close(4003,'Lobby neu öffnen');
    ws.host=u===boss;
    ws.alive=true;
    ws.on('pong',data=>{
      if(data.toString()!==String(ws.pingStart))return;
      ws.alive=true;
      ws.rtt=Math.max(1,Math.round(performance.now()-ws.pingStart));
    });
    measurePing(ws);
    let at=Date.now(),n=0;
    ws.on('message',()=>{
      if(Date.now()-at>1000){at=Date.now();n=0}
      if(++n>(id==='party'?35:180))ws.terminate();
    });
    if(id==='tv')return tv.connect(ws,refresh,()=>brawl.frame());
    if(id==='party')return lobby(ws,u);
    const requested=req.url.endsWith('?watch=1')&&(!series||!series.hasSeat(u.id));
    if(series&&(!series.active||series.game!==id||(!series.hasSeat(u.id)&&!requested)))
      return ws.close(4001,'Party-Session');
    const room=rooms.get(id);
    if(!room)return ws.close(4001,'Spiel geschlossen');
    // The last seat may have filled while the game frame was loading.
    const watch=asViewer(room,u,requested);
    const old=u.playing.get(id);
    if(old){room.audience.delete(old);old.close(4002,'Anderer Tab')}
    const previous=u.gameTabs.get(id);
    u.gameTabs.set(id,{tab:ws.protocol,watch,played:!watch&&previous?.played===true&&previous.tab===ws.protocol});
    for(const tab of u.party)if(tab.protocol===ws.protocol)tab.exitRating=null;
    if(watch){
      room.audience.set(ws,u.portraitKey);
    }else{
      room.disconnected.delete(u.id);
    }
    u.playing.set(id,ws);
    for(const tab of u.party)if(inRoom(tab,u,id)){
      sendHistory(tab,u,room.chat,id);
      send(tab,roomRating(id,u));
    }
    for(const tab of u.party)missedFrames.delete(tab);
    ws.on('close',()=>{
      room.audience.delete(ws);
      if(u.playing.get(id)===ws){
        u.playing.delete(id);
        if(!watch){room.disconnected.add(u.id);room.depart(u,true)}
      }
      u.seen=Date.now();
      if(rooms.get(id)===room)refresh();
    });
    if(watch)room.watch(ws,identity(u));
    else {room.connect(ws,{...identity(u),host:room.leaderId===u.id});room.joined(u)}
    refresh();
  });
}
setInterval(()=>refresh(),500).unref();
function measurePing(ws){
  ws.pingStart=performance.now();
  ws.ping(String(ws.pingStart));
}
// Send latency separately so idle parties don't rebuild the roster or game cards.
let previousPings='';
setInterval(()=>{
  const values={};
  for(const u of sessions.values()){
    if(!u.name)continue;
    const sockets=[...u.playing.values(),...u.party];
    const peer=sockets.find(s=>s.readyState===1&&s.rtt!=null);
    if(peer)values[u.id]=peer.rtt;
  }
  const json=JSON.stringify(values);
  for(const u of sessions.values())for(const ws of u.party){
    if(!u.name||ws.hasPings&&json===previousPings)continue;
    send(ws,{type:'pings',values});
    ws.hasPings=true;
  }
  previousPings=json;
},1000).unref();
setInterval(()=>{
  for(const ws of wss.clients){
    if(!ws.alive || ws.bufferedAmount>1024*1024){ws.terminate();continue}
    ws.alive=false;
    if(ws.readyState===1)measurePing(ws);
  }
  for(const [key,u] of sessions)if(!u.host && !u.party.size && !u.playing.size && Date.now()-u.seen>30*3600000)sessions.delete(key);
  networks();refresh();
},8000).unref();

function openBrowser(url){
  if(process.platform==='darwin'&&automatic){
    const browser=spawn('/usr/bin/open',[url],{stdio:'ignore',detached:true});
    browser.on('error',()=>console.warn('LANcade im Browser öffnen: '+url));
    browser.unref();
    return;
  }
  if(!automatic)return;
  const proc=spawn((process.env.SystemRoot||'C:\\Windows')+'\\System32\\rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore',detached:true});
  proc.on('error',()=>console.log('Bitte die Host-Adresse im Browser öffnen.'));
  proc.unref();
}
function stopDesktop(code){
  gateway.close();
  activateDesktop=null;
  series?.report?.abort();
  server.close();
  for(const id of rooms.keys())closeRoom(id);
  for(const ws of wss.clients)ws.terminate();
  // Give the embedded workers time to exit and remove their temporary files.
  process.exitCode=code;
  setTimeout(()=>process.exit(code),7000).unref();
}
function listen(){
  cookieName='lancade'+port;
  server.listen(port,test?'127.0.0.1':'0.0.0.0');
}
function failure(err){
  if(!['EADDRINUSE','EACCES'].includes(err.code)||port>=startPort+29){
    console.error('Kein freier Anschluss. '+err.message);
    if(desktop)launchDesktop(0,test,stopDesktop);
    else if(automatic)setTimeout(()=>process.exit(1),20000);
    else process.exitCode=1;
    return;
  }
  const next=()=>{port++;listen()};
  if(!automatic)return next();
  const timeout=AbortSignal.timeout(600);
  const headers=desktop?{'X-LANcade-Activate':'desktop'}:{};
  fetch('http://127.0.0.1:'+port+'/__lancade',{headers,signal:timeout,redirect:'error'}).then(async r=>{
    const s=await r.text();
    if(desktop){
      if(s===signature&&r.headers.get('X-LANcade-Desktop')==='active')process.exit(0);
      return next();
    }
    if(s===signature) {openBrowser('http://127.0.0.1:'+port+'/');setTimeout(()=>process.exit(0),100)}
    else next();
  }).catch(next);
}
server.on('error',failure);
function handheldReady(){
  writeFileSync('ready.tmp',port+' '+localKey);
  renameSync('ready.tmp','ready');
}
server.on('listening',()=>{
  if(!test){
    scheduleRatingRefresh();
    setInterval(()=>{
      if(users().some(u=>u.party.size))scheduleRatingRefresh();
    },60000).unref();
  }
  if(handheld){
    if(!handheldLan)return handheldReady();
    const guests=http.createServer(httpOptions,serve);
    guests.maxConnections=server.maxConnections;
    guests.on('upgrade',upgrade);
    let guestPort=8787;
    guests.on('error',err=>{
      if(!guests.listening && ['EADDRINUSE','EACCES'].includes(err.code) && guestPort<8816)
        return guests.listen(++guestPort,handheldLan);
      writeFileSync('failed',err.message);
    });
    guests.once('listening',()=>{
      chosen='http://'+handheldLan+':'+guestPort+'/';
      origins=[{name:'LAN',url:chosen}];
      advertise(guests,()=>chosen,version,tv.accepting,()=>boss.name);
      handheldReady();
    });
    guests.listen(guestPort,handheldLan);
    return;
  }
  networks();
  if(!test)advertise(server,()=>hostingMode==='internet'?'':chosen,version,tv.accepting,()=>boss.name);
  const url='http://127.0.0.1:'+port+'/';
  if(desktop){
    activateDesktop=launchDesktop(port,test,stopDesktop);
    return;
  }
  process.title='LANcade | Party-Server';
  console.log('\n  L A N C A D E     /     Party-Server\n\n  Host      '+url);
  for(const o of origins)console.log('  Gäste     '+o.url+'    ('+o.name+')');
  if(!origins.length)console.log('  Kein LAN gefunden. Verbinde den Host mit einem bestehenden Netzwerk.');
  console.log('\n  Dieses Fenster und den Host-Tab während der Party offen lassen.\n  Schließen beendet alle Spiele.\n');
  openBrowser(url);
});
if(isSea()){
  // No HTTP listener (including test mode) or WebView until the gate permits play.
  Promise.resolve().then(()=>updateGate(options)).then(ready=>{
    if(!ready)return;
    offlineCheck=ready==='OFFLINE';
    listen();
  }).catch(error=>{console.error(error.message);process.exitCode=1});
}else listen();
