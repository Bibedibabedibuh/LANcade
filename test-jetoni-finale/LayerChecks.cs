using System;
using System.Linq;

// Deterministic fixtures exercise the real landing, solver and end-of-round paths.
class LayerChecks {
    static void Check(bool ok,string detail){if(!ok)throw new Exception(detail);}
    static Game Round(){
        var h=new Game();
        h.players.Add(new Player(0,"Alex"));
        h.players.Add(new Player(1,"Bo"));
        h.players.Add(new Player(2,"Chris"));
        h.Reset("run");
        return h;
    }
    static void Incoming(Game h){
        var flight=new Game.Flight{src=0,dst=0,id=500,start=h.time};
        flight.path.Add(new[]{450,483});
        h.flights.Add(flight);
    }
    static void Layers(){
        var h=Round();var p=h.players[0];
        Check(p.field.Any(d=>d.z==1)&&p.field.Select(d=>d.id).Distinct().Count()==p.field.Count,
              "The initial upper layer needs distinct physical coins");
        p.field.Clear();
        var old=new Disc(7,2,0,501);
        p.field.Add(old);
        Incoming(h);h.Tick(30);
        var fresh=p.field.Single(d=>d.id==500);
        Check(p.field.Count==2&&old.z==1&&fresh.z==0,"Landing did not slide the new coin under the old one");
        Check(h.events.Single(e=>e.type=="stack").ids.Single()==old.id,"Wrong coin in stack animation");
        p.field.Remove(fresh);
        h.Solve(p);
        Check(old.z==0&&p.field.Count==1&&p.cash==h.startCash,"Unsupported coin failed to fall back");
        old.y=12;
        p.field.Add(new Disc(7,12,0,502){z=1});
        h.Solve(p);h.Solve(p);
        Check(p.cash==h.startCash+2&&!p.field.Any(),"Stack should pay once per physical coin");
    }
    static void Tray(){
        var h=Round();var p=h.players[0];double half=Game.TrayWidth/2;
        Check(h.TrayX(p,0)!=h.TrayX(p,500),"Tray is stationary");
        for(int ms=0;ms<30000;ms+=37)
            Check(h.TrayX(p,ms)>=half-1e-8&&h.TrayX(p,ms)<=14-half+1e-8,"Tray escaped the machine");
        h.Hold(p,-1);
        Check(Math.Abs(h.TrayX(p,2499)-half)<1e-8&&h.TrayX(p,2600)>half,"Left hold or release failed");
        h.Tick(3000);h.Hold(p,15);
        Check(Math.Abs(h.TrayX(p,3000)-(14-half))<1e-8,"Right hold exceeded field bounds");
        p.field.Clear();
        p.field.Add(new Disc(.5,12,5,700));
        p.field.Add(new Disc(13.5,12,1,701));
        h.Solve(p);
        var miss=h.events.Single(e=>e.type=="miss");
        Check(p.cash==h.startCash+5&&p.bosses==0&&!p.field.Any()&&miss.ids.Single()==700,
              "Missed boss or caught bonus credited incorrectly");
    }
    static void Gift(){
        var h=Round();var p=h.players[0];var q=h.players[1];
        p.cash=0;p.auto=true;h.Tick(50);h.Tick(100);
        Check(h.Active&&p.broke&&!p.auto&&h.events.Count(e=>e.type=="broke")==1,"Individual bust not reported exactly once");
        Check(h.Deal(p,new Input{cmd="beg",target=1,sum=3})=="","Broke player cannot ask for help");
        q.cash=20;
        foreach(int n in new[]{-1,0,21})
            Check(h.Deal(q,new Input{cmd="give",target=0,sum=n})!="","Invalid gift accepted");
        q.cash=51;
        Check(h.Deal(q,new Input{cmd="give",target=0,sum=51})!="","Gift over 50 accepted");
        q.cash=h.startCash;
        Check(h.Deal(q,new Input{cmd="give",target=1,sum=1})!="","Self-gift accepted");
        Check(h.Deal(q,new Input{cmd="give",target=0,sum=3})=="","Gift to broke player rejected");
        Check(p.cash==3&&!p.broke&&q.cash==h.startCash-3&&!h.notes.Any(),"Gift did not restore balance or cancel request");
        h.Drop(p,2);
        Check(p.cash==2&&h.FlightCount(p)==1,"Revived player cannot throw");
        var third=h.players[2];
        third.cash=50;
        Check(h.Deal(third,new Input{cmd="give",target=1,sum=50})!=""&&third.cash==50,"Last token was given away");
        third.cash=51;
        Check(h.Deal(third,new Input{cmd="give",target=1,sum=50})==""&&third.cash==1&&q.cash==h.startCash+47,
              "Maximum gift of 50 did not transfer exactly once");
    }
    static void Bust(){
        var h=Round();var p=h.players[0];
        foreach(var a in h.players){a.cash=0;a.field.Clear();}
        Incoming(h);h.Tick(1);
        Check(h.Active&&!p.broke,"Ended before last flight");
        h.Tick(30);h.Tick(p.until-1);
        Check(h.Active&&!p.broke,"Ended before last push");
        int settled=p.until;
        h.Tick(settled);
        Check(h.bustEnd&&h.mode=="done"&&h.end==settled&&h.players.All(a=>a.broke),"Everyone broke should end the round");
        h.Reset("run");
        Check(!h.bustEnd&&h.players.All(a=>!a.broke&&a.cash==h.startCash),"Reset retained bankruptcy");
        foreach(var a in h.players){a.cash=0;a.field.Clear();}
        h.players[1].cash=1; // One funded player plus the pending payout keeps this round alive.
        p.field.Add(new Disc(7,12,0,702));p.until=h.time+100;
        h.Tick(settled+50);h.Tick(settled+150);
        Check(h.Active&&p.cash==1&&!p.broke,"Last payout should prevent early finish");
        h.Tick(h.end);
        Check(!h.bustEnd&&h.mode=="done","Timed finish marked as bankruptcy");
    }
    static void Main(){
        Layers();Tray();Gift();Bust();
        Console.WriteLine("Layers, tray, missed rewards, gifts, recovery, last push and bankruptcy checks passed.");
    }
}
