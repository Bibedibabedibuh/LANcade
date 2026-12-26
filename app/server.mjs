import http from 'node:http';
import { networkInterfaces } from 'node:os';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { isSea, getAsset, getAssetKeys } from 'node:sea';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unpackPacks } from './games/kart95/bundle.mjs';
import { installPacks } from './games/kart95/packs.mjs';
import { WebSocketServer } from 'ws';
import { hostingConfig,publicIPv4 } from './hosting.mjs';
import { httpsGateway } from './https-gateway.mjs';
import { createPartyWifi,checkHelper } from './party-wifi.mjs';
import { Brawl } from './brawl.mjs';
import { createGame as kickring } from './games/kickring/index.mjs';
import { createGame as dagebaem } from './games/dagebaem/index.mjs';
import { createGame as jetoni } from './games/jetoni/index.mjs';
import { createGame as rohrkrepierer } from './games/rohrkrepierer/index.mjs';
import { createGame as rtminigolf } from './games/rtminigolf/index.mjs';
import { createGame as galopp } from './games/galopp/index.mjs';
import { createGame as jumpprix } from './games/jumpprix/index.mjs';
import { createGame as jumpRace } from './games/jumpprix/race-room.mjs';
import { localWorld } from './games/jumpprix/snes.mjs';
import { createGame as kart95 } from './games/kart95/index.mjs';
import { createGame as cableclash } from './games/cableclash/index.mjs';
import { createGame as tauziehen } from './games/tauziehen/index.mjs';
import { createGame as hoehenrausch } from './games/hoehenrausch/index.mjs';
import { createGame as motocross } from './games/motocross/index.mjs';
import { createGame as jetpackjumble } from './games/jetpackjumble/index.mjs';
import { createGame as toyboxtnt } from './games/toyboxtnt/index.mjs';
import { createGame as triggerfriends } from './games/triggerfriends/index.mjs';
import { createGame as aimgott } from './games/aimgott/index.mjs';
import { createGame as galaxy } from './games/galaxy/index.mjs';
import { createGame as panic } from './games/panic/index.mjs';
import { createGame as brickstorm } from './games/brickstorm/index.mjs';
import { createGame as castle } from './games/castle/index.mjs';
import { createGame as thronewars } from './games/thronewars/index.mjs';
import { PartySeries } from './series.mjs';
import { createReadiness } from './readiness.mjs';
import { portrait, servePortrait, uniqueName } from './profile.mjs';
import { Dashboard, profileColor } from './dashboard.mjs';
import { dashboardStore } from './dashboard-store.mjs';
import { launchDesktop } from './desktop.mjs';
import { updateGate } from './update.mjs';

const games = new Map(Object.entries({kickring,dagebaem,jetoni,galopp,aimgott,galaxy,panic,brickstorm,toyboxtnt}));
games.set('hoehenrausch',hoehenrausch);
games.set('motocross',motocross);
games.set('jetpackjumble',jetpackjumble);
games.set('cableclash',cableclash);
games.set('tauziehen',tauziehen);
games.set('jumpprix',jumpprix);
games.set('kart95',kart95);
games.set('rohrkrepierer',rohrkrepierer);
games.set('rtminigolf',rtminigolf);
games.set('triggerfriends',triggerfriends);
const seriesGames = new Map(games);
games.set('castle',castle);
games.set('thronewars',thronewars);
// Accept pre-rename clients at the boundary. Rooms, plans and reports share one ID.
const renamedGames=new Map([['kabelsalat','cableclash'],['duesenchaos','jetpackjumble'],['bombenstimmung','toyboxtnt']]);
const gameId=id=>renamedGames.get(id)??id;
const options = new Set(process.argv.slice(2));
const version = JSON.parse(isSea() ? getAsset('package.json','utf8') :
    readFileSync(new URL('./package.json',import.meta.url),'utf8')).version;
