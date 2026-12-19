using System;
using System.Collections.Generic;

partial class Game {
    public const double TrayWidth=8.8;
    public const double Sweep=0.002;
    public double TrayX(Player p,int ms){
        double range=14-TrayWidth;
        double travel=(p.trayAnchor-TrayWidth/2+Math.Max(0,ms-p.holdUntil)*Sweep)%(range*2);
        return TrayWidth/2+range-Math.Abs(travel-range);
    }
    public void Hold(Player p,double x){
        p.trayAnchor=Math.Max(TrayWidth/2,Math.Min(14-TrayWidth/2,x));
        p.holdUntil=time+2500;
    }
    public static void StartStacks(Player p){
        // Extra physical pieces rest on the lower bed. They still count individually.
        int[] positions={17,23,36,47,55,60,74,81,91,99,110,120,127,135};
        int id=160;
        foreach(int i in positions){
            var baseDisc=p.field.Find(d=>d.id==i);
            if(baseDisc==null)continue;
            double offset=id%2==0?.23:-.28;
            var top=new Disc(Math.Min(13.45,Math.Max(.55,baseDisc.x+offset)),baseDisc.y+.08,0,id++);
            top.z=1;p.field.Add(top);
        }
    }
    void SlideUnder(Player p,Disc fresh){
        var field=p.field;
        Disc wedge=null;
        double best=1.02;int high=0;
        foreach(var d in field){
            if(d.z>0){high++;continue;}
            if(d.k!=0)continue;
            double dx=d.x-fresh.x,dy=d.y-fresh.y,dist=dx*dx+dy*dy;
            if(dist<best&&dy>=-.07){best=dist;wedge=d;}
        }
        // If a landing catches the rim of a coin in front of it, that coin rides up.
        // Leave room for neighbouring stacks. Never duplicate a coin or its reward.
        if(wedge!=null&&high<19&&best<.79){
            bool clear=true;
            foreach(var d in field)if(d.z==1){
                double dx=d.x-wedge.x,dy=d.y-wedge.y;
                if(dx*dx+dy*dy<1.10){clear=false;break;}
            }
            if(clear){
                wedge.z=1;wedge.vy=.17;wedge.vx=(wedge.x-fresh.x)*.09;
                Log("stack",p.id,0,1,0,new[]{wedge.id});
            }
        }
        field.Add(fresh);
    }
    readonly List<Disc> raised=new List<Disc>(24);
    void SlideStacks(Player p,double wall){
        raised.Clear();
        foreach(var d in p.field)if(d.z>0)raised.Add(d);
        foreach(var d in raised){
            double vx=0,vy=0,support=0;
            foreach(var baseCoin in p.field){
                if(baseCoin.z>0)continue;
                double x=d.prevX-baseCoin.prevX,y=d.prevY-baseCoin.prevY;
                double w=.95-x*x-y*y;
                if(w<=0)continue;
                vx+=w*(baseCoin.x-baseCoin.prevX);
                vy+=w*(baseCoin.y-baseCoin.prevY);
                support+=w;
            }
            // Friction transports upper discs along with the pieces that carry them.
            // A hard forward push leaves a little momentum when the bed stops.
            if(support>.001){vx/=support;vy/=support;}
            d.vx=.75*d.vx+.07*vx;
            d.vy=.77*d.vy+.15*Math.Max(0,vy);
            d.x+=vx*.82+d.vx;d.y+=vy*.92+d.vy+.0028;
        }
        for(int pass=0;pass<3;pass++)for(int i=0;i<raised.Count;i++){
            var a=raised[i];
            for(int j=0;j<i;j++){
                var b=raised[j];double dx=a.x-b.x,dy=a.y-b.y,rr=dx*dx+dy*dy;
                if(rr>=1)continue;
                if(rr<.000001){dx=.001;rr=.000001;}
                double overlap=(1/Math.Sqrt(rr)-1)*.49;
                a.x+=dx*overlap;a.y+=dy*overlap;b.x-=dx*overlap;b.y-=dy*overlap;
            }
            a.x=Math.Max(.5,Math.Min(13.5,a.x));a.y=Math.Max(wall,a.y);
        }
        foreach(var top in raised){
            bool supported=false;
            foreach(var d in p.field){
                if(d.z>0)continue;
                double dx=top.x-d.x,dy=top.y-d.y;
                if(dx*dx+dy*dy<.74){supported=true;break;}
            }
            if(!supported){top.z=0;top.vx=top.vy=0;}
        }
    }
}

