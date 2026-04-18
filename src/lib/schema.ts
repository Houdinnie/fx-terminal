import { z } from 'zod';

export const TradeSetupSchema = z.object({
  direction: z.enum(['long', 'short', 'no-trade']),
  entry: z.string(),
  stopLoss: z.string(),
  takeProfit: z.string(),
  riskReward: z.string(),
});

export const AnalysisSchema = z.object({
  bias: z.enum(['bullish', 'bearish', 'neutral']),
  confidence: z.number().min(0).max(100),
  marketStructure: z.string(),
  keyLevels: z.array(z.string()).default([]),
  priceAction: z.string(),
  tradeSetup: TradeSetupSchema,
  confluences: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
  educationalNote: z.string(),
});

export type ValidAnalysis = z.infer<typeof AnalysisSchema>;
export type ValidTradeSetup = z.infer<typeof TradeSetupSchema>;

export function validateAnalysis(raw: unknown): ValidAnalysis {
  const parsed = AnalysisSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map(i => i.message).join('; ');
    throw new Error(`Invalid AI response: ${issues}`);
  }
  return parsed.data;
}
