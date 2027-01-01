// Jetoni Wars Finale. This private simulation process has no listening socket.
// LANcade owns identity, authorization, HTTP and WebSocket connections.
using System;
using System.Text;
using System.Threading;
#if PORTABLE
using System.Text.Json;
using System.IO;
using Microsoft.Win32.SafeHandles;
#else
using System.Web.Script.Serialization;
#endif
using System.Linq;
using System.Diagnostics;
using System.Reflection;
using System.Collections.Generic;

[assembly: AssemblyTitle("LANcade – Jetoni Wars")]
[assembly: AssemblyProduct("LANcade")]

class PartyEngine {
#if ANDROID_WORKER
    // Android's System.Console doesn't implement OpenStandardInput.
    static class Console {
        static readonly StreamReader input=new StreamReader(new FileStream(new SafeFileHandle(IntPtr.Zero,false),FileAccess.Read),Encoding.UTF8);
        static readonly StreamWriter output=new StreamWriter(new FileStream(new SafeFileHandle(new IntPtr(1),false),FileAccess.Write),new UTF8Encoding(false)){AutoFlush=true};
        public static string ReadLine(){return input.ReadLine();}
        public static void WriteLine(string line){output.WriteLine(line);}
    }
#endif
    class Message {
        public string op,id,name,portraitKey;
        public bool session;
        public int channel;
        public long? ack;
        public bool trayAck;
        public Input input;
        public string[] readyIds,botNames;
    }
    class Peer {
        public string id,name;
        public int channel,since,sent;
        public bool idle,watch;
        // Correlation IDs are per connection, not necessarily consecutive.
        // Bound memory even for a 24-hour game. Legacy clients omit the ID.
        readonly Queue<long> orders=new Queue<long>();
        int orderRound;
        public bool AcceptOrder(int round,long? id){
            if(!id.HasValue)return true;
            if(orderRound!=round){orders.Clear();orderRound=round;}
            if(orders.Contains(id.Value))return false;
            if(orders.Count>=128)orders.Dequeue();
            orders.Enqueue(id.Value);
            return true;
        }
    }

    static readonly Game game=new Game();
    static readonly Stopwatch clock=Stopwatch.StartNew();
    // Commands can arrive between two simulation ticks. Use the same monotonic clock.
    static bool PastGong {get{return game.Active&&game.end!=0&&clock.ElapsedMilliseconds>=game.end;}}
#if PORTABLE
    // Keep the worker's field-based wire format on runtimes without System.Web.
    static class json {
        static readonly JsonSerializerOptions options=new JsonSerializerOptions{IncludeFields=true,MaxDepth=16};
        public static string Serialize(object value){return JsonSerializer.Serialize(value,options);}
        public static T Deserialize<T>(string line){return JsonSerializer.Deserialize<T>(line,options);}
    }
#else
    static readonly JavaScriptSerializer json=new JavaScriptSerializer {RecursionLimit=16};
#endif
    static readonly Dictionary<string,Peer> clients=new Dictionary<string,Peer>();
    static readonly Dictionary<string,int> offline=new Dictionary<string,int>();
    // Dedicated public image keys keep internal party IDs out of browser frames.
    static readonly Dictionary<string,string> portraits=new Dictionary<string,string>();
    static readonly HashSet<string> departed=new HashSet<string>();
    static string hostId,lastStatus;
    static bool session;
    static Player Seat(string id){return game.players.Find(p=>!p.bot&&!p.left&&p.key==id);}

