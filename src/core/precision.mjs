export const AUTOMATIC_ITERATION_LIMIT = 1_000_000;
export const DEFAULT_ERROR_CHECK_INTERVAL = 100;

export const DEFAULT_PRECISION = {id:'raidbots', label:'Raidbots', iterations:100_000, targetError:0.05};
export const PRECISION_PRESETS = [
  {id:'fast', label:'Fast', iterations:1_000, targetError:0.2},
  {id:'balanced', label:'Balanced', iterations:0, targetError:0.2},
  {id:'precise', label:'Precise', iterations:10_000, targetError:0.1},
  DEFAULT_PRECISION,
];

export function iterationLimit(iterations) {
  return iterations || AUTOMATIC_ITERATION_LIMIT;
}

export function hasPrecisionOverride(options) {
  return /^[ \t]*(?:iterations|target_error|target_error_role|analyze_error_interval)[ \t]*=/im.test(options?.extraOptions || '');
}

export function estimateIterations(options, sample) {
  const cap = iterationLimit(options.iterations);
  const {iterations, errorPct} = sample;
  if (options.targetError <= 0 || !Number.isFinite(errorPct) || errorPct <= 0 || !Number.isFinite(iterations) || iterations <= 0) {
    return cap;
  }
  const projected = Math.ceil(iterations * (errorPct / options.targetError) ** 2);
  return Math.min(cap, Math.max(DEFAULT_ERROR_CHECK_INTERVAL, projected));
}
