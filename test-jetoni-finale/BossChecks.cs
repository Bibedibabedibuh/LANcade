using System;
using System.Linq;

// Compile with Game.cs, Mafia.cs, Layers.cs and Shop.cs.
partial class Game {
    internal void SeedBossChecks(int seed) { rng = new Random(seed); }
}

class BossChecks {
    static void Check(bool ok, string description) {
        if (!ok) throw new Exception(description);
    }

    static Game Round(int seed=42) {
        var h=new Game{startCash=20}; // Keep a fixed stake for exact payout checks.
        h.SeedBossChecks(seed);
        for(int i=0;i<4;i++)h.players.Add(new Player(i,"P"+i));
        h.Reset("run");
        h.Tick(1);
        return h;
    }

    static int Total(Game h) { return h.players.Sum(p=>p.cash); }

    static string Attack(Game h,int to=1,int from=0) {
        return h.Boss(h.players[from],new Input{cmd="attack",target=to});
    }

    static string Spin(Game h,int id,int who=1) {
        return h.Boss(h.players[who],new Input{cmd="spin",id=id});
    }

    static int Loot(int cash,int slot) {
        Check(slot>=0 && slot<Game.rates.Length,"Invalid wheel result");
        return Math.Min(cash,Math.Max(1,(cash*Game.rates[slot]+50)/100));
    }

    static void Permissions() {
        var h=Round();
        var a=h.players[0];
        Check(h.players.All(p=>p.bosses==0),"Boss tokens must start at zero");
        Check(Attack(h)!="","Attack succeeded without a boss");
        var boss=a.field.Single(d=>d.k==5);
        boss.y=13;
        h.Solve(a);
        Check(a.bosses==1 && !a.field.Contains(boss),"Boss crossing the edge did not unlock an attack");
        a.cash=20;
        a.bosses++;
        foreach(int to in new[]{-1,0,h.players.Count})
            Check(Attack(h,to)!="","Self or invalid target accepted");
        h.players[1].cash=0;
        Check(Attack(h)!="","Empty target accepted");
        Check(a.bosses==2 && !h.raids.Any(),"Invalid attack consumed a boss or created a raid");
        h.players[1].cash=20;
        Check(Attack(h)=="" && a.bosses==1,"Attack did not consume exactly one boss");
        var raid=h.raids.Single();
        Check(raid.from==0 && raid.to==1,"Raid has incorrect participants");
        Check(Attack(h)!="" && a.bosses==1 && h.raids.Count==1,"Duplicate attack accepted");
        h.players[2].bosses=1;
        Check(Attack(h,1,2)!="" && h.players[2].bosses==1,"A second attacker could target a busy player");
        Check(Spin(h,raid.id,0)!="" && Spin(h,raid.id,2)!="","Non-target could spin");
        Check(Spin(h,raid.id+1)!="","Invalid raid ID accepted");
        Check(Spin(h,raid.id)=="","Valid target could not spin");
        Check(Spin(h,raid.id)!="","Duplicate spin accepted");
        h.Tick(5000);
        int loot=Loot(20,raid.slot);
        Check(raid.loot==loot && a.cash==20+loot && h.players[1].cash==20-loot,"Wrong payout");
        h.Tick(20000);
        Check(!h.raids.Any() && Spin(h,raid.id)!="" && a.cash==20+loot && Total(h)==80,"Expired raid paid twice");
        Check(Attack(h)=="","Expired raid still blocks a new duel");
        h.Reset("lobby");
        Check(!h.raids.Any() && h.players.All(p=>p.bosses==0),"Raid state leaked into lobby");
        a.bosses=1;
        Check(Attack(h)!="","Attack in lobby");
        h.Reset("run");
        Check(!h.raids.Any() && a.bosses==0 && Spin(h,raid.id)!="","Old raid survived reset");
    }

    static void Payouts() {
        Check(Game.rates.Length==8,"Expected eight wheel slots");
        int seen=0;
        for(int i=0;i<128;i++) {
            var h=Round(101+i);
            int cash=new[]{1,2,7,10,19,37,99,150}[i%8];
            var a=h.players[0];var b=h.players[1];
            a.bosses=1;b.cash=cash;
            int total=Total(h);
            Check(Attack(h)=="","Positive target rejected");
            var raid=h.raids.Single();
            Check(Spin(h,raid.id)=="","Manual spin failed");
            h.Tick(5000);
            int loot=Loot(cash,raid.slot);
            seen|=1<<raid.slot;
            Check(raid.loot==loot && b.cash==cash-loot && a.cash==20+loot,
                  "Rounding mismatch for "+cash+" coins and slot "+raid.slot);
            Check(Total(h)==total && b.cash>=0,"Payout created or destroyed money");
        }
        Check(seen==255,"Test sample did not cover all eight wheel slots");
        var empty=Round();
        empty.players[0].bosses=1;
        Check(Attack(empty)=="","Could not set up zero-cash test");
        var pending=empty.raids.Single();
        Check(Spin(empty,pending.id)=="","Could not spin pending raid");
        empty.players[1].cash=0;
        empty.Tick(5000);
        Check(pending.loot==0 && empty.players[1].cash==0 && Total(empty)==60,"Target overspent during spin");
    }