    // Gameplay commands from the original Finale server. Identity is supplied
    // by LANcade and each removal also checks the name of the displayed seat.
    static string[] botNames=new string[0];
    static string NameKey(string name){
        name=(name??"").Trim();
        return name.StartsWith("BOT ",StringComparison.OrdinalIgnoreCase)?name.Substring(4).Trim():name;
    }
    static void Reseat(){
        var taken=new HashSet<string>(game.players.Where(p=>!p.bot).Select(p=>NameKey(p.name)),StringComparer.OrdinalIgnoreCase);
        // Reserve surviving seats first, even if an earlier seat needs a new name.
        foreach(var p in game.players)if(p.bot&&!taken.Add(NameKey(p.name)))p.name="";
        int bot=0;
        for(int i=0;i<game.players.Count;i++){
            Player p=game.players[i];
            p.id=i;
            if(!p.bot||!String.IsNullOrEmpty(p.name))continue;
            p.name=botNames.FirstOrDefault(n=>taken.Add(NameKey(n)));
            if(p.name==null){ // Legacy worker protocol without a name pool.
                do{p.name="BOT "+(++bot);}while(!taken.Add(NameKey(p.name)));
            }
        }
    }
    static string Bots(Input c){
        if(!c.round.HasValue)return "Die Runde hat gewechselt.";
        if(c.cmd=="botLevel"){
            if(game.mode!="lobby"||c.level<0||c.level>2)return "Ungültige Bot-Stärke.";
            var bot=game.players.Find(p=>p.bot&&p.id==c.target&&p.name==c.name);
            if(bot==null)return "Die Plätze haben sich geändert.";
            bot.botLevel=c.level;
            return "";
        }
        // The first setup screen also offers instant training. Those three
        // practice opponents do not count as selected seats in a LAN match.
        if(game.mode=="demo"&&game.end==0&&c.cmd!="removeBot"&&c.cmd!="clearBots"){
            game.players.RemoveAll(x=>x.bot);
            game.Reset("lobby");
        }
        if(game.mode!="lobby")return "Nur in der Lobby.";
        if(c.cmd=="clearBots"){
            game.players.RemoveAll(x=>x.bot);
        }else if(c.cmd=="removeBot"){
            int last=game.players.FindLastIndex(p=>p.bot&&(c.target==-1||(p.id==c.target&&p.name==c.name)));
            if(last>=0)game.players.RemoveAt(last);
        }else{
            int limit=c.cmd=="fillBots"?12:Math.Min(12,game.players.Count+1);
            var previous=game.players.FindLast(p=>p.bot);
            int level=previous==null?1:previous.botLevel;
            while(game.players.Count<limit){
                game.players.Add(new Player(game.players.Count,"",true,game.startCash){botLevel=level});
            }
        }
        Reseat();
        return "";
    }
    static string Act(Player p,Input c,string[] readyIds){
        Game h=game;
        bool boss=p.key==hostId;
        if(c.cmd=="state"||c.cmd=="idle")return "";
        if(session&&(h.mode=="done"||c.cmd=="demo"||c.cmd=="restart"||c.cmd=="regroup"||(boss&&c.cmd=="quit")))
            return "Die nächste Runde startet in der Party-Lobby.";
        if(c.round.HasValue&&c.round.Value!=h.round)return "Die Runde hat gewechselt.";
        if(PastGong&&c.cmd!="tray")return "Letzter Schub – nur die Fangschale ist noch aktiv.";
        if(c.cmd!="spin"&&h.MustSpin(p))return "Don Jetoni wartet. Dreh zuerst das Pechrad.";
        if(c.cmd=="ready"){
            if(boss||h.mode!="done")return "Die Runde ist noch nicht beendet.";
            p.ready=true;return "";
        }
        if(c.cmd=="quit"){
            if(h.mode!="done"&&h.mode!="lobby")return "Während der Runde kannst du nicht aussteigen.";
            if(boss){
                h.players.RemoveRange(1,h.players.Count-1);h.Reset("closed");
            }else if(h.mode=="lobby"){
                h.players.Remove(p);Reseat();
            }else{
                // Preserve final standings until the host opens the next lobby.
                p.left=true;p.ready=false;p.key=Guid.NewGuid().ToString("N");
            }
            return "";
        }
        if(c.cmd=="drop"||c.cmd=="auto"||c.cmd=="lane"){
            if(!h.Active)return "Bitte warte auf den Start.";
            if(c.lane<0||c.lane>4)return "Ungültige Bahn.";
            if(c.cmd=="lane"){p.lane=c.lane;return "";}
            if(c.cmd=="auto"){p.auto=!p.auto;p.lane=c.lane;if(!p.auto)return "";}
            if(p.cash<=0){p.auto=false;return "Pleite? Frag jemanden nach Jetonis.";}
            if(h.Blocked(p))return c.cmd=="auto"?"":"Die Lady ist noch da.";
            if(h.FlightCount(p)>=h.Cap(p))return c.cmd=="auto"?"":"Dein Fallraster ist voll.";
            if(c.cmd=="drop"&&h.time-p.lastDrop<h.Delay(p))return "Bitte warte bis zum nächsten Einwurf.";
            h.Drop(p,c.lane);
            return "";
        }
        if(c.cmd=="attack"||c.cmd=="spin")return h.Boss(p,c);
        if(c.cmd=="buy"){
            if(h.mode=="demo"&&h.end==0){
                h.end=h.time+h.duration*60000;
                string problem=h.Buy(p,c);
                if(problem!="")h.end=0;
                return problem;
            }
            return h.Buy(p,c);
        }
        if(c.cmd=="tray"){
            if(!h.Active||c.tray<0||c.tray>1400)return "Die Schale ist gerade gesperrt.";
            h.Hold(p,c.tray/100.0);return "";
        }
        if(new[]{"loan","beg","give","ok","no","counter"}.Contains(c.cmd))return h.Deal(p,c);
        if(!boss)return "Nur für den Host.";
        if(c.cmd=="addBot"||c.cmd=="removeBot"||c.cmd=="fillBots"||c.cmd=="clearBots"||c.cmd=="botLevel")return Bots(c);
        if(c.cmd=="restart"&&h.mode=="demo"){h.Reset("demo");return "";}
        if(c.cmd=="regroup"||c.cmd=="restart"){
            if(!h.Active)return "Öffne die Lobby über LAN.";
            h.players.RemoveAll(x=>(x.bot&&h.training)||departed.Contains(x.key));Reseat();h.Reset("lobby");return "";
        }
        if(c.cmd=="lobby"||c.cmd=="start"||c.cmd=="configure"){
            if(h.mode=="run")return "Runde läuft.";
            if(c.cmd!="lobby"&&h.mode!="lobby")return "Bitte zuerst die Lobby öffnen.";
            if(c.cmd=="start"){
                // The worker may already have accepted someone whose seat update
                // hasn't reached Node yet. Only launch the approved live roster.
                var live=h.players.Where(a=>!a.bot&&!a.left&&clients.ContainsKey(a.key)).ToArray();
                if(readyIds!=null&&!new HashSet<string>(readyIds).SetEquals(live.Select(a=>a.key)))
                    return "Die Besetzung hat sich geändert. Starte noch einmal.";
                if(live.Length+h.players.Count(a=>a.bot)<2)return "Warte auf einen Mitspieler.";
            }
            if(c.minutes<1||c.minutes>1440)return "Die Rundendauer muss zwischen 1 Minute und 24 Stunden liegen.";
            decimal startCash=c.startCash??h.startCash;
            if(startCash<1||startCash>50||startCash!=decimal.Truncate(startCash))return "Bitte 1 bis 50 ganze Jetonis als Startguthaben wählen.";
            if(c.cmd!="configure"){
                var n=p.name;
                if(n.Length<1||n.Length>64)return "Ungültiger Spielername.";
                if(h.players.Any(x=>x!=p&&!x.bot&&!x.left&&x.name.Equals(n,StringComparison.OrdinalIgnoreCase)))return "Name schon vergeben.";
                p.name=n;
            }
            h.duration=c.minutes;
            h.startCash=(int)startCash;
            h.rubberBand=c.rubberBand??h.rubberBand;
            if(c.cmd=="configure")return "";
            if(c.cmd=="lobby")h.players.RemoveAll(x=>(x.bot&&h.training)||x.left||departed.Contains(x.key));
            else h.players.RemoveAll(x=>!x.bot&&!clients.ContainsKey(x.key));
            Reseat();
            h.Reset(c.cmd=="lobby"?"lobby":"run");
            return "";
        }
        switch(c.cmd){
            case "remove":
                if(h.mode!="lobby"||c.target<0||c.target==p.id||c.target>=h.players.Count)return "Nur in der Lobby.";
                if(h.players[c.target].bot||c.name!=h.players[c.target].name)return "Die Plätze haben sich geändert.";
                h.players.RemoveAt(c.target);
                Reseat();
                return "";
            case "demo":
                if(h.mode=="run")return "Runde läuft.";
                h.Demo(p);Reseat();return "";
        }
        return "Unbekannte Aktion.";
    }

