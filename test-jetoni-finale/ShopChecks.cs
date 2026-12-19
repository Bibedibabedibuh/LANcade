using System;
using System.Linq;

// Compile this entry point with Game.cs, Mafia.cs, Layers.cs and Shop.cs.
class ShopChecks {
    static void Check(bool ok,string detail){
        if(!ok)throw new Exception(detail);
    }
    static Game Round(){
        var h=new Game();
        for(int i=0;i<5;i++)h.players.Add(new Player(i,"P"+i));
        h.Reset("run");
        return h;
    }
    static int Read(Game h,int player,string key){
        object state=h.ShopState(h.players[player]);
        return (int)state.GetType().GetProperty(key).GetValue(state,null);
    }
    static string Buy(Game h,int buyer,string item,int target){
        return h.Buy(h.players[buyer],new Input{cmd="buy",item=item,target=target});
    }
    static void Ok(Game h,int buyer,string item,int target,bool blocked=false){
        int cash=h.players[buyer].cash;
        string error=Buy(h,buyer,item,target);
        Check(error=="",item+" rejected: "+error);
        Check(h.players[buyer].cash==cash-Game.Prices[item],"Wrong price for "+item);
        var e=h.events.Last();
        int index=Array.IndexOf(new[]{"beer","whiskey","lady","coffee","energy","shield","magnet"},item);
        Check(e.type=="shop"&&e.a==buyer&&e.b==target&&e.n==index&&e.k==(blocked?1:0),"Event for "+item);
        Check(Read(h,buyer,"cooldown")==2000,"Missing cooldown");
    }
    static void Reject(Game h,int buyer,string item,int target){
        var cash=h.players.Select(p=>p.cash).ToArray();
        var states=h.players.Select(p=>h.ShopState(p)).ToArray();
        int seq=h.seq;
        Check(!String.IsNullOrEmpty(Buy(h,buyer,item,target)),"Accepted invalid "+item);
        Check(seq==h.seq&&cash.SequenceEqual(h.players.Select(p=>p.cash)),"Invalid purchase charged or logged");
        Check(states.SequenceEqual(h.players.Select(p=>h.ShopState(p))),"Invalid purchase changed effects");
    }
    static void Validation(){
        var h=Round();
        Check(Game.Prices.Count==7,"Price count");
        var items=new[]{"beer","whiskey","lady","coffee","energy","shield","magnet"};
        Check(items.Select(s=>Game.Prices[s]).SequenceEqual(new[]{2,4,5,2,3,3,4}),"Shop prices");
        foreach(var item in items.Take(3))Reject(h,0,item,0);
        Reject(h,0,"beer",-1);Reject(h,0,"coffee",5);
        Reject(h,0,"invalid",1);Reject(h,0,null,1);
        h.players[0].cash=0;Reject(h,0,"coffee",0);
        h.players[0].cash=4;Reject(h,0,"lady",1);
        Ok(h,0,"beer",1);h.Tick(1999);Reject(h,0,"beer",2);
        h.Tick(2000);Reject(h,0,"beer",1);Ok(h,0,"beer",2);
        Check(h.players[0].cash==0,"Exact balance rejected");
        h.Reset("lobby");Reject(h,0,"beer",1);
        h.Reset("demo");Reject(h,0,"beer",1);
        h.Reset("run");h.Tick(h.end);Reject(h,0,"beer",1);
    }
    static void Drinks(){
        var h=Round();var p=h.players[1];
        Check(h.Delay(p)==0&&h.Cap(p)==3,"Initial sober state");
        Ok(h,0,"beer",1);
        Check(Read(h,1,"alcohol")==25&&Read(h,1,"delay")==330&&Read(h,1,"cap")==2,"Beer effects");
        h.Tick(12599);
        Check(Read(h,1,"alcohol")==12&&h.Cap(p)==2,"First slot penalty expired too soon");
        h.Tick(12600);
        Check(Read(h,1,"alcohol")==11&&h.Cap(p)==3&&h.Delay(p)>0,"Residual alcohol");
        h.Tick(22500);
        Check(Read(h,1,"alcohol")==0&&h.Delay(p)==0,"Beer did not wear off");
        Ok(h,0,"whiskey",1);h.Tick(34500);Ok(h,2,"whiskey",1);
        Check(Read(h,1,"alcohol")==87&&h.Cap(p)==1,"Stacked drinks");
        h.Tick(54000);Check(Read(h,1,"alcohol")==65&&h.Cap(p)==1,"65 threshold");
        h.Tick(54900);Check(Read(h,1,"alcohol")==64&&h.Cap(p)==2,"64 threshold");
        Reject(h,3,"whiskey",1);Reject(h,4,"beer",1);
        Ok(h,1,"energy",1);Check(Read(h,1,"alcohol")==4&&Read(h,1,"debuffs")==1,"Energy did not remove 60");
        Reject(h,0,"coffee",1);
        h.Tick(60900);Ok(h,3,"whiskey",1);Ok(h,0,"coffee",1);
        Check(Read(h,1,"alcohol")==15,"Coffee did not remove 35");
        h.Tick(66900);Ok(h,0,"coffee",1);
        Check(Read(h,1,"speed")==0&&h.Cap(p)==3&&h.Delay(p)==0,"Cure also gave extra slot");
    }
    static void SpeedAndDefense(){
        var h=Round();var p=h.players[1];
        Ok(h,1,"coffee",1);
        Check(Read(h,1,"speed")==15000&&h.Cap(p)==4,"Coffee slot");
        h.Tick(6000);Reject(h,2,"energy",1);Reject(h,3,"coffee",1);
        h.Tick(15000);Check(h.Cap(p)==3,"Coffee expiry");
        Ok(h,2,"energy",1);Reject(h,0,"coffee",1);
        Check(Read(h,1,"speed")==25000&&h.Cap(p)==4,"Energy duration");
        h.Tick(21000);Ok(h,1,"shield",1);
        Check(Read(h,1,"shield")==25000,"Shield duration");
        Ok(h,0,"beer",1,true);
        Check(Read(h,1,"shield")==0&&h.Cap(p)==4&&Read(h,1,"alcohol")==0,"Shield failed");
        Reject(h,3,"whiskey",1);
        h.Tick(33000);Ok(h,3,"whiskey",1);
        Check(Read(h,1,"speed")==0&&h.Cap(p)==2,"Alcohol did not cancel speed");
        h.Tick(35000);Ok(h,3,"shield",1);h.Tick(45000);Ok(h,0,"lady",1,true);
        Check(!h.Blocked(p)&&Read(h,1,"shield")==0,"Shield failed against lady");
        h.Tick(47000);Ok(h,1,"shield",1);h.Tick(72000);
        Check(Read(h,1,"shield")==0,"Shield expiry");
        Ok(h,0,"beer",1);
    }
    static void BlockAndMagnet(){
        var h=Round();var p=h.players[1];
        Ok(h,0,"lady",1);Reject(h,2,"lady",1);
        Check(h.Blocked(p)&&Read(h,1,"block")==4000,"Lady duration");
        Ok(h,1,"magnet",1);
        Check(h.Width(p)==14&&Read(h,1,"magnet")==6000,"Magnet during block");
        h.Tick(3999);Check(h.Blocked(p),"Block ended early");
        h.Tick(4000);Check(!h.Blocked(p),"Block lasted too long");
        Reject(h,2,"lady",1);
        h.Tick(6000);Check(h.Width(p)==Game.TrayWidth,"Magnet expiry");
        h.Tick(11999);Reject(h,2,"lady",1);
        h.Tick(12000);Ok(h,2,"lady",1);Ok(h,0,"shield",1);Reject(h,3,"magnet",1);
        h.Reset("run");
        foreach(var a in h.players){
            foreach(var key in new[]{"block","speed","alcohol","shield","magnet","cooldown","delay","debuffs","debuffWait","buffs","buffWait","cureWait"})
                Check(Read(h,a.id,key)==0,"Effect persisted across rounds: "+key);
            Check(h.Cap(a)==3&&a.cash==h.startCash,"Reset state");
        }
    }
    static void RecipientLocks(){
        var h=Round();
        Ok(h,0,"shield",1);
        Check(Read(h,1,"buffs")==1&&Read(h,1,"buffWait")==6000,"First buff");
        Reject(h,1,"energy",1);Reject(h,2,"energy",1);
        Ok(h,2,"magnet",3);
        h.Tick(5999);Reject(h,2,"energy",1);
        h.Tick(6000);Reject(h,0,"shield",1);Ok(h,2,"energy",1);
        h.Tick(12000);Reject(h,3,"magnet",1);
        Check(Read(h,1,"buffs")==2&&Read(h,1,"buffWait")==13000,"Two active buffs");
        Ok(h,3,"beer",1,true);Ok(h,4,"magnet",1);
        Check(Read(h,1,"debuffs")==0&&Read(h,1,"debuffWait")==12000,"Shield must protect against follow-ups");
        h.Tick(23999);Reject(h,2,"lady",1);
        h.Tick(24000);Ok(h,2,"whiskey",1);
        Check(Read(h,1,"buffs")==0&&Read(h,1,"debuffs")==1,"Attack ended speed");
        h.Tick(36000);Ok(h,0,"whiskey",1);
        h.Tick(48000);
        Check(Read(h,1,"debuffs")==2&&Read(h,1,"debuffWait")==21000,"Stacked drinks must use two slots");
        Reject(h,4,"lady",1);Reject(h,3,"beer",1);
        h.Tick(68999);Reject(h,2,"whiskey",1);
        h.Tick(69000);Ok(h,3,"lady",1);
        Check(Read(h,1,"debuffs")==2,"First dose wore off, Lady took its place");
        Ok(h,1,"energy",1);Check(Read(h,1,"debuffs")==1&&h.Blocked(h.players[1]),"Cure removed unrelated effect");
        h.Tick(73000);Check(Read(h,1,"debuffs")==0&&Read(h,1,"debuffWait")==8000,"Lady recovery");
        h.Tick(81000);Ok(h,2,"beer",1);Ok(h,1,"coffee",1);
        Check(Read(h,1,"debuffs")==0&&Read(h,1,"debuffWait")==12000&&Read(h,1,"buffWait")==6000,"Cure bypassed cooldown");
    }
    static void Gameplay(){
        var h=Round();var p=h.players[1];
        Ok(h,0,"lady",1);
        p.auto=true;h.Drop(p,2);h.Tick(3999);
        Check(p.cash==h.startCash&&p.inserted==0,"Manual or auto throw during block");
        h.Tick(4000);
        Check(p.inserted==1,"Auto did not resume after block");
        h.Reset("run");
        Ok(h,0,"beer",1);
        h.Drop(p,2);h.Drop(p,2);
        Check(p.inserted==1,"Alcohol did not slow manual drops");
        h.Tick(4330);h.Drop(p,2);
        Check(p.inserted==2,"Second slot remained locked after delay");
        h.Reset("run");
        Ok(h,1,"energy",1);
        for(int i=0;i<5;i++)h.Drop(p,2);
        Check(p.inserted==4&&p.cash==h.startCash-Game.Prices["energy"]-4,"Energy did not grant exactly four slots");
        h.Reset("run");
        Ok(h,0,"magnet",1);
        h.Hold(p,14);
        p.field.Clear();
        p.field.Add(new Disc(.5,13,0,500));
        p.field.Add(new Disc(13.5,13,0,501));
        h.Solve(p);
        Check(p.cash==h.startCash+2,"Magnet did not collect both edges with the tray held right");
    }
    static void Main(){
        Validation();Drinks();SpeedAndDefense();BlockAndMagnet();RecipientLocks();Gameplay();
        Console.WriteLine("Shop checks passed: prices, validation, slot limits, cooldowns, expiry, counters and reset.");
    }
}
