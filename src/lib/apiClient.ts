import { supabase } from '@/integrations/supabase/client';
import { validateAnalysis, type ValidAnalysis } from './schema';
import { useAnalysisStore, hashInput } from '@/stores/analysisStore';

const MAX_RETRIES = 3;
const RETRY_DELAYS = [500, 1500, 3000];

async function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

export interface AnalyzeInput {
  imageBase64: string | null;
  pair: string;
  timeframe: string;
  notes: string;
  userId: string | null;
}

export interface AnalyzeResult {
  analysis: ValidAnalysis;
  savedId: string | null;
  fromCache: boolean;
}

async function saveToDb(
  userId: string,
  pair: string,
  timeframe: string,
  notes: string,
  analysis: ValidAnalysis
): Promise<string | null> {
  const { data, error } = await supabase
    .from('chart_analyses')
    .insert({
      user_id: userId,
      pair,
      timeframe,
      notes: notes || null,
      analysis,
      bias: analysis.bias,
      confidence: analysis.confidence,
    })
    .select('id')
    .single();

  if (error) {
    console.warn('Auto-save failed, queuing for retry:', error.message);
    useAnalysisStore.getState().addToRetryQueue({
      input: { userId, pair, timeframe, notes, analysis },
      userId,
      retries: 0,
    });
    return null;
  }
  return data?.id ?? null;
}

async function invokeEdge(input: AnalyzeInput, signal?: AbortSignal): Promise<ValidAnalysis> {
  const { imageBase64, pair, timeframe, notes } = input;
  const { data, error } = await supabase.functions.invoke('analyze-chart', {
    body: { imageBase64, pair, timeframe, notes },
  });

  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(data.error);

  return validateAnalysis(data.analysis);
}

export async function analyzeWithRetry(input: AnalyzeInput): Promise<AnalyzeResult> {
  const store = useAnalysisStore.getState();

  // Deduplication — check if same request is already running
  if (store.status === 'loading') {
    throw new Error('Analysis already in progress');
  }

  const h = hashInput({
    pair: input.pair,
    timeframe: input.timeframe,
    notes: input.notes,
    imageHash: input.imageBase64,
  });

  // Check cache (30-minute TTL)
  const cached = store.getCachedResult(h);
  if (cached) {
    return { analysis: cached.analysis, savedId: cached.savedId, fromCache: true };
  }

  const controller = new AbortController();
  store.setAbortController(controller);

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (attempt > 0) {
      await sleep(RETRY_DELAYS[attempt - 1] ?? 3000);
    }

    try {
      store.startAnalysis();
      const analysis = await invokeEdge(input, controller.signal);

      let savedId: string | null = null;
      if (input.userId) {
        savedId = await saveToDb(input.userId, input.pair, input.timeframe, input.notes, analysis);
      }

      store.completeAnalysis(analysis, savedId);
      store.setAbortController(null);
      return { analysis, savedId, fromCache: false };
    } catch (e) {
      if (controller.signal.aborted) {
        store.failAnalysis('Analysis cancelled');
        store.setAbortController(null);
        throw new Error('Analysis was cancelled');
      }

      lastError = e instanceof Error ? e : new Error(String(e));

      if (attempt < MAX_RETRIES) {
        await sleep(RETRY_DELAYS[attempt] ?? 3000);
      }
    }
  }

  store.failAnalysis(lastError?.message ?? 'Analysis failed after retries');
  store.setAbortController(null);

  // Queue failed save for later
  if (input.userId) {
    const retry = useAnalysisStore.getState().getNextRetry();
    if (retry) {
      useAnalysisStore.getState().addToRetryQueue(retry);
    }
  }

  throw lastError ?? new Error('Analysis failed');
}

export function cancelAnalysis(): void {
  const { abortController } = useAnalysisStore.getState();
  if (abortController) {
    abortController.abort();
    useAnalysisStore.getState().setAbortController(null);
  }
}

export async function flushRetryQueue(): Promise<void> {
  const store = useAnalysisStore.getState();
  let item = store.getNextRetry();
  while (item) {
    try {
      await supabase.from('chart_analyses').insert({
        user_id: item.userId,
        pair: item.input.pair,
        timeframe: item.input.timeframe,
        notes: item.input.notes || null,
        analysis: item.input.analysis,
        bias: item.input.analysis.bias,
        confidence: item.input.analysis.confidence,
      });
    } catch (e) {
      console.error('Retry queue flush failed:', e);
    }
    item = store.getNextRetry();
  }
}