    static string Join(Peer peer) {
        if(Seat(peer.id)!=null)return "";
        if(PastGong)return "Letzter Schub – warte auf die nächste Lobby.";
        if(game.mode=="demo"){
            game.players.RemoveAll(p=>p.bot);
            game.Reset("lobby");
        }
        if(game.mode!="lobby")return "Die Runde läuft bereits. Warte auf die nächste Lobby.";
        int humans=game.players.Count(p=>!p.bot);
        if(humans>=12)return "Alle 12 Plätze sind belegt.";
        if(game.players.Any(p=>!p.bot&&p.name.Equals(peer.name,StringComparison.OrdinalIgnoreCase)))return "Name schon vergeben.";
        if(game.players.Count>=12)game.players.RemoveAt(game.players.Count-1);
        var player=new Player(humans,peer.name,startCash:game.startCash){key=peer.id};
        game.players.Insert(humans,player);
        Reseat();
        game.events.Add(new Event{seq=++game.seq,type="join",a=player.id});
        return "";
    }

    // One recipient-specific frame. Player keys never enter the response.
    static object Frame(Peer peer,string error,long? ack){
        var h=game;
        var p=peer.watch?h.players.FirstOrDefault():Seat(peer.id);
        if(peer.watch&&peer.id.StartsWith("tv-")&&h.mode=="run"){
            var live=h.players.Where(a=>!a.left&&!a.broke).ToArray();
            if(live.Length>0)p=live[(int)(h.time/10000%live.Length)];
        }
        // The join screen uses this count to decide whether a guest can enter.
        // Lobby bots always yield to a returning player.
        if(p==null)return new {mode=h.mode,count=h.players.Count(a=>!a.bot),error,ack,h.startCash,h.rubberBand,minutes=h.duration};
        bool training=h.training;
        int every=h.LastPush?0:h.CatchEvery(p);
        return new {error,mode=h.mode,me=p.id,admin=peer.id==hostId,peer.watch,ack,round=h.round,training,minutes=h.duration,h.startCash,
            h.rubberBand,catchEvery=every,catchNext=every==0?0:Math.Max(1,every-p.catchCount),
            auto=p.auto,lane=p.lane,used=p.used,started=h.end!=0,
            left=h.end==0?h.duration*60000:Math.Max(0,h.end-h.time),clock=h.time,pot=h.pot,
            lastPush=h.LastPush,movingBoards=h.LastPush?h.MovingBoards:0,
            p.bosses,raid=peer.watch?null:h.CurrentRaid(p),rates=Game.rates,spinMs=Game.SpinMs,occupied=h.FlightCount(p),
            h.bustEnd,h.survivor,p.trayAnchor,p.holdUntil,catchWidth=Game.TrayWidth,sweep=Game.Sweep,
            prices=Game.Prices,fx=h.ShopState(p),rest=Math.Max(0,h.Delay(p)+p.lastDrop-h.time),
            players=h.players.Select(a=>new {a.id,a.name,a.bot,botLevel=a.bot?(int?)a.botLevel:null,partyId=!a.bot&&portraits.ContainsKey(a.key)?portraits[a.key]:null,inserted=h.mode=="done"?a.inserted:0,netGifts=h.mode=="done"?a.netGifts:0,a.cash,a.broke,a.ready,a.left,fx=h.ShopState(a),busy=h.CurrentRaid(a)!=null,score=h.Score(a),online=!a.left&&(a.bot||clients.ContainsKey(a.key))}).ToArray(),
            notes=h.notes.Where(a=>!peer.watch&&(a.from==p.id||a.to==p.id)).ToArray(),loans=h.loans.Where(a=>!peer.watch).ToArray(),events=h.events.Where(e=>e.seq>peer.since&&e.type!="pay"&&e.type!="lent"&&
            (!peer.watch||(e.type!="no"&&e.type!="gift"))&&
            ((e.type!="no"&&e.type!="gift")||e.a==p.id||e.b==p.id)&&
            ((e.type!="drop"&&e.type!="refund"&&e.type!="win"&&e.type!="stack"&&e.type!="miss")||e.a==p.id))
            .Concat(h.payments.Where(e=>!peer.watch&&e.seq>peer.since&&(e.a==p.id||e.b==p.id))).OrderBy(e=>e.seq).ToArray(),
            flights=peer.idle?null:h.flights.Where(f=>f.src==p.id||f.dst==p.id).ToArray(),coins=peer.idle?null:p.field.Select(a=>new[]{(int)Math.Round(a.x*100),(int)Math.Round(a.y*100),a.k,a.id,a.z}).ToArray()
        };
    }

