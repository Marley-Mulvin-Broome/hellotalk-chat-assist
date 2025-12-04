import { Result } from '@freelight-software/dont-throw';
import type { FunctionCall } from '@google/genai';

export interface LLMResponse<T> {
  data: T;
  functionCalls: FunctionCall[];
}

export interface ILLMRepository {
  runPrompt<T, K = unknown>(
    prompt: unknown,
  ): Promise<unknown>;
}

export type RepositoryResult<T, E extends Error = Error> = Promise<Result<T, E>>;