    static void LoanAndTimeout() {
        var h=Round();var a=h.players[0];var b=h.players[1];var lender=h.players[2];
        Check(h.Deal(a,new Input{cmd="loan",target=2,sum=10})=="","Loan setup failed");
        int id=h.notes.Single().id;
        Check(h.Deal(lender,new Input{cmd="ok",id=id,rate=10})=="","Offer setup failed");
        Check(h.Deal(a,new Input{cmd="ok",id=id})=="","Accept setup failed");
        b.cash=250;a.bosses=1;
        int total=Total(h),net=h.Score(a);
        Check(Attack(h)=="","Attack with loan rejected");
        var raid=h.raids.Single();
        Check(raid.deadline==h.time+12000,"Unexpected spin deadline");
        h.Tick(raid.deadline-1);
        Check(b.cash==250 && raid.paidAt==0,"Timeout paid prematurely");
        h.Tick(raid.deadline);
        Check(Spin(h,raid.id)!="","Target could spin again after timeout");
        h.Tick(16500);
        int loot=Loot(250,raid.slot);
        Check(raid.loot==loot && b.cash==250-loot && raid.paidAt>0,"Timeout did not settle");
        Check(h.Score(a)==net+loot && Total(h)==total,"Loan changed the total raid proceeds");
        Check(lender.cash-10==Math.Min(11,loot/5) && lender.cash-10==11-h.Debt(a),
              "Loan payment and debt reduction diverged");
    }

    static void EndOfRound() {
        foreach(bool spin in new[]{false,true}) {
            var h=Round();
            h.players[0].bosses=1;
            Check(Attack(h)=="","End-of-round setup failed");
            var raid=h.raids.Single();
            if(spin)Check(Spin(h,raid.id)=="","End-of-round spin failed");
            h.end=100;
            h.Tick(100);
            int loot=Loot(20,raid.slot);
            Check(h.mode=="done" && h.players[0].cash==20+loot && h.players[1].cash==20-loot,
                  "Round ended before raid was settled");
            h.Tick(20000);
            Check(h.players[0].cash==20+loot && Total(h)==80,"Round-end payout repeated");
        }
    }

    static void Flights() {
        var h=Round();var p=h.players[0];
        for(int i=0;i<3;i++)h.Drop(p,i);
        Check(h.FlightCount(p)==3 && p.cash==17,"Three simultaneous drops failed");
        int pot=h.pot,spins=h.spins;
        h.Drop(p,4);
        Check(p.cash==17 && p.inserted==3 && h.FlightCount(p)==3 && h.flights.Count==3,
              "Fourth drop spent money or created a flight");
        Check(h.pot==pot && h.spins==spins,"Rejected drop counted toward jackpot");
        h.Tick(5000);
        Check(h.FlightCount(p)==0,"Flights never landed");
        h.flights.Add(new Game.Flight{src=1,dst=0});
        h.flights.Add(new Game.Flight{src=0,dst=3});
        h.flights.Add(new Game.Flight{src=0,dst=0});
        int balance=p.cash;
        h.Drop(p,1);
        Check(h.FlightCount(p)==3 && p.cash==balance,"Incoming and outgoing flights must share the cap");
        Check(h.FlightCount(h.players[1])==1 && h.FlightCount(h.players[3])==1,"Neighbour counts wrong");
        h.Reset("run");
        int flips=0;
        const int trials=5000;
        for(int i=0;i<trials;i++) {
            p.cash=20;
            h.Drop(p,i%5);
            var f=h.flights.Single();
            if(f.dst!=p.id) {
                flips++;
                Check(f.hit>=0 && (f.dst==1 || f.dst==3),"Coin reached non-neighbour or missed bumper");
            }
            h.flights.Clear();
        }
        Console.WriteLine("Bumper transfers: {0}/{1}",flips,trials);
        Check(flips>0 && flips<trials/10,"Transfers should occur rarely");
        foreach(int seat in new[]{1,3})
            for(int i=0;i<3;i++)h.flights.Add(new Game.Flight{src=seat,dst=seat});
        for(int i=0;i<500;i++){
            p.cash=20;
            h.Drop(p,i%5);
            Check(h.flights.Last().dst==0,"Bumper sent a fourth flight to a full neighbour");
            h.flights.RemoveAt(h.flights.Count-1);
        }
    }

    static void Main() {
        Permissions();
        Payouts();
        LoanAndTimeout();
        EndOfRound();
        Flights();
        Console.WriteLine("Boss, payout, timeout, reset and flight checks passed.");
    }
}