    static void Send(Peer peer,string error="",long? ack=null,bool quit=false){
        object response=quit ? (object)new {quit=true,admin=peer.id==hostId,ack} : Frame(peer,error,ack);
        Console.WriteLine(peer.channel+" "+json.Serialize(response));
        peer.since=game.seq;
        peer.sent=game.time;
    }

    static void Status(){
        var players=game.players.Where(p=>!p.left&&(!p.bot||!game.training)).ToArray();
        var names=players.Select(p=>p.name).ToArray();
        // Use the same public aliases as Frame. The worker's seat keys stay private.
        var portraitKeys=players.Where(p=>!p.bot&&portraits.ContainsKey(p.key)).Select(p=>portraits[p.key]).ToArray();
        string phase=game.mode=="run"?"running":game.mode=="done"?"finished":"lobby";
        bool needsBot=game.mode=="lobby"&&players.Count(p=>p.bot||clients.ContainsKey(p.key))<2;
        bool replaceable=game.mode=="lobby"&&players.Any(p=>p.bot);
        string serialized=json.Serialize(new {phase,count=names.Length,names,portraitKeys,max=12,spectate=false,training=game.mode=="demo",needsBot,replaceable});
        if(lastStatus==serialized)return;
        lastStatus=serialized;
        Console.WriteLine("S "+serialized);
    }

