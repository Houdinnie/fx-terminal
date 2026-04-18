import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Loader2, Trash2, TrendingUp, TrendingDown, Minus, Search } from "lucide-react";
import { toast } from "sonner";

type Row = {
  id: string; pair: string; timeframe: string; notes: string | null;
  bias: string | null; confidence: number | null; analysis: any; created_at: string;
};

const History = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [biasFilter, setBiasFilter] = useState<string>("all");
  const [selected, setSelected] = useState<Row | null>(null);
  const [params] = useSearchParams();

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("chart_analyses").select("*").order("created_at", { ascending: false });
    setRows((data ?? []) as Row[]);
    const id = params.get("id");
    if (id && data) setSelected(data.find((r: any) => r.id === id) as Row ?? null);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const remove = async (id: string) => {
    if (!confirm("Delete this analysis?")) return;
    const { error } = await supabase.from("chart_analyses").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Deleted");
    setSelected(null);
    load();
  };

  const filtered = rows.filter((r) => {
    if (biasFilter !== "all" && r.bias !== biasFilter) return false;
    if (search && !`${r.pair} ${r.timeframe} ${r.notes ?? ""}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="container py-6 space-y-6">
      <div>
        <p className="font-mono text-xs text-primary uppercase tracking-[0.3em] mb-2">// archive</p>
        <h1 className="text-3xl font-bold glow-text">Analysis history</h1>
        <p className="text-muted-foreground mt-1">{rows.length} saved breakdown{rows.length === 1 ? "" : "s"}</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search pair, timeframe, notes..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 font-mono" />
        </div>
        <Select value={biasFilter} onValueChange={setBiasFilter}>
          <SelectTrigger className="w-full sm:w-40 font-mono"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All bias</SelectItem>
            <SelectItem value="bullish">Bullish</SelectItem>
            <SelectItem value="bearish">Bearish</SelectItem>
            <SelectItem value="neutral">Neutral</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : filtered.length === 0 ? (
        <div className="terminal-panel p-12 text-center">
          <p className="text-muted-foreground">No analyses found.</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-4">
          <div className="lg:col-span-1 space-y-2 max-h-[70vh] overflow-y-auto pr-1">
            {filtered.map((r) => {
              const Icon = r.bias === "bullish" ? TrendingUp : r.bias === "bearish" ? TrendingDown : Minus;
              const color = r.bias === "bullish" ? "text-bull" : r.bias === "bearish" ? "text-bear" : "text-muted-foreground";
              const active = selected?.id === r.id;
              return (
                <button key={r.id} onClick={() => setSelected(r)}
                  className={`w-full text-left terminal-panel p-3 hover:border-primary/60 transition-colors ${active ? "border-primary/60 bg-primary/5" : ""}`}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-sm font-bold">{r.pair}</span>
                    <span className="font-mono text-[10px] text-muted-foreground">{r.timeframe}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className={`flex items-center gap-1 ${color}`}>
                      <Icon className="h-3 w-3" />
                      <span className="font-mono text-xs uppercase">{r.bias}</span>
                      {r.confidence != null && <span className="font-mono text-[10px] text-muted-foreground ml-1">{r.confidence}%</span>}
                    </div>
                    <span className="font-mono text-[10px] text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-2">
            {selected ? (
              <div className="terminal-panel p-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{new Date(selected.created_at).toLocaleString()}</p>
                    <h2 className="text-xl font-bold">{selected.pair} · {selected.timeframe}</h2>
                  </div>
                  <Button onClick={() => remove(selected.id)} size="icon" variant="ghost" className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                {selected.notes && <p className="text-sm text-muted-foreground italic border-l-2 border-primary/40 pl-3">{selected.notes}</p>}

                <div className="grid sm:grid-cols-2 gap-3 text-sm">
                  <Section label="Bias" value={selected.analysis?.bias} />
                  <Section label="Confidence" value={`${selected.analysis?.confidence}%`} />
                  <Section label="Structure" value={selected.analysis?.marketStructure} />
                  <Section label="Price action" value={selected.analysis?.priceAction} />
                </div>

                {selected.analysis?.tradeSetup && (
                  <div className="border-t border-border/60 pt-3">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-primary mb-2">Setup · {selected.analysis.tradeSetup.direction}</p>
                    <div className="grid sm:grid-cols-2 gap-2 text-sm">
                      <div><span className="font-mono text-[10px] text-muted-foreground">Entry:</span> {selected.analysis.tradeSetup.entry}</div>
                      <div><span className="font-mono text-[10px] text-muted-foreground">SL:</span> {selected.analysis.tradeSetup.stopLoss}</div>
                      <div><span className="font-mono text-[10px] text-muted-foreground">TP:</span> {selected.analysis.tradeSetup.takeProfit}</div>
                      <div><span className="font-mono text-[10px] text-muted-foreground">R:R:</span> <span className="font-mono text-primary">{selected.analysis.tradeSetup.riskReward}</span></div>
                    </div>
                  </div>
                )}

                {selected.analysis?.educationalNote && (
                  <div className="border-t border-border/60 pt-3">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-primary mb-2">Playbook breakdown</p>
                    <p className="text-sm leading-relaxed">{selected.analysis.educationalNote}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="terminal-panel p-12 text-center text-sm text-muted-foreground">
                Select an analysis to view the breakdown.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const Section = ({ label, value }: { label: string; value: any }) => (
  <div>
    <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{label}</p>
    <p>{value ?? "—"}</p>
  </div>
);

export default History;
