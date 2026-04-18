import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Loader2, Trash2, TrendingUp, TrendingDown, Minus } from "lucide-react";

type Trade = {
  id: string; pair: string; direction: string; entry: number | null; stop_loss: number | null;
  take_profit: number | null; position_size: number | null; outcome: string;
  r_multiple: number | null; pnl: number | null; notes: string | null; emotions: string[] | null;
  opened_at: string; closed_at: string | null; analysis_id: string | null;
};

const PAIRS = ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CAD", "USD/CHF", "NZD/USD", "EUR/GBP", "GBP/JPY", "XAU/USD", "BTC/USD", "NAS100"];

const Journal = () => {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  const [form, setForm] = useState({
    pair: "EUR/USD", direction: "long", entry: "", stop_loss: "", take_profit: "",
    position_size: "", outcome: "open", r_multiple: "", pnl: "", notes: "", emotions: "",
    analysis_id: "" as string | "",
  });

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("trade_logs").select("*").order("opened_at", { ascending: false });
    setTrades((data ?? []) as Trade[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    const aid = params.get("analysis");
    const pair = params.get("pair");
    const direction = params.get("direction");
    if (aid || pair) {
      setForm((f) => ({
        ...f,
        analysis_id: aid ?? "",
        pair: pair ?? f.pair,
        direction: direction === "short" ? "short" : direction === "long" ? "long" : f.direction,
      }));
      setOpen(true);
    }
  }, [params]);

  const save = async () => {
    if (!user) return;
    const payload: any = {
      user_id: user.id,
      pair: form.pair,
      direction: form.direction,
      entry: form.entry ? Number(form.entry) : null,
      stop_loss: form.stop_loss ? Number(form.stop_loss) : null,
      take_profit: form.take_profit ? Number(form.take_profit) : null,
      position_size: form.position_size ? Number(form.position_size) : null,
      outcome: form.outcome,
      r_multiple: form.r_multiple ? Number(form.r_multiple) : null,
      pnl: form.pnl ? Number(form.pnl) : null,
      notes: form.notes || null,
      emotions: form.emotions ? form.emotions.split(",").map((s) => s.trim()).filter(Boolean) : null,
      analysis_id: form.analysis_id || null,
      closed_at: form.outcome !== "open" ? new Date().toISOString() : null,
    };
    const { error } = await supabase.from("trade_logs").insert(payload);
    if (error) return toast.error(error.message);
    toast.success("Trade logged");
    setOpen(false);
    setForm({ pair: "EUR/USD", direction: "long", entry: "", stop_loss: "", take_profit: "", position_size: "", outcome: "open", r_multiple: "", pnl: "", notes: "", emotions: "", analysis_id: "" });
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this trade?")) return;
    await supabase.from("trade_logs").delete().eq("id", id);
    toast.success("Deleted");
    load();
  };

  const closeTrade = async (id: string, outcome: string) => {
    await supabase.from("trade_logs").update({ outcome, closed_at: new Date().toISOString() }).eq("id", id);
    toast.success("Trade closed");
    load();
  };

  // stats
  const closed = trades.filter((t) => t.outcome !== "open");
  const wins = closed.filter((t) => t.outcome === "win").length;
  const losses = closed.filter((t) => t.outcome === "loss").length;
  const winRate = closed.length ? (wins / (wins + losses || 1)) * 100 : 0;
  const totalPnl = trades.reduce((s, t) => s + Number(t.pnl ?? 0), 0);
  const totalR = trades.reduce((s, t) => s + Number(t.r_multiple ?? 0), 0);

  return (
    <div className="container py-6 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="font-mono text-xs text-primary uppercase tracking-[0.3em] mb-2">// journal</p>
          <h1 className="text-3xl font-bold glow-text">Trade journal</h1>
          <p className="text-muted-foreground mt-1">Track every trade, every outcome.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="font-mono uppercase tracking-widest text-xs"><Plus className="h-4 w-4 mr-2" /> Log trade</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Log a new trade</DialogTitle></DialogHeader>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Pair">
                <Select value={form.pair} onValueChange={(v) => setForm({ ...form, pair: v })}>
                  <SelectTrigger className="font-mono"><SelectValue /></SelectTrigger>
                  <SelectContent>{PAIRS.map(p => <SelectItem key={p} value={p} className="font-mono">{p}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label="Direction">
                <Select value={form.direction} onValueChange={(v) => setForm({ ...form, direction: v })}>
                  <SelectTrigger className="font-mono"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="long">Long</SelectItem>
                    <SelectItem value="short">Short</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Entry"><Input type="number" step="any" value={form.entry} onChange={(e) => setForm({ ...form, entry: e.target.value })} /></Field>
              <Field label="Position size"><Input type="number" step="any" value={form.position_size} onChange={(e) => setForm({ ...form, position_size: e.target.value })} /></Field>
              <Field label="Stop loss"><Input type="number" step="any" value={form.stop_loss} onChange={(e) => setForm({ ...form, stop_loss: e.target.value })} /></Field>
              <Field label="Take profit"><Input type="number" step="any" value={form.take_profit} onChange={(e) => setForm({ ...form, take_profit: e.target.value })} /></Field>
              <Field label="Outcome">
                <Select value={form.outcome} onValueChange={(v) => setForm({ ...form, outcome: v })}>
                  <SelectTrigger className="font-mono"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="win">Win</SelectItem>
                    <SelectItem value="loss">Loss</SelectItem>
                    <SelectItem value="breakeven">Breakeven</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="R multiple"><Input type="number" step="any" value={form.r_multiple} onChange={(e) => setForm({ ...form, r_multiple: e.target.value })} /></Field>
              <Field label="P&L"><Input type="number" step="any" value={form.pnl} onChange={(e) => setForm({ ...form, pnl: e.target.value })} /></Field>
              <Field label="Emotions (comma sep)"><Input value={form.emotions} onChange={(e) => setForm({ ...form, emotions: e.target.value })} placeholder="fomo, calm, hesitant" /></Field>
              <div className="col-span-2"><Field label="Notes"><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="resize-none h-20" /></Field></div>
            </div>
            <Button onClick={save} className="w-full font-mono uppercase tracking-widest text-xs h-11">Save trade</Button>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Total trades" value={trades.length} />
        <Stat label="Win rate" value={`${winRate.toFixed(0)}%`} accent={winRate >= 50 ? "bull" : "bear"} />
        <Stat label="Total R" value={totalR.toFixed(2)} accent={totalR >= 0 ? "bull" : "bear"} />
        <Stat label="P&L" value={totalPnl.toFixed(2)} accent={totalPnl >= 0 ? "bull" : "bear"} />
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : trades.length === 0 ? (
        <div className="terminal-panel p-12 text-center">
          <p className="text-muted-foreground mb-4">No trades logged yet.</p>
          <Button onClick={() => setOpen(true)} variant="outline"><Plus className="h-4 w-4 mr-2" /> Log your first trade</Button>
        </div>
      ) : (
        <div className="terminal-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border/60 bg-secondary/30">
                <tr className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  <th className="text-left p-3">Date</th>
                  <th className="text-left p-3">Pair</th>
                  <th className="text-left p-3">Dir</th>
                  <th className="text-right p-3">Entry</th>
                  <th className="text-right p-3">R</th>
                  <th className="text-right p-3">P&L</th>
                  <th className="text-center p-3">Outcome</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {trades.map((t) => {
                  const Icon = t.direction === "long" ? TrendingUp : t.direction === "short" ? TrendingDown : Minus;
                  return (
                    <tr key={t.id} className="border-b border-border/40 hover:bg-secondary/20">
                      <td className="p-3 font-mono text-xs text-muted-foreground">{new Date(t.opened_at).toLocaleDateString()}</td>
                      <td className="p-3 font-mono">{t.pair}</td>
                      <td className="p-3"><Icon className={`h-4 w-4 ${t.direction === "long" ? "text-bull" : "text-bear"}`} /></td>
                      <td className="p-3 text-right font-mono text-xs">{t.entry ?? "—"}</td>
                      <td className={`p-3 text-right font-mono text-xs ${(t.r_multiple ?? 0) >= 0 ? "text-bull" : "text-bear"}`}>{t.r_multiple != null ? Number(t.r_multiple).toFixed(2) : "—"}</td>
                      <td className={`p-3 text-right font-mono text-xs ${(t.pnl ?? 0) >= 0 ? "text-bull" : "text-bear"}`}>{t.pnl != null ? Number(t.pnl).toFixed(2) : "—"}</td>
                      <td className="p-3 text-center">
                        {t.outcome === "open" ? (
                          <Select onValueChange={(v) => closeTrade(t.id, v)}>
                            <SelectTrigger className="h-7 text-[10px] font-mono uppercase border-warning/40 text-warning"><SelectValue placeholder="open" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="win">Win</SelectItem>
                              <SelectItem value="loss">Loss</SelectItem>
                              <SelectItem value="breakeven">Breakeven</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <span className={`font-mono text-[10px] uppercase tracking-widest px-2 py-1 rounded border ${
                            t.outcome === "win" ? "border-bull/40 text-bull bg-bull/10" :
                            t.outcome === "loss" ? "border-bear/40 text-bear bg-bear/10" :
                            "border-border text-muted-foreground"}`}>{t.outcome}</span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <Button onClick={() => remove(t.id)} size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

const Field = ({ label, children }: any) => (
  <div className="space-y-1.5">
    <Label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</Label>
    {children}
  </div>
);

const Stat = ({ label, value, accent }: any) => (
  <div className="terminal-panel p-4">
    <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{label}</p>
    <p className={`text-2xl font-bold font-mono ${accent === "bull" ? "text-bull" : accent === "bear" ? "text-bear" : ""}`}>{value}</p>
  </div>
);

export default Journal;