    // This message is private to the launcher. Game.Finish has already settled
    // loans for timed games and kept spendable coins for a knockout.
    static void Result(){
        var players=game.players.Where(p=>!p.bot&&!p.left&&!departed.Contains(p.key)).ToArray();
        var places=new[]{new List<string>(),new List<string>(),new List<string>()};
        foreach(var p in players){
            int rank=game.players.Count(other=>other.cash>p.cash);
            if(rank<places.Length)places[rank].Add(p.key);
        }
        Console.WriteLine("R "+json.Serialize(new {
            places,
            participants=players.Select(p=>p.key).ToArray(),
            reportRows=game.players.Select(p=>new {p.id,p.inserted,p.netGifts}).ToArray()
        }));
    }

    static void TrimSeats(){
        if(game.mode!="lobby")return;
        if(game.players.RemoveAll(p=>p.key!=hostId&&(departed.Contains(p.key)||
            (offline.ContainsKey(p.key)&&game.time-offline[p.key]>=30000)))>0)Reseat();
        departed.Clear();
        foreach(var id in offline.Keys.Where(id=>Seat(id)==null).ToArray())offline.Remove(id);
    }

    static void Publish(Peer except=null){
        Status();
        foreach(var other in clients.Values)if(other!=except)Send(other);
    }

