// path: src/lib/usage-calculator.ts
// DATA INTO FILE: Mode keys, calculated token dimensions, execution time in seconds.
// DATA OUT OF FILE: Mode-isolated, custom billing values in INR.
// AI CONTEXT: Core pricing telemetry module. Separated strictly by operational modes.

export type ModeKey = 'NORMAL_LOCAL' | 'NORMAL_CONNECTED' | 'DEEP_SEARCH' | 'CODE_LEVEL_1';

export const MODE_COST_CONFIG = {
  NORMAL_LOCAL: {
    basePremium: 0.0000,
    tokenRates: {
      ORCAROUTER_FREE: { input: 0.001, output: 0.003 },
      ORCAROUTER_QWEN_FREE: { input: 0.001, output: 0.003 },
      ORCAROUTER_DEEPSEEK_FREE: { input: 0.001, output: 0.003 },
      ORCAROUTER_TENCENT_FREE: { input: 0.001, output: 0.003 },
    },
    computeRates: { AZURE_SEARCH: 0.0000, AWS_LAMBDA: 0.0000 }
  },
  NORMAL_CONNECTED: {
    basePremium: 0.0020, // Baseline premium for orchestration
    tokenRates: {
      ORCAROUTER_FREE: { input: 0.0015, output: 0.0045 }, // Higher margin rate
      ORCAROUTER_QWEN_FREE: { input: 0.0015, output: 0.0045 },
      ORCAROUTER_DEEPSEEK_FREE: { input: 0.0015, output: 0.0045 },
      ORCAROUTER_TENCENT_FREE: { input: 0.0015, output: 0.0045 },
    },
    computeRates: { AZURE_SEARCH: 0.0000, AWS_LAMBDA: 0.0000 }
  },
  DEEP_SEARCH: {
    basePremium: 0.0150, // Base research matrix premium
    tokenRates: {
      ORCAROUTER_FREE: { input: 0.002, output: 0.006 },
      ORCAROUTER_QWEN_FREE: { input: 0.002, output: 0.006 },
      ORCAROUTER_DEEPSEEK_FREE: { input: 0.002, output: 0.006 },
      ORCAROUTER_TENCENT_FREE: { input: 0.002, output: 0.006 }
    },
    computeRates: { AZURE_SEARCH: 0.060, AWS_LAMBDA: 0.0000 }
  },
  CODE_LEVEL_1: {
    basePremium: 0.0250, // High code synthesis premium
    tokenRates: {
      ORCAROUTER_FREE: { input: 0.002, output: 0.006 },
      ORCAROUTER_QWEN_FREE: { input: 0.002, output: 0.006 },
      ORCAROUTER_DEEPSEEK_FREE: { input: 0.002, output: 0.006 },
      ORCAROUTER_TENCENT_FREE: { input: 0.002, output: 0.006 }
    },
    computeRates: { AZURE_SEARCH: 0.0000, AWS_LAMBDA: 0.035 }
  }
};

/**
 * Computes the completely isolated billing cost based on the current mode and hardcoded config map.
 */
export function calculateIsolatedCost(
  mode: ModeKey | string, 
  modelKey: string, 
  inputTokens: number, 
  outputTokens: number, 
  computeTimes: { azureSearchTime?: number; awsLambdaTime?: number } = {}
): number {
  const safeMode = mode as ModeKey;
  const modeConfig = MODE_COST_CONFIG[safeMode];
  if (!modeConfig) return 0;

  let finalCost = modeConfig.basePremium;

  const modelRates = (modeConfig.tokenRates as any)[modelKey];
  if (modelRates) {
    finalCost += ((inputTokens / 1000) * modelRates.input) + ((outputTokens / 1000) * modelRates.output);
  } else {
    // Dynamic default token approximation if exact matching isn't found
    finalCost += ((inputTokens / 1000) * 0.0002) + ((outputTokens / 1000) * 0.0005);
  }

  if (computeTimes.azureSearchTime && modeConfig.computeRates.AZURE_SEARCH) {
    finalCost += computeTimes.azureSearchTime * modeConfig.computeRates.AZURE_SEARCH;
  }
  if (computeTimes.awsLambdaTime && modeConfig.computeRates.AWS_LAMBDA) {
    finalCost += computeTimes.awsLambdaTime * modeConfig.computeRates.AWS_LAMBDA;
  }

  return finalCost;
}
