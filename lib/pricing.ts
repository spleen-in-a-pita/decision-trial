export interface ModelPricing {
  promptCostPer1M: number;
  completionCostPer1M: number;
  cachedPromptCostPer1M: number;
}

export const PRICING_TABLE: Record<string, ModelPricing> = {
  // Google Gemini
  "gemini-2.5-pro": {
    promptCostPer1M: 1.25,
    completionCostPer1M: 5.0,
    cachedPromptCostPer1M: 0.31,
  },
  "gemini-2.5-flash": {
    promptCostPer1M: 0.075,
    completionCostPer1M: 0.3,
    cachedPromptCostPer1M: 0.01875,
  },
  "gemini-3.8-flash": {
    promptCostPer1M: 0.15,
    completionCostPer1M: 0.6,
    cachedPromptCostPer1M: 0.0375,
  },
  "gemini-decision-1": {
    promptCostPer1M: 0.05,
    completionCostPer1M: 0.2,
    cachedPromptCostPer1M: 0.0125,
  },
  // Anthropic Claude
  "claude-5.5-sonnet": {
    promptCostPer1M: 3.0,
    completionCostPer1M: 15.0,
    cachedPromptCostPer1M: 0.3,
  },
  "claude-5.2-sonnet": {
    promptCostPer1M: 3.0,
    completionCostPer1M: 15.0,
    cachedPromptCostPer1M: 0.3,
  },
  "claude-3.5-haiku": {
    promptCostPer1M: 0.8,
    completionCostPer1M: 4.0,
    cachedPromptCostPer1M: 0.08,
  },
  // OpenAI
  "gpt-4o": {
    promptCostPer1M: 2.5,
    completionCostPer1M: 10.0,
    cachedPromptCostPer1M: 1.25,
  },
  "gpt-4o-mini": {
    promptCostPer1M: 0.15,
    completionCostPer1M: 0.6,
    cachedPromptCostPer1M: 0.075,
  },
};

export function calculateCostUsd(
  model: string,
  promptTokens: number,
  completionTokens: number,
  cachedTokens = 0
): number {
  const pricing = PRICING_TABLE[model] || PRICING_TABLE["gemini-2.5-flash"];
  const uncachedPrompt = Math.max(0, promptTokens - cachedTokens);

  const promptCost = (uncachedPrompt / 1_000_000) * pricing.promptCostPer1M;
  const cachedCost = (cachedTokens / 1_000_000) * pricing.cachedPromptCostPer1M;
  const completionCost = (completionTokens / 1_000_000) * pricing.completionCostPer1M;

  return Number((promptCost + cachedCost + completionCost).toFixed(6));
}
