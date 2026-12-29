using System;
using System.Linq;
using System.Diagnostics;
class Checks {
    static void Check(bool v){if(!v)throw new Exception("Testfehler");}
    static void Main(){
        var h=new Game(); for(int i=0;i<12;i++)h.players.Add(new Player(i,"P"+i));
        Check(h.startCash==50 && h.players.All(a=>a.cash==50));
        h.startCash=1;h.Reset("lobby");
        Check(h.players.All(a=>a.cash==1));
        Check(new Player(12,"Guest",startCash:h.startCash).cash==1);
        h.startCash=7;h.Reset("run");
        Check(h.players.All(a=>a.cash==7));
        h.Reset("demo");
        Check(h.startCash==50 && h.players.All(a=>a.cash==50));
        h.Reset("run");
        var p=h.players[0];var q=h.players[1];
        Check(h.Deal(p,new Input{cmd="loan",target=1,sum=10})=="");
        var n=h.notes.Single();
        Check(h.Deal(q,new Input{cmd="ok",id=n.id,rate=20})=="");
        Check(h.Deal(p,new Input{cmd="counter",id=n.id,rate=10})=="");
        Check(h.Deal(q,new Input{cmd="counter",id=n.id,rate=5})!="");
        Check(h.Deal(q,new Input{cmd="ok",id=n.id})=="");
        Check(p.cash==60&&q.cash==40&&h.Score(p)==49&&h.Score(q)==51);
        for(int i=0;i<4;i++)h.Win(p,1,"win");
        Check(q.cash==40);h.Win(p,1,"win");Check(q.cash==41&&n.due==10);
        h.Win(p,100,"win");Check(q.cash==51&&h.notes.Count==0);
        Check(h.Deal(p,new Input{cmd="loan",target=1,sum=10})!="");
        Console.WriteLine("Starting cash, offer, counter, no third, net, carry, cap and credit limit OK");
        h.Reset("run");foreach(var a in h.players)a.auto=true;
        var sw=Stopwatch.StartNew();
        int max=0,prizes=0,flips=0,jacks=0,prev=0;
        for(int i=0;i<6001;i++){
            h.Tick(i*50);
            if(i%20==0){
                foreach(var e in h.events.Where(e=>e.seq>prev)){prev=e.seq;if(e.type=="prize")prizes++;if(e.type=="flip")flips++;if(e.type=="jack")jacks++;}
                max=Math.Max(max,h.players.Max(a=>a.field.Count));
            }
        }
        for(int i=1;i<=130&&h.Active;i++)h.Tick(h.end+i*50);
        Console.WriteLine("5 min x12: elapsed {0} ms, max discs {1}, prizes {2}, transfers {3}, jackpots {4}",sw.ElapsedMilliseconds,max,prizes,flips,jacks);
        Check(h.mode=="done"&&max<220&&jacks>0&&prizes>0&&flips>0);
    }
}
