using System;
using System.Collections.Generic;
using System.Linq;
using System.Diagnostics;
using System.Text.RegularExpressions;

class Disc {
    public double x,y,m;
    public double prevX,prevY,vx,vy;
    public int z;
    public int k,id;
    public Disc(double x,double y,int k,int id){
        this.x=x;this.y=y;this.k=k;this.id=id;m=k==0?1:1.55+0.38*k;
    }
}
class Player {
    public Effects fx=new Effects();
    public double trayAnchor=7;
    public int holdUntil;
    public bool broke;
    public int bosses,bossAfter,botAttack;
    public int botLevel=1,botDropAt,botShopAt;
    public int id,cash,lane=2,carry,turn,stamp,beg,inserted,until,lastDrop=-500;
    public int catchCount,netGifts;
    public bool bot,auto,ready,left;
    public string name,key;
    public List<Disc> field=new List<Disc>();
    public HashSet<int> used=new HashSet<int>();
    public Player(int id,string name,bool bot=false,int startCash=Game.DefaultStartCash){
        this.id=id;this.name=name;this.bot=bot;key=Guid.NewGuid().ToString("N");Reset(startCash);
    }
    public void Reset(int startCash=Game.DefaultStartCash){
        fx=new Effects();
        ready=left=broke=false;trayAnchor=7;holdUntil=0;
        bosses=bossAfter=botAttack=botDropAt=botShopAt=0;
        catchCount=netGifts=0;
        cash=startCash;carry=turn=beg=inserted=until=0;lastDrop=-500;lane=2;auto=false;used.Clear();field.Clear();
        var r=new Random(911);
        for(int j=0;j<11;j++)for(int x=0;x<14;x++){
            int i=14*j+x;
            if(j%2==1&&x==13)continue;
            double edge=(j==10&&x!=7) ? .022 : 0;
            field.Add(new Disc(.5+x+.5*(j%2)+.066*Math.Cos(x+j*2),1.94+j*.947+edge+.105*Math.Sin(x*1.6+j)+.05*r.NextDouble(),
                i==147?5:i==106?4:i==44?3:i==66?2:i==116?1:0,i));
        }
        Game.StartStacks(this);
    }
}
class Note {
    public int id,from,to,sum,rate,due,expire;
    public string type;
}
class Event {
    public int seq,a,b,n,k;
    public int[] ids;
    public string type;
}
class Input {
    public int? round;
    public bool? rubberBand;
    public string item;
    public int tray;
    public string cmd,key,name;
    public decimal? startCash;
    public int since,lane,target=-1,sum,rate,id,minutes,level=-1;
}
partial class Game {
    public const int DefaultStartCash=50;
    public int startCash=DefaultStartCash;
    public bool rubberBand=true;
    public List<Player> players=new List<Player>();
    public List<Event> payments=new List<Event>(); public List<Event> loans=new List<Event>(); public List<Event> events=new List<Event>();
    public List<Note> notes=new List<Note>();
    Random rng=new Random();
    public string mode="demo";
    public bool training=true;
    public int time,end,pot=20,duration=5,round,seq,nextPrize,spins;
    public bool bustEnd;
    public int survivor=-1;
    public bool Active {get{return mode=="run"||mode=="demo";}}
    // Keep the room running until all accepted throws have settled.
    public bool LastPush {get{return Active&&end!=0&&time>=end;}}
    public int MovingBoards {
        get{return players.Count(p=>p.until>time||flights.Any(f=>f.dst==p.id));}
    }
    public double Push {get{return .72+.68*Math.Cos(time*Math.PI/1150);}}
    int Goal(){return rng.Next(68,166);}
    public Game(){nextPrize=Goal();}
    void Log(string type,int a=0,int b=0,int n=0,int k=0,int[] ids=null){
        events.Add(new Event{seq=++seq,type=type,a=a,b=b,n=n,k=k,ids=ids});
        if(type=="pay"||type=="lent")payments.Add(events.Last()); if(events.Count>96)events.RemoveAt(0);
    }
    public void Reset(string kind){
        raids.Clear();survivor=-1;
        // Keep the type of game through the result screen. LAN matches may
        // include bots too, but never turn into training on a rematch.
        training=kind=="demo";
        payments.Clear();flights.Clear();notes.Clear();loans.Clear();events.Clear();mode=kind;end=0;round++;pot=20;spins=0;nextPrize=Goal();bustEnd=false;
        if(kind=="demo")startCash=DefaultStartCash;
        foreach(var p in players)p.Reset(startCash);
        if(kind=="run")end=time+duration*60000;
        Log(kind);
    }
    public void Demo(Player p){
        players.Clear();players.Add(p);
        for(int i=0;i<3;i++)players.Add(new Player(players.Count,"",true));
        duration=5;Reset("demo");
    }
    public int Debt(Player p){return notes.Where(n=>n.type=="debt"&&n.from==p.id).Sum(n=>n.due);}
    public int Score(Player p){return p.cash-Debt(p)+notes.Where(n=>n.type=="debt"&&n.to==p.id).Sum(n=>n.due);}
    // Require a genuine gap both in the rankings and after undoing voluntary
    // transfers. Passing coins back and forth must not unlock discounted throws.
    public int CatchEvery(Player p){
        if(!rubberBand||mode!="run"||p.bot||p.left)return 0;
        int score=Score(p),gap=0;
        foreach(var q in players){
            if(q==p||q.bot||q.left)continue;
            int lead=Score(q)-score;
            gap=Math.Max(gap,Math.Min(lead,lead-q.netGifts+p.netGifts));
            if(gap>=20)return 2;
        }
        return gap>=10?3:0;
    }
    void GiftRecord(Player from,Player to,int amount){
        from.netGifts-=amount;
        to.netGifts+=amount;
    }
    // Gifts depend on spendable coins, not the net score shown in the ranking.
    void Credit(Player p,int amount){
        p.cash+=amount;
        if(p.cash>0)p.broke=false;
        if(p.cash!=0)notes.RemoveAll(n=>n.type=="beg"&&n.from==p.id);
    }
    public void Win(Player p,int amount,string type,int k=0,int other=0){
        Log(type,p.id,other,amount,k);
        var li=notes.Where(n=>n.type=="debt"&&n.from==p.id).ToList();
        if(li.Count>0){
            p.carry+=amount;
            while(p.carry>=5&&li.Count>0){
                var n=li[p.turn++%li.Count];int pay=Math.Min(n.due,p.carry/5);
                if(li.Count>1)pay=1;
                amount-=pay;p.carry-=pay*5;Credit(players[n.to],pay);
                Log("pay",p.id,n.to,pay);
                if((n.due-=pay)==0){li.Remove(n);notes.Remove(n);}
            }
            if(li.Count==0)p.carry=0;
        }
        Credit(p,amount);
    }
    static string TransferError(Player payer,int amount){
        if(amount<1||amount>50)return "Bitte 1 bis 50 Jetonis wählen.";
        if(amount>=payer.cash)return "Der letzte Jetoni bleibt beim Geber. Höchstens "+Math.Max(0,payer.cash-1)+" möglich.";
        return "";
    }
    public string Deal(Player p,Input c){
        if(!Active||end==0)return "Die Runde läuft noch nicht.";
        if(LastPush)return "Letzter Schub – die Kasse ist geschlossen.";
        if(c.cmd=="give"){
            if(c.target<0||c.target>=players.Count||c.target==p.id)return "Wähle einen Mitspieler.";
            string error=TransferError(p,c.sum);
            if(error!="")return error;
            p.cash-=c.sum;Credit(players[c.target],c.sum);GiftRecord(p,players[c.target],c.sum);Log("gift",p.id,c.target,c.sum);
            return "";
        }
        if(c.cmd=="beg"&&p.cash!=0)return "Betteln geht nur mit 0 Jetonis.";
        if(c.cmd=="beg"||c.cmd=="loan"){
            if(c.target<0||c.target>=players.Count||c.target==p.id)return "Wähle einen Mitspieler.";
            var q=players[c.target];
            if(notes.Any(a=>a.from==p.id&&a.to==q.id&&a.type!="debt"))return "Es gibt schon eine Anfrage.";
            if(c.cmd=="loan"&&p.used.Contains(q.id))return "Bei diesem Spieler hattest du schon einen Kredit.";
            if(c.cmd=="beg"&&p.beg>time)return "Warte kurz, bevor du wieder bettelst.";
            string error=TransferError(q,c.sum);
            if(error!="")return error;
            if(c.cmd=="beg")p.beg=time+15000;
            var req=new Note{id=++seq,from=p.id,to=q.id,type=c.cmd,sum=c.sum,expire=time+60000};
            notes.Add(req);
            if(q.bot){
                if(q.cash<req.sum+5){notes.Remove(req);return "Der Bot muss selbst sparen.";}
                return Deal(q,new Input{cmd="ok",id=req.id,rate=10});
            }
            return "";
        }
        var n=notes.Find(a=>a.id==c.id&&a.type!="debt");
        if(n==null)return "Anfrage abgelaufen.";
        bool offer=n.type=="offer";bool counter=n.type=="counter";
        if(p.id!=(offer?n.from:n.to)&&!(c.cmd=="no"&&p.id==n.from))return "Falscher Empfänger.";
        if(c.cmd=="no"){notes.Remove(n);Log("no",n.from,n.to);return "";}
        var lender=players[n.to];var borrower=players[n.from];
        if(n.type=="beg"&&borrower.cash!=0){
            notes.Remove(n);
            return "Die Anfrage ist verfallen. Der Spieler hat wieder Jetonis.";
        }
        // Offers do not reserve cash. Recheck the payer even when the borrower accepts.
        string problem=TransferError(lender,n.sum);
        if(problem!="")return problem;
        if(c.cmd=="counter"&&!offer)return "Kein Gegenangebot möglich."; if(n.type=="loan"||c.cmd=="counter"){
            if(c.rate<0||c.rate>50)return "Zins zwischen 0 und 50 % wählen.";
            n.rate=c.rate;n.due=n.sum+(n.sum*n.rate+99)/100;n.type=offer?"counter":"offer";n.expire=time+60000; if(offer&&lender.bot)return Deal(lender,new Input{cmd=c.rate>=5?"ok":"no",id=n.id});
        }else{
            lender.cash-=n.sum;Credit(borrower,n.sum);
            if(offer||counter){borrower.used.Add(lender.id);n.type="debt";}
            else GiftRecord(lender,borrower,n.sum);
            Log(offer||counter?"lent":"gift",lender.id,borrower.id,n.sum,n.rate); if(offer||counter)loans.Add(events.Last());
        }
        return "";
    }
    public int FlightCount(Player p){
        return flights.Count(f=>f.src==p.id||f.dst==p.id);
    }
    public void Drop(Player p,int lane){
        if(!Active||(end!=0&&time>=end)||p.cash<=0||lane<0||lane>4||Blocked(p)||MustSpin(p)||time-p.lastDrop<Delay(p)||FlightCount(p)>=Cap(p))return;
        if(end==0){end=time+duration*60000;foreach(var b in players)if(b.bot){b.lastDrop=time-1300;b.botDropAt=time+rng.Next(350,950);b.botShopAt=time+8000;}}
        int every=CatchEvery(p);
        p.lane=lane;p.cash--;p.inserted++;p.lastDrop=time;
        if(p.bossAfter>0&&p.inserted>=p.bossAfter){
            var seat=p.field.Where(d=>d.k==0&&d.y>5&&d.y<8).OrderBy(d=>Math.Abs(d.x-7)).FirstOrDefault();
            if(seat!=null){seat.k=5;seat.m=3.45;p.bossAfter=0;Log("arrival",p.id);}
        }
        int k=0;
        if(p.inserted%29==0)k=rng.Next(1,5);
        Launch(p,lane,k);
        Log("drop",p.id,lane);
        // A refund preserves the normal tray capacity, drop delay and jackpot.
        // It reverses a charge rather than generating a taxable prize.
        if(every==0)p.catchCount=0;
        else if(++p.catchCount>=every){
            p.catchCount=0;
            Credit(p,1);
            Log("refund",p.id,0,1);
        }
        if(++spins%10==0)pot++;
        if(spins>=nextPrize){
            Win(p,pot,"jack");pot=20;spins=0;nextPrize=Goal();
        }
    }
    public class Flight {
        public int start,id,src,dst,k,hit=-1,hitAt,dir;
        public List<int[]> path=new List<int[]>();
    }
    public List<Flight> flights=new List<Flight>();
    static int[,] bumps={{450,318},{288,386},{612,386}};
    static List<int[]> obstacles=MakePins();
    static List<int[]> MakePins(){
        var o=new List<int[]>();
        for(int i=0;i<3;i++)o.Add(new int[]{bumps[i,0],bumps[i,1],49});
        for(int i=0;i<4;i++)for(int j=0;j<7;j++){
            int x=199+79*j+(i%2)*40,y=282+i*50;bool ok=true;
            for(int z=0;z<3;z++)if(Math.Pow(x-bumps[z,0],2)+Math.Pow(y-bumps[z,1],2)<=61*61)ok=false;
            if(ok)o.Add(new int[]{x,y,24});
        }
        return o;
    }
    void Launch(Player p,int lane,int k){
        var f=new Flight{src=p.id,dst=p.id,k=k,start=time,id=++seq+200};
        flights.Add(f);
        double x=235+107.5*lane,y=246,vx=rng.Next(-65,66),vy=105;
        for(int t=0;t<270&&y<482;t++){
            if(t%3==0)f.path.Add(new int[]{(int)x,(int)y});
            vy+=9.6;x+=vx*.01;y+=vy*.01;
            if(x<192||x>708){x=Math.Max(192,Math.Min(708,x));vx*=-.78;}
            if(y<244){vy=Math.Abs(vy);y=244;}
            if(t>=169)continue;
            for(int a=0;a<obstacles.Count;a++){
                var o=obstacles[a];double dx=x-o[0],dy=y-o[1],l=Math.Sqrt(dx*dx+dy*dy);
                if(l>=o[2]||l<.01)continue;
                dx/=l;dy/=l;double dot=dx*vx+dy*vy;
                x=o[0]+dx*o[2];y=o[1]+dy*o[2];
                if(dot>=0)continue;
                vx-=1.55*dot*dx;vy-=1.55*dot*dy;vx+=rng.Next(-25,26);
                if(a<3&&f.hit<0){
                    f.hitAt=t*10;f.hit=a;
                    int dir=x<450?0:1;f.dir=dir;
                    vx=dir==0?-274:274;vy=-146;
                    int neighbour=(players.Count+p.id+(dir==0?-1:1))%players.Count;
                    if(players.Count>1&&rng.Next(25)==0&&FlightCount(players[neighbour])<Cap(players[neighbour])){
                        f.dst=neighbour;
                        for(int j=0;j<22;j++){
                            double u=j/21.0;
                            int xx=(int)(j<=10?x+((dir==0?130:770)-x)*u*2:(dir==0?770:130)+(dir==0?-1:1)*(u-.5)*313);
                            f.path.Add(new int[]{xx,(int)(y+(483-y)*u-99*Math.Sin(Math.PI*u))});
                        }
                        return;
                    }
                }
            }
        }
        f.path.Add(new int[]{(int)x,483});
    }
    void Land(){
        for(int i=flights.Count-1;i>=0;i--){
            var f=flights[i];if(time-f.start<f.path.Count*30)continue;
            var p=players[f.dst];
            double x=7+(f.path.Last()[0]-450)/40.0;
            SlideUnder(p,new Disc(x,Push+.32,f.k,f.id));p.until=time+2650;
            if(f.src!=f.dst)Log("flip",f.src,f.dst,1,f.dir);
            flights.RemoveAt(i);
        }
    }

