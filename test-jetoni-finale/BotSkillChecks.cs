using System;
using System.Linq;

partial class Game {
    static void Check(bool valid, string message) {
        if (!valid) throw new Exception(message);
    }

    static void Main() {
        var g = new Game();
        var bot = new Player(0, "Bot", true);
        g.players.Add(bot);
        g.players.Add(new Player(1, "A"));
        g.players.Add(new Player(2, "B"));
        Check(bot.botLevel == 1, "Default skill");
        bot.botLevel = 2;
        g.Reset("run");
        g.rng = new Random(13);
        Check(bot.botLevel == 2, "Keep skill on rematch");
        bot.field.Clear();
        bot.field.Add(new Disc(7, 11, 4, 1));
        Check(g.BotLane(bot) == 2, "Aim at the valuable prize");

        bot.inserted = 1;
        bot.lastDrop = 0;
        g.time = 1200;
        bot.fx.soberAt = g.time + 1000;
        int cash = bot.cash;
        g.BotTurn(bot);
        Check(bot.inserted == 1, "Wait for return stroke");
        bot.botLevel = 1;
        g.BotTurn(bot);
        Check(bot.inserted == 2 && bot.cash == cash - 3 && g.Alcohol(bot) == 0,
            "Pay normal costs for coffee and one throw");

        bot.botLevel = 2;
        bot.bosses = 1;
        g.players[1].cash = 12;
        g.players[2].cash = 40;
        g.RunRaids(false);
        Check(g.raids.Single().to == 2 && bot.bosses == 0, "Spend one boss against the richer player");

        bot.botLevel = 0;
        g.Reset("run");
        g.time = 2000;
        bot.inserted = 1;
        bot.lastDrop = 0;
        bot.botShopAt = 8000;
        g.BotTurn(bot);
        Check(bot.inserted == 2 && bot.cash == g.startCash - 1, "Easy bot throws without waiting for return stroke");
        Console.WriteLine("Bot skill, timing, aim, shop costs and raid choice OK");
    }
}
