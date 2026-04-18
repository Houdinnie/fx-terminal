import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useAnalysisStore } from "@/stores/analysisStore";
import { analyzeWithRetry, cancelAnalysis } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Upload, TrendingUp, TrendingDown, Minus, AlertTriangle,
  Target, BookOpen, Loader2, X, Zap, Save
} from "lucide-react";

const PAIRS = ["EUR/USD","GBP/USD","USD/JPY","AUD/USD","USD/CAD","USD/CHF","NZD/USD","EUR/GBP","GBP/JPY","XAU/USD","BTC/USD","NAS100"];
const TIMEFRAMES = ["1m","5m","15m","30m","1H","4H","Daily","Weekly"];

// ─── Helpers ───────────────────────────────────────────────────────────────

async function hashImage(dataUrl: string): Promise<string> {
  const img = new Image();
  img.src = dataUrl;
  await new Promise((resolve, reject) => {
    img.onload = resolve; img.onerror = reject;
  });
  const canvas = document.createElement("canvas");
  canvas.width = img.width; canvas.height = img.height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const bins = ctx.getImageData(0, 0, img.width, img.height).data;
  let hash = 0;
  for (let i = 0; i < bins.length; i++) {
    hash = ((hash << 5) - hash) + bins[i];
    hash = hash & hash;
  }
  return hash.toString(36);
}

function shortHash(dataUrl: string): string {
  let hash = 0;
  for (let i = 0; i < dataUrl.length; i++) {
    hash = ((hash << 5) - hash) + dataUrl.charCodeAt(i);
    hash = hash & hash;
  }
  return hash.toString(36);
}

// ─── Component ────────────────────────────────────────────────────────────

