const logger = {
  info: (...args: unknown[]) => console.info('[llm]', ...args),
  warn: (...args: unknown[]) => console.warn('[llm]', ...args),
  error: (...args: unknown[]) => console.error('[llm]', ...args),
  debug: (...args: unknown[]) => console.debug('[llm]', ...args),
};

export default logger;
