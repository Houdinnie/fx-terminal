import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ValidAnalysis } from '@/lib/schema';

export type AnalysisStatus = 'idle' | 'loading' | 'success' | 'error';

export type TradeSetup = {
  direction: 'long' | 'short' | 'no-trade';
  entry: string;
  stopLoss: string;
  takeProfit: string;
  riskReward: string;
};

export type AnalysisResult = {
  analysis: ValidAnalysis;
  savedId: string | null;
  timestamp: number;
  fromCache: boolean;
};

interface RetryItem {
  input: { userId: string; pair: string; timeframe: string; notes: string; analysis: ValidAnalysis };
  userId: string;
  retries: number;
}

interface AnalysisState {
  // Input fields (persisted so they survive refresh)
  pair: string;
  timeframe: string;
  notes: string;
  imageHash: string | null;
  // Result (persisted for cross-session recovery)
  currentResult: AnalysisResult | null;
  status: AnalysisStatus;
  error: string | null;
  // Internal
  abortController: AbortController | null;
  cache: Map<string, AnalysisResult>;
  retryQueue: RetryItem[];
  retryQueueUpdatedAt: number | null;

  // Actions
  setInput: (pair: string, timeframe: string, notes: string, imageHash: string | null) => void;
  clearResult: () => void;
  startAnalysis: () => void;
  completeAnalysis: (analysis: ValidAnalysis, savedId: string | null) => void;
  failAnalysis: (error: string) => void;
  setAbortController: (c: AbortController | null) => void;
  rehydrate: () => void;
  getCachedResult: (hash: string) => AnalysisResult | null;
  addToRetryQueue: (item: RetryItem) => void;
  getNextRetry: () => RetryItem | null;
}

export function hashInput(input: { pair: string; timeframe: string; notes: string; imageHash: string | null }): string {
  const str = `${input.pair}|${input.timeframe}|${input.notes}|${input.imageHash ?? ''}`;
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + ch;
    hash = hash & hash;
  }
  return hash.toString(36);
}

export const useAnalysisStore = create<AnalysisState>()(
  persist(
    (set, get) => ({
      pair: 'EUR/USD',
      timeframe: '1H',
      notes: '',
      imageHash: null,
      currentResult: null,
      status: 'idle',
      error: null,
      abortController: null,
      cache: new Map(),
      retryQueue: [],
      retryQueueUpdatedAt: null,

      setInput: (pair, timeframe, notes, imageHash) => set({ pair, timeframe, notes, imageHash }),

      clearResult: () => set({ currentResult: null, status: 'idle', error: null }),

      startAnalysis: () => set({ status: 'loading', error: null }),

      completeAnalysis: (analysis, savedId) => {
        const { pair, timeframe, notes, imageHash, cache } = get();
        const h = hashInput({ pair, timeframe, notes, imageHash });
        const result: AnalysisResult = {
          analysis,
          savedId,
          timestamp: Date.now(),
          fromCache: false,
        };
        const newCache = new Map(cache);
        newCache.set(h, result);
        // evict entries older than 2 hours
        const cutoff = Date.now() - 2 * 60 * 60 * 1000;
        for (const [k, v] of newCache) {
          if (v.timestamp < cutoff) newCache.delete(k);
        }
        set({ status: 'success', currentResult: result, cache: newCache });
      },

      failAnalysis: (error) => set({ status: 'error', error }),

      setAbortController: (c) => set({ abortController: c }),

      rehydrate: () => {
        const state = get();
        if (state.currentResult && Date.now() - state.currentResult.timestamp < 30 * 60 * 1000) {
          set({ status: 'success' });
        }
      },

      getCachedResult: (hash) => {
        const cached = get().cache.get(hash);
        if (cached && Date.now() - cached.timestamp < 30 * 60 * 1000) return cached;
        return null;
      },

      addToRetryQueue: (item) => {
        const existing = get().retryQueue;
        set({ retryQueue: [...existing, item], retryQueueUpdatedAt: Date.now() });
      },

      getNextRetry: () => {
        const q = get().retryQueue;
        if (q.length === 0) return null;
        const [next, ...rest] = q;
        set({ retryQueue: rest });
        return next;
      },
    }),
    {
      name: 'fx-analysis-store',
      partialize: (state) => ({
        pair: state.pair,
        timeframe: state.timeframe,
        notes: state.notes,
        imageHash: state.imageHash,
        currentResult: state.currentResult,
        retryQueue: state.retryQueue,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          // Rehydrate Map from plain object array
          try {
            state.cache = new Map();
          } catch (_) {
            state.cache = new Map();
          }
        }
      },
    }
  )
);
