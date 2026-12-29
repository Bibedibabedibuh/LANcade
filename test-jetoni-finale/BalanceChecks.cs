using System;
using System.Linq;

class BalanceChecks {
    static void Check(bool success,string detail){if(!success)throw new Exception(detail);}
    static Game Round(){
        var h=new Game();
        h.players.Add(new Player(0,"A"));
        h.players.Add(new Player(1,"B"));
        h.Reset("run");
        return h;
    }
    static void Thresholds(){
        var h=Round();var a=h.players[0];var b=h.players[1];
        Check(h.rubberBand&&h.CatchEvery(a)==0,"Tied start");
        b.cash=59;Check(h.CatchEvery(a)==0,"Nine behind");
        b.cash=60;Check(h.CatchEvery(a)==3&&h.CatchEvery(b)==0,"Ten behind");
        b.cash=69;Check(h.CatchEvery(a)==3,"Nineteen behind");
        b.cash=70;Check(h.CatchEvery(a)==2,"Twenty behind");
        h.rubberBand=false;
        h.Drop(a,1);h.Drop(a,3);h.Drop(a,2);
        Check(a.cash==47&&a.catchCount==0&&!h.events.Any(e=>e.type=="refund"),"Host disabled aid");
        h.Reset("run");Check(!h.rubberBand,"Restart changed host setting");
        h.rubberBand=true;b.cash=75;b.bot=true;
        Check(h.CatchEvery(a)==0,"Bot set the pace");
        a.cash=110;Check(h.CatchEvery(b)==0,"Bot received aid");
        h.Reset("demo");b.bot=false;b.cash=100;Check(h.CatchEvery(a)==0,"Training");
    }
    static void Refunds(){
        var h=Round();var a=h.players[0];var b=h.players[1];
        b.cash=60;
        h.Drop(a,0);h.Drop(a,1);
        Check(a.cash==48&&a.catchCount==2,"Medium gap pace");
        h.Drop(a,5);
        Check(a.cash==48&&a.catchCount==2,"Invalid lane progressed aid");
        h.Drop(a,2);
        Check(a.cash==48&&a.catchCount==0&&h.spins==3&&a.inserted==3&&h.FlightCount(a)==3,"Third throw refunded");
        var refund=h.events.Single(e=>e.type=="refund");
        Check(refund.a==a.id&&refund.n==1,"Refund notification");
        h.Drop(a,4);Check(a.cash==48&&a.catchCount==0&&h.spins==3,"Full tray progressed aid");
        h.flights.Clear();
        b.cash=90;h.Drop(a,1);Check(a.catchCount==1,"Large gap first throw");
        h.Drop(a,1);Check(a.cash==47&&a.catchCount==0,"Large gap second throw");
        h.flights.Clear();
        h.Drop(a,1);b.cash=a.cash;h.Drop(a,1);
        Check(a.cash==45&&a.catchCount==0,"Leader cannot spend a pending refund");
        b.cash=80;h.Drop(a,2);h.Reset("run");
        Check(a.cash==50&&a.catchCount==0,"Round reset");
        a.cash=2;a.auto=true;h.Tick(1850);h.flights.Clear();h.Tick(3700);
        Check(a.cash==1&&a.inserted==2&&!a.broke&&h.Active,"Auto refund on last coin");
        h.flights.Clear();a.cash=0;
        h.Drop(a,1);Check(a.cash==0&&a.inserted==2,"Free drop with no cash");
    }
    static void Transfers(){
        var h=Round();var a=h.players[0];var b=h.players[1];
        Check(h.Deal(a,new Input{cmd="give",target=1,sum=20})=="","Gift rejected");
        Check(h.CatchEvery(a)==0&&h.CatchEvery(b)==0,"Gift created artificial gap");
        b.cash+=10;Check(h.CatchEvery(a)==3,"Gift masked a genuine gap");
        Check(h.Deal(b,new Input{cmd="give",target=0,sum=30})=="","Return gift rejected");
        Check(h.CatchEvery(a)==0&&h.CatchEvery(b)==0,"Return gift created artificial gap");
        h.Reset("run");Check(a.netGifts==0&&b.netGifts==0,"Gift balance persisted");
        a.cash=0;b.cash=12;
        Check(h.Deal(a,new Input{cmd="beg",target=1,sum=12})!="","Beg would use the last token");
        Check(h.Deal(a,new Input{cmd="beg",target=1,sum=11})=="","Beg rejected");
        Check(h.Deal(b,new Input{cmd="ok",id=h.notes.Single().id})=="","Beg acceptance");
        Check(a.cash-b.cash==10&&h.CatchEvery(b)==0,"Requested gift created artificial gap");
        h.Reset("run");
        Check(h.Deal(a,new Input{cmd="loan",target=1,sum=20})=="","Loan rejected");
        int id=h.notes.Single().id;
        Check(h.Deal(b,new Input{cmd="ok",id=id,rate=0})==""&&h.Deal(a,new Input{cmd="ok",id=id})=="","Loan agreement");
        Check(b.cash==30&&a.cash==70&&h.CatchEvery(b)==0&&h.CatchEvery(a)==0,"Loan principal created artificial gap");
        b.cash+=20;Check(h.CatchEvery(a)==2,"Net score did not include claims and debt");
    }
    static void Main(){
        Thresholds();Refunds();Transfers();
        Console.WriteLine("Rubber band checks passed: thresholds, refunds, auto, limits, transfers, net scores, reset.");
    }
}
