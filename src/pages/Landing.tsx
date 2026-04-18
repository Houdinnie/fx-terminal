import { Link, Navigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { Activity, LineChart, History, BookOpen, Loader2 } from "lucide-react";

const Landing = () => {
  const { user, loading } = useAuth();

  if (loading) return <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--gradient-terminal)" }}><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="min-h-screen" style={{ background: "var(--gradient-terminal)" }}>
      <header className="border-b border-border/60 backdrop-blur-md bg-background/40">
        <div className="container flex items-center justify-between py-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded bg-primary/10 border border-primary/40 flex items-center justify-center">
              <Activity className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="font-mono text-sm font-bold tracking-wider">FX TERMINAL</h1>
              <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-widest">AI Chart Analyzer</p>
            </div>
          </div>
          <Link to="/auth"><Button variant="outline" className="font-mono uppercase tracking-widest text-xs">Sign in</Button></Link>
        </div>
      </header>

      <main className="container py-16 lg:py-24">
        <div className="max-w-3xl">
          <p className="font-mono text-xs text-primary uppercase tracking-[0.3em] mb-3">// chart intelligence</p>
          <h2 className="text-4xl md:text-6xl font-bold tracking-tight mb-4 glow-text">
            Decode any chart.<br/><span className="text-primary">Track every trade.</span>
          </h2>
          <p className="text-muted-foreground text-lg max-w-xl mb-8">
            AI-powered forex analysis grounded in proven price-action playbooks. Save every breakdown, log every trade, build your edge.
          </p>
          <Link to="/auth"><Button size="lg" className="font-mono uppercase tracking-widest text-xs h-12 px-8">Get started →</Button></Link>
        </div>

        <div className="grid md:grid-cols-3 gap-4 mt-16">
          <Feat icon={LineChart} title="AI analysis" desc="Upload a chart, get bias, structure, zones & a trade plan." />
          <Feat icon={History} title="Saved history" desc="Every breakdown stored — revisit your past calls anytime." />
          <Feat icon={BookOpen} title="Trade journal" desc="Log entries, R, P&L. Track win rate. Build discipline." />
        </div>
      </main>
    </div>
  );
};

const Feat = ({ icon: Icon, title, desc }: any) => (
  <div className="terminal-panel p-5">
    <Icon className="h-6 w-6 text-primary mb-3" />
    <p className="font-mono text-sm font-bold uppercase tracking-wider mb-1">{title}</p>
    <p className="text-sm text-muted-foreground">{desc}</p>
  </div>
);

export default Landing;