    static bool Dispatch(Message m){
        // Private worker operation. A browser command can only reach Act().
        if(m.op=="debug"){
            bool running=!session && game.Active && !PastGong;
            bool applied=false;
            var input=m.input;
            if(running && input!=null && input.round==game.round){
                var target=game.players.Find(p=>!p.left && p.id==input.target);
                if(target!=null){
                    if(input.cmd=="cash"){
                        target.cash+=50;
                        target.broke=false;
                        applied=true;
                    }else if(input.cmd=="magnet"){
                        target.fx.magnetUntil=game.time+6000;
                        applied=true;
                    }
                }
            }
            if(applied)Publish();
            Console.WriteLine("D "+json.Serialize(new {m.channel,game.round,applied,
                players=game.players.Where(p=>running&&!p.left).Select(p=>new {
                    p.id,p.name,p.cash,magnet=Math.Max(0,p.fx.magnetUntil-game.time)
                }).ToArray()}));
            return true;
        }
        if(m.portraitKey!=null&&m.id!=null)portraits[m.id]=m.portraitKey;
        if(m.op=="init" && hostId==null){
            hostId=m.id;
            session=m.session;
            if(m.botNames!=null)botNames=m.botNames;
            var host=new Player(0,m.name){key=hostId};
            if(session){
                game.players.Add(host);
                game.Reset("lobby");
            }else {game.Demo(host);Reseat();}
            Status();
            return true;
        }
        if(hostId==null || string.IsNullOrEmpty(m.id))return false;
        Peer peer;
        clients.TryGetValue(m.id,out peer);
        if(m.op=="backToRoom"){
            if(!session&&peer!=null&&m.id==hostId&&(game.mode=="run"||game.mode=="done")){
                game.players.RemoveAll(x=>(x.bot&&game.training)||x.left||departed.Contains(x.key));
                Reseat();
                game.Reset("lobby");
                TrimSeats();
                Publish();
            }
            return true;
        }
        if(m.op=="leader"){
            if(Seat(m.id)!=null){
                hostId=m.id;
                Publish();
            }
            return true;
        }
        if(m.op=="profile"){
            if(peer!=null)peer.name=m.name;
            var p=Seat(m.id);
            if(p!=null&&p.name!=m.name&&!game.players.Any(q=>q!=p&&!q.bot&&q.name.Equals(m.name,StringComparison.OrdinalIgnoreCase))){
                p.name=m.name;
                if(game.mode=="lobby")Reseat();
                Publish();
            }
            return true;
        }
        if(m.op=="watch"){
            peer=new Peer{id=m.id,channel=m.channel,since=game.seq,watch=true};
            clients[m.id]=peer;
            Send(peer);
            return true;
        }
        if(peer!=null&&peer.watch){
            if(m.op=="disconnect"&&peer.channel==m.channel)clients.Remove(m.id);
            return true;
        }
        if(m.op=="connect"){
            peer=new Peer{id=m.id,name=m.name,channel=m.channel,since=game.seq};
            clients[m.id]=peer;
            offline.Remove(m.id);
            departed.Remove(m.id);
            var p=Seat(m.id);
            if(p!=null&&!game.players.Any(q=>q!=p&&!q.bot&&q.name.Equals(m.name,StringComparison.OrdinalIgnoreCase)))p.name=m.name;
            string issue=Join(peer);
            if(p!=null&&game.mode=="lobby")Reseat();
            TrimSeats();
            Send(peer,issue);
            Publish(peer);
            return true;
        }
        if(m.op=="disconnect"||m.op=="leave"){
            if(peer!=null && (m.op=="leave"||peer.channel==m.channel))clients.Remove(m.id);
            if(m.id!=hostId&&Seat(m.id)!=null&&!clients.ContainsKey(m.id)){
                // Keep fixed neighbours, debts and scores during an active round.
                // A tab reload can reclaim its lobby seat for 30 seconds.
                if(m.op=="leave")departed.Add(m.id);
                offline[m.id]=game.time;
            }
            TrimSeats();
            Publish();
            return true;
        }
        if(peer==null||peer.channel!=m.channel||m.op!="command"||m.input==null)return true;
        Input c=m.input;
        peer.idle=c.cmd=="idle";
        var player=Seat(m.id);
        // Reject repeated orders without letting a stale round reserve an ID.
        if(player!=null&&(c.cmd=="buy"||c.cmd=="drop"||c.cmd=="auto")&&
           (!c.round.HasValue||c.round==game.round)&&!peer.AcceptOrder(game.round,m.ack)){
            Send(peer,"Diese Anfrage wurde bereits verarbeitet.",m.ack);
            return true;
        }
        string error=c.cmd=="join"?Join(peer):player==null?
            (c.cmd=="state"||c.cmd=="idle"?"":"Bitte der Runde beitreten."):Act(player,c,m.readyIds);
        bool quit=c.cmd=="quit"&&error=="";
        if(error==""&&game.mode=="run"&&c.cmd=="start")
            Console.WriteLine("B "+json.Serialize(game.players.Where(a=>!a.bot&&!a.left).Select(a=>a.key).ToArray()));
        if(game.mode=="demo"){departed.Clear();offline.Clear();}
        TrimSeats();
        // Drag updates can arrive more often than the board refresh. A partial
        // reply must not advance peer.sent or consume events via peer.since.
        if(m.trayAck&&m.ack.HasValue&&c.cmd=="tray"&&error==""&&player!=null){
            Console.WriteLine(peer.channel+" "+json.Serialize(new {
                trayAck=true,m.ack,game.round,clock=game.time,player.trayAnchor,player.holdUntil
            }));
            return true;
        }
        Send(peer,error,m.ack,quit);
        if(quit&&m.id==hostId){Console.WriteLine("Q");return false;}
        if(error==""&&!new[]{"idle","state","lane","drop","auto","tray"}.Contains(c.cmd))Publish(peer);
        return true;
    }

