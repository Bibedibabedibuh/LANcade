using System;
using System.Linq;

class ClosingChecks {
    static void Check(bool ok,string detail){if(!ok)throw new Exception(detail);}
    static Game Round(int seats=2,int cash=50){
        var h=new Game{duration=1,startCash=cash};
        for(int i=0;i<seats;i++)h.players.Add(new Player(i,"Seat"+i));
        h.Reset("run");
        return h;
    }
    static void TimeLimit(){
        var h=Round();
        var a=h.players[0];var b=h.players[1];
        int gong=h.end;
        h.Tick(gong-50);
        a.auto=true;
        h.Drop(a,2);
        Check(a.cash==49&&a.inserted==1,"Paid throw before gong");
        var f=h.flights.Single();
        // Force a real cross-board landing just after the deadline.
        f.dst=b.id;f.path.Clear();
        for(int i=0;i<4;i++)f.path.Add(new[]{450,483});
        b.field.Clear();
        b.field.Add(new Disc(.6,12,1,602));
        h.notes.Add(new Note{type="debt",from=1,to=0,due=3});
        h.notes.Add(new Note{type="offer",from=0,to=1,sum=2,expire=gong+5000});
        h.Tick(gong);
        Check(h.LastPush&&h.Active&&!a.auto&&h.MovingBoards==1&&h.flights.Count==1,"Missing runoff");
        Check(h.notes.Count==1&&h.Debt(b)==3,"Only debts survive");
        h.Drop(a,0);
        h.Tick(gong+50);
        h.Drop(b,0);
        Check(h.spins==1&&a.cash==49&&b.cash==50,"Drop at or after gong");
        Check(h.Deal(a,new Input{cmd="give",target=1,sum=2})!="","Transfer after gong");
        Check(h.Buy(a,new Input{cmd="buy",item="coffee",target=0})!="","Purchase after gong");
        a.bosses=1;
        Check(h.Boss(a,new Input{cmd="attack",target=1})!="","Raid after gong");
        h.Hold(b,4.4);
        h.Tick(gong+100);
        Check(h.flights.Count==0&&h.MovingBoards==1&&h.LastPush&&b.cash==54&&h.Debt(b)==2,
              "Cross-board catch and repayment after gong");
        h.Tick(b.until-1);
        Check(h.LastPush,"Last slide cut short");
        h.Tick(b.until);h.Tick(b.until+1000);
        Check(!h.Active&&!h.LastPush&&h.survivor==-1&&a.cash==52&&b.cash==52,"Net tie after final catch");
        Check(h.events.Count(e=>e.type=="done")==1&&h.events.Count(e=>e.type=="flip")==1,"Duplicate result or landing");
        h.Reset("run");
        Check(!h.LastPush&&h.MovingBoards==0&&!h.notes.Any()&&h.players.All(p=>p.cash==50),"Rematch reset");
    }
    static void Simultaneous(){
        var h=Round(3);
        var a=h.players[0];var b=h.players[1];var c=h.players[2];
        int t=h.end;
        h.Tick(t-100);
        a.bosses=1;
        Check(h.Boss(a,new Input{cmd="attack",target=1})=="","Raid setup");
        c.bot=true;c.bosses=1;c.botAttack=t;
        foreach(var p in h.players){
            p.field.Clear();p.until=t+100+p.id*100;
            p.field.Add(new Disc(13.45,12,0,700+p.id));
            h.Hold(p,4.4);
        }
        a.fx.magnetUntil=t+10;
        b.fx.magnetUntil=t;
        h.Tick(t);
        Check(h.LastPush&&h.MovingBoards==3&&h.raids.Count==0&&h.events.Count(e=>e.type=="heist")==1,"Raid closing");
        Check(h.players.Sum(p=>p.cash)==151&&h.events.Count(e=>e.type=="miss")==2,"Magnet expiration at server time");
        h.Tick(t+100);Check(h.MovingBoards==2&&h.Active,"First board");
        h.Tick(t+200);Check(h.MovingBoards==1&&h.Active,"Second board");
        h.Tick(t+300);
        Check(h.mode=="done"&&h.spins==0&&h.events.Count(e=>e.type=="heist")==1,"Final raid repeated or bot acted");
        h.Reset("run");
        a.cash=0;b.cash=1;c.cash=0;
        h.notes.Add(new Note{type="debt",from=1,to=0,due=7});
        b.field.Clear();b.until=h.end+100;
        h.Tick(h.end);h.Tick(h.end+100);
        Check(h.mode=="done"&&h.survivor==-1&&a.cash==7&&b.cash==-6,"KO overrode net settlement");
    }
    static void Transfers(){
        var duel=Round(2,1);
        foreach(var seat in duel.players)seat.field.Clear();
        duel.Drop(duel.players[0],2);
        duel.Tick(4000);
        Check(duel.Active,"KO before the last throw settled");
        duel.Tick(6700);
        Check(duel.mode=="done"&&duel.survivor==1&&duel.players[0].inserted==1,"Actual throw knockout");
        foreach(int start in new[]{1,2,50}){
            var h=Round(3,start);var a=h.players[0];var b=h.players[1];
            Check(h.Deal(a,new Input{cmd="give",target=1,sum=start})!="","All-in gift");
            Check(h.Deal(b,new Input{cmd="loan",target=0,sum=start})!="","All-in credit");
            Check(h.notes.Count==0&&a.cash==start&&b.cash==start,"Rejection changed balances");
            if(start>1)Check(h.Deal(a,new Input{cmd="give",target=1,sum=start-1})=="","Valid gift");
            a.field.Clear();b.field.Clear();
            h.Drop(a,2);
            Check(a.cash==0&&h.flights.Count==1,"Last throw was blocked");
            h.Tick(4000);h.Tick(6700);
            Check(a.broke&&h.Active,"Legitimate bankruptcy after final throw");
        }
        foreach(bool counter in new[]{false,true}){
            var h=Round(3);var a=h.players[0];var b=h.players[1];
            Check(h.Deal(a,new Input{cmd="loan",target=1,sum=48})=="","Loan request");
            var n=h.notes.Single();
            Check(h.Deal(b,new Input{cmd="ok",id=n.id,rate=10})=="","Offer");
            if(counter)Check(h.Deal(a,new Input{cmd="counter",id=n.id,rate=5})=="","Counter");
            Check(h.Buy(b,new Input{cmd="buy",item="coffee",target=1})=="","Concurrent purchase");
            var accept=new Input{cmd="ok",id=n.id};
            Check(h.Deal(counter?b:a,accept)!=""&&a.cash==50&&b.cash==48&&!a.used.Any()&&h.Debt(a)==0,"Stale loan");
            h.Win(b,1,"win");
            Check(h.Deal(counter?b:a,accept)==""&&b.cash==1&&a.cash==98&&h.Debt(a)==(counter?51:53),"Valid payout");
            Check(h.Deal(counter?b:a,accept)!=""&&b.cash==1,"Duplicate payment");
        }
        var g=Round(3);var giver=g.players[1];var asker=g.players[0];asker.cash=0;
        Check(g.Deal(asker,new Input{cmd="beg",target=1,sum=49})=="","Request for gift");
        var ok=new Input{cmd="ok",id=g.notes.Single().id};
        g.Deal(giver,new Input{cmd="give",target=2,sum=1});
        Check(g.Deal(giver,ok)!=""&&giver.cash==49&&asker.cash==0,"Stale gift request");
        g.Win(giver,1,"win");
        Check(g.Deal(giver,ok)==""&&giver.cash==1&&asker.cash==49,"Beg with reserve");
        g.Reset("run");giver.bot=true;
        Check(g.Deal(asker,new Input{cmd="loan",target=1,sum=45})=="","Bot offer");
        giver.cash=45;
        Check(g.Deal(asker,new Input{cmd="ok",id=g.notes.Single().id})!=""&&giver.cash==45,"Bot reserve");
    }
    static void Main(){
        TimeLimit();Simultaneous();Transfers();
        Console.WriteLine("Closing checks passed: cutoff, cross-board landing, tray, magnet, raid, settlement and transfer reserve.");
    }
}