const signature = 'LANcade-'+version;
const test = options.has('--test');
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
const files = isSea() ? getAssetKeys().filter(k=>k.startsWith('public/')).map(k=>k.slice(7)) : publicFiles();
for (const name of files) {
  if(!name.split('/').every(part=>/^[\w-][\w.-]*$/.test(part)))continue;
  const type=mime[extname(name)];
  if (!type) continue;
  const data = isSea() ? Buffer.from(getAsset('public/'+name)) : readFileSync(new URL(name,root));
  assets.set('/'+name,{data,type,etag:'"'+createHash('sha256').update(data).digest('hex').slice(0,20)+'"'});
}

// Choose matching room and client once per server process.
const jumpWorld=localWorld();
if(!jumpWorld){
  games.set('jumpprix',jumpRace);
  seriesGames.set('jumpprix',jumpRace);
  const prefix='/jumpprix/race/';
  for(const [name,file] of assets)if(name.startsWith(prefix))
    assets.set('/jumpprix/'+name.slice(prefix.length),file);
}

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
const retiredWifi=new Set();
let beforeAdapters=null;
function networks() {
  if(test && desktop)return; // A loopback-only desktop must not advertise LAN invitations.
  const list=[];
  for(const [name,addrs] of Object.entries(networkInterfaces())) {
    for(const {address,family,internal} of addrs) {
      if(internal || family!=='IPv4' || !privateIp(address)||retiredWifi.has(address))continue;
      // A new adapter can appear before Windows reports READY. Don't treat
      // the unverified interface as a trusted LAN or offer it for invitations.
      if(beforeAdapters&&!beforeAdapters.has(address)&&address!==wifiScope?.ip)continue;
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
let externalScope=null,wifiScope=null;
function guestScope(req){
  if(external(req))return externalScope;
  if(wifiScope&&req.socket.localAddress===wifiScope.ip)return wifiScope;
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
  if(external(req))return true;
  if(retiredWifi.has(req.socket.localAddress))return false;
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
function makeUser(host=false,scope=null){
  const u={id:randomUUID(),portraitKey:randomUUID(),name:host?'Host':'',host,avatar:sessions.size%12, key:token(), party:new Set(),playing:new Map(),gameTabs:new Map(),seen:Date.now()};
  u.scope=scope;
  sessions.set(u.key,u);
  return u;
}
const boss=makeUser(true);
boss.device='host';
const users=()=>[...sessions.values()];
const dashboard=new Dashboard({
  store:test?{load(){},save(){}}:dashboardStore(),
  request:test?async()=>{throw Error('Offline test')}:undefined,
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
const identity=({id,name,host,avatar,guestColor,dashboardProfile,picture,portraitKey})=>({id,name,host,avatar,portraitKey,
  ...(dashboardProfile?{linked:true,avatarUrl:picture?.path,profileColor:profileColor(dashboardProfile.color)}:
    guestColor?{profileColor:guestColor}:{}),
});
function taken(u,name){
  const key=name.toLowerCase();
  return users().some(p=>p!==u&&p.name.toLowerCase()===key&&
    (p.host||p.party.size||p.playing.size||series?.players.has(p.id)||Date.now()-p.seen<15000))||
    (u.name.toLowerCase()!==key&&[...rooms.values()].some(g=>g.status().names?.some(n=>n.toLowerCase()===key)));
}
function selfIdentity(u){
  const keyProfile=u.dashboardProfile&&createHash('sha256').update('keys:'+u.dashboardProfile.profileId).digest('hex');
  return {type:'me',...identity(u),keyProfile,nameConflict:u.nameConflict,playOnly:!!u.scope};
}
function publishIdentity(u){
  const player=identity(u);
  series?.profile(player);
  if(series?.report&&series.players.has(u.id)){series.report.sync(seriesPlayers());series.report.publish()}
  for(const s of u.party){
    send(s,selfIdentity(u));
    welcomeChat(s,u);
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
// The Jump Prix invite is the mobile entry point. Other games keep their
// desktop restriction, including on direct socket connections.
const phoneBrowser=req=>/iPhone|iPod|Windows Phone|Android.*Mobile|Opera Mini|BlackBerry|webOS/i.test(req.headers['user-agent']||'');
const server=http.createServer({headersTimeout:10000,requestTimeout:12000},(req,res)=>{
  const fail=(n,msg)=>{res.writeHead(n,{'Content-Type':'text/plain; charset=utf-8'});res.end(msg)};
  if(!permitted(req))return fail(403,'Dieser Zugang ist für die Party nicht freigegeben.');
  if(req.method!=='GET' && req.method!=='HEAD')return fail(405,'GET erforderlich.');
  let path=req.url.split('?')[0];
  if(path==='/__lancade' && local(req)){
    if(activateDesktop && req.headers['x-lancade-activate']==='desktop'){
      activateDesktop();
      res.setHeader('X-LANcade-Desktop','active');
    }
    return res.end(signature);
  }
  if(path.startsWith('/player-avatar/')){
    const image=identify(req)?.name&&users().find(u=>u.picture?.path===path)?.picture;
    if(!image)return fail(404,'Nicht gefunden.');
    return servePortrait(image,req,res);
  }
  if(path==='/health')return res.end('OK');
  path=path.replace(/^\/([a-z][a-z0-9]*)\//,(_,id)=>'/'+gameId(id)+'/');
  if(path==='/kabelArt.webp')path='/cableclashArt.webp';
  if(path==='/bombArt.webp')path='/toyboxtntArt.webp';
  if(path==='/duesenArt.webp')path='/jetpackjumbleArt.webp';
  if(path.endsWith('/'))path+='index.html';
  if(path.startsWith('/kart95/packs/') && !identify(req))return fail(404,'Nicht gefunden.');
  const file=assets.get(path);
  if(!file)return fail(404,'Nicht gefunden.');
  const jumpPage=path==='/jumpprix/index.html';
  const jumpInvite=path==='/index.html'&&new URLSearchParams(req.url.split('?')[1]).get('spiel')==='jumpprix';
  if(path.endsWith('.html')&&phoneBrowser(req)&&!jumpPage&&!jumpInvite)return fail(403,'Öffne diesen Link auf einem PC oder Laptop, um LANcade zu spielen. / Open this link on a PC or laptop to play LANcade.');
  const home=path==='/index.html';
  if(home&&!page(req,res))return fail(503,'Party ist voll.');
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
});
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
  if(next.mode==='internet'&&!['off','failed'].includes(wifi.status().phase))
    return reply('Beende zuerst das Party-WLAN oder wähle LAN + Internet.');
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
const wifiUrl=ip=>'http://'+ip+':'+port+'/';
let wifiAddress='',beforeWifi='',hostExitTimer;
const wifi=createPartyWifi({
  enabled:!test&&process.platform==='win32',
  port:()=>port,
  hasAddress:ip=>Object.values(networkInterfaces()).some(entries=>entries.some(a=>a.address===ip&&!a.internal)),
  notify(status){
    if(status.phase==='starting'&&!status.stage){
      beforeWifi=chosen;
      beforeAdapters??=new Set(origins.map(o=>new URL(o.url).hostname));
    }
    if(status.phase==='on'){
      retiredWifi.delete(status.ip);
      if(!wifiScope){
        for(const peer of wss.clients)if(peer.localIp===status.ip)peer.terminate();
        wifiScope={ip:status.ip,after:chatId};
      }
    }else if(wifiScope){
      // Revoke the sessions now, even when the OS is slow to remove the IP.
      retiredWifi.add(wifiScope.ip);
      for(const peer of wss.clients)if(peer.localIp===wifiScope.ip)peer.terminate();
      wifiScope=null;
    }
    if(status.phase==='off'||status.phase==='failed'&&status.error!=='STOP_UNCONFIRMED')beforeAdapters=null;
    networks();
    if(status.phase==='on'){
      wifiAddress=wifiUrl(status.ip);
      chosen=wifiAddress;
    }else if(status.phase!=='starting'){
      if(wifiAddress)origins=origins.filter(o=>o.url!==wifiAddress);
      chosen=origins.find(o=>o.url===beforeWifi)?.url||origins[0]?.url||'';
      if(status.phase!=='stopping')wifiAddress=beforeWifi='';
    }
    // A session password never goes into the general party state.
    for(const ws of boss.party)send(ws,{type:'wifi',...status});
    refresh();
  }
});
function closeRoom(id) {
  const room=rooms.get(id);
  if(!room)return;
  rooms.delete(id);
  for(const u of sessions.values()){
    u.gameTabs.delete(id);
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
  u.gameTabs.delete(id);
  const s=u.playing.get(id);
  u.playing.delete(id);
  if(s){room?.audience.delete(s);s.close(4004,'Lobby')}
  if(owner.watch)return;
  const running=room?.status().phase==='running';
  if(running)room.left.add(u.id);
  room?.disconnected.delete(u.id);
  // A watching audience may still need the module's final standings (e.g. Kart Cup).
  if(running&&room.alone(u)&&(series||!room.audience.size)){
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
  function broadcastView(data){
    if(!audience.size)return;
    if(typeof data==='function')data=data();
    for(const ws of audience.keys())if(ws.readyState===1&&ws.bufferedAmount<131072)ws.send(data);
  }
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
    host,session:!!owner,onChange:()=>{if(vacant)elect();refresh()},broadcastView,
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
      if(!dashboard.event){launch();return}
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
      readiness.reset();
      left.clear();
      if(owner){
        starters=[...ids];
        owner.report?.start(owner.round,delay,ids);
        return;
      }
      single?.abort();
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
        resultTimer=setTimeout(()=>{if(awaitingResult())settleRound()},4500).unref();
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
  const ready=room.readiness.snapshot(status,sessions.values());
  const watchOnly=rosterLocked(status)||status.count>=status.max&&!status.replaceable;
  return {...status,quitIds:status.phase==='running'?[...room.left]:[],leaderId:room.leaderId,ready,spectate:true,watchOnly,viewerKeys:[...new Set(room.audience.values())]};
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
  const ip=wifi.status().ip;
  let wifiGuests=0;
  for(const u of sessions.values())if(u.name && (u.party.size || u.playing.size)){
    const game=[...u.playing.keys()][0]||null;
    users.push({...identity(u),game,watching:!!u.gameTabs.get(game)?.watch});
    if(ip && u!==boss && [...u.party].some(ws=>ws.localIp===ip&&ws.readyState===1))wifiGuests++;
  }
  const active={};
  for(const [k,g] of rooms)active[k]=roomStatus(g);
  // The hotspot takes over the QR code, but the host can still invite LAN players.
  const homeOrigin=wifiAddress
    ? (origins.find(o=>o.url===beforeWifi&&o.url!==wifiAddress)||
       origins.find(o=>o.url!==wifiAddress&&o.rank<3))?.url||''
    : chosen;
  return {type:'state',users,active,series:series?.snapshot()??null,origins,chosen,homeOrigin,hostingMode,externalHost,proxy:proxyStatus(),wifiGuests,version,offlineCheck};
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
  for(const u of sessions.values()){
    if(!u.name||u.playing.size)continue;
    for(const ws of u.party)if(changed||missedFrames.has(ws))sendArena(ws,json);
  }
},40).unref();
let last='';
function refresh(force=false) {
  const state=snapshot(),json=JSON.stringify(state);
  if(!force && json===last)return;
  last=json;
  // Stamp only outgoing changes so clients can draw the countdown locally,
  // without a stream of full lobby snapshots or synchronized device clocks.
  const guestState={type:'state',users:state.users,active:state.active,series:state.series,origins:[],chosen:'',hostingMode,externalHost,version};
  brawl.sync(state.users);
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
    send(ws,{type:'wifi',...wifi.status()});
  }
  refresh(true);
  welcomeChat(ws,u);
  if(u.name&&!u.playing.size)sendArena(ws,JSON.stringify(brawl.frame()));
  ws.on('close',()=>{
    missedFrames.delete(ws);
    u.party.delete(ws);u.seen=Date.now();
    if(u===boss&&!boss.party.size){
      clearTimeout(hostExitTimer);
      hostExitTimer=setTimeout(()=>{if(!boss.party.size){configureHosting(null,{mode:'lan',address:''});wifi.stop()}},5000).unref();
    }
    refresh();
  });
  ws.on('message',raw=>{
    if(ws.readyState!==1)return;
    let msg;try{msg=JSON.parse(raw)}catch{return}
    if(!msg || typeof msg!=='object')return;
    const {type}=msg,game=gameId(msg.game);
    const error=message=>send(ws,{type:'error',message});
    if(type==='ping'){send(ws,{type:'pong'});return}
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
    if(type==='wifi'){
      if(u!==boss)return error('Nur am Host-PC verfügbar.');
      if(msg.action==='start'&&(configuring||hostingMode==='internet'))return error('Party-WLAN benötigt LAN oder LAN + Internet.');
      if(msg.action==='start')wifi.start();
      else if(msg.action==='stop')wifi.stop();
      else send(ws,{type:'wifi',...wifi.status()});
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
      if(['off','failed'].includes(wifi.status().phase)&&origins.some(o=>o.url===msg.url))chosen=msg.url;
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
server.on('upgrade',(req,socket,head)=>{
  socket.on('error',()=>{});
  if(!permitted(req)||req.headers.origin!==(external(req)?'https://':'http://')+req.headers.host || wss.clients.size>=256)
    return socket.destroy();
  const id=gameId(req.url.match(/^\/socket\/([a-z][a-z0-9]*)(?:\?watch=1)?$/)?.[1]);
  if(phoneBrowser(req)&&id!=='party'&&id!=='jumpprix')return socket.destroy();
  if(id!=='party'&&!games.has(id))return socket.destroy();
  wss.handleUpgrade(req,socket,head,ws=>{
    ws.on('error',()=>{});
    ws.localIp=req.socket.localAddress;
    ws.external=external(req);
    const u=identify(req);
    if(!u || (id!=='party'&&!u.name))return ws.close(4003,'Lobby neu öffnen');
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
    u.gameTabs.set(id,{tab:ws.protocol,watch});
    if(watch){
      room.audience.set(ws,u.portraitKey);
    }else{
      room.disconnected.delete(u.id);
    }
    u.playing.set(id,ws);
    for(const tab of u.party)if(inRoom(tab,u,id))sendHistory(tab,u,room.chat,id);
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
});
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
  wifi.stop();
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
server.on('listening',()=>{
  networks();
  const url='http://127.0.0.1:'+port+'/';
  if(desktop){
    activateDesktop=launchDesktop(port,test,stopDesktop);
    return;
  }
  process.title='LANcade | Party-Server';
  console.log('\n  L A N C A D E     /     Party-Server\n\n  Host      '+url);
  for(const o of origins)console.log('  Gäste     '+o.url+'    ('+o.name+')');
  if(!origins.length)console.log('  Kein LAN gefunden. Im Browser kannst du das Party-WLAN starten.');
  console.log('\n  Dieses Fenster und den Host-Tab während der Party offen lassen.\n  Schließen beendet alle Spiele und das Party-WLAN.\n');
  openBrowser(url);
});
if(options.has('--check-wifi')){
  checkHelper().then(result=>{
    console.log(result);
    if(result!=='CHECKED')process.exitCode=1;
  });
}else if(isSea()){
  // No HTTP listener (including test mode) or WebView until the gate permits play.
  Promise.resolve().then(()=>updateGate(options)).then(ready=>{
    if(!ready)return;
    offlineCheck=ready==='OFFLINE';
    listen();
  }).catch(error=>{console.error(error.message);process.exitCode=1});
}else listen();
