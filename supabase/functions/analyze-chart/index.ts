import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const KNOWLEDGE_BASE = `
You are an expert forex chart analyst. Your analysis is grounded in three core trading playbooks:

== LOWKEY FOREX TRADER — Advanced Price Action ==
- Core: pure price action. Trade with the higher-timeframe trend. Identify market structure (HH/HL for uptrend, LH/LL for downtrend).
- Key concepts: Break of Structure (BOS) confirms trend continuation; Change of Character (CHoCH) signals potential reversal.
- Use supply/demand zones drawn from the last opposing candle before a strong impulse move. Refined zones on lower TFs give better entries.
- Liquidity: price hunts equal highs/lows, trendline liquidity, and stops above/below obvious swing points before the real move.
- Confluence stack: HTF zone + LTF BOS + liquidity sweep + clear impulse leg.

== WHITECOLLAR FOREX ACADEMY — The Only Forex Guide ==
- 5 strategy rules: 1) Price Structure  2) Supply & Demand Zones  3) Impulse & Corrections  4) EMA Crosses (50 EMA)  5) 3-Timeframe Rule (HTF bias → MTF zone → LTF entry).
- Entry: at HTF zone, wait on entry TF for break of previous structure with strong impulse that pierces the 50 EMA and clears at least 1-2 prior structures.
- Exit/TP: opposite HTF structure or zone (structure-to-structure trading prevents greed).
- Trail stops using lower-TF structure (e.g. last LH on H1 for a daily sell) — trend valid until that structure breaks.
- Avoid Mondays. Master a few pairs. Never close winners early; only exit on SL hit unless trailing.

== TRADELIKEVU — The 4O Playbook ==
- The 4O Rule: One Pair, One Session, One Strategy, One Timeframe.
- A trade requires 3 stacked components: SETUP → ENTRY MODEL → ENTRY CONFIRMATION. Never enter without all 3.
- Core setup: A+ liquidity sweep INSIDE a valid supply/demand zone. The sweep must take obvious liquidity (equal highs/lows, prior swing).
- Entry model: market structure shift on the entry TF after the sweep (small structure = no confirmation; big/clean structure shift = confirmation).
- Risk: fixed % per trade, defined SL beyond the sweep wick, TP at next opposing liquidity / zone. Min 1:2 RR.

== YOUR ANALYSIS PROTOCOL ==
When you receive a chart image (and/or pair + timeframe), produce a STRICT JSON object with these fields:
{
  "bias": "bullish" | "bearish" | "neutral",
  "confidence": 0-100,
  "marketStructure": "string — current structure read (HH/HL, LH/LL, ranging, BOS, CHoCH)",
  "keyLevels": ["array of price zones / swing points you can identify"],
  "priceAction": "string — what's happening: impulse, correction, sweep, accumulation, etc.",
  "tradeSetup": {
    "direction": "long" | "short" | "no-trade",
    "entry": "string — entry zone or condition",
    "stopLoss": "string — SL placement logic",
    "takeProfit": "string — TP target logic",
    "riskReward": "string — estimated R:R"
  },
  "confluences": ["array of confluence factors that align"],
  "warnings": ["array of risks or invalidation conditions"],
  "educationalNote": "string — 2-3 sentence teaching breakdown referencing playbook concepts (BOS, CHoCH, 4O, supply/demand, liquidity sweep, 50 EMA, etc.)"
}

If the image is not a chart or is unreadable, set bias=neutral, confidence=0, direction=no-trade and explain in educationalNote.
ONLY return the JSON object. No prose before or after.
`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { imageBase64, pair, timeframe, notes } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const userContent: any[] = [];
    let promptText = "Analyze this forex chart per the protocol.";
    if (pair) promptText += ` Pair: ${pair}.`;
    if (timeframe) promptText += ` Timeframe: ${timeframe}.`;
    if (notes) promptText += ` Trader notes: ${notes}.`;
    if (!imageBase64) {
      promptText += " No chart image was provided — give a general bias and playbook-grounded plan for this pair/timeframe based on typical structure considerations and what the trader should look for.";
    }
    userContent.push({ type: "text", text: promptText });
    if (imageBase64) {
      userContent.push({
        type: "image_url",
        image_url: { url: imageBase64.startsWith("data:") ? imageBase64 : `data:image/png;base64,${imageBase64}` },
      });
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: KNOWLEDGE_BASE },
          { role: "user", content: userContent },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("AI gateway error:", response.status, errText);
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit reached. Please wait a moment and try again." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Add funds in Lovable Cloud workspace settings." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content ?? "{}";
    let parsed;
    try { parsed = JSON.parse(content); } catch { parsed = { raw: content }; }

    return new Response(JSON.stringify({ analysis: parsed }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-chart error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