    static void RunClock(){
        try{
            while(true){
                lock(game){
                    string previous=game.mode;
                    bool settling=game.LastPush;
                    game.Tick((int)clock.ElapsedMilliseconds);
                    int before=game.players.Count;
                    TrimSeats();
                    if(previous!=game.mode||settling!=game.LastPush||before!=game.players.Count){
                        Publish();
                        if(previous=="run"&&game.mode=="done")Result();
                    }
                    else foreach(var peer in clients.Values){
                        int interval=peer.idle?3800:game.Active&&game.end!=0?140:950;
                        if(game.time-peer.sent>=interval)Send(peer);
                    }
                }
                Thread.Sleep(50);
            }
        }catch(Exception){Environment.Exit(1);}
    }

    static int Main(){
        // EOF immediately ends this worker even if the launcher is killed.
#if !ANDROID_WORKER
        Console.InputEncoding=new UTF8Encoding(false);
        Console.OutputEncoding=new UTF8Encoding(false);
#endif
        new Thread(RunClock){IsBackground=true}.Start();
        try{
            string line;
            while((line=Console.ReadLine())!=null){
                lock(game){
                    if(!Dispatch(json.Deserialize<Message>(line)))return 0;
                }
            }
            return 0;
        }
#if PORTABLE
        catch(Exception e){System.Console.Error.WriteLine(e);return 1;}
#else
        catch(Exception){return 1;}
#endif
    }
}

