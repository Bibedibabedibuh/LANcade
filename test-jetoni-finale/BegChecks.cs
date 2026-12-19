using System;
using System.Linq;

// Compile with Game.cs, Mafia.cs, Layers.cs and Shop.cs.
class BegChecks {
    static void Check(bool ok, string description) {
        if (!ok) throw new Exception(description);
    }

    static Game Round(int cash) {
        var g = new Game();
        foreach (var name in new[] { "Alex", "Bo", "Chris", "Dani" })
            g.players.Add(new Player(g.players.Count, name));
        g.Reset("run");
        g.players[0].cash = cash;
        return g;
    }

    static string Beg(Game g, int from, int to) {
        return g.Deal(g.players[from], new Input { cmd="beg", target=to, sum=7 });
    }

    static string Accept(Game g, int player, int id) {
        return g.Deal(g.players[player], new Input { cmd="ok", id=id, rate=0 });
    }

    static void Borrow(Game g, int borrower, int lender) {
        Check(g.Deal(g.players[borrower], new Input { cmd="loan", target=lender, sum=10 }) == "",
              "Loan request rejected");
        var loan = g.notes.Single(n => n.type == "loan");
        Check(Accept(g, lender, loan.id) == "" && Accept(g, borrower, loan.id) == "",
              "Interest-free loan could not be completed");
        Check(g.players[borrower].used.Contains(lender), "Loan did not close");
    }

    static void CheckBalancesAndGift() {
        foreach (int balance in new[] { 50, 20, 1, -1 }) {
            var g = Round(balance);
            Check(Beg(g, 0, 1) != "", "Beg accepted at cash " + balance);
            Check(!g.notes.Any(), "Recipient got a request at cash " + balance);
            Check(g.players[0].cash == balance && g.players[1].cash == g.startCash, "Rejected request moved money");
            g.players[0].cash = 0;
            Check(Beg(g, 0, 1) == "", "Rejected attempt blocked a valid request");
            var n = g.notes.Single();
            Check(n.type == "beg" && n.from == 0 && n.to == 1 && n.sum == 7, "Wrong recipient or amount");
            Check(Accept(g, 2, n.id) != "", "Bystander could approve the gift");
            Check(Accept(g, 1, n.id) == "", "Recipient could not approve the gift");
            Check(Accept(g, 1, n.id) != "", "Gift could be accepted twice");
            Check(!g.notes.Any() && g.players[0].cash == 7 && g.players[1].cash == g.startCash - 7,
                  "Gift was not settled exactly once");
        }
    }

    static void CheckSpendableCash() {
        var g = Round(Game.DefaultStartCash);
        Borrow(g, 0, 1);
        Check(g.players[0].cash == g.startCash+10, "Nonzero balance prevented borrowing");
        g.players[0].cash = 10;
        Check(g.Score(g.players[0]) == 0 && Beg(g, 0, 2) != "", "Net zero was mistaken for zero cash");
        g.players[0].cash = 0;
        Check(g.Score(g.players[0]) < 0 && Beg(g, 0, 2) == "", "Debt prevented begging at zero cash");
        g.players[1].cash = 0;
        g.Tick(50);
        Check(g.Active, "Two other players still have spendable coins");
        Check(g.Score(g.players[1]) > 0 && Beg(g, 1, 2) == "", "Receivable was mistaken for cash");
        g.Win(g.players[0], 5, "win");
        Check(g.players[1].cash == 1 && !g.notes.Any(n => n.type == "beg"),
              "Win or automatic loan repayment left an obsolete request");
    }

    static void CheckPending(bool loan) {
        var g = Round(0);
        Check(Beg(g, 0, 1) == "", "Zero-balance request rejected");
        int id = g.notes.Single().id;
        if (loan) Borrow(g, 0, 2);
        else g.Win(g.players[0], 1, "win");
        Check(!g.notes.Any(n => n.type == "beg"), "Request survived a " + (loan ? "loan" : "win"));
        Check(Accept(g, 1, id) != "", "Outdated request could still be accepted");
        Check(g.players[0].cash == (loan ? 10 : 1) && g.players[1].cash == g.startCash,
              "Outdated request transferred money");
    }

    static void Main() {
        CheckBalancesAndGift();
        CheckSpendableCash();
        CheckPending(false);
        CheckPending(true);
        Console.WriteLine("Beg checks passed: zero cash, targeted gift, net scores, loans and stale requests.");
    }
}