export default function Analyze() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);

  const {
    pair, timeframe, notes, imageHash,
    currentResult, status, error, savedId,
    setInput, clearResult,
  } = useAnalysisStore();

  const imageBase64 = useRef<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  useEffect(() => {
    useAnalysisStore.getState().rehydrate();
    return () => { cancelAnalysis(); };
  }, []);

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) { toast.error("Please upload an image file"); return; }
    if (file.size > 10 * 1024 * 1024) { toast.error("Image must be under 10MB"); return; }
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      imageBase64.current = result;
      setImagePreview(result);
    };
    reader.readAsDataURL(file);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleAnalyze = async () => {
    clearResult();
    try {
      const result = await analyzeWithRetry({
        imageBase64: imageBase64.current,
        pair,
        timeframe,
        notes,
        userId: user?.id ?? null,
      });
      if (result.fromCache) toast.info("Loaded from cache");
      else toast.success("Analysis complete" + (result.savedId ? " & saved" : ""));
      if (result.savedId) navigate(`/history?id=${result.savedId}`);
    } catch (e: any) {
      if (e.message !== "Analysis was cancelled") toast.error(e.message || "Analysis failed");
    }
  };

  const handleCancel = () => { cancelAnalysis(); clearResult(); };

  const handleRemoveImage = () => {
    imageBase64.current = null;
    setImagePreview(null);
  };

  const handlePairChange = (v: string) => setInput(v, timeframe, notes, imageHash);
  const handleTimeframeChange = (v: string) => setInput(pair, v, notes, imageHash);
  const handleNotesChange = (v: string) => setInput(pair, timeframe, v, imageHash);

  const analysis = currentResult?.analysis;
  const biasColor = analysis?.bias === "bullish" ? "text-bull" : analysis?.bias === "bearish" ? "text-bear" : "text-muted-foreground";
  const BiasIcon = analysis?.bias === "bullish" ? TrendingUp : analysis?.bias === "bearish" ? TrendingDown : Minus;
  const isLoading = status === "loading";
  const hasResult = status === "success" && analysis;
  return (
    <div className="container py-6 space-y-6">
      <div>
        <p className="font-mono text-xs text-primary uppercase tracking-[0.3em] mb-2">// chart intelligence</p>
        <h1 className="text-3xl font-bold glow-text">Analyze a chart</h1>
        <p className="text-muted-foreground mt-1">Results persist across page refreshes.</p>
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        {/* LEFT — INPUT */}
        <div className="lg:col-span-2 space-y-4">
          <div className="terminal-panel p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-xs uppercase tracking-widest text-primary">[01] Input</h3>
              <span className="font-mono text-[10px] text-muted-foreground">Image optional</span>
            </div>

            {/* Drop zone */}
            <div onDrop={onDrop} onDragOver={(e) => e.preventDefault()}
              className="relative border border-dashed border-border rounded-md overflow-hidden bg-background/50 hover:border-primary/60 transition-colors cursor-pointer"
              onClick={() => fileInput.current?.click()}>
              {imagePreview ? (
                <div className="relative">
                  <img src={imagePreview} alt="Chart preview" className="w-full max-h-64 object-contain bg-black/40" />
                  <button onClick={(e) => { e.stopPropagation(); handleRemoveImage(); }}
                    className="absolute top-2 right-2 h-7 w-7 rounded bg-background/80 border border-border flex items-center justify-center hover:bg-destructive/20 hover:border-destructive">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="p-10 text-center">
                  <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-3" />
                  <p className="text-sm font-medium">Drop chart screenshot here</p>
                  <p className="text-xs text-muted-foreground font-mono mt-1">.png .jpg · max 10MB</p>
                </div>
              )}
              <input ref={fileInput} type="file" accept="image/*" className="hidden"
                onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Pair</Label>
                <Select value={pair} onValueChange={handlePairChange}>
                  <SelectTrigger className="font-mono"><SelectValue /></SelectTrigger>
                  <SelectContent>{PAIRS.map(p => <SelectItem key={p} value={p} className="font-mono">{p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Timeframe</Label>
                <Select value={timeframe} onValueChange={handleTimeframeChange}>
                  <SelectTrigger className="font-mono"><SelectValue /></SelectTrigger>
                  <SelectContent>{TIMEFRAMES.map(t => <SelectItem key={t} value={t} className="font-mono">{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Notes (optional)</Label>
              <Textarea placeholder="e.g. price just swept previous day high, looking for short..."
                value={notes}
                onChange={(e) => handleNotesChange(e.target.value)}
                className="resize-none font-mono text-sm h-20" />
            </div>

            <div className="flex gap-2">
              {!isLoading ? (
                <Button onClick={handleAnalyze} className="flex-1 font-mono uppercase tracking-widest text-xs h-11">
                  <Zap className="h-4 w-4 mr-2" /> Run Analysis
                </Button>
              ) : (
                <Button onClick={handleCancel} variant="destructive" className="flex-1 font-mono uppercase tracking-widest text-xs h-11">
                  <X className="h-4 w-4 mr-2" /> Cancel
                </Button>
              )}
            </div>

            {error && (
              <div className="p-3 rounded border border-destructive/40 bg-destructive/10 text-xs text-destructive font-mono">
                {error}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT — RESULTS */}
        <div className="lg:col-span-3">
          {!hasResult && !isLoading && (
            <div className="terminal-panel h-full min-h-[500px] flex flex-col items-center justify-center text-center p-10 relative overflow-hidden">
              <div className="absolute inset-0 opacity-30 scan-overlay" />
              <Target className="h-12 w-12 text-primary/40 mb-4" />
              <p className="font-mono text-sm text-muted-foreground">Awaiting input...</p>
              <p className="font-mono text-xs text-muted-foreground/60 mt-2">// upload a chart or hit Run Analysis</p>
            </div>
          )}

          {isLoading && (
            <div className="terminal-panel h-full min-h-[500px] flex flex-col items-center justify-center p-10 relative overflow-hidden">
              <div className="absolute inset-0 scan-overlay" />
              <Loader2 className="h-12 w-12 text-primary animate-spin mb-4" />
              <p className="font-mono text-sm text-primary uppercase tracking-widest">Decoding chart</p>
              <p className="font-mono text-xs text-muted-foreground mt-2">Reading structure · zones · liquidity</p>
            </div>
          )}

          {hasResult && analysis && (
            <div className="space-y-4">
              {/* Bias header */}
              <div className="terminal-panel p-5">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-2">
                      Bias · {pair} · {timeframe}
                    </p>
                    <div className={`flex items-center gap-3 ${biasColor}`}>
                      <BiasIcon className="h-7 w-7" />
                      <span className="text-3xl font-bold uppercase tracking-tight">{analysis.bias}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-2">Confidence</p>
                    <p className="font-mono text-3xl font-bold text-primary">
                      {analysis.confidence}<span className="text-base text-muted-foreground">%</span>
                    </p>
                  </div>
                </div>
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div className="h-full transition-all duration-1000"
                    style={{
                      width: `${analysis.confidence}%`,
                      background: analysis.bias === "bearish" ? "var(--gradient-bear)" : "var(--gradient-bull)"
                    }}
                  />
                </div>
                {savedId && (
                  <div className="mt-4 flex items-center justify-between text-xs font-mono">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <Save className="h-3 w-3 text-bull" /> Saved to history
                    </span>
                    <Button onClick={() => navigate(`/journal?analysis=${savedId}&pair=${encodeURIComponent(pair)}&direction=${analysis.tradeSetup.direction ?? ""}`)}
                      size="sm" variant="outline" className="font-mono text-[10px] uppercase tracking-widest">
                      Log this trade →
                    </Button>
                  </div>
                )}
              </div>

              {/* Market Structure + Price Action */}
              <div className="grid md:grid-cols-2 gap-4">
                <div className="terminal-panel p-4">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-primary mb-2">Market Structure</p>
                  <p className="text-sm">{analysis.marketStructure}</p>
                </div>
                <div className="terminal-panel p-4">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-primary mb-2">Price Action</p>
                  <p className="text-sm">{analysis.priceAction}</p>
                </div>
              </div>

              {/* Key Levels */}
              {analysis.keyLevels?.length > 0 && (
                <div className="terminal-panel p-4">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-primary mb-3">Key Levels / Zones</p>
                  <div className="flex flex-wrap gap-2">
                    {analysis.keyLevels.map((lvl, i) => (
                      <span key={i} className="font-mono text-xs px-2.5 py-1 rounded bg-secondary border border-border">{lvl}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Trade Setup */}
              <div className="terminal-panel p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Target className="h-4 w-4 text-primary" />
                  <p className="font-mono text-xs uppercase tracking-widest text-primary">Trade Setup</p>
                  <span className={`ml-auto font-mono text-[10px] uppercase tracking-widest px-2 py-1 rounded border ${
                    analysis.tradeSetup.direction === "long" ? "border-bull/40 text-bull bg-bull/10" :
                    analysis.tradeSetup.direction === "short" ? "border-bear/40 text-bear bg-bear/10" :
                    "border-border text-muted-foreground"
                  }`}>{analysis.tradeSetup.direction}</span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3 text-sm">
                  <div><p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1">Entry</p><p>{analysis.tradeSetup.entry}</p></div>
                  <div><p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1">Stop Loss</p><p>{analysis.tradeSetup.stopLoss}</p></div>
                  <div><p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1">Take Profit</p><p>{analysis.tradeSetup.takeProfit}</p></div>
                  <div><p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1">R:R</p><p className="font-mono text-primary">{analysis.tradeSetup.riskReward}</p></div>
                </div>
              </div>

              {/* Confluences + Warnings */}
              <div className="grid md:grid-cols-2 gap-4">
                {analysis.confluences?.length > 0 && (
                  <div className="terminal-panel p-4">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-bull mb-2">+ Confluences</p>
                    <ul className="space-y-1.5 text-sm">
                      {analysis.confluences.map((c, i) => <li key={i} className="flex gap-2"><span className="text-bull mt-0.5">+</span>{c}</li>)}
                    </ul>
                  </div>
                )}
                {analysis.warnings?.length > 0 && (
                  <div className="terminal-panel p-4">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-warning mb-2 flex items-center gap-1.5">
                      <AlertTriangle className="h-3 w-3" /> Warnings
                    </p>
                    <ul className="space-y-1.5 text-sm">
                      {analysis.warnings.map((w, i) => <li key={i} className="flex gap-2"><span className="text-warning mt-0.5">!</span>{w}</li>)}
                    </ul>
                  </div>
                )}
              </div>

              {/* Educational Note */}
              {analysis.educationalNote && (
                <div className="terminal-panel p-4 border-primary/30 bg-primary/5">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-primary mb-2 flex items-center gap-1.5">
                    <BookOpen className="h-3 w-3" /> Playbook Breakdown
                  </p>
                  <p className="text-sm leading-relaxed">{analysis.educationalNote}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
