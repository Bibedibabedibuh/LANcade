using System;
using System.Linq;
class FinaleChecks {
    static void Check(bool success,string text){if(!success)throw new Exception(text);}
    static Game Round(int seats=2){
        var h=new Game();
        for(int i=0;i<seats;i++)h.players.Add(new Player(i,"P"+i));
        h.Reset("run");return h;
    }
    static void Main(){
        var h=Round(12);
        Check(h.players.All(p=>p.cash==50),"Default 50");
        for(int i=1;i<11;i++)h.players[i].cash=0;
        h.Tick(50);Check(h.Active&&h.survivor==-1,"Not yet decided");
        h.players[0].cash=0;
        h.players[11].auto=true;h.players[11].cash=1;
        h.Tick(5000);
        Check(!h.Active&&h.survivor==11&&h.players[11].cash==1,"Last token belongs to 12th player");
        h.Reset("run");
        Check(h.survivor==-1&&h.players.All(p=>p.cash==50&&!p.broke&&!p.auto),"Reset failed");
        h=Round();
        var a=h.players[0];var b=h.players[1];
        a.cash=0;a.field.Clear();
        var f=new Game.Flight{src=0,dst=0,id=902};
        f.path.Add(new[]{450,483});h.flights.Add(f);
        h.Tick(10);Check(h.Active,"Flight pending");
        h.Tick(40);h.Tick(a.until-1);Check(h.Active,"Pusher pending");
        h.Tick(a.until);Check(h.survivor==1&&!h.Active,"Winner after last push");
        h.Reset("run");a.cash=0;a.field.Clear();a.until=h.time+100;
        a.field.Add(new Disc(7,12,0,912));h.Tick(h.time+50);h.Tick(h.time+100);
        Check(h.Active&&a.cash==1&&h.survivor==-1,"Last push rescues player");
        h.Reset("run");a.cash=0;a.bosses=1;b.auto=true;
        Check(h.Boss(a,new Input{cmd="attack",target=1})=="","Attack");
        var r=h.raids.Single();
        h.Tick(h.time+3000);h.Drop(b,3);Check(h.Active&&b.cash==50&&h.MustSpin(b)&&h.flights.Count==0,"Auto and drops paused during forced wheel");
        Check(h.Boss(b,new Input{cmd="spin",id=r.id})=="","Target responds");
        h.Tick(h.time+2000);Check(h.Active&&h.MustSpin(b)&&h.flights.Count==0,"No move during spin");
        h.Tick(r.started+Game.SpinMs);Check(!h.MustSpin(b)&&h.Active&&a.cash>0,"Wheel saved attacker");
        h.Reset("run");a.cash=0;b.cash=1;a.bosses=1;
        h.Boss(a,new Input{cmd="attack",target=1});r=h.raids.Single();
        h.Tick(r.deadline);Check(h.Active&&r.slot>=0,"Automatic spin missing");
        h.Tick(r.started+Game.SpinMs);Check(h.survivor==0&&a.cash==1&&b.cash==0,"Win by heist");
        h.Reset("run");a.cash=0;b.cash=2;
        h.notes.Add(new Note{type="debt",from=1,to=0,due=9});
        h.Tick(h.time+50);Check(h.survivor==1&&b.cash==2,"Only cash matters on knockout");
        h.Reset("run");b.cash=2;
        h.notes.Add(new Note{type="debt",from=1,to=0,due=9});
        h.Tick(h.end);Check(h.survivor==-1&&a.cash==59&&b.cash==-7,"Timed finish uses net amounts");
        Console.WriteLine("Finale checks passed: 12 seats, KO, last push, unpaid debt, wheel pause, timeout and heist rescue.");
    }
}
