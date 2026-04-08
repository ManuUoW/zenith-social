import logger from './logger.js';

interface RetryOptions {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  label?: string;
}

const defaultOptions: RetryOptions = {
  maxAttempts: 3,
  baseDelayMs: 1000,
  maxDelayMs: 30000,
};

export async function withRetry<T>(
  fn: () => Promise<T>,
  opts?: Partial<RetryOptions>
): Promise<T> {
  const options = { ...defaultOptions, ...opts };
  const { maxAttempts, baseDelayMs, maxDelayMs, label } = options;
  let lastError: Error | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt === maxAttempts) {
        logger.error(
          { err: lastError, attempt, label },
          `All ${maxAttempts} attempts failed${label ? ` for ${label}` : ''}`
        );
        throw lastError;
      }

      const delay = Math.min(baseDelayMs * Math.pow(2, attempt - 1), maxDelayMs);
      const jitter = delay * (0.5 + Math.random() * 0.5);

      logger.warn(
        { err: lastError.message, attempt, nextRetryMs: Math.round(jitter), label },
        `Attempt ${attempt}/${maxAttempts} failed${label ? ` for ${label}` : ''}, retrying...`
      );

      await new Promise((resolve) => setTimeout(resolve, jitter));
    }
  }

  throw lastError;
}
