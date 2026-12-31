using System;
using System.Collections.Generic;
using System.Linq;

class Raid {
    public int id,from,to,deadline,started,slot=-1,paidAt,loot;
}

partial class Game {
    // All clients display this same eight-sector wheel. Only the server draws a slot.
    public static readonly int[] rates={5,10,20,5,50,10,5,20};
    public const int SpinMs=3300;
    public List<Raid> raids=new List<Raid>();
    public Raid CurrentRaid(Player p){return raids.Find(r=>r.from==p.id||r.to==p.id);}
    public bool MustSpin(Player p){return raids.Any(r=>r.to==p.id&&r.paidAt==0);}
    void StartWheel(Raid r){
        r.started=Math.Max(1,time);
        r.slot=rng.Next(rates.Length);
    }
    public string Boss(Player p,Input c){
        if(!Active||end==0||time>=end)return "Keine laufende Runde.";
        if(c.cmd=="spin"){
            var duel=raids.Find(r=>r.id==c.id&&r.to==p.id);
            if(duel==null)return "Das ist nicht dein Rad.";
            if(duel.slot>=0)return "Das Rad wurde schon gedreht.";
            StartWheel(duel);return "";
        }
        if(c.cmd!="attack"||p.bosses<1)return "Schiebe zuerst den Boss über die Kante.";
        if(c.target<0||c.target>=players.Count||c.target==p.id)return "Wähle einen Gegner.";
        var q=players[c.target];
        if(q.cash<1)return "Dieser Spieler hat keine Jetonis.";
        if(CurrentRaid(p)!=null||CurrentRaid(q)!=null)return "Es läuft schon ein Duell. Wähle ein freies Ziel.";
        p.bosses--;
        raids.Add(new Raid{id=++seq,from=p.id,to=q.id,deadline=time+(q.bot?1400:12000)});
        return "";
    }
    void RunRaids(bool final){
        raids.RemoveAll(r=>r.paidAt>0&&time-r.paidAt>=4400);
        foreach(var r in raids){
            if(r.paidAt>0)continue;
            if(r.slot<0&&(final||time>=r.deadline))StartWheel(r);
            if(!final&&(r.slot<0||time-r.started<SpinMs))continue;
            var target=players[r.to];
            int percentage=rates[r.slot];
            r.loot=Math.Min(target.cash,Math.Max(1,(target.cash*percentage+50)/100));
            r.paidAt=Math.Max(1,time);
            target.cash-=r.loot;
            Win(players[r.from],r.loot,"heist",percentage,r.to);
        }
        if(final)return;
        foreach(var p in players){
            if(!p.bot||p.bosses==0||p.botAttack>time||CurrentRaid(p)!=null)continue;
            var opponents=players.Where(a=>a!=p&&a.cash>0&&CurrentRaid(a)==null).ToArray();
            if(opponents.Length>0){
                Player target;
                if(p.botLevel==2)target=opponents.OrderByDescending(q=>q.cash+Math.Max(0,Score(q)-Score(p))).First();
                else if(p.botLevel==1&&rng.Next(3)!=0)target=opponents.OrderByDescending(q=>q.cash).First();
                else target=opponents[rng.Next(opponents.Length)];
                Boss(p,new Input{cmd="attack",target=target.id});
            }
            p.botAttack=time+10000;
        }
    }
}
