using System;
using System.Collections.Generic;

// Absolute server times allow effects to expire even with the browser asleep.
class Effects {
    public int soberAt,firstDrinkUntil,blockUntil,speedUntil,shieldUntil,magnetUntil;
    public int buyAfter,buffAfter,debuffAfter;
}

partial class Game {
    public static readonly Dictionary<string,int> Prices=new Dictionary<string,int>{
        {"beer",2},{"whiskey",4},{"lady",5},{"coffee",2},{"energy",3},{"shield",3},{"magnet",4}
    };
    // This order is the protocol for the n field of a shop event.
    static readonly string[] ShopItems={"beer","whiskey","lady","coffee","energy","shield","magnet"};
    const int PointMs=900,BuffInterval=6000,DebuffInterval=12000;
    int Remaining(int until){return Math.Max(0,until-time);}
    int Alcohol(Player p){return (Remaining(p.fx.soberAt)+PointMs-1)/PointMs;}

    public int Cap(Player p){
        int level=Alcohol(p);
        if(level>=65)return 1;
        if(level>=12)return 2;
        return p.fx.speedUntil>time?4:3;
    }
    public int Delay(Player p){
        int level=Alcohol(p);
        return level==0?0:180+6*level;
    }
    public bool Blocked(Player p){return p.fx.blockUntil>time;}
    public double Width(Player p){return p.fx.magnetUntil>time?14:TrayWidth;}

    // At most two of the three timers can be active. A drink occupies a
    // slot until its portion of the combined alcohol level has worn off.
    int Slots(int a,int b,int c){return (a>time?1:0)+(b>time?1:0)+(c>time?1:0);}
    int WaitForSlot(int a,int b,int c){
        if(Slots(a,b,c)<2)return 0;
        int first=Math.Min(a>time?a:int.MaxValue,b>time?b:int.MaxValue);
        return Remaining(c>time?Math.Min(first,c):first);
    }
    int BuffWait(Effects fx){
        return Math.Max(Remaining(fx.buffAfter),WaitForSlot(fx.speedUntil,fx.shieldUntil,fx.magnetUntil));
    }
    int DebuffWait(Effects fx){
        return Math.Max(Remaining(fx.debuffAfter),WaitForSlot(fx.soberAt,fx.firstDrinkUntil,fx.blockUntil));
    }
    string Restriction(Effects fx,string item,bool attack){
        if(attack){
            int wait=DebuffWait(fx);
            return wait>0?"Nächster Angriff auf diesen Spieler in "+((wait+999)/1000)+" s.":"";
        }
        bool drink=item=="coffee"||item=="energy";
        bool cure=drink&&fx.soberAt>time;
        int until=drink?fx.speedUntil:item=="magnet"?fx.magnetUntil:fx.shieldUntil;
        if(until>time)return "Dieser Buff ist noch "+((Remaining(until)+999)/1000)+" s aktiv.";
        int help=cure?Remaining(fx.buffAfter):BuffWait(fx);
        return help>0?"Nächste Hilfe für diesen Spieler in "+((help+999)/1000)+" s.":"";
    }

    public object ShopState(Player p){
        var fx=p.fx;
        return new {
            alcohol=Alcohol(p),block=Remaining(fx.blockUntil),speed=Remaining(fx.speedUntil),
            shield=Remaining(fx.shieldUntil),magnet=Remaining(fx.magnetUntil),
            buffs=Slots(fx.speedUntil,fx.shieldUntil,fx.magnetUntil),buffWait=BuffWait(fx),cureWait=Remaining(fx.buffAfter),
            debuffs=Slots(fx.soberAt,fx.firstDrinkUntil,fx.blockUntil),debuffWait=DebuffWait(fx),
            cooldown=Remaining(fx.buyAfter),cap=Cap(p),delay=Delay(p)
        };
    }

    public string Buy(Player buyer,Input c){
        if(!Active||end==0||time>=end)return "Keine laufende Runde.";
        if(buyer==null||!players.Contains(buyer))return "Kein gültiger Spieler.";
        int price;
        if(c==null||c.cmd!="buy"||c.item==null||!Prices.TryGetValue(c.item,out price))
            return "Unbekannter Artikel.";
        if(c.target<0||c.target>=players.Count)return "Wähle einen Spieler.";
        var target=players[c.target];
        var fx=target.fx;
        int index=Array.IndexOf(ShopItems,c.item);
        bool attack=index<=2;
        if(attack&&buyer==target)return "Wähle einen Gegner.";
        if(buyer.fx.buyAfter>time)return "Warte kurz bis zum nächsten Kauf.";
        if(buyer.cash<price)return "Dafür fehlen dir Jetonis.";
        string problem=Restriction(fx,c.item,attack);
        if(problem!="")return problem;

        bool blocked=attack&&fx.shieldUntil>time;
        if(blocked){
            // A successful defence consumes the shield and the incoming item.
            fx.shieldUntil=0;
        }else switch(c.item){
            case "beer":
            case "whiskey":
                if(Alcohol(target)>=100)return "Der Pegel ist schon voll.";
                int add=c.item=="beer"?25:50;
                fx.firstDrinkUntil=fx.soberAt;
                fx.soberAt=time+Math.Min(100*PointMs,Remaining(fx.soberAt)+add*PointMs);
                fx.speedUntil=0;
                break;
            case "lady":
                fx.blockUntil=time+4000;
                break;
            case "coffee":
            case "energy":
                if(Alcohol(target)>0){
                    int remove=c.item=="coffee"?35:60;
                    fx.firstDrinkUntil=Math.Max(time,fx.firstDrinkUntil-remove*PointMs);
                    fx.soberAt=Math.Max(time,fx.soberAt-remove*PointMs);
                }else{
                    fx.speedUntil=time+(c.item=="coffee"?15000:25000);
                }
                break;
            case "shield":
                fx.shieldUntil=time+25000;
                break;
            case "magnet":
                fx.magnetUntil=time+6000;
                break;
        }
        buyer.cash-=price;
        buyer.fx.buyAfter=time+2000;
        if(attack)fx.debuffAfter=time+DebuffInterval;
        else fx.buffAfter=time+BuffInterval;
        Log("shop",buyer.id,target.id,index,blocked?1:0);
        return "";
    }
}
