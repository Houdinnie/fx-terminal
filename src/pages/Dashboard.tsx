import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { LineChart, History, BookOpen, TrendingUp, TrendingDown, Activity, Target, Loader2 } from "lucide-react";

type Stats = {
  totalAnalyses: number;
  totalTrades: number;
  wins: number;
  losses: number;
  winRate: number;
  avgR: number;
  recent: { id: string; pair: string; timeframe: string; bias: string | null; created_at: string }[];
};

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    const load = async () => {
      const [{ data: analyses }, { data: trades }] = await Promise.all([
        supabase.from("chart_analyses").select("id, pair, timeframe, bias, created_at").order("created_at", { ascending: false }).limit(5),
        supabase.from("trade_logs").select("outcome, r_multiple"),
      ]);
      const wins = trades?.filter((t) => t.outcome === "win").length ?? 0;
      const losses = trades?.filter((t) => t.outcome === "loss").length ?? 0;
      const closed = wins + losses;
      const rs = trades?.filter((t) => t.r_multiple != null).map((t) => Number(t.r_multiple)) ?? [];
      const avgR = rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0;
      const { count: totalAnalyses } = await supabase.from("chart_analyses").select("*", { count: "exact", head: true });
      setStats({
        totalAnalyses: totalAnalyses ?? 0,
        totalTrades: trades?.length ?? 0,
        wins, losses,
        winRate: closed ? (wins / closed) * 100 : 0,
        avgR,
        recent: analyses ?? [],
      });
    };
    load();
  }, []);

  if (!stats) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }

  const greeting = user?.user_metadata?.display_name || user?.email?.split("@")[0] || "trader";

  return (
    <div className="container py-6 space-y-6">
      <div>
        <p className="font-mono text-xs text-primary uppercase tracking-[0.3em] mb-2">// dashboard</p>
        <h1 className="text-3xl font-bold glow-text">Welcome back, {greeting}</h1>
        <p className="text-muted-foreground mt-1">Your trading terminal at a glance.</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Analyses" value={stats.totalAnalyses} icon={Activity} />
        <StatCard label="Trades" value={stats.totalTrades} icon={LineChart} />
        <StatCard label="Win rate" value={`${stats.winRate.toFixed(0)}%`} icon={Target} accent={stats.winRate >= 50 ? "bull" : "bear"} />
        <StatCard label="Avg R" value={stats.avgR.toFixed(2)} icon={stats.avgR >= 0 ? TrendingUp : TrendingDown} accent={stats.avgR >= 0 ? "bull" : "bear"} />
      </div>

      {/* Quick actions */}
      <div className="grid md:grid-cols-3 gap-4">
        <QuickAction to="/analyze" icon={LineChart} title="New analysis" desc="Upload a chart to analyse" />
        <QuickAction to="/journal" icon={BookOpen} title="Log a trade" desc="Record your latest trade" />
        <QuickAction to="/history" icon={History} title="History" desc="Review past breakdowns" />
      </div>

      {/* Recent */}
      <div className="terminal-panel p-5">
        <div className="flex items-center justify-between mb-4">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">[recent analyses]</p>
          <Link to="/history" className="text-xs text-muted-foreground hover:text-primary font-mono uppercase tracking-widest">View all →</Link>
        </div>
        {stats.recent.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">No analyses yet. <Link to="/analyze" className="text-primary underline">Run your first one →</Link></p>
        ) : (
          <ul className="divide-y divide-border/60">
            {stats.recent.map((a) => (
              <li key={a.id}>
                <Link to={`/history?id=${a.id}`} className="flex items-center justify-between py-3 hover:bg-secondary/30 px-2 rounded">
                  <div className="flex items-center gap-3">
                    <span className={`font-mono text-xs px-2 py-0.5 rounded border ${
                      a.bias === "bullish" ? "border-bull/40 text-bull bg-bull/10" :
                      a.bias === "bearish" ? "border-bear/40 text-bear bg-bear/10" :
                      "border-border text-muted-foreground"
                    }`}>{a.bias ?? "—"}</span>
                    <span className="font-mono text-sm">{a.pair}</span>
                    <span className="font-mono text-xs text-muted-foreground">{a.timeframe}</span>
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground">{new Date(a.created_at).toLocaleString()}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

const StatCard = ({ label, value, icon: Icon, accent }: any) => (
  <div className="terminal-panel p-4">
    <div className="flex items-center justify-between mb-2">
      <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <Icon className={`h-4 w-4 ${accent === "bull" ? "text-bull" : accent === "bear" ? "text-bear" : "text-primary"}`} />
    </div>
    <p className={`text-2xl font-bold font-mono ${accent === "bull" ? "text-bull" : accent === "bear" ? "text-bear" : ""}`}>{value}</p>
  </div>
);

const QuickAction = ({ to, icon: Icon, title, desc }: any) => (
  <Link to={to} className="terminal-panel p-5 hover:border-primary/60 transition-colors group">
    <Icon className="h-6 w-6 text-primary mb-3" />
    <p className="font-mono text-sm font-bold uppercase tracking-wider mb-1 group-hover:text-primary transition-colors">{title}</p>
    <p className="text-xs text-muted-foreground">{desc}</p>
  </Link>
);

export default Dashboard;