    // Weighted positional contact solver. Grid buckets keep work local to a coin.
    readonly int[] head=new int[17*18],next=new int[512];
    public void Solve(Player p){
        var f=p.field;double wall=Push+.5;
        foreach(var d in f){d.prevX=d.x;d.prevY=d.y;}
        for(int pass=0;pass<6;pass++){
            Array.Clear(head,0,head.Length);
            for(int i=0;i<f.Count;i++){
                var a=f[i];if(a.z>0)continue;
                a.x=Math.Max(.5,Math.Min(13.5,a.x));a.y=Math.Max(wall,a.y);
                int bucket=(1+Math.Min(14,(int)(a.y/1.06)))*17+1+(int)(a.x/1.06);
                for(int r=bucket-17;r<=bucket+17;r+=17)for(int c=r-1;c<=r+1;c++)
                for(int z=head[c]-1;z>=0;z=next[z]-1){
                    var b=f[z];double dx=a.x-b.x,dy=a.y-b.y,rr=dx*dx+dy*dy;
                    if(rr>=1)continue;
                    if(rr<.000001){dx=.001;rr=.000001;}
                    double w=(1/Math.Sqrt(rr)-1)*.92/(a.m+b.m);
                    a.x+=dx*w*b.m;a.y+=dy*w*b.m;b.x-=dx*w*a.m;b.y-=dy*w*a.m;
                }
                next[i]=head[bucket];head[bucket]=i+1;
            }
        }
        SlideStacks(p,wall);
        int cash=0;
        double width=Width(p),center=width>=14?7:TrayX(p,time);
        List<int> missed=null;
        for(int i=f.Count-1;i>=0;i--){
            var a=f[i];if(a.y<11.53)continue;
            f.RemoveAt(i);
            if(a.k==5)p.bossAfter=p.inserted+24;
            if(Math.Abs(a.x-center)>width*.5){
                if(missed==null)missed=new List<int>();
                missed.Add(a.id);continue;
            }
            if(a.k==5){
                p.bosses++;
                if(p.bot)p.botAttack=time+rng.Next(3800,9000);
                Log("boss",p.id);cash++;
            }else if(a.k>0)Win(p,new[]{1,5,8,12,25}[a.k],"prize",a.k);else cash++;
        }
        if(missed!=null)Log("miss",p.id,0,missed.Count,0,missed.ToArray());
        if(cash>0)Win(p,cash,"win");
    }
    void Finish(){
        // A knockout is decided by spendable tokens. Timed games use net scores.
        var final=players.Select(p=>survivor>=0?p.cash:Score(p)).ToArray();
        foreach(var p in players){p.cash=final[p.id];p.auto=false;}
        notes.Clear();flights.Clear();raids.Clear();mode="done";Log("done");
    }
    // Each decision uses only visible discs, the shared pusher and public scores.
    // Always use the normal Drop, Buy and Boss actions, including their costs.
    int BotLane(Player p){
        if(p.botLevel==0 || (p.botLevel==1 && rng.Next(3)==0))return rng.Next(5);
        int best=2;
        double high=-1;
        double tray=TrayX(p,time+900);
        for(int lane=0;lane<5;lane++){
            double center=7+(lane-2)*107.5/40, score=rng.NextDouble();
            foreach(var d in p.field){
                if(d.y<7)continue;
                double near=Math.Max(0,1-Math.Abs(d.x-center)/2.8);
                double value=1;
                if(p.botLevel==2){
                    value*=1+(d.y-7)*.55;
                    if(d.k>0)value*=d.k==5?4:1+d.k;
                    if(Math.Abs(d.x-tray)>Width(p)/2)value*=.4;
                }
                score+=near*value;
            }
            if(score>high){high=score;best=lane;}
        }
        return best;
    }
    void BotTurn(Player p){
        if(time<p.botDropAt||time-p.lastDrop<Delay(p)||Blocked(p)||MustSpin(p)||FlightCount(p)>=Cap(p))return;
        int level=p.botLevel;
        // Allow time for the flight. Prefer the return stroke, when the rear opens up.
        int phase=time%2300;
        if(level>0&&p.inserted>0&&time-p.lastDrop<2550){
            if(level==2&&(phase<150||phase>950))return;
            if(level==1&&phase>1650)return;
        }
        int lane=BotLane(p);
        if(p.inserted>0&&time>=p.botShopAt&&end-time>6500){
            p.botShopAt=time+(level==0?40000:level==1?22000:10000);
            string item=null;
            if(Alcohol(p)>0)item="coffee";
            else if(level==2&&p.fx.magnetUntil<=time&&p.field.Any(d=>d.k>0&&d.y>10&&Math.Abs(d.x-TrayX(p,time+900))>TrayWidth/2))item="magnet";
            else if(level==2&&p.fx.shieldUntil<=time&&players.Any(q=>q!=p&&q.bosses>0))item="shield";
            else if(level<2&&rng.Next(level==0?6:3)==0)item="shield";
            int reserve=level==0?2:level==1?6:10;
            if(item!=null&&p.cash>=reserve+Prices[item])Buy(p,new Input{cmd="buy",target=p.id,item=item});
        }
        Drop(p,lane);
        int delay=level==0?rng.Next(1700,2900):level==1?rng.Next(1600,2100):1450;
        // Save scarce coins for a more promising push.
        if(level>0&&p.cash<=5&&end-time>15000)delay+=level*260;
        p.botDropAt=time+delay+Delay(p)*2;
    }
    public void Tick(int ms){
        time=ms;
        if(!Active||end==0)return;
        Land();notes.RemoveAll(n=>n.type!="debt"&&n.expire<=ms);
        RunRaids(ms>=end);
        if(LastPush){
            // Settle raids at the gong, then keep the tray and existing effects live.
            raids.Clear();
            notes.RemoveAll(n=>n.type!="debt");
            foreach(var p in players){
                p.auto=false;
                if(p.until>ms)Solve(p);
            }
            if(flights.Count==0&&players.All(p=>p.until<=ms))Finish();
            return;
        }
        foreach(var p in players){
            if(p.until>ms)Solve(p);
            if(p.cash==0&&!p.broke&&p.until<=ms&&FlightCount(p)==0){
                p.broke=true;p.auto=false;Log("broke",p.id);
            }
        }
        // The last throw of a seemingly empty player can still rescue them.
        if(players.Count>=2 && raids.All(r=>r.paidAt>0)
            && players.All(p=>p.cash>0||(p.broke&&p.until<=ms&&FlightCount(p)==0))){
            var live=players.Where(p=>p.cash>0).Take(2).ToList();
            if(live.Count<2){
                bustEnd=live.Count==0;survivor=bustEnd?-1:live[0].id;
                end=ms;Finish();return;
            }
        }
        foreach(var p in players){
            if(p.cash<=0)continue;
            if(p.bot)BotTurn(p);
            else if(p.auto&&ms-p.lastDrop>=1850+Delay(p)*2)Drop(p,p.lane);
        }
    }
}


